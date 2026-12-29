import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';

/**
 * Busca agora e, se não der certo, de novo quando o servidor se conectar. A conexão costuma ser
 * confirmada com a primeira busca ainda em curso: nesse caso, espera o resultado dela em vez de
 * pedir tudo outra vez. `buscar` devolve true quando os dados chegaram.
 */
export function buscarAoConectar(buscar: () => Promise<boolean>): () => void {
  let ativo = true;
  let emCurso = false;
  let chegou = false;
  let conectouDurante = false;

  const rodar = async () => {
    emCurso = true;
    conectouDurante = false;
    chegou = await buscar().catch(() => false);
    emCurso = false;
    if (ativo && !chegou && conectouDurante) void rodar();
  };
  const aoConectar = () => {
    if (emCurso) conectouDurante = true;
    else if (!chegou) void rodar();
  };

  void rodar();
  window.addEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
  return () => {
    ativo = false;
    window.removeEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
  };
}
