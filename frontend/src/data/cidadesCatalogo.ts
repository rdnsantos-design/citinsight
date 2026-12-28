import { MUNICIPIOS_REFERENCIA } from './citinsightData';
import { idgm2024DaCidade } from './idgm2024';
import { CSC_METODOLOGIA, CSC_TOP100_2026, CscCidadeTop100, UF_PARA_REGIAO } from './cscRankingData';
import planilhasSnapshotRaw from './planilhasIndicesSnapshot.json';

export interface IpsRankingCidadeItem {
  posicao_recorte: number;
  posicao_brasil: number;
  municipio: string;
  uf: string;
  ips_score: number;
  populacao: number | null;
  pib_per_capita: number | null;
  nhb: number;
  fbe: number;
  opo: number;
  componentes: Record<string, number>;
  eh_joinville: boolean;
}

export interface IpsResumoCidade {
  ano: number;
  ipsScore: number;
  posicaoBrasil: number;
  totalBrasil: number;
  posicaoUf: number | null;
  totalUf: number | null;
  posicaoPorte500k1m: number | null;
  totalPorte500k1m: number | null;
  populacao: number | null;
  pibPerCapita: number | null;
  nhb: number;
  fbe: number;
  opo: number;
  componentes: Record<string, number>;
}

export interface CscResumoCidade {
  posicao2026: number;
  nota2026: number | null;
  posicaoUf2026: number;
  totalUfTop100_2026: number;
  posicao2024: number | null;
  nota2024: number | null;
  deltaPosicao: number | null;
  destaque2026: boolean;
  regiao: string;
}

export interface CidadeReferencia {
  /** Chave canônica única: "Nome|UF" (ex.: "Joinville|SC") */
  chave: string;
  nome: string;
  uf: string;
  regiao: string;
  /** Código IBGE quando presente nos dados oficiais carregados (ex.: 4209102 para Joinville) */
  codigoIbge: string | null;
  populacao: number | null;
  ehJoinville: boolean;
  ehAtalhoRapido: boolean;
  ips2026: IpsResumoCidade | null;
  /** Chave no dicionário `ips.indicadores_pares_por_ano['2026']`, ex.: "Florianópolis/SC" */
  chaveMicrodadosIps2026: string | null;
  temMicrodadosIps2026: boolean;
  csc2026: CscResumoCidade | null;
  temIdgm2024: boolean;
  /** Índices oficiais onde esta cidade possui dado publicado no snapshot atual */
  coberturaIndices: string[];
}

export const CHAVE_JOINVILLE = 'Joinville|SC';

export const CHAVES_ATALHO_RAPIDO: readonly string[] = [
  'Joinville|SC',
  'Florianópolis|SC',
  'Blumenau|SC',
  'Curitiba|PR',
  'Maringá|PR',
  'Vitória|ES',
  'São Paulo|SP',
] as const;

export function normalizarTextoBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function montarChaveCidade(nome: string, uf: string): string {
  return `${nome.trim()}|${uf.trim().toUpperCase()}`;
}

interface SnapshotIpsRankingsBloco {
  ano: number;
  total_recorte: number;
  total_brasil: number;
  itens: IpsRankingCidadeItem[];
}

interface PlanilhasSnapshotMin {
  ips: {
    resumos_por_ano: Record<
      string,
      {
        municipio_foco: {
          municipio: string;
          uf: string;
          ips_score: number;
          populacao: number;
          pib_per_capita: number;
          rankings: {
            brasil: { posicao: number; total: number };
            uf: { uf: string; posicao: number; total: number };
            porte_500k_1m: { posicao: number; total: number };
          };
          dimensoes: Array<{ codigo: string; nome: string; valor: number }>;
          componentes: Array<{ codigo: string; nome: string; dimensao: string; valor: number }>;
        };
      }
    >;
    rankings_por_ano: Record<
      string,
      {
        porte_500k_1m: SnapshotIpsRankingsBloco;
        santa_catarina: SnapshotIpsRankingsBloco;
        top_brasil: SnapshotIpsRankingsBloco;
      }
    >;
    indicadores_pares_por_ano: Record<string, Record<string, Record<string, number | null>>>;
  };
}

