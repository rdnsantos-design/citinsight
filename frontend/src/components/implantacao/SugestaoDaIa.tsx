import React, { useState } from 'react';
import { formatarDia } from '../../data/cobrancasStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import { pedirProposta, propostaPedida } from '../../data/propostasPedidas';
import type { CandidataPrioridade } from '../../services/metasApi';
import { comUnidade } from '../metas/CamposMeta';
import { SeloRascunho } from '../dados/SeloRascunho';
import { PEDIR_A_IA } from './comum';

/** A opinião da IA sobre um assunto. Só aparece quando a prefeita pede. */
export const SugestaoDaIa: React.FC<{ tema: CandidataPrioridade; ciclo: string }> = ({ tema, ciclo }) => {
  const [aberta, setAberta] = useState(false);
  const [proposta, setProposta] = useState(() => propostaPedida(tema.id, ciclo));
  const [pedindo, setPedindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const pedirMeta = async () => {
    setPedindo(true);
    setErro(null);
    try {
      setProposta(await pedirProposta(tema.pastaSigla, tema.id, ciclo));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setPedindo(false);
    }
  };

  if (!aberta) {
    return (
      <button
        type="button"
        onClick={() => {
          setAberta(true);
          if (tema.indicador && !proposta) void pedirMeta();
        }}
        className={`${PEDIR_A_IA} sm:w-auto`}
      >
        Ver o que a IA diz deste assunto
      </button>
    );
  }

  const principal = proposta?.resultados.find((r) => r.valor_alvo !== null);
  return (
    <section
      aria-label="Sugestão da IA"
      className="max-w-3xl rounded-xl bg-violet-50 p-4 sm:p-5 space-y-2 text-sm sm:text-base leading-relaxed text-violet-950"
    >
      <SeloRascunho />
      <p className="font-semibold">
        {tema.sugerida
          ? 'A IA também escolheria este assunto.'
          : 'A IA não escolheria este assunto agora.'}
      </p>
      {tema.motivoSugestao && <p>{tema.motivoSugestao}</p>}
      <div role="status">
        {!tema.indicador && <p>Sem o número na biblioteca da Pasta, a IA não calcula uma meta.</p>}
        {pedindo && <p>Calculando uma meta para {ciclo}…</p>}
        {proposta && principal && (
          <>
            <p>
              <strong>Meta possível:</strong> {principal.descricao.replace(/\.$/, '')}
              {principal.valor_inicial !== null && `, de ${comUnidade(principal.valor_inicial, principal.unidade)}`}{' '}
              para {comUnidade(principal.valor_alvo as number, principal.unidade)}, até {formatarDia(`${ciclo}-12-31`)}.
            </p>
            <p>{principal.base_do_alvo}</p>
            <p>Você ajusta a meta no próximo passo, e a Pasta precisa confirmar.</p>
          </>
        )}
        {proposta && !principal && <p>A IA não encontrou base para propor um alvo.</p>}
      </div>
      {erro && (
        <p role="alert">
          A meta não veio. {erro}{' '}
          <button type="button" onClick={() => void pedirMeta()} className="font-semibold underline">
            Tentar de novo
          </button>
        </p>
      )}
    </section>
  );
};
