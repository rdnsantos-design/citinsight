import React, { useState } from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { ORDENS, foraDoDestaque, ordenar, type Ordem } from '../../utils/assuntosDaPrefeita';
import { IMPACTO } from '../../utils/impactoNoCidadao';
import { Assunto, type Resposta } from './Assunto';
import { CARTAO, SECUNDARIO } from './comum';
import { numeroDoTema, temAviso } from './dadosDoTema';

const POR_VEZ = 15;

const SITUACOES: ReadonlyArray<[string, string, (c: CandidataPrioridade) => boolean]> = [
  ['CONTROLA', 'A Prefeitura controla', (c) => c.nota?.municipal === true],
  ['ATUAL', 'Com número atual', (c) => !c.congelado && !c.nota?.antiga && numeroDoTema(c) !== null],
  ['AVISO', 'Piorou ou não cumpriu a meta', temAviso],
  ['ESCOLHA', 'Pode ser prioridade agora', (c) => foraDoDestaque(c) === null],
];

/** Sem acento nem maiúscula, para "transito" achar "Trânsito". */
const simples = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const Escolha: React.FC<{
  rotulo: string;
  valor: string;
  /** Texto da opção que não filtra. Sem ele, só há as opções da lista. */
  todos?: string;
  opcoes: ReadonlyArray<readonly [string, string]>;
  onMudar: (valor: string) => void;
}> = ({ rotulo, valor, todos, opcoes, onMudar }) => (
  <label className="flex flex-col gap-1.5">
    {rotulo}
    <select value={valor} onChange={(e) => onMudar(e.target.value)} className={CAMPO}>
      {todos && <option value="">{todos}</option>}
      {opcoes.map(([id, texto]) => (
        <option key={id} value={id}>
          {texto}
        </option>
      ))}
    </select>
  </label>
);
const CAMPO = 'min-h-11 w-full px-3 font-normal bg-white border border-slate-300 rounded-lg';

const SEM_FILTRO = { nome: '', pasta: '', impacto: '', situacao: '' };

/** Todos os outros assuntos, do pior para o melhor ou na ordem que a prefeita escolher. */
export const ListaDeAssuntos: React.FC<{
  temas: CandidataPrioridade[];
  ciclo: string;
  respostas: Record<string, Resposta>;
  cheio: boolean;
  onResponder: (id: string, resposta: Resposta | null) => void;
}> = ({ temas, ciclo, respostas, cheio, onResponder }) => {
  const [ordem, setOrdem] = useState<Ordem>('POSICAO');
  const [filtros, setFiltros] = useState(SEM_FILTRO);
  const [limite, setLimite] = useState(POR_VEZ);
  if (temas.length === 0) return null;
  const { nome, pasta, impacto, situacao } = filtros;
  const pastas = [...new Set(temas.map((c) => c.pastaSigla))].sort();
  const naSituacao = SITUACOES.find(([id]) => id === situacao)?.[2];
  const filtrados = ordenar(
    temas.filter(
      (c) =>
        (!pasta || c.pastaSigla === pasta) &&
        (!impacto || c.nota?.classe === impacto) &&
        (!naSituacao || naSituacao(c)) &&
        simples(c.nome).includes(simples(nome.trim()))
    ),
    ordem
  );
  const filtrar = (mudanca: Partial<typeof SEM_FILTRO>) => {
    setFiltros((antes) => ({ ...antes, ...mudanca }));
    setLimite(POR_VEZ);
  };
  const comFiltro = Object.values(filtros).some(Boolean);
  return (
    <section aria-label="Todos os outros assuntos" className={`${CARTAO} overflow-hidden`}>
      <div className="px-5 pt-5 pb-4 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Todos os outros assuntos</h2>
        <div className="grid grid-cols-2 xl:grid-cols-3 items-end gap-3 text-sm font-semibold text-slate-900">
          <Escolha
            rotulo="Ordenar por"
            valor={ordem}
            opcoes={ORDENS}
            onMudar={(v) => {
              setOrdem(v as Ordem);
              setLimite(POR_VEZ);
            }}
          />
          <Escolha
            rotulo="Pasta"
            valor={pasta}
            todos="Todas as Pastas"
            opcoes={pastas.map((sigla) => [sigla, sigla] as const)}
            onMudar={(v) => filtrar({ pasta: v })}
          />
          <Escolha
            rotulo="Impacto para o cidadão"
            valor={impacto}
            todos="Todos"
            opcoes={Object.entries(IMPACTO).map(([classe, i]) => [classe, `${i.rotulo} (fator ${i.fator})`] as const)}
            onMudar={(v) => filtrar({ impacto: v })}
          />
          <Escolha
            rotulo="Situação"
            valor={situacao}
            todos="Todas"
            opcoes={SITUACOES.map(([id, texto]) => [id, texto] as const)}
            onMudar={(v) => filtrar({ situacao: v })}
          />
          <label className="flex flex-col gap-1.5">
            Buscar pelo nome
            <input
              type="search"
              value={nome}
              onChange={(e) => filtrar({ nome: e.target.value })}
              placeholder="Ex.: trânsito"
              className={`${CAMPO} placeholder:text-slate-500`}
            />
          </label>
        </div>
        <p role="status" className="text-sm text-slate-600">
          {filtrados.length === 0
            ? 'Nenhum assunto com esses filtros.'
            : `${filtrados.length} ${filtrados.length === 1 ? 'assunto' : 'assuntos'}${comFiltro ? ` de ${temas.length}` : ''}. O que não tem dado para esta ordem fica no fim.`}{' '}
          {comFiltro && (
            <button
              type="button"
              onClick={() => filtrar(SEM_FILTRO)}
              className="font-semibold text-teal-800 underline"
            >
              Limpar filtros
            </button>
          )}
        </p>
      </div>
      <ul className="divide-y divide-slate-200 border-t border-slate-200">
        {filtrados.slice(0, limite).map((c) => (
          <Assunto
            key={c.id}
            tema={c}
            ciclo={ciclo}
            resposta={respostas[c.id]}
            cheio={cheio}
            onResponder={(r) => onResponder(c.id, r)}
          />
        ))}
      </ul>
      {filtrados.length > limite && (
        <div className="p-5 border-t border-slate-200">
          <button type="button" onClick={() => setLimite((n) => n + POR_VEZ)} className={SECUNDARIO}>
            Mostrar mais {Math.min(POR_VEZ, filtrados.length - limite)}
          </button>
        </div>
      )}
    </section>
  );
};
