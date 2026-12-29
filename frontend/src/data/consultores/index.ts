import type { IpaItem, PastaConsultorData } from '../../types/pastaConsultor';

/** Cada Pasta calibrada tem o próprio arquivo, `<sigla>ConsultorData.ts`: basta criá-lo para ela aparecer. */
const consultores = Object.values(
  import.meta.glob<PastaConsultorData>('./*ConsultorData.ts', { eager: true, import: 'consultor' })
).sort((a, b) => (a.ordem ?? Infinity) - (b.ordem ?? Infinity) || a.pastaSigla.localeCompare(b.pastaSigla));

export const CONSULTORES_POR_PASTA: Record<string, PastaConsultorData> = Object.fromEntries(
  consultores.map((consultor) => [consultor.pastaSigla, consultor])
);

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
    const regras = consultor.termosIpa;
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
