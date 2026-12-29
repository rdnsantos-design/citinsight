import { calcularProgressoOkr, type OkrSalvoPasta } from '../../data/okrsLocalStore';
import { formatarPrazo, prazoVencido } from './CamposMeta';
import { ROTULO_STATUS } from './CicloMeta';

/** Em que pé está a meta: situação, avanço e prazo. */
export function andamentoDaMeta(meta: OkrSalvoPasta): string {
  const avanco = calcularProgressoOkr(meta);
  return [
    ROTULO_STATUS[meta.status],
    avanco === null ? 'sem avanço registrado' : `avanço de ${avanco}%`,
    meta.prazo
      ? `prazo ${formatarPrazo(meta.prazo)}${prazoVencido(meta) ? ' (vencido)' : ''}`
      : 'sem prazo',
  ].join(', ');
}
