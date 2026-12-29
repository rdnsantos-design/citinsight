import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { nomeDaInvestigacao, nomeDaMeta } from '../components/arrecadacao/CasosEmGestao';
import { CIDADE_COM_CASOS } from '../components/arrecadacao/comuns';
import { AcessoLeitura } from '../components/metas/AcessoLeitura';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { formatarPrazo, prazoVencido } from '../components/metas/CamposMeta';
import { ROTULO_STATUS } from '../components/metas/CicloMeta';
import { FormularioMeta } from '../components/metas/FormularioMeta';
import { ResultadosMeta } from '../components/metas/ResultadosMeta';
import { CaminhoDoCaso, type ModuloDeCasos } from '../components/modulos/CaminhoDoCaso';
import { BOTAO, CARTAO, LINK } from '../components/prefeita/estilos';
import { dadoCongelado } from '../data/dadosDesatualizados';
import {
  OKRS_UPDATED_EVENT,
  calcularProgressoOkr,
  carregarOkrs,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import { SERVICOS } from '../data/servicosCidadao';
import { LinkInterno } from '../navegacao/LinkInterno';
import { MODULOS } from '../navegacao/modulos';
import type { TelaDeAntes } from '../navegacao/navegador';
import { lerEndereco, type Rota } from '../navegacao/rotas';
import { useArrecadacao, type Investigacoes } from '../services/arrecadacaoApi';

interface Origem {
  modulo: ModuloDeCasos;
  titulo: string;
  /** null enquanto o caso ainda não foi encontrado. */
  para: Rota | null;
}

/** O caso de que a meta nasceu, pelo nome gravado nela. */
const servicoDaMeta = (nome: string) =>
  SERVICOS.find((s) => [nomeDaInvestigacao(s.caso), nomeDaMeta(s.caso)].includes(nome));

/** Só o módulo de Arrecadação e o do Cidadão gravam a origem com este começo. */
const DE_UM_CASO = /^(Investigação|Melhoria): /;

const Dado: React.FC<{ nome: string; children: React.ReactNode }> = ({ nome, children }) => (
  <div>
    <dt className="text-sm text-slate-600">{nome}</dt>
    <dd className="mt-0.5 text-base font-semibold text-slate-900">{children}</dd>
  </div>
);

const Meta: React.FC<{ meta: OkrSalvoPasta; origem: Origem | null; veioDe: TelaDeAntes | null }> = ({
  meta,
  origem,
  veioDe,
}) => {
  const { podeEditar } = useEstadoMetas();
  const [editando, setEditando] = useState(false);
  const editavel = podeEditar && Boolean(meta.versao);
  // A tela de antes já é conhecida, mesmo com o servidor lento.
  const voltar = veioDe && veioDe.modulo === origem?.modulo ? lerEndereco(veioDe.endereco) : null;
  const comecou = meta.status !== 'PLANEJADO' || calcularProgressoOkr(meta) !== null;
  return (
    <div className="space-y-5">
      {origem && voltar && (
        <div className="flex flex-col gap-x-5 rounded-xl bg-teal-50 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-teal-900 max-sm:pt-2">
            Você veio de <strong>{MODULOS[origem.modulo].nome}</strong>. A meta foi criada aqui, em{' '}
            <strong>Gestão</strong>.
          </p>
          <LinkInterno
            para={voltar}
            className={`${LINK} inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar ao caso
          </LinkInterno>
        </div>
      )}

      <header>
        <nav aria-label="Caminho de navegação" className="text-sm text-slate-600">
          <LinkInterno para={{ secao: 'pastas' }} className="hover:text-teal-800 hover:underline">
            Pastas e metas
          </LinkInterno>
          <span aria-hidden="true"> / </span>
          <LinkInterno
            para={{ secao: 'pastas', pasta: meta.pastaSigla }}
            className="font-semibold text-teal-700 hover:underline"
          >
            {meta.pastaSigla}
          </LinkInterno>
        </nav>
        <h1 className="mt-1 text-xl sm:text-2xl font-bold text-balance text-slate-900">
          {meta.objetivo}
        </h1>
      </header>

      {origem && <CaminhoDoCaso modulo={origem.modulo} etapa={comecou ? 3 : 2} />}

      <section className={`${CARTAO} space-y-5`}>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Dado nome="Situação">{ROTULO_STATUS[meta.status]}</Dado>
          <Dado nome="Ciclo">{meta.cicloReferencia}</Dado>
          <Dado nome="Prazo">
            {meta.prazo ? formatarPrazo(meta.prazo) : 'A definir'}
            {prazoVencido(meta) && ' (vencido)'}
          </Dado>
          <Dado nome="Responsável">{meta.responsavel || 'A definir'}</Dado>
        </dl>
        <ResultadosMeta okr={meta} editavel={editavel} />
        {origem && (
          <div className="border-t border-slate-200 pt-3">
            <p className="text-sm text-slate-600">De onde veio</p>
            {origem.para ? (
              <LinkInterno para={origem.para} className={`${LINK} inline-flex min-h-11 items-center`}>
                {MODULOS[origem.modulo].nome}: {origem.titulo}
              </LinkInterno>
            ) : (
              <p className="text-sm text-slate-900">
                {MODULOS[origem.modulo].nome}: {origem.titulo}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 pt-4">
          {editavel && dadoCongelado(meta.indicadorEstrategicoId) === null && (
            <button type="button" onClick={() => setEditando(true)} className={BOTAO}>
              Editar meta
            </button>
          )}
          <LinkInterno
            para={{ secao: 'pastas', aba: 'metas', filtro: meta.pastaSigla }}
            className={`${LINK} inline-flex min-h-11 items-center`}
          >
            Todas as metas da {meta.pastaSigla}
          </LinkInterno>
        </div>
      </section>

      {editando && (
        <FormularioMeta
          pastaSigla={meta.pastaSigla}
          okr={meta}
          onFechar={() => setEditando(false)}
        />
      )}
    </div>
  );
};

/** Meta nascida de um caso de Arrecadação: busca o caso para o link de volta. */
const MetaDaArrecadacao: React.FC<{ meta: OkrSalvoPasta; nome: string; veioDe: TelaDeAntes | null }> = ({
  meta,
  nome,
  veioDe,
}) => {
  const { dados } = useArrecadacao<Investigacoes>('investigacoes', { codigo_base: CIDADE_COM_CASOS });
  const titulo = nome.replace(DE_UM_CASO, '');
  const caso = dados?.casos.find((c) => c.titulo === titulo);
  return (
    <Meta
      meta={meta}
      veioDe={veioDe}
      origem={{
        modulo: 'arrecadacao',
        titulo,
        // As fichas de tecnologia não têm página própria: ficam em Oportunidades.
        para: caso
          ? { secao: 'arrecadacao', caso: caso.id }
          : dados && { secao: 'arrecadacao', aba: 'oportunidades' },
      }}
    />
  );
};

/** Página de uma meta, em Gestão, com o caminho de volta ao caso que a originou. */
export const MetaView: React.FC<{ metaId: string; veioDe: TelaDeAntes | null }> = ({
  metaId,
  veioDe,
}) => {
  const [metas, setMetas] = useState(carregarOkrs);
  const { situacao, conhecidas } = useEstadoMetas();
  useEffect(() => {
    const atualizar = () => setMetas(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);

  const meta = metas.find((m) => m.id === metaId);
  if (!meta) {
    const buscando = situacao === 'carregando' || !conhecidas;
    return (
      <div className="space-y-4">
        <section className={CARTAO}>
          <h1 className="text-lg font-bold text-slate-900">
            {!buscando
              ? 'Esta meta não existe mais'
              : situacao === 'carregando'
                ? 'Buscando a meta'
                : 'A meta ainda não foi carregada'}
          </h1>
          <LinkInterno
            para={{ secao: 'pastas', aba: 'metas' }}
            className={`${LINK} inline-flex min-h-11 items-center`}
          >
            Ver todas as metas
          </LinkInterno>
        </section>
        <AcessoLeitura />
      </div>
    );
  }

  const nome = meta.indicadorOrigem ?? '';
  const servico = servicoDaMeta(nome);
  if (servico) {
    return (
      <Meta
        meta={meta}
        veioDe={veioDe}
        origem={{
          modulo: 'cidadao',
          titulo: servico.caso.titulo,
          para: { secao: 'cidadao', servico: servico.id },
        }}
      />
    );
  }
  return DE_UM_CASO.test(nome) ? (
    <MetaDaArrecadacao meta={meta} nome={nome} veioDe={veioDe} />
  ) : (
    <Meta meta={meta} origem={null} veioDe={veioDe} />
  );
};