const snapshot = planilhasSnapshotRaw as unknown as PlanilhasSnapshotMin;

function construirCatalogoCidades(): CidadeReferencia[] {
  const mapaIbge = new Map<string, { codigoIbge: string; populacao: number }>();
  for (const m of MUNICIPIOS_REFERENCIA) {
    mapaIbge.set(montarChaveCidade(m.nome, m.uf), {
      codigoIbge: m.codigo_ibge,
      populacao: m.populacao_estimada,
    });
  }

  // 1. Extrair dados oficiais IPS 2026 de todos os recortes presentes no snapshot
  const ips2026PorChave = new Map<string, IpsResumoCidade>();
  const rankings2026 = snapshot.ips.rankings_por_ano['2026'];

  const registrarBlocoIps = (
    bloco: SnapshotIpsRankingsBloco | undefined,
    tipo: 'porte_500k_1m' | 'santa_catarina' | 'top_brasil'
  ) => {
    if (!bloco?.itens) return;
    for (const item of bloco.itens) {
      const chave = montarChaveCidade(item.municipio, item.uf);
      const existente = ips2026PorChave.get(chave);
      if (!existente) {
        ips2026PorChave.set(chave, {
          ano: 2026,
          ipsScore: item.ips_score,
          posicaoBrasil: item.posicao_brasil,
          totalBrasil: bloco.total_brasil || 5570,
          posicaoUf: tipo === 'santa_catarina' ? item.posicao_recorte : null,
          totalUf: tipo === 'santa_catarina' ? bloco.total_recorte : null,
          posicaoPorte500k1m: tipo === 'porte_500k_1m' ? item.posicao_recorte : null,
          totalPorte500k1m: tipo === 'porte_500k_1m' ? bloco.total_recorte : null,
          populacao: item.populacao ?? null,
          pibPerCapita: item.pib_per_capita ?? null,
          nhb: item.nhb,
          fbe: item.fbe,
          opo: item.opo,
          componentes: item.componentes ?? {},
        });
      } else {
        if (tipo === 'santa_catarina') {
          existente.posicaoUf = item.posicao_recorte;
          existente.totalUf = bloco.total_recorte;
        }
        if (tipo === 'porte_500k_1m') {
          existente.posicaoPorte500k1m = item.posicao_recorte;
          existente.totalPorte500k1m = bloco.total_recorte;
        }
      }
    }
  };

  registrarBlocoIps(rankings2026?.porte_500k_1m, 'porte_500k_1m');
  registrarBlocoIps(rankings2026?.santa_catarina, 'santa_catarina');
  registrarBlocoIps(rankings2026?.top_brasil, 'top_brasil');

  // Garantir dados completos oficiais de Joinville a partir de municipio_foco
  const focoJoinville = snapshot.ips.resumos_por_ano['2026']?.municipio_foco;
  if (focoJoinville) {
    const dimMap = Object.fromEntries(focoJoinville.dimensoes.map((d) => [d.codigo, d.valor]));
    const compMap = Object.fromEntries(focoJoinville.componentes.map((c) => [c.codigo, c.valor]));
    ips2026PorChave.set(CHAVE_JOINVILLE, {
      ano: 2026,
      ipsScore: focoJoinville.ips_score,
      posicaoBrasil: focoJoinville.rankings.brasil.posicao,
      totalBrasil: focoJoinville.rankings.brasil.total,
      posicaoUf: focoJoinville.rankings.uf.posicao,
      totalUf: focoJoinville.rankings.uf.total,
      posicaoPorte500k1m: focoJoinville.rankings.porte_500k_1m.posicao,
      totalPorte500k1m: focoJoinville.rankings.porte_500k_1m.total,
      populacao: focoJoinville.populacao,
      pibPerCapita: focoJoinville.pib_per_capita,
      nhb: dimMap.nhb ?? 81.38,
      fbe: dimMap.fbe ?? 75.93,
      opo: dimMap.opo ?? 52.48,
      componentes: compMap,
    });
  }

  // 2. Microdados por indicador do IPS 2026 (Joinville + 12 cidades pares)
  const pares2026 = snapshot.ips.indicadores_pares_por_ano['2026'] ?? {};
  const mapaMicrodadosIps = new Map<string, string>();
  for (const chavePar of Object.keys(pares2026)) {
    const [nome, uf] = chavePar.split('/');
    if (nome && uf) {
      mapaMicrodadosIps.set(montarChaveCidade(nome, uf), chavePar);
    }
  }

  // 3. Extrair dados oficiais CSC 2026 (Top 100 Geral) e calcular posição na UF dentro do Top 100
  const cscPorUf = new Map<string, CscCidadeTop100[]>();
  for (const item of CSC_TOP100_2026) {
    const lista = cscPorUf.get(item.uf) ?? [];
    lista.push(item);
    cscPorUf.set(item.uf, lista);
  }
  const csc2026PorChave = new Map<string, CscResumoCidade>();
  for (const item of CSC_TOP100_2026) {
    const listaUf = cscPorUf.get(item.uf) ?? [];
    const posUf = listaUf.findIndex((c) => c.posicao2026 === item.posicao2026) + 1;
    const chave = montarChaveCidade(item.cidade, item.uf);
    csc2026PorChave.set(chave, {
      posicao2026: item.posicao2026,
      // No PDF oficial CSC 2026, apenas a 1ª colocada (Vitória-ES) tem nota numérica publicada (62,94)
      nota2026: item.posicao2026 === 1 ? CSC_METODOLOGIA.edicao2026.notaLiderGeral : null,
      posicaoUf2026: posUf,
      totalUfTop100_2026: listaUf.length,
      posicao2024: item.posicao2024,
      nota2024: item.nota2024,
      deltaPosicao: item.deltaPosicao,
      destaque2026: item.destaque2026,
      regiao: item.regiao,
    });
  }

  // 4. Reunir o universo único de municípios oficiais presentes nos snapshots carregados
  const universo = new Map<string, { nome: string; uf: string }>();

  const adicionarCidade = (nome: string, uf: string) => {
    const chave = montarChaveCidade(nome, uf);
    if (!universo.has(chave)) {
      universo.set(chave, { nome: nome.trim(), uf: uf.trim().toUpperCase() });
    }
  };

  // Joinville sempre primeiro
  adicionarCidade('Joinville', 'SC');

  // Todas do CSC Top 100 2026
  for (const item of CSC_TOP100_2026) {
    adicionarCidade(item.cidade, item.uf);
  }

  // Todas do IPS 2026 (rankings_por_ano)
  for (const bloco of [
    rankings2026?.porte_500k_1m,
    rankings2026?.santa_catarina,
    rankings2026?.top_brasil,
  ]) {
    for (const item of bloco?.itens ?? []) {
      adicionarCidade(item.municipio, item.uf);
    }
  }

  // Cidades pares com microdados IPS 2026
  for (const chavePar of Object.keys(pares2026)) {
    const [nome, uf] = chavePar.split('/');
    if (nome && uf) adicionarCidade(nome, uf);
  }

  const atalhosSet = new Set<string>(CHAVES_ATALHO_RAPIDO);

  const lista: CidadeReferencia[] = Array.from(universo.entries()).map(([chave, { nome, uf }]) => {
    const ehJoinville = chave === CHAVE_JOINVILLE;
    const ips2026 = ips2026PorChave.get(chave) ?? null;
    const csc2026 = csc2026PorChave.get(chave) ?? null;
    const chaveMicrodadosIps2026 = mapaMicrodadosIps.get(chave) ?? null;
    const temMicrodadosIps2026 = ehJoinville || chaveMicrodadosIps2026 !== null;
    const temIdgm2024 = idgm2024DaCidade(nome, uf) !== null;
    const infoIbge = mapaIbge.get(chave);

    const coberturaIndices: string[] = [];
    if (ips2026) coberturaIndices.push('IPS 2026');
    if (csc2026) coberturaIndices.push('CSC 2026');
    if (temIdgm2024) coberturaIndices.push('IDGM 2024');
    if (ehJoinville) coberturaIndices.push('IEGM TCE-SC');

    return {
      chave,
      nome,
      uf,
      regiao: UF_PARA_REGIAO[uf] ?? 'Brasil',
      codigoIbge: infoIbge?.codigoIbge ?? (ehJoinville ? '4209102' : null),
      populacao: ips2026?.populacao ?? infoIbge?.populacao ?? null,
      ehJoinville,
      ehAtalhoRapido: atalhosSet.has(chave),
      ips2026,
      chaveMicrodadosIps2026,
      temMicrodadosIps2026,
      csc2026,
      temIdgm2024,
      coberturaIndices,
    };
  });

  // Ordenar: Joinville primeiro, depois atalhos rápidos na ordem oficial, depois cidades com IPS+CSC, depois alfabético
  const ordemAtalho = new Map<string, number>(
    CHAVES_ATALHO_RAPIDO.map((chave, idx) => [chave, idx])
  );

  return lista.sort((a, b) => {
    const idxA = ordemAtalho.get(a.chave);
    const idxB = ordemAtalho.get(b.chave);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;

    const scoreCobA = (a.ips2026 ? 2 : 0) + (a.csc2026 ? 2 : 0) + (a.temMicrodadosIps2026 ? 1 : 0);
    const scoreCobB = (b.ips2026 ? 2 : 0) + (b.csc2026 ? 2 : 0) + (b.temMicrodadosIps2026 ? 1 : 0);
    if (scoreCobA !== scoreCobB) return scoreCobB - scoreCobA;

    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

export const CIDADES_OFICIAIS_CATALOGO: CidadeReferencia[] = construirCatalogoCidades();

export const CIDADES_MAPA: Record<string, CidadeReferencia> = Object.fromEntries(
  CIDADES_OFICIAIS_CATALOGO.map((c) => [c.chave, c])
);

export const JOINVILLE_PADRAO: CidadeReferencia =
  CIDADES_MAPA[CHAVE_JOINVILLE] ?? CIDADES_OFICIAIS_CATALOGO[0];

export const CIDADES_ATALHO_RAPIDO: CidadeReferencia[] = CHAVES_ATALHO_RAPIDO.map(
  (chave) => CIDADES_MAPA[chave]
).filter((c): c is CidadeReferencia => Boolean(c));

export function getCidadePorChave(chave: string): CidadeReferencia {
  return CIDADES_MAPA[chave] ?? JOINVILLE_PADRAO;
}

export function getMicrodadosIps2026Cidade(
  cidade: CidadeReferencia
): Record<string, number | null> | null {
  if (!cidade.chaveMicrodadosIps2026) return null;
  const pares2026 = snapshot.ips.indicadores_pares_por_ano['2026'] ?? {};
  return pares2026[cidade.chaveMicrodadosIps2026] ?? null;
}

export function getTribunalIegmUf(uf: string): {
  exercicio: number;
  tribunal: string;
  qtdMunicipios: number;
  iegmNota: number;
  iegmFaixa: string;
  posicaoNacional: number;
} | null {
  const iegmRaw = (
    planilhasSnapshotRaw as unknown as {
      iegm: {
        exercicios: Record<
          string,
          {
            exercicio: number;
            tribunais: Array<{
              uf: string;
              tribunal: string;
              exercicio: number;
              qtd_municipios: number;
              iegm_nota: number;
              iegm_faixa: string;
              posicao_nacional: number;
            }>;
          }
        >;
      };
    }
  ).iegm;

  for (const ano of ['2024', '2025', '2023']) {
    const ex = iegmRaw?.exercicios?.[ano];
    const match = ex?.tribunais?.find((t) => t.uf.toUpperCase() === uf.toUpperCase());
    if (match) {
      return {
        exercicio: match.exercicio,
        tribunal: match.tribunal,
        qtdMunicipios: match.qtd_municipios,
        iegmNota: match.iegm_nota,
        iegmFaixa: match.iegm_faixa,
        posicaoNacional: match.posicao_nacional,
      };
    }
  }
  return null;
}
