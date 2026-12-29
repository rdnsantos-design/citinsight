import { useSyncExternalStore } from 'react';
import { moduloDaRota, type ModuloId } from './modulos';
import { lerEndereco, montarEndereco, type Rota } from './rotas';

/**
 * Liga o endereço do navegador às telas, com Voltar e Avançar.
 * Só usa o histórico do próprio navegador, sem biblioteca.
 */

export interface TelaDeAntes {
  modulo: ModuloId;
  endereco: string;
}

interface EstadoHistorico {
  /** Identifica cada passo do histórico, para guardar a rolagem dele. */
  passo: number;
  /** Tela que continua montada por baixo da página de dados desatualizados. */
  fundo?: string;
  /** Módulo aberto. As telas da base comum ficam no módulo de onde a pessoa veio. */
  modulo?: ModuloId;
  /** Tela de antes, quando este passo trocou de módulo. */
  veioDe?: TelaDeAntes;
}

const TEMPO_RESTAURANDO_MS = 1_500;
const ouvintes = new Set<() => void>();
const rolagens = new Map<number, number>();
let pararRestauracao: () => void = () => undefined;

const estadoAtual = () => window.history.state as EstadoHistorico | null;
let passoAtual = estadoAtual()?.passo ?? 0;

const enderecoAtual = () => window.location.pathname + window.location.search;
const moduloAtual = (): ModuloId =>
  moduloDaRota(lerEndereco(enderecoAtual())) ?? estadoAtual()?.modulo ?? 'gestao';
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());

/** Leva à rolagem guardada, e insiste enquanto a tela ainda cresce com os dados que chegam. */
function restaurarRolagem(topo: number) {
  pararRestauracao();
  const ir = () => window.scrollTo({ top: topo, behavior: 'instant' });
  const observador = new ResizeObserver(ir);
  const eventos = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
  const parar = () => {
    observador.disconnect();
    window.clearTimeout(relogio);
    eventos.forEach((evento) => window.removeEventListener(evento, parar));
  };
  const relogio = window.setTimeout(parar, TEMPO_RESTAURANDO_MS);
  eventos.forEach((evento) => window.addEventListener(evento, parar, { passive: true }));
  pararRestauracao = parar;
  // Observar já chama `ir` uma vez, depois que a tela nova foi desenhada.
  observador.observe(document.body);
}

function aoVoltarOuAvancar() {
  rolagens.set(passoAtual, window.scrollY);
  passoAtual = estadoAtual()?.passo ?? 0;
  avisar();
  restaurarRolagem(rolagens.get(passoAtual) ?? 0);
}

function assinar(ouvinte: () => void) {
  if (ouvintes.size === 0) {
    window.history.scrollRestoration = 'manual';
    window.addEventListener('popstate', aoVoltarOuAvancar);
  }
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
    if (ouvintes.size === 0) window.removeEventListener('popstate', aoVoltarOuAvancar);
  };
}

interface OpcoesNavegar {
  /** Troca o endereço sem criar um passo a mais no Voltar. */
  substituir?: boolean;
  /** Mantém a rolagem, para trocas de aba. */
  manterRolagem?: boolean;
}

export function navegar(rota: Rota, { substituir, manterRolagem }: OpcoesNavegar = {}) {
  const destino = montarEndereco(rota);
  pararRestauracao();
  if (destino !== enderecoAtual()) {
    if (substituir) {
      window.history.replaceState(estadoAtual(), '', destino);
    } else {
      rolagens.set(passoAtual, window.scrollY);
      const fundo =
        rota.secao === 'desatualizados' ? (estadoAtual()?.fundo ?? enderecoAtual()) : undefined;
      const antes = moduloAtual();
      const modulo = moduloDaRota(rota) ?? antes;
      const veioDe = modulo === antes ? undefined : { modulo: antes, endereco: enderecoAtual() };
      // Depois de recarregar a página, a contagem segue do passo em que ela estava.
      passoAtual += 1;
      window.history.pushState(
        { passo: passoAtual, fundo, modulo, veioDe } satisfies EstadoHistorico,
        '',
        destino
      );
    }
    avisar();
  }
  if (!manterRolagem) window.scrollTo({ top: 0, behavior: 'instant' });
}

interface Endereco {
  endereco: string;
  fundo: string | null;
  modulo: ModuloId;
  veioDe: TelaDeAntes | null;
}

export function useEndereco(): Endereco {
  const endereco = useSyncExternalStore(assinar, enderecoAtual);
  const estado = estadoAtual();
  return {
    endereco,
    fundo: estado?.fundo ?? null,
    modulo: moduloAtual(),
    veioDe: estado?.veioDe ?? null,
  };
}
