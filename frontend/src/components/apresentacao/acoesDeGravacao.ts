/**
 * Quais controles gravam, aprovam ou enviam. As páginas ainda não marcam os seus, então eles são
 * reconhecidos pelo nome. Controle novo que grava deve levar `data-grava`, que dispensa a lista.
 * Se um nome escapar daqui, `services/` ainda recusa a gravação.
 */
const NOMES_DE_ACAO: readonly RegExp[] = [
  /^(salvar|gravar|enviar|autorizar|confirmar|ativar|encerrar|excluir|apagar|desfazer)(?![\p{L}])/iu,
  /^aceitar e encerrar$/i,
  /^não enviar$/i,
  /^levar ao colegiado$/i,
  /^registrar medição$/i,
  /^criar e ir para gestão$/i,
  /^remover indicador operacional/i,
  /^executar etl/i,
];

/** Só gravam quando são o botão final do formulário; fora dele, com o mesmo nome, só o abrem. */
const NOMES_DE_ENVIO: readonly RegExp[] = [/^criar meta$/i];

/** Campos que gravam assim que mudam, sem botão. */
const NOMES_DE_CAMPO: readonly RegExp[] = [
  /^situação da meta$/i,
  /^como será medido/i,
  /^progresso do resultado/i,
];

const CONTROLES = 'button, select, textarea, input[type="range"], [data-grava]';

const limpar = (texto: string | null | undefined) => (texto ?? '').replace(/\s+/g, ' ').trim();

function nomeDoControle(el: Element): string {
  const rotulo = limpar(el.getAttribute('aria-label'));
  if (rotulo) return rotulo;
  if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    return limpar(el.labels?.[0]?.textContent);
  }
  return limpar(el.textContent);
}

export function gravaOuEnvia(el: Element): boolean {
  // Tem nome de gravação, mas só abre a revisão antes dela.
  if (el.hasAttribute('data-so-abre')) return false;
  if (el.hasAttribute('data-grava')) return true;
  const nome = nomeDoControle(el);
  const algum = (lista: readonly RegExp[]) => lista.some((padrao) => padrao.test(nome));
  if (!(el instanceof HTMLButtonElement)) return algum(NOMES_DE_CAMPO);
  return algum(NOMES_DE_ACAO) || (el.type === 'submit' && el.form !== null && algum(NOMES_DE_ENVIO));
}

/** Controle que grava, a partir de onde a pessoa clicou ou digitou. */
export function controleQueGrava(alvo: EventTarget | null): Element | null {
  const el = alvo instanceof Element ? alvo.closest(CONTROLES) : null;
  return el && gravaOuEnvia(el) ? el : null;
}

export const listarControlesQueGravam = (raiz: ParentNode): Element[] =>
  [...raiz.querySelectorAll(CONTROLES)].filter(gravaOuEnvia);
