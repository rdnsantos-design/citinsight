import planilhasSnapshot from '../data/planilhasIndicesSnapshot.json';
import { CSC_JOINVILLE_RESUMO } from '../data/cscRankingData';

export type TipoIndiceCsv =
  | 'IPS_BRASIL'
  | 'RANKING_CSC'
  | 'IEGM_MUNICIPAL'
  | 'IEGM_UF_TRIBUNAL'
  | 'GENERICO_MUNICIPAL';

export interface ValidationItem {
  status: 'ok' | 'warning' | 'error';
  titulo: string;
  detalhe: string;
}

export interface ComparacaoMetricRow {
  campo: string;
  label: string;
  valorUpload: number | null;
  valorBase: number | null;
  delta: number | null;
  unidade: string;
  melhorSeMenor?: boolean;
}

export interface MunicipioCsvRow {
  chave: string;
  municipio: string;
  uf: string;
  ibge: string | null;
  notaPrincipal: number | null;
  posicaoRanking: number | null;
  metricas: Record<string, number | null>;
  raw: Record<string, string>;
}

export interface DuplicataDetectada {
  arquivoConsolidado: string;
  categoria: string;
  exercicio: string;
}

export interface CsvImportAnalysis {
  filename: string;
  tamanhoBytes: number;
  encoding: 'UTF-8' | 'ISO-8859-1';
  delimitador: ';' | ',' | '\t';
  sha256Curto: string;
  duplicataBase: DuplicataDetectada | null;
  tipoDetectado: TipoIndiceCsv;
  tipoLabel: string;
  totalLinhas: number;
  totalColunas: number;
  cabecalhos: string[];
  validacoes: ValidationItem[];
  joinvilleEncontrado: boolean;
  joinvilleRow: MunicipioCsvRow | null;
  notaPrincipalLabel: string;
  baseReferenciaLabel: string;
  baseJoinvilleNota: number | null;
  baseJoinvillePosicaoBr: number | null;
  baseJoinvillePosicaoSc: number | null;
  uploadJoinvillePosicaoBr: number | null;
  uploadJoinvillePosicaoSc: number | null;
  totalMunicipiosScUpload: number;
  comparacoes: ComparacaoMetricRow[];
  municipiosLista: MunicipioCsvRow[];
}

interface SnapshotIpsResumo {
  ano: number;
  joinville: {
    nota_ips: number;
    ranking_brasil: number;
    ranking_sc: number;
    dimensoes: {
      necessidades_humanas_basicas: number;
      fundamentos_bem_estar: number;
      oportunidades: number;
    };
    componentes: Record<string, number>;
  };
  indicadores: Array<{
    codigo: string;
    nome: string;
    valor_joinville: number | null;
    unidade: string;
  }>;
}

interface SnapshotShape {
  auditoria_arquivos: Array<{
    arquivo: string;
    categoria: string;
    exercicio?: number | string;
    sha256_curto: string;
    duplicata_exata?: boolean;
  }>;
  ips: {
    resumos_por_ano: Record<string, SnapshotIpsResumo>;
  };
  iegm: {
    resumo_sc_por_exercicio: Record<
      string,
      {
        nota_media_sc: number | null;
        faixa_predominante: string | null;
      }
    >;
    sc_dimensoes_2023_2024: Array<{
      codigo: string;
      nome: string;
      nota_2024: number | null;
      faixa_2024: string | null;
    }>;
  };
}

const SNAPSHOT = planilhasSnapshot as unknown as SnapshotShape;

function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseNumeroBr(valor: string | undefined | null): number | null {
  if (!valor) return null;
  const limpo = valor
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/R\$/gi, '')
    .replace(/%/g, '')
    .replace(/\s+/g, '');
  if (!limpo || limpo === '-' || limpo === '—' || /^n\.?[ad]\.?$/i.test(limpo) || limpo === '#N/A') {
    return null;
  }

  let normalizado = limpo;
  const temVirgula = normalizado.includes(',');
  const temPonto = normalizado.includes('.');
  if (temVirgula && temPonto) {
    if (normalizado.lastIndexOf(',') > normalizado.lastIndexOf('.')) {
      normalizado = normalizado.replace(/\./g, '').replace(',', '.');
    } else {
      normalizado = normalizado.replace(/,/g, '');
    }
  } else if (temVirgula) {
    normalizado = normalizado.replace(',', '.');
  }

  const num = Number(normalizado);
  return Number.isFinite(num) ? num : null;
}

