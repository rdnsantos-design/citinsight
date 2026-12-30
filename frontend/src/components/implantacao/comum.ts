import type { Implantacao } from '../../services/metasApi';

export const PRINCIPAL =
  'inline-flex items-center justify-center min-h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
export const SECUNDARIO =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
/** Tudo o que é opinião da IA usa esta cor, para não se confundir com os fatos. */
export const BOTAO_IA =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold text-violet-900 bg-violet-100 hover:bg-violet-200 disabled:opacity-60 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700';
export const CARTAO = 'bg-white border border-slate-200 rounded-2xl';

/** Pedir à IA: contorno petróleo de 2 px. */
export const PEDIR_A_IA =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-petroleo px-4 py-2.5 font-bold text-petroleo hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo';
/** A ação principal da tela, na largura toda do cartão. */
export const SALVAR =
  'inline-flex items-center justify-center rounded-xl bg-petroleo px-4 py-3 font-bold text-white hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo';

export interface PassoProps {
  dados: Implantacao;
  ocupado: boolean;
  podeEditar: boolean;
  /** Roda a gravação, mostra o erro se houver e diz se deu certo. */
  executar: (acao: () => Promise<void>) => Promise<boolean>;
  irPara: (passo: number) => void;
}
