import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  FAIXA_PADRAO,
  FiltroGrupoCidades,
  criarGrupoPadrao,
  limitesDaFaixa,
  type CidadeFiltro,
  type GrupoCidades,
} from '../components/FiltroGrupoCidades';
import { Protecao } from '../components/Protecao';
import { AngulosTributosSecao } from '../components/arrecadacao/AngulosTributos';
import { AliquotasIssArrecadacao } from '../components/arrecadacao/AliquotasArrecadacao';
import { CompararArrecadacao } from '../components/arrecadacao/CompararArrecadacao';
import { BaseArrecadacaoSecao } from '../components/arrecadacao/BaseArrecadacao';
import { EconomiaArrecadacao } from '../components/arrecadacao/EconomiaArrecadacao';
import { EvolucaoArrecadacao } from '../components/arrecadacao/EvolucaoArrecadacao';
import { InvestigacoesArrecadacao } from '../components/arrecadacao/InvestigacoesArrecadacao';
import { PraticasArrecadacao } from '../components/arrecadacao/PraticasArrecadacao';
import { IptuMesmoImovelSecao } from '../components/arrecadacao/IptuMesmoImovel';
import { LegislacaoArrecadacao } from '../components/arrecadacao/LegislacaoArrecadacao';
import { MensalArrecadacao } from '../components/arrecadacao/MensalArrecadacao';
import { QualidadeArrecadacao } from '../components/arrecadacao/QualidadeArrecadacao';
import { ResumoArrecadacao } from '../components/arrecadacao/ResumoArrecadacao';
import { PosicaoEstrategica } from '../components/arrecadacao/PosicaoEstrategica';
import { PrincipalArrecadacao } from '../components/arrecadacao/PrincipalArrecadacao';
import { PRIMEIRO_ANO_TAXAS, TaxasArrecadacao } from '../components/arrecadacao/TaxasArrecadacao';
import { CARTAO, SemResposta, Selecao } from '../components/arrecadacao/comuns';
import { MODULOS, abaDaArrecadacao } from '../navegacao/modulos';
import type { AbaArrecadacao } from '../navegacao/rotas';
import { useCidadeAtiva } from '../context/CidadeContext';
import {
  useArrecadacao,
  type BaseValor,
  type CidadeArrecadacao,
  type FiltrosArrecadacao,
  type Tributo,
} from '../services/arrecadacaoApi';

type Aba = AbaArrecadacao;

type Oportunidade = 'casos' | 'fiscal' | 'ti';

const OPORTUNIDADES: { id: Oportunidade; nome: string }[] = [
  { id: 'casos', nome: 'Oportunidades de arrecadação' },
  { id: 'fiscal', nome: 'Como as cidades cobram' },
  { id: 'ti', nome: 'Governança de tecnologia' },
];
type Regra = 'iss' | 'iptu';

const REGRAS: { id: Regra; nome: string }[] = [
  { id: 'iss', nome: 'ISS por serviço' },
  { id: 'iptu', nome: 'IPTU do mesmo imóvel' },
];
/** Grupos prontos. O primeiro é o padrão do módulo. */
const GRUPOS = [
  { nome: '500 mil a 1 milhão', ...FAIXA_PADRAO },
  { nome: 'Todas acima de 500 mil', popMinInput: FAIXA_PADRAO.popMinInput, popMaxInput: '50000000' },
];
type Comparacao = 'lista' | 'posicao' | 'principal';

const COMPARACOES: { id: Comparacao; nome: string }[] = [
  { id: 'lista', nome: 'Lista de cidades' },
  { id: 'posicao', nome: 'Posição estratégica' },
  { id: 'principal', nome: 'Imposto do ano e total' },
];
// Anos do arquivo oficial. O servidor recusa um ano sem dados.
const ANOS = [2025, 2024, 2023, 2022, 2021, 2020, 2019].map((a) => ({ id: a, nome: String(a) }));
const VALORES: { id: BaseValor; nome: string }[] = [
  { id: 'liquida', nome: 'Líquido (depois das deduções)' },
  { id: 'bruta', nome: 'Bruto' },
];