function detectarDelimitador(amostra: string): ';' | ',' | '\t' {
  const primeirasLinhas = amostra
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 8);

  const candidatos: Array<';' | ',' | '\t'> = [';', ',', '\t'];
  let melhor: ';' | ',' | '\t' = ';';
  let melhorScore = -1;

  for (const delim of candidatos) {
    const contagens = primeirasLinhas.map((linha) => {
      let emAspas = false;
      let count = 0;
      for (let i = 0; i < linha.length; i += 1) {
        const ch = linha[i];
        if (ch === '"') {
          emAspas = !emAspas;
        } else if (ch === delim && !emAspas) {
          count += 1;
        }
      }
      return count;
    });

    if (contagens.length === 0 || contagens[0] === 0) continue;
    const consistentes = contagens.filter((c) => c === contagens[0]).length;
    const score = contagens[0] * 10 + consistentes * 5;
    if (score > melhorScore) {
      melhorScore = score;
      melhor = delim;
    }
  }

  return melhor;
}

function parseCsvRfc4180(texto: string, delimitador: ';' | ',' | '\t'): string[][] {
  const limpo = texto.replace(/^\uFEFF/, '');
  const linhas: string[][] = [];
  let linhaAtual: string[] = [];
  let campoAtual = '';
  let emAspas = false;

  for (let i = 0; i < limpo.length; i += 1) {
    const ch = limpo[i];
    const proximo = limpo[i + 1];

    if (emAspas) {
      if (ch === '"' && proximo === '"') {
        campoAtual += '"';
        i += 1;
      } else if (ch === '"') {
        emAspas = false;
      } else {
        campoAtual += ch;
      }
    } else if (ch === '"') {
      emAspas = true;
    } else if (ch === delimitador) {
      linhaAtual.push(campoAtual.trim());
      campoAtual = '';
    } else if (ch === '\r' && proximo === '\n') {
      linhaAtual.push(campoAtual.trim());
      if (linhaAtual.some((c) => c.length > 0)) {
        linhas.push(linhaAtual);
      }
      linhaAtual = [];
      campoAtual = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      linhaAtual.push(campoAtual.trim());
      if (linhaAtual.some((c) => c.length > 0)) {
        linhas.push(linhaAtual);
      }
      linhaAtual = [];
      campoAtual = '';
    } else {
      campoAtual += ch;
    }
  }

  if (campoAtual.length > 0 || linhaAtual.length > 0) {
    linhaAtual.push(campoAtual.trim());
    if (linhaAtual.some((c) => c.length > 0)) {
      linhas.push(linhaAtual);
    }
  }

  return linhas;
}

async function calcularSha256Curto(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hex = Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex.slice(0, 16);
    } catch {
      // Fallback determinístico em contextos sem WebCrypto
    }
  }

  const bytes = new Uint8Array(buffer);
  let h1 = 0xdeadbeef ^ bytes.length;
  let h2 = 0x41c6ce57 ^ bytes.length;
  for (let i = 0; i < bytes.length; i += 1) {
    h1 = Math.imul(h1 ^ bytes[i], 2654435761);
    h2 = Math.imul(h2 ^ bytes[i], 1597334677);
  }
  const part1 = ((h1 >>> 0) ^ (h2 >>> 13)).toString(16).padStart(8, '0');
  const part2 = ((h2 >>> 0) ^ (h1 >>> 15)).toString(16).padStart(8, '0');
  return `${part1}${part2}`.slice(0, 16);
}

