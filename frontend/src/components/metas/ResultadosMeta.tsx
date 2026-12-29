import React, { useState } from 'react';
import { Check } from 'lucide-react';
import {
  atualizarOkr,
  calcularProgressoOkr,
  mensagemDeErro,
  statusPeloProgresso,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { dadoCongelado } from '../../data/dadosDesatualizados';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { ControleProgresso, ErroAoSalvarMeta } from './AcessoMetas';
import { comUnidade, descreverAlvo } from './CamposMeta';
import { EvolucaoMeta, MedicaoKr, PlanoDeAcao, krTemMedicao } from './CicloMeta';

/** Avanço, medições, plano e histórico de uma meta. Igual em Metas e Projetos e na página da Pasta. */
export const ResultadosMeta: React.FC<{ okr: OkrSalvoPasta; editavel: boolean }> = ({
  okr,
  editavel,
}) => {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const progresso = calcularProgressoOkr(okr);
  const mesCobrado = useAcompanhamento()?.itens.find(
    (i) => i.metaId === okr.id && i.tipo === 'MEDICAO' && i.fase !== 'ENCERRADA' && i.fase !== 'CONGELADA'
  )?.periodo;
  const medidos = okr.krs.filter(
    (kr) => kr.progressoPct !== null || typeof kr.valorAtual === 'number'
  ).length;
  const congelada = dadoCongelado(okr.indicadorEstrategicoId) !== null;
  const desativado = !editavel || salvando || congelada;

  const gravar = async (
    krId: string,
    progressoPct: number | null,
    medicao: { valorInicial?: number; valorAtual?: number; medidoEm?: string } = {}
  ) => {
    const krs = okr.krs.map((kr) => (kr.id === krId ? { ...kr, progressoPct, ...medicao } : kr));
    setSalvando(true);
    setErro(null);
    try {
      await atualizarOkr(okr.id, { krs, status: statusPeloProgresso(krs) });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      throw falha;
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      {congelada && (
        <div className="flex flex-wrap items-center gap-2">
          <SeloDesatualizado chave={okr.indicadorEstrategicoId} />
          <AcoesCongeladas chave={okr.indicadorEstrategicoId} />
        </div>
      )}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">
            Avanço da meta
            {medidos < okr.krs.length && ` (${medidos} de ${okr.krs.length} resultados medidos)`}
          </span>
          <span className="font-bold text-slate-900 tabular-nums">
            {progresso === null ? 'Ainda sem medição' : `${progresso}%`}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              progresso === 100 ? 'bg-emerald-600' : 'bg-teal-600'
            }`}
            style={{ width: `${progresso ?? 0}%` }}
          />
        </div>
      </div>

      <ErroAoSalvarMeta mensagem={erro} />

      <div className="space-y-2.5 pt-1">
        {okr.krs.map((kr, idx) => (
          <div
            key={kr.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="text-slate-800 leading-relaxed">
                  <span className="font-mono font-bold text-teal-800 mr-1.5">Resultado {idx + 1}:</span>
                  {kr.descricao}
                </p>
                {descreverAlvo(kr) && (
                  <p className="text-[11px] text-slate-600">
                    Alvo: <span className="font-semibold text-slate-800">{descreverAlvo(kr)}</span>
                  </p>
                )}
                <p className="text-[11px] text-slate-500">
                  Ponto de partida:{' '}
                  {kr.baselineTexto ??
                    (typeof kr.valorInicial === 'number'
                      ? comUnidade(kr.valorInicial, kr.unidadeAlvo)
                      : 'não informado')}
                </p>
              </div>
              <span className="font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {kr.progressoPct === null ? '—' : comUnidade(kr.progressoPct, '%')}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {krTemMedicao(kr) ? (
                <MedicaoKr
                  kr={kr}
                  rotulo={`Resultado ${idx + 1}`}
                  desativado={desativado}
                  mesCobrado={mesCobrado}
                  onGravar={(novo, medicao) => gravar(kr.id, novo, medicao)}
                />
              ) : (
                <ControleProgresso
                  rotulo={`Progresso do resultado ${idx + 1}`}
                  valor={kr.progressoPct ?? 0}
                  desativado={desativado}
                  onGravar={(valor) => gravar(kr.id, valor)}
                />
              )}
              {kr.progressoPct === 100 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                  <Check className="w-3.5 h-3.5" />
                  Atingido
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {okr.planoAcao && okr.planoAcao.length > 0 && <PlanoDeAcao okr={okr} />}
      <EvolucaoMeta okr={okr} />
    </>
  );
};
