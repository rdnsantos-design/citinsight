import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { ABORDAGEM, EM_2024, ETAPAS_DA_ABORDAGEM } from '../data/jornadaSeas';

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}
const PAGINA = '/cidadao/jornadas/abordagem-social';

test('a página separa o que tem número do que é só proposta', async () => {
  await abrir(PAGINA);
  expect(screen.getByText(/Só 3 das 11 etapas têm algum número/)).toBeTruthy();
  const etapas = screen.getByRole('region', { name: 'As 11 etapas' });
  expect(within(etapas).getAllByText('Tem número')).toHaveLength(3);
  expect(within(etapas).getAllByText('Tem regra escrita, sem número')).toHaveLength(2);
  expect(within(etapas).getAllByText('Sem dado')).toHaveLength(12);
  expect(ETAPAS_DA_ABORDAGEM.flatMap((e) => e.medidas)).toHaveLength(12);
  expect(screen.getByText(/20 perguntas preparadas, e nenhuma foi enviada/)).toBeTruthy();
});

test('os números de 2025 e de 2024 aparecem com o período, sem soma', async () => {
  await abrir(PAGINA);
  const numeros = screen.getByRole('region', { name: 'O que já tem número' });
  for (const n of ['4.546', '1.189', '1.862', '2.945', '1.752']) expect(within(numeros).getByText(n)).toBeTruthy();
  expect(within(numeros).getAllByText('(jan. a jun. de 2025)')).toHaveLength(2);
  expect(numeros.textContent).toContain('916 em 2024 e de 758');
  const soma = EM_2024.destinos.reduce((t, d) => t + d.valor, 0).toLocaleString('pt-BR');
  expect(numeros.textContent).not.toContain(soma);
});

test('a lista de jornadas e a página do serviço levam ao passo a passo', async () => {
  await abrir(`/cidadao/servicos/${ABORDAGEM}`);
  expect(screen.getByRole('link', { name: 'Ver etapa por etapa' }).getAttribute('href')).toBe(PAGINA);
  await abrir('/cidadao/jornadas');
  const secao = await screen.findByRole('region', { name: 'Um serviço, etapa por etapa' });
  expect(within(secao).getByRole('link', { name: 'Ver etapa por etapa' }).getAttribute('href')).toBe(PAGINA);
});