function buscarColuna(cabecalhos: string[], padroes: string[]): string | null {
  const normalizados = cabecalhos.map((h) => ({ original: h, norm: normalizarTexto(h) }));
  for (const padrao of padroes) {
    const exact = normalizados.find((h) => h.norm === padrao);
    if (exact) return exact.original;
  }
  for (const padrao of padroes) {
    const partial = normalizados.find((h) => h.norm.includes(padrao));
    if (partial) return partial.original;
  }
  return null;
}

function detectarTipoIndice(cabecalhos: string[]): { tipo: TipoIndiceCsv; label: string } {
  const joined = cabecalhos.map((c) => normalizarTexto(c)).join(' | ');

  if (
    joined.includes('indice de progresso social') ||
    joined.includes('necessidades humanas basicas') ||
    joined.includes('fundamentos do bem estar') ||
    /\bips\b/.test(joined)
  ) {
    return { tipo: 'IPS_BRASIL', label: 'IPS Brasil (Municipal)' };
  }

  if (
    joined.includes('i educ') ||
    joined.includes('i saude') ||
    joined.includes('i fiscal') ||
    joined.includes('iegm')
  ) {
    if (joined.includes('tribunal') || joined.includes('tce') || !joined.includes('municipio')) {
      return { tipo: 'IEGM_UF_TRIBUNAL', label: 'IEGM Brasil (Agregado UF / TCE)' };
    }
    return { tipo: 'IEGM_MUNICIPAL', label: 'IEGM Municipal (TCE-SC / IRB)' };
  }

  if (
    joined.includes('csc') ||
    joined.includes('smart cities') ||
    joined.includes('eixo') ||
    (joined.includes('posicao') && (joined.includes('cidade') || joined.includes('municipio')))
  ) {
    return { tipo: 'RANKING_CSC', label: 'Ranking Connected Smart Cities (CSC)' };
  }

  return { tipo: 'GENERICO_MUNICIPAL', label: 'Planilha Municipal Genérica' };
}

function ehLinhaJoinville(municipio: string, uf: string, ibge: string | null): boolean {
  if (ibge) {
    const digitos = ibge.replace(/\D/g, '');
    if (digitos === '4209102' || digitos === '420910') return true;
  }
  const munNorm = normalizarTexto(municipio);
  const ufNorm = normalizarTexto(uf);
  if (munNorm === 'joinville') {
    return !ufNorm || ufNorm === 'sc' || ufNorm === 'santa catarina';
  }
  return false;
}

function ehLinhaSc(municipio: string, uf: string, tribunal: string): boolean {
  const ufNorm = normalizarTexto(uf);
  const munNorm = normalizarTexto(municipio);
  const tribNorm = normalizarTexto(tribunal);
  return (
    ufNorm === 'sc' ||
    ufNorm === 'santa catarina' ||
    munNorm === 'santa catarina' ||
    tribNorm.includes('tcesc') ||
    tribNorm.includes('tce sc')
  );
}

