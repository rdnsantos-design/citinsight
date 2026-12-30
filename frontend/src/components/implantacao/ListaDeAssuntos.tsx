import React, { useState } from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import {
  ORDENS,
  cincoMaioresNotas,
  cincoPiores,
  foraDoDestaque,
  ordenar,
  tituloDosPiores,
  type Ordem,
} from '../../utils/assuntosDaPrefeita';
import { FAIXAS_DE_PESO, NIVEIS, faixaDePeso, nivelDoAtraso } from '../../utils/criteriosDoTema';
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

const SEM_FILTRO = { nome: '', pasta: '', atraso: '', impacto: '', autonomia: '', peso: '', situacao: '' };

/** Cinco assuntos em destaque e, abaixo, os outros. Com filtro, uma lista só, com tudo o que combina. */
export const ListaDeAssuntos: React.FC<{
  candidatas: CandidataPrioridade[];
  ciclo: string;
  respostas: Record<string, Resposta>;
  cheio: boolean;
  onResponder: (id: string, resposta: Resposta | null) => void;
}> = ({ candidatas, ciclo, respostas, cheio, onResponder }) => {
  const [ordem, setOrdem] = useState<Ordem>('NOTA');
  const [filtros, setFiltros] = useState(SEM_FILTRO);
  const [limite, setLimite] = useState(POR_VEZ);
  const { nome, pasta, atraso, impacto, autonomia, peso, situacao } = filtros;
  const comFiltro = Object.values(filtros).some(Boolean);
  const pelosPiores = ordem === 'POSICAO';
  const destaque = pelosPiores ? cincoPiores(candidatas) : cincoMaioresNotas(candidatas);
  const outros = comFiltro ? candidatas : candidatas.filter((c) => !destaque.includes(c));
  const pastas = [...new Set(candidatas.map((c) => c.pastaSigla))].sort();
  const naSituacao = SITUACOES.find(([id]) => id === situacao)?.[2];
  const filtrados = ordenar(
    outros.filter(
      (c) =>
        (!pasta || c.pastaSigla === pasta) &&
        (!atraso || nivelDoAtraso(c) === atraso) &&
        (!impacto || c.nota?.classe === impacto) &&
        (!autonomia || c.autonomia?.nivel === autonomia) &&
        (!peso || faixaDePeso(c) === peso) &&
        (!naSituacao || naSituacao(c)) &&
        simples(c.nome).includes(simples(nome.trim()))
    ),
    ordem
  );
  const filtrar = (mudanca: Partial<typeof SEM_FILTRO>) => {
    setFiltros((antes) => ({ ...antes, ...mudanca }));
    setLimite(POR_VEZ);
  };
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
        <div className="sm:max-w-xs">
          <Escolha
            rotulo="Ordenar por"
            valor={ordem}
            opcoes={ORDENS}
            onMudar={(v) => {
              setOrdem(v as Ordem);
              setLimite(POR_VEZ);
            }}
          />
        </div>
        <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
          <legend className="px-1">Filtrar</legend>
          <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Escolha
              rotulo="Pasta"
              valor={pasta}
              todos="Todas"
              opcoes={pastas.map((sigla) => [sigla, sigla] as const)}
              onMudar={(v) => filtrar({ pasta: v })}
            />
            <Escolha
              rotulo="Atraso"
              valor={atraso}
              todos="Todos"
              opcoes={NIVEIS.map((n) => [n, n] as const)}
              onMudar={(v) => filtrar({ atraso: v })}
            />
            <Escolha
              rotulo="Impacto para o cidadão"
              valor={impacto}
              todos="Todos"
              opcoes={Object.entries(IMPACTO).map(([classe, i]) => [classe, `${i.rotulo} (fator ${i.fator})`] as const)}
              onMudar={(v) => filtrar({ impacto: v })}
            />
            <Escolha
              rotulo="Autonomia da Prefeitura"
              valor={autonomia}
              todos="Todas"
              opcoes={(['Alta', 'Média', 'Baixa'] as const).map((n) => [n, n] as const)}
              onMudar={(v) => filtrar({ autonomia: v })}
            />
            <Escolha
              rotulo="Peso nos índices"
              valor={peso}
              todos="Todos"
              opcoes={FAIXAS_DE_PESO}
              onMudar={(v) => filtrar({ peso: v })}
            />
            <Escolha
              rotulo="Situação"
              valor={situacao}
              todos="Todas"
              opcoes={SITUACOES.map(([id, texto]) => [id, texto] as const)}
              onMudar={(v) => filtrar({ situacao: v })}
            />
            <label className="col-span-2 flex flex-col gap-1">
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
        </fieldset>
      </div>

      {!comFiltro && destaque.length > 0 && (
        <section aria-label="Assuntos em destaque" className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-marinho">
              {pelosPiores ? tituloDosPiores(destaque.length) : 'Onde agir primeiro'}
            </h2>
            <p className="text-sm text-slate-600">
              {pelosPiores
                ? 'Só pela posição entre as cidades do mesmo porte.'
                : 'As maiores notas: Joinville está atrás, o cidadão sente e a Prefeitura consegue agir.'}
            </p>
          </div>
          {lista(ordenar(destaque, ordem))}
        </section>
      )}

      {outros.length > 0 && (
        <section
          aria-label={comFiltro ? 'Assuntos encontrados' : 'Todos os outros assuntos'}
          className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-marinho">
              {comFiltro ? 'Assuntos encontrados' : 'Outros assuntos'}
            </h2>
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
