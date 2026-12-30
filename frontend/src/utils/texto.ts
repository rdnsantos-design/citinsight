/** Para buscar e comparar nomes sem ligar para acento nem maiúscula. */
export const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
