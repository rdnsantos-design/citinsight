import type { IpaItem, PastaConsultorData } from '../../types/pastaConsultor';
import { samaConsultorData } from './samaConsultorData';
import { sedConsultorData } from './sedConsultorData';
import { seinfraConsultorData } from './seinfraConsultorData';
import { sesConsultorData } from './sesConsultorData';
import { sitecConsultorData } from './sitecConsultorData';

export const CONSULTORES_POR_PASTA: Record<string, PastaConsultorData> = {
  SAMA: samaConsultorData,
  SES: sesConsultorData,
  SED: sedConsultorData,
  SEINFRA: seinfraConsultorData,
  SITEC: sitecConsultorData,
};

export const PASTAS_COM_CONSULTOR = Object.keys(CONSULTORES_POR_PASTA);

function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const REGRAS_CORRESPONDENCIA_IPA: Record<string, Record<string, string[]>> = {
  SAMA: {
    'sama-residuos-solidos': ['coleta', 'residuo', 'residuos', 'saneamento'],
    'sama-reciclagem-organicos': ['recicla', 'plastico', 'organico', 'compostagem'],
    'sama-areas-verdes': [
      'areas verdes',
      'arboriz',
      'meio ambiente',
      'parques',
      'vegetacao',
      'protecao natural',
      'agricultura urbana',
      'verde e azul',
    ],
    'sama-emissoes-gee': ['emiss', 'co2', 'efeito estufa', 'gee', 'clima', 'vulnerabilidade climatica'],
    'sama-licenciamento-ambiental': ['licenciamento', 'maquina publica'],
    'sama-iamb-conformidade': ['i-amb', 'iegm'],
  },
  SES: {
    'ses-acesso-saude-aps': [
      'acesso a saude',
      'atencao basica',
      'atencao primaria',
      'csap',
      'leitos',
      'medicos',
      'enfermagem',
      'nutricao e cuidados medicos',
    ],
    'ses-vacinacao-imunizacao': ['vacin', 'imuniz', 'poliomielite'],
    'ses-qualidade-saude': [
      'qualidade da saude',
      'dgm 2024',
      'area saude',
      'saude e bem-estar',
      'expectativa de vida',
    ],
    'ses-prontuario-eletronico': ['prontuario'],
    'ses-mortalidade-dcnt': ['dcnt', 'doencas cronicas', 'cronicas nao transmissiveis'],
    'ses-mortalidade-infantil-prenatal': ['mortalidade infantil', 'criancas 5 anos', 'pre-natal'],
    'ses-isaude-iegm': ['i-saude', 'iegm'],
  },
  SED: {
    'sed-acesso-educacao-creche': [
      'acesso a educacao',
      'creche',
      'educacao infantil',
      'vagas licenciadas',
      'matriculada em escolas',
    ],
    'sed-capital-humano-em': [
      'capital humano',
      'ensino medio',
      'ensino superior',
      'abandono no ensino medio',
      'evasao no ensino medio',
      'distorcao idade-serie',
      'reprovacao escolar',
    ],
    'sed-ideb-qualidade': [
      'qualidade da educacao',
      'ideb',
      'area educacao',
      'conhecimento basico',
      'enem',
      'alunos por turma',
      'estudante professor',
      'abandono no ensino fundamental',
    ],
    'sed-conectividade-escolas': ['internet banda larga', 'dispositivos digitais'],
    'sed-pre-escola-4-5': ['pre-escola'],
    'sed-ieduc-iegm': ['i-educ', 'iegm'],
  },
  SEINFRA: {
    'seinfra-iluminacao-publica': ['iluminacao', 'lampada', 'led', 'energia'],
    'seinfra-asfalto-pavimentacao': ['asfalto', 'paviment', 'infraestrutura', 'vias', 'calcada'],
    'seinfra-drenagem-boca-lobo': ['drenagem', 'boca de lobo', 'erosao', 'alagamento', 'macrodrenagem'],
    'seinfra-patrolamento-saibramento': ['patrolamento', 'saibramento', 'zeladoria'],
  },
  SITEC: {
    'sitec-telecomunicacoes-conectividade': [
      'telecomunicacoes',
      'banda larga',
      '5g',
      '4g',
      'fibra',
      'conectividade',
      'internet',
      'anatel',
      'scm',
      'smp',
    ],
    'sitec-servicos-publicos-digitais': [
      'servicos publicos digitais',
      'governo digital',
      'protocolo',
      'digitaliz',
      'transformacao digital',
      'dados abertos',
      'cidades inteligentes',
    ],
    'sitec-governanca-ti-igovti': ['i-govti', 'governanca de ti', 'iegm', 'seguranca da informacao'],
  },
};

/**
 * Busca o enquadramento IPA calibrado (Eixo Y, Eixo X e Quadrante) em CONSULTORES_POR_PASTA
 * para um indicador ou pilar de determinada Pasta. Retorna null se a Pasta não estiver calibrada
 * ou se o indicador não possuir correspondência auditada (evitando estimativas artificiais).
 */
export function encontrarIpaItemParaIndicador(
  pastaRaw: string,
  nomeIndicador: string
): IpaItem | null {
  const siglas = pastaRaw
    .split('/')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const textoNorm = normalizarTexto(nomeIndicador);
  if (!textoNorm) return null;

  for (const sigla of siglas) {
    const consultor = CONSULTORES_POR_PASTA[sigla];
    if (!consultor) continue;

    // 1. Correspondência direta de texto com o nome do indicador na matriz IPA
    const direto = consultor.matrizIpa.find((ipa) => {
      const ipaNorm = normalizarTexto(ipa.indicador);
      return (
        ipaNorm === textoNorm ||
        (textoNorm.length >= 10 && ipaNorm.includes(textoNorm)) ||
        (ipaNorm.length >= 10 && textoNorm.includes(ipaNorm))
      );
    });
    if (direto) return direto;

    // 2. Correspondência semântica auditada por termos-chave da Pasta
    const regras = REGRAS_CORRESPONDENCIA_IPA[sigla];
    if (regras) {
      for (const ipa of consultor.matrizIpa) {
        const termos = regras[ipa.id];
        if (termos && termos.some((termo) => textoNorm.includes(termo))) {
          return ipa;
        }
      }
    }
  }

  return null;
}
