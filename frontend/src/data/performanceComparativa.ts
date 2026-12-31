import { IEGM_JOINVILLE_2024, textoNotaIegm } from './iegmMunicipal';
import { CLP_2026_JOINVILLE, type PilarClp2026 } from './clp2026Data';
import { CSC_2026_JOINVILLE } from './csc2026Data';
import {
  avaliarTermometroPorte,
  formatarValorIndicador,
  getIndicadoresDoIndice,
  type IndicadorIndiceDetalhe,
} from './indicesCatalogoHome';
import {
  COMPARATIVO_CSC_2026,
  formatarValorComparativo,
  montarLinhas,
  type LinhaComparativo,
} from './comparativoIndicadores';
import type { ItemCoberturaPastaDetalhe } from './lacunasOperacionaisData';

export interface PerformanceComparativaJoinville {
  fonteIndice: string;
  posicaoOficial: string | null;
  deltaEdicaoAnterior: string | null;
  notaScoreOficial: string | null;
  faixaEscopo: string;
  /** null: esta fonte não traz o indicador das outras cidades. */
  gapReferencia: string | null;
  clpVinculado: PilarClp2026 | null;
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CACHE_INDICES: {
  ips?: IndicadorIndiceDetalhe[];
  csc?: IndicadorIndiceDetalhe[];
  iegm?: IndicadorIndiceDetalhe[];
} = {};

function getIndicadoresIps(): IndicadorIndiceDetalhe[] {
  if (!CACHE_INDICES.ips) CACHE_INDICES.ips = getIndicadoresDoIndice('ips-2026');
  return CACHE_INDICES.ips;
}

function getIndicadoresCsc(): IndicadorIndiceDetalhe[] {
  if (!CACHE_INDICES.csc) CACHE_INDICES.csc = getIndicadoresDoIndice('csc-2026');
  return CACHE_INDICES.csc;
}

function getIndicadoresIegm(): IndicadorIndiceDetalhe[] {
  if (!CACHE_INDICES.iegm) CACHE_INDICES.iegm = getIndicadoresDoIndice('iegm-2024');
  return CACHE_INDICES.iegm;
}

function buscarIndicadorPorNome(
  lista: IndicadorIndiceDetalhe[],
  nome: string
): IndicadorIndiceDetalhe | null {
  const alvo = normalizar(nome);
  if (!alvo) return null;
  const exato = lista.find((i) => normalizar(i.nome) === alvo);
  if (exato) return exato;
  return (
    lista.find((i) => {
      const n = normalizar(i.nome);
      return n.includes(alvo) || alvo.includes(n);
    }) ?? null
  );
}

let linhasCsc: Map<string, LinhaComparativo> | null = null;

/** O indicador do CSC entre as cidades do mesmo porte. A posição geral do ranking não diz nada sobre ele. */
function linhaDoCsc(nome: string): LinhaComparativo | null {
  linhasCsc ??= new Map(montarLinhas(COMPARATIVO_CSC_2026).map((l) => [normalizar(l.indicador.nome), l]));
  const linha = linhasCsc.get(normalizar(nome));
  return linha && linha.valorFoco !== null && linha.posicaoFoco !== null ? linha : null;
}

const comUnidadeCsc = (valor: number, unidade: string): string => {
  const texto = formatarValorComparativo(valor, unidade);
  return /^(%|R\$|US\$)/.test(unidade) ? texto : `${texto} ${unidade}`;
};

/** O número de Joinville em uma linha, para a lista. null: o índice não publica o número do indicador. */
export function numeroNaLista(item: ItemCoberturaPastaDetalhe): string | null {
  if (item.indiceId === 'csc-2026') {
    const linha = linhaDoCsc(item.nome);
    if (!linha || linha.valorFoco === null) return null;
    return `${comUnidadeCsc(linha.valorFoco, linha.indicador.unidade)} (${linha.indicador.ano}), ${linha.posicaoFoco}º de ${linha.comDado} cidades`;
  }
  if (item.indiceId === 'ips-2026') {
    const ips = buscarIndicadorPorNome(getIndicadoresIps(), item.nome);
    if (!ips || ips.valorOficial === null) return null;
    const porte = ips.termometroPorte;
    return `${ips.valorOficialTexto} (edição 2026)${porte?.rank ? `, ${porte.rank}º de ${porte.total} cidades` : ''}`;
  }
  if (item.indiceId === 'iegm-2024') {
    return buscarIndicadorPorNome(getIndicadoresIegm(), item.nome)?.valorOficialTexto ?? null;
  }
  return null;
}

const PALAVRAS_PILAR_CLP: Record<string, string[]> = {
  telecomunicacoes: ['banda larga', '5g', 'fibra', 'telecom', 'internet', 'i-govti', 'digital'],
  saneamento: ['esgoto', 'agua', 'residuo', 'residuos', 'recicla', 'drenagem', 'pluviais'],
  'meio-ambiente': [
    'areas verdes',
    'arboriz',
    'emiss',
    'co2',
    'vegetacao',
    'protecao natural',
    'i-amb',
    'clima',
    'parques',
    'agricultura urbana',
    'qualidade do ar',
  ],
  'acesso-educacao': ['creche', 'pre-escola', 'educacao infantil', 'vagas licenciadas', 'matriculada'],
  'qualidade-educacao': ['ideb', 'i-educ', 'alunos por turma', 'estudante professor', 'enem'],
  'capital-humano': ['ensino medio', 'ensino superior', 'forca de trabalho em educacao'],
  'acesso-saude': [
    'atencao basica',
    'atencao primaria',
    'vacin',
    'imuniz',
    'leitos',
    'medicos',
    'enfermagem',
    'prontuario',
  ],
  'qualidade-saude': [
    'mortalidade infantil',
    'pre-natal',
    'dcnt',
    'doencas cronicas',
    'expectativa de vida',
    'i-saude',
    'suicidio',
  ],
  'sustentabilidade-fiscal': ['i-fiscal', 'fiscal', 'receita', 'orcament', 'despesas de capital'],
  'funcionamento-maquina-publica': ['i-plan', 'licenciamento', 'transparencia', 'maquina publica'],
  seguranca: ['homicidio', 'assassinato', 'violencia', 'transito', 'i-cidade', 'defesa civil'],
  'insercao-economica': ['emprego', 'renda', 'pib', 'ifdm', 'desemprego'],
  'inovacao-dinamismo-economico': ['inovacao', 'startup', 'patente', 'tecnologia', 'p&d'],
};

function encontrarPilarClpVinculado(
  item: ItemCoberturaPastaDetalhe,
  pastaSigla: string
): PilarClp2026 | null {
  if (item.alavancagem.alertaClp) {
    const porAlerta = CLP_2026_JOINVILLE.pilares.find(
      (p) => normalizar(p.nome) === normalizar(item.alavancagem.alertaClp!.pilarNome)
    );
    if (porAlerta) return porAlerta;
  }

  const texto = normalizar(`${item.nome} ${item.grupo}`);
  const sigla = pastaSigla.trim().toUpperCase();

  for (const pilar of CLP_2026_JOINVILLE.pilares) {
    const termos = PALAVRAS_PILAR_CLP[pilar.id];
    if (!termos) continue;
    const bateTermo = termos.some((t) => texto.includes(t));
    if (!bateTermo) continue;
    const pastasPilar = pilar.pastaPrincipal.split('/').map((s) => s.trim().toUpperCase());
    if (pastasPilar.includes(sigla)) {
      return pilar;
    }
  }

  return null;
}

export function resolverPerformanceComparativaJoinville(
  item: ItemCoberturaPastaDetalhe,
  pastaSigla: string
): PerformanceComparativaJoinville {
  const clpVinculado = encontrarPilarClpVinculado(item, pastaSigla);

  if (item.indiceId === 'ips-2026') {
    const indIps = buscarIndicadorPorNome(getIndicadoresIps(), item.nome);
    if (indIps) {
      const porte = indIps.termometroPorte ?? null;
      const brasil = indIps.termometroBrasil ?? null;

      const posicaoOficial =
        porte && porte.rank !== null
          ? `#${porte.rank} de ${porte.total} (Porte 500k–1M) · IPS #35 BR`
          : 'IPS Geral #35 BR · #2 SC · #2 Porte 500k–1M';

      const deltaEdicaoAnterior =
        indIps.referenciaAuxiliar && indIps.referenciaAuxiliar.includes('Δ')
          ? indIps.referenciaAuxiliar
          : null;

      let gapReferencia: string | null = null;
      if (porte && (porte.mediana !== null || porte.p80 !== null)) {
        const evalPorte = avaliarTermometroPorte(porte, indIps.valorOficial);
        const partes: string[] = [evalPorte.faixaTexto];
        if (porte.mediana !== null) {
          partes.push(`Cidade do meio do porte: ${formatarValorIndicador(porte.mediana, indIps.unidade)}`);
        }
        if (porte.p80 !== null) {
          partes.push(`20% melhores: ${formatarValorIndicador(porte.p80, indIps.unidade)}`);
        }
        if (brasil && brasil.medianaBrasil !== null) {
          partes.push(`Cidade do meio do país: ${formatarValorIndicador(brasil.medianaBrasil, indIps.unidade)}`);
        }
        gapReferencia = partes.join(' · ');
      }

      return {
        fonteIndice: 'IPS Brasil 2026',
        posicaoOficial,
        deltaEdicaoAnterior,
        notaScoreOficial: indIps.valorOficialTexto,
        faixaEscopo: `Nacional / Porte 500k–1M · Ano ref. ${indIps.anoReferencia}`,
        gapReferencia,
        clpVinculado,
      };
    }

    return {
      fonteIndice: 'IPS Brasil 2026',
      posicaoOficial: '#35 BR · #2 SC · #2 Porte 500k–1M (IPS Geral)',
      deltaEdicaoAnterior: null,
      notaScoreOficial: '69,93 pts (IPS Geral)',
      faixaEscopo: 'Nacional / Porte 500k–1M',
      gapReferencia: null,
      clpVinculado,
    };
  }

  if (item.indiceId === 'csc-2026') {
    const linha = linhaDoCsc(item.nome);
    if (linha && linha.valorFoco !== null) {
      const { indicador, mediana } = linha;
      return {
        fonteIndice: 'Ranking CSC 2026',
        posicaoOficial: `${linha.posicaoFoco}º de ${linha.comDado} cidades do mesmo porte`,
        deltaEdicaoAnterior: null,
        notaScoreOficial: comUnidadeCsc(linha.valorFoco, indicador.unidade),
        faixaEscopo: `Ano do dado: ${indicador.ano}`,
        gapReferencia: [
          mediana !== null && `Cidade do meio: ${comUnidadeCsc(mediana, indicador.unidade)}`,
          indicador.semJuizo && 'A ordem vai do maior ao menor, sem dizer o que é melhor',
          indicador.aviso,
        ]
          .filter(Boolean)
          .join('. '),
        clpVinculado,
      };
    }
    const indCsc = buscarIndicadorPorNome(getIndicadoresCsc(), item.nome);
    const notaInd = indCsc?.valorOficialTexto ?? 'sem dado';
    return {
      fonteIndice: 'Ranking CSC 2026',
      posicaoOficial: `${CSC_2026_JOINVILLE.posicaoTop100}º lugar no Top 100 (geral)`,
      deltaEdicaoAnterior: `Δ +${CSC_2026_JOINVILLE.deltaPosicao} vs 2024 (${CSC_2026_JOINVILLE.posicao2024}º)`,
      notaScoreOficial: `Nota geral 2026: ${CSC_2026_JOINVILLE.nota2026.toLocaleString('pt-BR')} · Indicador: ${notaInd}`,
      faixaEscopo: `Top 100 Nacional · ${CSC_2026_JOINVILLE.totalIndicadores} indicadores`,
      gapReferencia: null,
      clpVinculado,
    };
  }

  if (item.indiceId === 'iegm-2024') {
    const indIegm = buscarIndicadorPorNome(getIndicadoresIegm(), item.nome);
    return {
      fonteIndice: 'IEGM / TCE-SC 2024',
      posicaoOficial: `${IEGM_JOINVILLE_2024.IEGM.sc.posicao}º de ${IEGM_JOINVILLE_2024.IEGM.sc.total} em SC (nota geral)`,
      deltaEdicaoAnterior: indIegm?.referenciaAuxiliar ?? null,
      notaScoreOficial: indIegm?.valorOficialTexto ?? `Nota geral ${textoNotaIegm(IEGM_JOINVILLE_2024.IEGM)}`,
      faixaEscopo: 'Municípios de Santa Catarina (TCE-SC)',
      gapReferencia: 'A comparação é com as cidades de Santa Catarina. Só 16 das 33 do mesmo porte têm nota.',
      clpVinculado,
    };
  }

  // IDGM 2024
  const nomeNorm = normalizar(item.nome);
  if (nomeNorm.includes('ideb') && nomeNorm.includes('finais')) {
    return {
      fonteIndice: 'IDGM 2024 (Macroplan)',
      posicaoOficial: '1º em IDEB EF II, empatada com Teresina · #22 BR (IDGM Geral)',
      deltaEdicaoAnterior: null,
      notaScoreOficial: '5,7 (IDEB EF II) · 0,681 (IDGM Geral)',
      faixaEscopo: '100 maiores municípios BR (Macroplan 2024)',
      gapReferencia: 'Liderança entre os 100 maiores municípios, empatada com Teresina (PI)',
      clpVinculado,
    };
  }

  if (item.grupo === 'Saúde') {
    return {
      fonteIndice: 'IDGM 2024 (Macroplan)',
      posicaoOficial: '2º BR em Saúde · #22 BR (IDGM Geral)',
      deltaEdicaoAnterior: null,
      notaScoreOficial: '0,665 (Área Saúde) · 0,681 (IDGM Geral)',
      faixaEscopo: '100 maiores municípios BR (Macroplan 2024)',
      gapReferencia: null,
      clpVinculado,
    };
  }

  return {
    fonteIndice: 'IDGM 2024 (Macroplan)',
    posicaoOficial: '#22 BR (IDGM Geral)',
    deltaEdicaoAnterior: null,
    notaScoreOficial: '0,681 (IDGM Geral · escala 0–1)',
    faixaEscopo: '100 maiores municípios BR (Macroplan 2024)',
    gapReferencia: null,
    clpVinculado,
  };
}
