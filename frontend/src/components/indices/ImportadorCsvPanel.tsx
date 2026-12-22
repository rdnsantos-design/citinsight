import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PlayCircle,
  Search,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  analisarTextoCsv,
  gerarTemplateCsv,
  lerArquivoCsvComFallback,
  type CsvImportAnalysis,
} from '../../utils/csvIndicesParser';

function formatarNumero(valor: number | null, casas = 2): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function baixarCsv(filename: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ImportadorCsvPanel: React.FC = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erroLeitura, setErroLeitura] = useState<string | null>(null);
  const [analise, setAnalise] = useState<CsvImportAnalysis | null>(null);
  const [isSimulacao, setIsSimulacao] = useState(false);
  const [peerSelecionado, setPeerSelecionado] = useState<string>('');
  const [buscaPeer, setBuscaPeer] = useState<string>('');

  const processarArquivo = async (file: File) => {
    setErroLeitura(null);
    setLoading(true);
    setIsSimulacao(false);
    try {
      const resultado = await lerArquivoCsvComFallback(file);
      setAnalise(resultado);
      const primeiroPeer = resultado.municipiosLista.find(
        (m) => m.chave !== resultado.joinvilleRow?.chave,
      );
      setPeerSelecionado(primeiroPeer?.chave ?? '');
      setBuscaPeer('');
    } catch (err) {
      setErroLeitura(
        err instanceof Error ? err.message : 'Não foi possível ler o arquivo CSV selecionado.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processarArquivo(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processarArquivo(file);
    }
  };

  const handleTestarExemplo = async () => {
    setErroLeitura(null);
    setLoading(true);
    try {
      const modelo = gerarTemplateCsv('ips');
      const resultado = await analisarTextoCsv(
        modelo.content,
        'simulacao_ips_brasil_2027_exemplo.csv',
      );
      setAnalise(resultado);
      setIsSimulacao(true);
      const floripa = resultado.municipiosLista.find((m) =>
        m.municipio.toLowerCase().includes('florian'),
      );
      setPeerSelecionado(floripa?.chave ?? resultado.municipiosLista[1]?.chave ?? '');
      setBuscaPeer('');
    } catch (err) {
      setErroLeitura(
        err instanceof Error ? err.message : 'Erro ao executar a simulação local.',
      );
    } finally {
      setLoading(false);
    }
  };

  const peersFiltrados = useMemo(() => {
    if (!analise) return [];
    const termo = buscaPeer.trim().toLowerCase();
    return analise.municipiosLista
      .filter((m) => m.chave !== analise.joinvilleRow?.chave)
      .filter((m) => {
        if (!termo) return true;
        return (
          m.municipio.toLowerCase().includes(termo) ||
          m.uf.toLowerCase().includes(termo) ||
          (m.ibge ?? '').includes(termo)
        );
      })
      .slice(0, 120);
  }, [analise, buscaPeer]);

  const peerAtual = useMemo(() => {
    if (!analise || !peerSelecionado) return null;
    return analise.municipiosLista.find((m) => m.chave === peerSelecionado) ?? null;
  }, [analise, peerSelecionado]);

  const deltaNotaPrincipal = useMemo(() => {
    if (
      !analise ||
      analise.joinvilleRow?.notaPrincipal === null ||
      analise.joinvilleRow?.notaPrincipal === undefined ||
      analise.baseJoinvilleNota === null
    ) {
      return null;
    }
    return Number((analise.joinvilleRow.notaPrincipal - analise.baseJoinvilleNota).toFixed(3));
  }, [analise]);

  const deltaPosicaoBr = useMemo(() => {
    if (
      !analise ||
      analise.uploadJoinvillePosicaoBr === null ||
      analise.baseJoinvillePosicaoBr === null
    ) {
      return null;
    }
    // Positivo = melhorou posições no ranking
    return analise.baseJoinvillePosicaoBr - analise.uploadJoinvillePosicaoBr;
  }, [analise]);

  return (
    <div className="space-y-5">
      {/* Cabeçalho e barra de templates */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900">
              Importador Local de Planilhas CSV (Validação e Comparativo Imediato)
            </h2>
            <p className="text-sm text-slate-600">
              Envie novas edições de IPS Brasil, Ranking CSC ou IEGM (TCE-SC) diretamente no
              navegador. O validador detecta codificação UTF-8/ISO-8859-1, delimitador, duplicidade
              SHA-256 e compara Joinville (IBGE 4209102) instantaneamente contra a base oficial
              consolidada.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const t = gerarTemplateCsv('ips');
                baixarCsv(t.filename, t.content);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Modelo IPS
            </button>
            <button
              type="button"
              onClick={() => {
                const t = gerarTemplateCsv('csc');
                baixarCsv(t.filename, t.content);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Modelo CSC
            </button>
            <button
              type="button"
              onClick={() => {
                const t = gerarTemplateCsv('iegm');
                baixarCsv(t.filename, t.content);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Modelo IEGM
            </button>
            <button
              type="button"
              onClick={() => void handleTestarExemplo()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Testar exemplo IPS (Simulação)
            </button>
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`mt-4 border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            dragging
              ? 'border-blue-500 bg-blue-50/60'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.txt,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">
              {loading
                ? 'Validando estrutura e calculando SHA-256...'
                : 'Arraste um arquivo CSV aqui ou clique para selecionar do computador'}
            </p>
            <p className="text-xs text-slate-500">
              Processamento 100% local no navegador · Suporta separadores ponto e vírgula (;),
              vírgula (,) ou TAB · Sem sobrescrever a base consolidada
            </p>
          </div>
        </div>

        {erroLeitura && (
          <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{erroLeitura}</span>
          </div>
        )}
      </div>

      {analise && (
        <>
          {/* Aviso claro quando for simulação */}
          {isSimulacao && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Arquivo de teste local (simulação):</strong> os valores abaixo são de um
                  CSV modelo sintético para demonstração do validador e não representam edição
                  oficial publicada.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnalise(null);
                  setIsSimulacao(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpar
              </button>
            </div>
          )}

          {/* Resumo de validação e metadados do arquivo */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {analise.filename}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {(analise.tamanhoBytes / 1024).toFixed(1)} KB · {analise.encoding} ·
                    Delimitador {analise.delimitador === '\t' ? 'TAB' : `"${analise.delimitador}"`}{' '}
                    · SHA-256 <span className="font-mono text-slate-700">{analise.sha256Curto}</span>
                  </p>
                </div>
              </div>
              {!isSimulacao && (
                <button
                  type="button"
                  onClick={() => setAnalise(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Descartar arquivo
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {analise.validacoes.map((v, idx) => (
                <div
                  key={`${v.titulo}-${idx}`}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5"
                >
                  {v.status === 'ok' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {v.status === 'warning' && (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  {v.status === 'error' && (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{v.titulo}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{v.detalhe}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* KPIs de comparativo imediato: Upload vs Base Consolidada */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">
                Joinville no Upload ({analise.notaPrincipalLabel})
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {analise.joinvilleRow?.notaPrincipal !== null &&
                analise.joinvilleRow?.notaPrincipal !== undefined
                  ? formatarNumero(
                      analise.joinvilleRow.notaPrincipal,
                      analise.tipoDetectado === 'IEGM_MUNICIPAL' ||
                        analise.tipoDetectado === 'IEGM_UF_TRIBUNAL'
                        ? 2
                        : 2,
                    )
                  : analise.uploadJoinvillePosicaoBr !== null
                    ? `#${analise.uploadJoinvillePosicaoBr}`
                    : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {analise.joinvilleEncontrado
                  ? `${analise.joinvilleRow?.municipio} (${analise.joinvilleRow?.uf || 'SC'})`
                  : 'Município 4209102 não encontrado'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">
                Delta vs {analise.baseReferenciaLabel}
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <p
                  className={`text-2xl font-bold tabular-nums ${
                    deltaNotaPrincipal === null
                      ? 'text-slate-900'
                      : deltaNotaPrincipal >= 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                  }`}
                >
                  {deltaNotaPrincipal !== null
                    ? `${deltaNotaPrincipal >= 0 ? '+' : ''}${formatarNumero(deltaNotaPrincipal, 2)}`
                    : '—'}
                </p>
                {deltaNotaPrincipal !== null &&
                  (deltaNotaPrincipal >= 0 ? (
                    <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-red-600" />
                  ))}
              </div>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Base consolidada:{' '}
                {analise.baseJoinvilleNota !== null
                  ? formatarNumero(analise.baseJoinvilleNota, 2)
                  : 'não publicada'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Posição Brasil no Recorte CSV</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {analise.uploadJoinvillePosicaoBr !== null
                  ? `${analise.uploadJoinvillePosicaoBr}º`
                  : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {analise.baseJoinvillePosicaoBr !== null
                  ? `Base oficial: ${analise.baseJoinvillePosicaoBr}º`
                  : `Total de linhas: ${analise.totalLinhas.toLocaleString('pt-BR')}`}
                {deltaPosicaoBr !== null &&
                  ` (${deltaPosicaoBr >= 0 ? '+' : ''}${deltaPosicaoBr} pos.)`}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500">Posição SC no Recorte CSV</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {analise.uploadJoinvillePosicaoSc !== null
                  ? `${analise.uploadJoinvillePosicaoSc}º SC`
                  : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {analise.totalMunicipiosScUpload > 0
                  ? `Entre ${analise.totalMunicipiosScUpload} registros de SC no arquivo`
                  : 'Coluna UF sem registros de SC'}
              </p>
            </div>
          </div>

          {/* Tabela lado a lado: Joinville Upload vs Base Consolidada + Comparação com Município Peer */}
          {analise.joinvilleRow && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Comparativo por Indicador / Coluna Numérica
                  </h3>
                  <p className="text-xs text-slate-500">
                    Confronto direto entre o CSV enviado, a base oficial de Joinville e qualquer
                    município par presente no arquivo.
                  </p>
                </div>

                {analise.municipiosLista.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={buscaPeer}
                        onChange={(e) => setBuscaPeer(e.target.value)}
                        placeholder="Filtrar cidade par..."
                        className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 w-44"
                      />
                    </div>
                    <select
                      aria-label="Selecionar município para comparação"
                      value={peerSelecionado}
                      onChange={(e) => setPeerSelecionado(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-500 max-w-56"
                    >
                      <option value="">Sem cidade par</option>
                      {peersFiltrados.map((m) => (
                        <option key={m.chave} value={m.chave}>
                          {m.municipio}
                          {m.uf ? ` (${m.uf})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Indicador / Coluna</th>
                      <th className="py-2.5 px-4 text-right">Joinville (CSV)</th>
                      <th className="py-2.5 px-4 text-right">Base Consolidada</th>
                      <th className="py-2.5 px-4 text-right">Delta (CSV vs Base)</th>
                      {peerAtual && (
                        <>
                          <th className="py-2.5 px-4 text-right">
                            {peerAtual.municipio}
                            {peerAtual.uf ? ` (${peerAtual.uf})` : ''}
                          </th>
                          <th className="py-2.5 px-4 text-right">Joinville vs Par</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {analise.comparacoes.slice(0, 40).map((row) => {
                      const valorPeer = peerAtual ? (peerAtual.metricas[row.campo] ?? null) : null;
                      const deltaPeer =
                        row.valorUpload !== null && valorPeer !== null
                          ? Number((row.valorUpload - valorPeer).toFixed(2))
                          : null;
                      const deltaPositivo = row.delta !== null && row.delta > 0;
                      const deltaNegativo = row.delta !== null && row.delta < 0;

                      return (
                        <tr key={row.campo} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900">{row.label}</p>
                            {row.label !== row.campo && (
                              <p className="text-xs text-slate-500">Coluna CSV: {row.campo}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums">
                            {formatarNumero(row.valorUpload, row.melhorSeMenor ? 0 : 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right text-slate-600 tabular-nums">
                            {formatarNumero(row.valorBase, row.melhorSeMenor ? 0 : 2)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-medium tabular-nums">
                            {row.delta === null ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <span
                                className={
                                  deltaPositivo
                                    ? 'text-emerald-700'
                                    : deltaNegativo
                                      ? 'text-red-700'
                                      : 'text-slate-600'
                                }
                              >
                                {row.delta > 0 ? '+' : ''}
                                {formatarNumero(row.delta, row.melhorSeMenor ? 0 : 2)}
                              </span>
                            )}
                          </td>
                          {peerAtual && (
                            <>
                              <td className="py-2.5 px-4 text-right text-slate-700 tabular-nums">
                                {formatarNumero(valorPeer, row.melhorSeMenor ? 0 : 2)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-medium tabular-nums">
                                {deltaPeer === null ? (
                                  <span className="text-slate-400">—</span>
                                ) : (
                                  <span
                                    className={
                                      deltaPeer >= 0 ? 'text-emerald-700' : 'text-red-700'
                                    }
                                  >
                                    {deltaPeer > 0 ? '+' : ''}
                                    {formatarNumero(deltaPeer, 2)}
                                  </span>
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                    {analise.comparacoes.length === 0 && (
                      <tr>
                        <td
                          colSpan={peerAtual ? 6 : 4}
                          className="py-6 px-4 text-center text-xs text-slate-500"
                        >
                          Nenhuma coluna numérica comparável encontrada para Joinville neste CSV.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
