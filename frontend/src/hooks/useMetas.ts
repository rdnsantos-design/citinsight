import { useEffect, useState } from 'react';
import { OKRS_UPDATED_EVENT, carregarOkrs, type OkrSalvoPasta } from '../data/okrsLocalStore';

/** As metas gravadas, sempre atuais: mudam quando alguém salva ou quando o servidor responde. */
export function useMetas(): OkrSalvoPasta[] {
  const [metas, setMetas] = useState(carregarOkrs);
  useEffect(() => {
    const atualizar = () => setMetas(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);
  return metas;
}