function executarAnalise(
  texto: string,
  filename: string,
  tamanhoBytes: number,
  encoding: 'UTF-8' | 'ISO-8859-1',
  sha256Curto: string,
): CsvImportAnalysis {
  const delimitador = detectarDelimitador(texto);
  const matriz = parseCsvRfc4180(texto, delimitador);

  const validacoes: ValidationItem[] = [];
  if (matriz.length < 2) {
    return {
      filename,
      tamanhoBytes,
      encoding,
      delimitador,
      sha256Curto,
      duplicataBase: null,
      tipoDetectado: 'GENERICO_MUNICIPAL',
      tipoLabel: 'Arquivo inválido ou vazio',
      totalLinhas: 0,
      totalColunas: matriz[0]?.length ?? 0,
      cabecalhos: matriz[0] ?? [],
      validacoes: [
        {
          status: 'error',
          titulo: 'CSV sem linhas de dados',
          detalhe: 'O arquivo precisa conter cabeçalho na primeira linha e ao menos um registro.',
        },
      ],
      joinvilleEncontrado: false,
      joinvilleRow: null,
      notaPrincipalLabel: 'Nota',
      baseReferenciaLabel: 'Base consolidada',
      baseJoinvilleNota: null,
      baseJoinvillePosicaoBr: null,
      baseJoinvillePosicaoSc: null,
      uploadJoinvillePosicaoBr: null,
      uploadJoinvillePosicaoSc: null,
      totalMunicipiosScUpload: 0,
      comparacoes: [],
      municipiosLista: [],
    };
  }

  const cabecalhos = matriz[0];
  const registrosBrutos = matriz.slice(1);
  const { tipo, label: tipoLabel } = detectarTipoIndice(cabecalhos);

  const duplicataMatch = SNAPSHOT.auditoria_arquivos.find(
    (item) => item.sha256_curto.toLowerCase() === sha256Curto.toLowerCase(),
  );
  const duplicataBase: DuplicataDetectada | null = duplicataMatch
    ? {
        arquivoConsolidado: duplicataMatch.arquivo,
        categoria: duplicataMatch.categoria,
        exercicio: String(duplicataMatch.exercicio ?? '—'),
      }
    : null;

  validacoes.push({
    status: 'ok',
    titulo: `Esquema identificado: ${tipoLabel}`,
    detalhe: `${registrosBrutos.length.toLocaleString('pt-BR')} linhas × ${cabecalhos.length} colunas · delimitador "${delimitador === '\t' ? 'TAB' : delimitador}" · ${encoding}.`,
  });

  if (duplicataBase) {
    validacoes.push({
      status: 'warning',
      titulo: 'Arquivo já incorporado à base oficial',
      detalhe: `SHA-256 ${sha256Curto} coincide exatamente com "${duplicataBase.arquivoConsolidado}" (${duplicataBase.categoria} ${duplicataBase.exercicio}).`,
    });
  } else {
    validacoes.push({
      status: 'ok',
      titulo: 'Arquivo inédito (sem duplicidade de hash)',
      detalhe: `Impressão digital SHA-256 ${sha256Curto} não consta nas planilhas previamente auditadas.`,
    });
  }

  const colIbge = buscarColuna(cabecalhos, [
    'codigo ibge',
    'cod ibge',
    'ibge',
    'cd mun',
    'codigo do municipio',
  ]);
  const colMunicipio = buscarColuna(cabecalhos, [
    'municipio',
    'cidade',
    'nome municipio',
    'entidade',
    'localidade',
  ]);
  const colUf = buscarColuna(cabecalhos, ['uf', 'estado', 'sigla uf']);
  const colTribunal = buscarColuna(cabecalhos, ['tribunal', 'tce', 'orgao']);
  const colPosicao = buscarColuna(cabecalhos, [
    'posicao',
    'ranking',
    'rank',
    'colocacao',
    'pos',
  ]);

  let colNotaPrincipal: string | null = null;
  let notaPrincipalLabel = 'Nota Geral';

  if (tipo === 'IPS_BRASIL') {
    colNotaPrincipal = buscarColuna(cabecalhos, [
      'indice de progresso social',
      'ips brasil',
      'nota ips',
      'ips',
    ]);
    notaPrincipalLabel = 'Nota IPS (0–100)';
  } else if (tipo === 'RANKING_CSC') {
    colNotaPrincipal = buscarColuna(cabecalhos, [
      'nota csc',
      'nota geral',
      'nota media final',
      'nota',
      'pontuacao',
    ]);
    notaPrincipalLabel = 'Nota CSC';
  } else if (tipo === 'IEGM_MUNICIPAL' || tipo === 'IEGM_UF_TRIBUNAL') {
    colNotaPrincipal = buscarColuna(cabecalhos, [
      'nota iegm',
      'iegm geral',
      'nota media',
      'iegm',
      'nota',
    ]);
    notaPrincipalLabel = 'Nota IEGM (0–1)';
  } else {
    colNotaPrincipal = buscarColuna(cabecalhos, ['nota', 'indice', 'score', 'pontuacao', 'valor']);
  }

  const colunasIgnoradasMetricas = new Set(
    [colIbge, colMunicipio, colUf, colTribunal, colPosicao].filter(Boolean) as string[],
  );

  const municipiosLista: MunicipioCsvRow[] = [];
  for (let idx = 0; idx < registrosBrutos.length; idx += 1) {
    const rowArr = registrosBrutos[idx];
    const raw: Record<string, string> = {};
    cabecalhos.forEach((col, cIdx) => {
      raw[col] = (rowArr[cIdx] ?? '').trim();
    });

    const municipio = (colMunicipio ? raw[colMunicipio] : '') || (colTribunal ? raw[colTribunal] : '') || `Linha ${idx + 1}`;
    const uf = colUf ? raw[colUf].toUpperCase() : '';
    const ibge = colIbge ? raw[colIbge].replace(/\D/g, '') || null : null;
    const notaPrincipal = colNotaPrincipal ? parseNumeroBr(raw[colNotaPrincipal]) : null;
    const posicaoRanking = colPosicao ? parseNumeroBr(raw[colPosicao]) : null;

    const metricas: Record<string, number | null> = {};
    for (const col of cabecalhos) {
      if (colunasIgnoradasMetricas.has(col)) continue;
      metricas[col] = parseNumeroBr(raw[col]);
    }

    municipiosLista.push({
      chave: `${ibge ?? normalizarTexto(municipio)}_${uf || idx}`,
      municipio,
      uf,
      ibge,
      notaPrincipal,
      posicaoRanking,
      metricas,
      raw,
    });
  }

  let joinvilleRow =
    municipiosLista.find((m) => ehLinhaJoinville(m.municipio, m.uf, m.ibge)) ?? null;

  if (!joinvilleRow && tipo === 'IEGM_UF_TRIBUNAL') {
    joinvilleRow =
      municipiosLista.find((m) =>
        ehLinhaSc(m.municipio, m.uf, colTribunal ? m.raw[colTribunal] : ''),
      ) ?? null;
  }

  if (joinvilleRow) {
    validacoes.push({
      status: 'ok',
      titulo:
        tipo === 'IEGM_UF_TRIBUNAL'
          ? 'Recorte SC / TCE-SC localizado no CSV'
          : 'Joinville (IBGE 4209102 / SC) localizada no CSV',
      detalhe:
        joinvilleRow.notaPrincipal !== null
          ? `${joinvilleRow.municipio}${joinvilleRow.uf ? ` (${joinvilleRow.uf})` : ''}: ${joinvilleRow.notaPrincipal.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}.`
          : `${joinvilleRow.municipio}${joinvilleRow.uf ? ` (${joinvilleRow.uf})` : ''} encontrada na posição ${joinvilleRow.posicaoRanking ?? '—'}.`,
    });
  } else {
    validacoes.push({
      status: 'warning',
      titulo: 'Joinville (4209102) não encontrada na planilha',
      detalhe:
        'Verifique se a coluna de código IBGE contém 4209102 ou se o nome "Joinville" com UF "SC" consta no arquivo.',
    });
  }

  // Cálculo de posição no upload (Brasil e SC)
  let uploadJoinvillePosicaoBr: number | null = null;
  let uploadJoinvillePosicaoSc: number | null = null;
  const linhasSc = municipiosLista.filter(
    (m) => normalizarTexto(m.uf) === 'sc' || normalizarTexto(m.uf) === 'santa catarina',
  );

  if (joinvilleRow) {
    if (joinvilleRow.posicaoRanking !== null && joinvilleRow.posicaoRanking > 0) {
      uploadJoinvillePosicaoBr = Math.round(joinvilleRow.posicaoRanking);
      const scOrdenadas = [...linhasSc]
        .filter((m) => m.posicaoRanking !== null)
        .sort((a, b) => (a.posicaoRanking ?? 999999) - (b.posicaoRanking ?? 999999));
      const idxSc = scOrdenadas.findIndex((m) => m.chave === joinvilleRow?.chave);
      if (idxSc >= 0) uploadJoinvillePosicaoSc = idxSc + 1;
    } else if (joinvilleRow.notaPrincipal !== null) {
      const ordenadas = [...municipiosLista]
        .filter((m) => m.notaPrincipal !== null)
        .sort((a, b) => (b.notaPrincipal ?? -Infinity) - (a.notaPrincipal ?? -Infinity));
      const idxBr = ordenadas.findIndex((m) => m.chave === joinvilleRow?.chave);
      if (idxBr >= 0) uploadJoinvillePosicaoBr = idxBr + 1;

      const scOrdenadas = [...linhasSc]
        .filter((m) => m.notaPrincipal !== null)
        .sort((a, b) => (b.notaPrincipal ?? -Infinity) - (a.notaPrincipal ?? -Infinity));
      const idxSc = scOrdenadas.findIndex((m) => m.chave === joinvilleRow?.chave);
      if (idxSc >= 0) uploadJoinvillePosicaoSc = idxSc + 1;
    }
  }

  // Comparativo imediato contra base consolidada
  let baseReferenciaLabel = 'Base consolidada CitInsight';
  let baseJoinvilleNota: number | null = null;
  let baseJoinvillePosicaoBr: number | null = null;
  let baseJoinvillePosicaoSc: number | null = null;
  const comparacoes: ComparacaoMetricRow[] = [];

  if (tipo === 'IPS_BRASIL') {
    const ips2026 = SNAPSHOT.ips.resumos_por_ano['2026'];
    baseReferenciaLabel = 'IPS Brasil 2026 (Oficial)';
    baseJoinvilleNota = ips2026.joinville.nota_ips;
    baseJoinvillePosicaoBr = ips2026.joinville.ranking_brasil;
    baseJoinvillePosicaoSc = ips2026.joinville.ranking_sc;

    if (joinvilleRow) {
      const adicionarComp = (
        label: string,
        padroes: string[],
        valorBase: number | null,
        unidade = 'pts',
      ) => {
        const col = buscarColuna(cabecalhos, padroes);
        if (!col) return;
        const val = joinvilleRow?.metricas[col] ?? null;
        if (val === null && valorBase === null) return;
        comparacoes.push({
          campo: col,
          label,
          valorUpload: val,
          valorBase,
          delta: val !== null && valorBase !== null ? Number((val - valorBase).toFixed(2)) : null,
          unidade,
        });
      };

      adicionarComp(
        'IPS Geral (0–100)',
        ['indice de progresso social', 'ips brasil', 'nota ips', 'ips'],
        ips2026.joinville.nota_ips,
      );
      adicionarComp(
        'Dimensão: Necessidades Humanas Básicas',
        ['necessidades humanas basicas', 'nhb'],
        ips2026.joinville.dimensoes.necessidades_humanas_basicas,
      );
      adicionarComp(
        'Dimensão: Fundamentos do Bem-Estar',
        ['fundamentos do bem estar', 'fbe'],
        ips2026.joinville.dimensoes.fundamentos_bem_estar,
      );
      adicionarComp(
        'Dimensão: Oportunidades',
        ['oportunidades', 'opo'],
        ips2026.joinville.dimensoes.oportunidades,
      );

      // Também pareia automaticamente quaisquer indicadores do catálogo IPS presentes no CSV
      for (const ind of ips2026.indicadores) {
        const normNome = normalizarTexto(ind.nome);
        const colMatch = cabecalhos.find((c) => {
          const nc = normalizarTexto(c);
          return nc === normNome || nc === normalizarTexto(ind.codigo) || (normNome.length > 10 && nc.includes(normNome.slice(0, 18)));
        });
        if (colMatch && !comparacoes.some((c) => c.campo === colMatch)) {
          const val = joinvilleRow.metricas[colMatch] ?? null;
          comparacoes.push({
            campo: colMatch,
            label: ind.nome,
            valorUpload: val,
            valorBase: ind.valor_joinville,
            delta:
              val !== null && ind.valor_joinville !== null
                ? Number((val - ind.valor_joinville).toFixed(2))
                : null,
            unidade: ind.unidade,
          });
        }
      }
    }
  } else if (tipo === 'RANKING_CSC') {
    baseReferenciaLabel = 'Ranking CSC 2026 (Oficial) / 2024';
    baseJoinvilleNota = CSC_JOINVILLE_RESUMO.nota2024;
    baseJoinvillePosicaoBr = CSC_JOINVILLE_RESUMO.posicao2026;
    baseJoinvillePosicaoSc = CSC_JOINVILLE_RESUMO.posicaoSc2026;

    if (joinvilleRow) {
      if (uploadJoinvillePosicaoBr !== null) {
        comparacoes.push({
          campo: colPosicao ?? 'posicao',
          label: 'Posição Nacional (CSC Geral)',
          valorUpload: uploadJoinvillePosicaoBr,
          valorBase: CSC_JOINVILLE_RESUMO.posicao2026,
          delta: CSC_JOINVILLE_RESUMO.posicao2026 - uploadJoinvillePosicaoBr,
          unidade: 'pos.',
          melhorSeMenor: true,
        });
      }
      if (joinvilleRow.notaPrincipal !== null) {
        comparacoes.push({
          campo: colNotaPrincipal ?? 'nota',
          label: 'Nota CSC (referência base: CSC 2024 = 32,342; 2026 não publicada no PDF)',
          valorUpload: joinvilleRow.notaPrincipal,
          valorBase: CSC_JOINVILLE_RESUMO.nota2024,
          delta: Number((joinvilleRow.notaPrincipal - CSC_JOINVILLE_RESUMO.nota2024).toFixed(3)),
          unidade: 'pts',
        });
      }
    }
  } else if (tipo === 'IEGM_MUNICIPAL' || tipo === 'IEGM_UF_TRIBUNAL') {
    const sc2024 = SNAPSHOT.iegm.resumo_sc_por_exercicio['2024'];
    baseReferenciaLabel = 'IEGM TCE-SC 2024 (Média SC)';
    baseJoinvilleNota = sc2024?.nota_media_sc ?? 0.47;

    if (joinvilleRow) {
      if (joinvilleRow.notaPrincipal !== null) {
        comparacoes.push({
          campo: colNotaPrincipal ?? 'iegm',
          label: 'IEGM Geral (vs Média SC/TCE-SC 2024)',
          valorUpload: joinvilleRow.notaPrincipal,
          valorBase: baseJoinvilleNota,
          delta: Number((joinvilleRow.notaPrincipal - baseJoinvilleNota).toFixed(3)),
          unidade: '0–1',
        });
      }
      for (const dim of SNAPSHOT.iegm.sc_dimensoes_2023_2024) {
        const colMatch = buscarColuna(cabecalhos, [
          normalizarTexto(dim.codigo),
          normalizarTexto(dim.nome),
        ]);
        if (colMatch) {
          const val = joinvilleRow.metricas[colMatch] ?? null;
          comparacoes.push({
            campo: colMatch,
            label: `${dim.codigo} (${dim.nome})`,
            valorUpload: val,
            valorBase: dim.nota_2024,
            delta:
              val !== null && dim.nota_2024 !== null
                ? Number((val - dim.nota_2024).toFixed(3))
                : null,
            unidade: '0–1',
          });
        }
      }
    }
  }

  // Adiciona demais colunas numéricas do CSV que ainda não entraram na tabela
  if (joinvilleRow) {
    for (const col of cabecalhos) {
      if (colunasIgnoradasMetricas.has(col)) continue;
      if (comparacoes.some((c) => c.campo === col)) continue;
      const val = joinvilleRow.metricas[col];
      if (val !== null) {
        comparacoes.push({
          campo: col,
          label: col,
          valorUpload: val,
          valorBase: null,
          delta: null,
          unidade: '—',
        });
      }
    }
  }

  return {
    filename,
    tamanhoBytes,
    encoding,
    delimitador,
    sha256Curto,
    duplicataBase,
    tipoDetectado: tipo,
    tipoLabel,
    totalLinhas: registrosBrutos.length,
    totalColunas: cabecalhos.length,
    cabecalhos,
    validacoes,
    joinvilleEncontrado: Boolean(joinvilleRow),
    joinvilleRow,
    notaPrincipalLabel,
    baseReferenciaLabel,
    baseJoinvilleNota,
    baseJoinvillePosicaoBr,
    baseJoinvillePosicaoSc,
    uploadJoinvillePosicaoBr,
    uploadJoinvillePosicaoSc,
    totalMunicipiosScUpload: linhasSc.length,
    comparacoes,
    municipiosLista,
  };
}