function classeBotao(ativo: boolean): string {
  return `max-lg:min-h-10 px-3.5 py-1.5 novo:min-h-11 novo:px-4 text-xs novo:text-sm font-semibold rounded-lg novo:rounded-full border transition-colors whitespace-nowrap ${
    ativo
      ? 'bg-teal-50 border-teal-300 text-teal-900 novo:bg-teal-100 novo:border-teal-700'
      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
  }`;
}

export interface ArrecadacaoViewProps {
  /** Sem aba, abre a primeira que serve à cidade. */
  aba?: Aba;
  /** Caso aberto na própria página. */
  caso?: string;
  onAbrirCaso: (caso: string) => void;
}

const Painel: React.FC<{
  cidades: CidadeFiltro[];
  aba: Aba;
  casoId: string | null;
  onAbrirCaso: (caso: string) => void;
}> = ({ cidades, aba, casoId, onAbrirCaso }) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const inicial =
    cidades.find((c) => c.codigo_ibge === cidadeAtiva.codigoIbge) ??
    cidades.find((c) => c.is_principal) ??
    cidades[0];
  const [codigoBase, setCodigoBase] = useState(inicial.codigo_ibge);
  const [grupo, setGrupo] = useState<GrupoCidades>(() =>
    criarGrupoPadrao(cidades, inicial.codigo_ibge)
  );
  const [filtroAberto, setFiltroAberto] = useState(false);
  const [ano, setAno] = useState(ANOS[0].id);
  const [base, setBase] = useState<BaseValor>('liquida');
  const [tributo, setTributo] = useState<Tributo>('TOTAL_IMPOSTOS_TAXAS');

  const [oportunidade, setOportunidade] = useState<Oportunidade>('casos');
  const [comparacao, setComparacao] = useState<Comparacao>('lista');
  const [regra, setRegra] = useState<Regra>('iss');

  const { popMin, popMax, valida } = limitesDaFaixa(grupo);
  const livre = grupo.modo === 'livre';
  const filtros: FiltrosArrecadacao = {
    codigo_base: codigoBase,
    base,
    ...(livre
      ? { codigos_pares: grupo.pares.join(',') }
      : { pop_min: popMin, pop_max: popMax }),
  };
  const cidadeBase = cidades.find((c) => c.codigo_ibge === codigoBase) ?? inicial;
  const milhares = (n: number) => n.toLocaleString('pt-BR');
  const semTeto = popMax >= Number(GRUPOS[1].popMaxInput);
  const cidadesNaFaixa = (g: (typeof GRUPOS)[number]) =>
    cidades.filter(
      (c) =>
        c.populacao_estimada >= Number(g.popMinInput) && c.populacao_estimada <= Number(g.popMaxInput)
    ).length;
  const selecaoAno = <Selecao rotulo="Ano" valor={ano} opcoes={ANOS} onMudar={setAno} />;
  const selecaoBase = (
    <Selecao rotulo="Valor" valor={base} opcoes={VALORES} onMudar={setBase} />
  );

  const escolhaDasCidades = (
    <>
      <section className={`${CARTAO} print:hidden`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-slate-700">
            <strong className="text-slate-900">
              {cidadeBase.nome} ({cidadeBase.uf})
            </strong>{' '}
            {livre
              ? `ao lado de ${grupo.pares.length} ${
                  grupo.pares.length === 1 ? 'cidade escolhida' : 'cidades escolhidas'
                }`
              : semTeto
                ? `ao lado das cidades com mais de ${milhares(popMin)} habitantes`
                : `ao lado das cidades de ${milhares(popMin)} a ${milhares(popMax)} habitantes`}
          </p>
          <button
            type="button"
            aria-expanded={filtroAberto}
            onClick={() => setFiltroAberto((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 novo:min-h-11 novo:px-4 text-xs novo:text-sm font-medium novo:font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg whitespace-nowrap self-start"
          >
            {filtroAberto ? 'Fechar filtro' : 'Mudar cidades'}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${filtroAberto ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Grupo de cidades">
          {GRUPOS.map((g) => {
            const ativo =
              !livre && grupo.popMinInput === g.popMinInput && grupo.popMaxInput === g.popMaxInput;
            return (
              <button
                key={g.nome}
                type="button"
                aria-pressed={ativo}
                onClick={() =>
                  setGrupo({
                    ...grupo,
                    modo: 'faixa',
                    popMinInput: g.popMinInput,
                    popMaxInput: g.popMaxInput,
                  })
                }
                className={classeBotao(ativo)}
              >
                {g.nome} ({cidadesNaFaixa(g)})
              </button>
            );
          })}
        </div>
      </section>

      {filtroAberto && (
        <div className="print:hidden space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={!livre}
              onClick={() => setGrupo({ ...grupo, modo: 'faixa' })}
              className={classeBotao(!livre)}
            >
              Por número de habitantes
            </button>
            <button
              type="button"
              aria-pressed={livre}
              onClick={() => setGrupo({ ...grupo, modo: 'livre' })}
              className={classeBotao(livre)}
            >
              Escolher cidades
            </button>
          </div>
          <FiltroGrupoCidades
            municipios={cidades}
            codigoBase={codigoBase}
            onMudarBase={setCodigoBase}
            grupo={grupo}
            onMudarGrupo={setGrupo}
          />
        </div>
      )}
    </>
  );

  return (
    <>
      {/* No caso, o que importa vem antes: as cidades da comparação ficam no fim. */}
      {!casoId && escolhaDasCidades}

      {aba === 'resumo' && (
        <section className={`${CARTAO} grid grid-cols-1 sm:grid-cols-2 gap-4 print:hidden`}>
          {selecaoAno}
          {selecaoBase}
        </section>
      )}

      {!livre && !valida ? (
        <p className={`${CARTAO} text-sm text-slate-700`}>
          Corrija a faixa de habitantes para ver a comparação.
        </p>
      ) : (
        <>
          {aba === 'resumo' && (
            <>
              <ResumoArrecadacao filtros={{ ...filtros, ano }} />
              {ano >= PRIMEIRO_ANO_TAXAS && <TaxasArrecadacao filtros={{ ...filtros, ano }} />}
            </>
          )}
          {aba === 'mensal' && (
            <MensalArrecadacao
              filtros={filtros}
              tributo={tributo}
              onMudarTributo={setTributo}
            />
          )}
          {aba === 'evolucao' && (
            <>
              <EvolucaoArrecadacao
                filtros={filtros}
                tributo={tributo}
                onMudarTributo={setTributo}
                selecoes={selecaoBase}
              />
              <Protecao parte="os quatro ângulos de cada tributo">
                <AngulosTributosSecao filtros={filtros} />
              </Protecao>
              <BaseArrecadacaoSecao filtros={filtros} />
            </>
          )}
          {aba === 'comparar' && (
            <div className="print:hidden flex flex-wrap gap-1.5" role="group" aria-label="Forma de comparar">
              {COMPARACOES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={comparacao === c.id}
                  onClick={() => setComparacao(c.id)}
                  className={classeBotao(comparacao === c.id)}
                >
                  {c.nome}
                </button>
              ))}
            </div>
          )}
          {aba === 'comparar' && comparacao === 'posicao' && (
            <PosicaoEstrategica
              filtros={filtros}
              onAbrirCaso={onAbrirCaso}
            />
          )}
          {aba === 'comparar' && comparacao === 'principal' && (
            <PrincipalArrecadacao
              filtros={filtros}
              tributo={tributo}
              onMudarTributo={setTributo}
            />
          )}
          {aba === 'comparar' && comparacao === 'lista' && (
            <CompararArrecadacao
              filtros={{ ...filtros, ano }}
              tributo={tributo}
              onMudarTributo={setTributo}
              selecoes={
                <>
                  {selecaoAno}
                  {selecaoBase}
                </>
              }
            />
          )}
          {aba === 'economia' && <EconomiaArrecadacao filtros={filtros} />}
          {aba === 'aliquotas' && (
            <div className="print:hidden flex flex-wrap gap-1.5" role="group" aria-label="Imposto">
              {REGRAS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={regra === r.id}
                  onClick={() => setRegra(r.id)}
                  className={classeBotao(regra === r.id)}
                >
                  {r.nome}
                </button>
              ))}
            </div>
          )}
          {aba === 'aliquotas' && regra === 'iss' && <AliquotasIssArrecadacao filtros={filtros} />}
          {aba === 'aliquotas' && regra === 'iptu' && <IptuMesmoImovelSecao filtros={filtros} />}
          {aba === 'legislacao' && <LegislacaoArrecadacao key={codigoBase} filtros={filtros} />}
          {aba === 'oportunidades' && !casoId && (
            <div
              className="print:hidden flex flex-wrap gap-1.5"
              role="group"
              aria-label="O que ver em Oportunidades"
            >
              {OPORTUNIDADES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={oportunidade === o.id}
                  onClick={() => setOportunidade(o.id)}
                  className={classeBotao(oportunidade === o.id)}
                >
                  {o.nome}
                </button>
              ))}
            </div>
          )}
          {aba === 'oportunidades' && !casoId && oportunidade !== 'casos' && (
            <PraticasArrecadacao
              key={oportunidade}
              filtros={filtros}
              dimensao={oportunidade}
            />
          )}
          {aba === 'oportunidades' && (casoId || oportunidade === 'casos') && (
            <InvestigacoesArrecadacao
              filtros={filtros}
              casoId={casoId}
            />
          )}
          {aba === 'fontes' && <QualidadeArrecadacao filtros={filtros} />}
        </>
      )}

      {casoId && escolhaDasCidades}
    </>
  );
};

