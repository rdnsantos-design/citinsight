import React, { useState } from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { ORDENS, foraDoDestaque, ordenar, tituloDosPiores, type Ordem } from '../../utils/assuntosDaPrefeita';
import { IMPACTO } from '../../utils/impactoNoCidadao';
import { Assunto, type Resposta } from './Assunto';
import { SECUNDARIO } from './comum';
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
  <label className="flex flex-col gap-1">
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
const CAMPO = 'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal';

const SEM_FILTRO = { nome: '', pasta: '', impacto: '', situacao: '' };

/** Os cinco piores, sempre à vista, e abaixo todos os outros, com ordem e filtros. */
export const ListaDeAssuntos: React.FC<{
  piores: CandidataPrioridade[];
  outros: CandidataPrioridade[];
  ciclo: string;
  respostas: Record<string, Resposta>;
  cheio: boolean;
  onResponder: (id: string, resposta: Resposta | null) => void;
}> = ({ piores, outros, ciclo, respostas, cheio, onResponder }) => {
  const [ordem, setOrdem] = useState<Ordem>('POSICAO');
  const [filtros, setFiltros] = useState(SEM_FILTRO);
  const [limite, setLimite] = useState(POR_VEZ);
  const { nome, pasta, impacto, situacao } = filtros;
  const pastas = [...new Set(outros.map((c) => c.pastaSigla))].sort();
  const naSituacao = SITUACOES.find(([id]) => id === situacao)?.[2];
  const filtrados = ordenar(
    outros.filter(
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
  const lista = (temas: CandidataPrioridade[]) => (
    <ul className="space-y-3">
      {temas.map((c) => (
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
  );
  return (
    <>
      <div className="space-y-3 text-sm font-semibold text-marinho">
        <div className="grid grid-cols-2 items-end gap-3 sm:max-w-lg">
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
            rotulo="Outros assuntos da Pasta"
            valor={pasta}
            todos="Todas"
            opcoes={pastas.map((sigla) => [sigla, sigla] as const)}
            onMudar={(v) => filtrar({ pasta: v })}
          />
        </div>
        <details>
          <summary className="w-fit cursor-pointer rounded py-1 text-petroleo focus-visible:outline-2 focus-visible:outline-petroleo">
            Mais filtros para os outros assuntos
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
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
            <label className="flex flex-col gap-1">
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
        </details>
      </div>

      {piores.length > 0 && (
        <section aria-label="Onde Joinville está pior" className="space-y-3">
          <h2 className="text-base font-bold text-marinho">
            {tituloDosPiores(piores.length)} · sempre visíveis
          </h2>
          {lista(ordenar(piores, ordem))}
        </section>
      )}

      {outros.length > 0 && (
        <section aria-label="Todos os outros assuntos" className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-marinho">Outros assuntos</h2>
            <p role="status" className="text-sm text-slate-600">
              {filtrados.length === 0
                ? 'Nenhum assunto com esses filtros.'
                : `${filtrados.length} ${filtrados.length === 1 ? 'assunto' : 'assuntos'}${comFiltro ? ` de ${outros.length}` : ''}. O que não tem dado para esta ordem fica no fim.`}{' '}
              {comFiltro && (
                <button
                  type="button"
                  onClick={() => filtrar(SEM_FILTRO)}
                  className="font-semibold text-petroleo underline"
                >
                  Limpar filtros
                </button>
              )}
            </p>
          </div>
          {lista(filtrados.slice(0, limite))}
          {filtrados.length > limite && (
            <button type="button" onClick={() => setLimite((n) => n + POR_VEZ)} className={SECUNDARIO}>
              Mostrar mais {Math.min(POR_VEZ, filtrados.length - limite)}
            </button>
          )}
        </section>
      )}
    </>
  );
};