export async function lerArquivoCsvComFallback(file: File): Promise<CsvImportAnalysis> {
  const buffer = await file.arrayBuffer();
  const sha256Curto = await calcularSha256Curto(buffer);

  let encoding: 'UTF-8' | 'ISO-8859-1' = 'UTF-8';
  let texto = '';
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    encoding = 'ISO-8859-1';
    texto = new TextDecoder('iso-8859-1').decode(buffer);
  }

  return executarAnalise(texto, file.name, file.size, encoding, sha256Curto);
}

export async function analisarTextoCsv(
  texto: string,
  filename: string,
): Promise<CsvImportAnalysis> {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(texto);
  const sha256Curto = await calcularSha256Curto(bytes.buffer);
  return executarAnalise(texto, filename, bytes.byteLength, 'UTF-8', sha256Curto);
}

export function gerarTemplateCsv(tipo: 'ips' | 'csc' | 'iegm'): {
  filename: string;
  content: string;
} {
  if (tipo === 'ips') {
    return {
      filename: 'modelo_ips_brasil_citinsight.csv',
      content: [
        'Codigo IBGE;Municipio;UF;Indice de Progresso Social;Necessidades Humanas Basicas;Fundamentos do Bem-Estar;Oportunidades',
        '4209102;Joinville;SC;70,45;79,10;71,80;60,45',
        '4205407;Florianopolis;SC;71,20;79,50;71,60;62,50',
        '4106902;Curitiba;PR;70,95;80,10;71,25;61,50',
        '4202404;Blumenau;SC;69,80;78,90;70,40;60,10',
        '4208203;Itajai;SC;68,90;78,10;69,80;58,80',
      ].join('\n'),
    };
  }

  if (tipo === 'csc') {
    return {
      filename: 'modelo_ranking_csc_citinsight.csv',
      content: [
        'Posicao;Codigo IBGE;Cidade;UF;Nota CSC;Economia e Financas;Educacao;Residuos Esgoto e Agua;Saude',
        '1;3205309;Vitoria;ES;63,40;68,10;64,50;66,20;71,00',
        '4;4106902;Curitiba;PR;61,80;65,20;63,40;74,10;65,80',
        '5;4205407;Florianopolis;SC;61,25;66,40;62,10;60,50;68,90',
        '24;4209102;Joinville;SC;55,60;64,30;61,80;54,20;59,70',
        '18;4202404;Blumenau;SC;56,90;63,10;62,50;56,80;61,20',
      ].join('\n'),
    };
  }

  return {
    filename: 'modelo_iegm_municipal_tcesc_citinsight.csv',
    content: [
      'Codigo IBGE;Municipio;UF;Nota IEGM;i-Educ;i-Saude;i-Plan;i-Fiscal;i-Amb;i-Cidade;i-GovTI',
      '4209102;Joinville;SC;0,68;0,72;0,70;0,64;0,78;0,61;0,65;0,66',
      '4205407;Florianopolis;SC;0,64;0,66;0,68;0,60;0,72;0,58;0,62;0,63',
      '4202404;Blumenau;SC;0,65;0,69;0,67;0,62;0,74;0,59;0,64;0,60',
      '4208906;Jaragua do Sul;SC;0,70;0,74;0,71;0,66;0,80;0,63;0,67;0,69',
    ].join('\n'),
  };
}
