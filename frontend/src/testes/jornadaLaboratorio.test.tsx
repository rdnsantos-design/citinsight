import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { COLETA, ETAPAS_DO_EXAME, FALTAS, PERGUNTAS } from '../data/jornadaLaboratorio';

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}

test('as taxas de falta batem com as contagens, nos dois anos', () => {
  for (const { antes, agora } of FALTAS)
    for (const { faltas, agendamentos, taxa } of [antes, agora])
      expect(Math.round((10000 * faltas) / agendamentos) / 100).toBe(taxa);
});

test('a página separa o que tem número do que é só proposta', async () => {
  await abrir('/cidadao/jornadas/exame-de-laboratorio');
  expect(screen.getByText(/Só 2 das 10 etapas têm algum número/)).toBeTruthy();
  const etapas = screen.getByRole('region', { name: 'As 10 etapas' });
  expect(within(etapas).getAllByText('Tem número')).toHaveLength(2);
  expect(within(etapas).getAllByText('Sem dado')).toHaveLength(11);
  expect(ETAPAS_DO_EXAME.flatMap((e) => e.medidas)).toHaveLength(11);
  expect(screen.getByText(/20 perguntas preparadas, e nenhuma foi enviada/)).toBeTruthy();
  expect(PERGUNTAS.filter((p) => p.primeira)).toHaveLength(5);
});

test('a lista de jornadas e a página do serviço levam ao passo a passo', async () => {
  await abrir(`/cidadao/servicos/${COLETA}`);
  const link = screen.getByRole('link', { name: 'Da coleta ao resultado do exame' });
  expect(link.getAttribute('href')).toBe('/cidadao/jornadas/exame-de-laboratorio');
});
