export const CARTAO = 'bg-white border border-slate-200 rounded-xl novo:rounded-2xl p-5 sm:p-6';
export const TITULO = 'text-lg novo:text-xl font-bold text-slate-900';
export const TITULO_PAGINA = 'text-3xl font-extrabold text-marinho';
/** Faixa escura do que a pessoa precisa ver primeiro. */
export const ABERTURA = 'bg-marinho text-white rounded-2xl p-6 sm:p-9';
export const FAIXA_ABAS =
  'flex w-fit max-w-full gap-1 overflow-x-auto [scrollbar-width:none] rounded-xl border border-slate-200 bg-white p-1';
export const classeAba = (aberta: boolean) =>
  `inline-flex shrink-0 items-center min-h-11 px-4 text-sm font-bold whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-petroleo ${
    aberta ? 'bg-marinho text-white' : 'text-marinho hover:bg-slate-50'
  }`;
export const LINK =
  'text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded';
export const BOTAO =
  'inline-flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
export const BOTAO_PRINCIPAL =
  'inline-flex items-center justify-center gap-2 min-h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
export const SIGLA = 'text-xs font-bold text-teal-700 whitespace-nowrap';
