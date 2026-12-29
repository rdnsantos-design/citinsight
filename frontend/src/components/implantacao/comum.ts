import type { Implantacao } from '../../services/metasApi';

export const PRINCIPAL =
  'inline-flex items-center justify-center min-h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
export const SECUNDARIO =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
/** Tudo o que é opinião da IA usa esta cor, para não se confundir com os fatos. */
export const BOTAO_IA =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold text-violet-900 bg-violet-100 hover:bg-violet-200 disabled:opacity-60 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700';
export const CARTAO = 'bg-white border border-slate-200 rounded-xl';

export interface PassoProps {
  dados: Implantacao;
  ocupado: boolean;
  podeEditar: boolean;
  /** Roda a gravação, mostra o erro se houver e diz se deu certo. */
  executar: (acao: () => Promise<void>) => Promise<boolean>;
  irPara: (passo: number) => void;
}