export const ArrecadacaoView: React.FC<ArrecadacaoViewProps> = ({
  aba: abaEscolhida,
  caso,
  onAbrirCaso,
}) => {
  const { ehJoinville } = useCidadeAtiva();
  const consulta = useArrecadacao<CidadeArrecadacao[]>('cidades');
  const aba = abaDaArrecadacao({ aba: abaEscolhida, caso }, ehJoinville);
  const { nome, menu } = MODULOS.arrecadacao;
  const cidades = useMemo<CidadeFiltro[]>(
    () =>
      (consulta.dados ?? []).map((c) => ({
        codigo_ibge: c.codigo_ibge,
        nome: c.nome,
        uf: c.uf,
        is_principal: c.is_principal,
        populacao_estimada: c.populacao,
        ano_populacao_ibge: c.ano_populacao,
      })),
    [consulta.dados]
  );

  return (
    <div className="space-y-6">
      {/* O caso tem título próprio. */}
      {!caso && (
        <header>
          <h1 className="text-2xl sm:text-3xl novo:text-3xl font-bold novo:font-extrabold tracking-tight novo:tracking-normal text-slate-900">
            {aba === 'oportunidades' ? nome : menu.find((item) => item.id === aba)?.nome}
          </h1>
          {aba === 'oportunidades' && (
            <p className="mt-1 text-base text-slate-600">
              Onde a cidade pode arrecadar melhor com processo, gestão, treinamento e ferramenta, e
              como ela fica ao lado de outras cidades nas contas oficiais.
            </p>
          )}
        </header>
      )}

      {cidades.length === 0 ? (
        <SemResposta carregando={consulta.carregando} />
      ) : (
        <Painel cidades={cidades} aba={aba} casoId={caso ?? null} onAbrirCaso={onAbrirCaso} />
      )}
    </div>
  );
};
