import type { PastaConsultorData } from '../../types/pastaConsultor';
import { samaConsultorData } from './samaConsultorData';

// Futuras Pastas entram aqui sem alterar nenhum componente React:
// import { sesConsultorData } from './sesConsultorData';
// import { seinfraConsultorData } from './seinfraConsultorData';

export const CONSULTORES_POR_PASTA: Record<string, PastaConsultorData> = {
  SAMA: samaConsultorData,
};

export const PASTAS_COM_CONSULTOR = Object.keys(CONSULTORES_POR_PASTA);
