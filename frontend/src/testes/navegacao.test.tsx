import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';

const abrir = (endereco: string) => {
  window.history.replaceState(null, '', endereco);
  return render(<App />);
};
const menu = () => within(screen.getByRole('navigation', { name: 'Navegação principal' }));
const caminho = () =>
  screen.getByRole('navigation', { name: 'Caminho de navegação' }).textContent ?? '';

test('o botão Voltar retorna à tela anterior', async () => {
  abrir('/');
  fireEvent.click(menu().getByText('Arrecadação'));
  expect(window.location.pathname).toBe('/arrecadacao');
  fireEvent.click(menu().getByText('Metas e Projetos'));
  expect(window.location.pathname).toBe('/metas');

  act(() => window.history.back());
  await waitFor(() => expect(caminho()).toContain('Arrecadação'));
  act(() => window.history.back());
  await waitFor(() => expect(caminho()).toContain('Visão da Prefeita'));
});

test('o link de uma Pasta abre direto na aba pedida', async () => {
  abrir('/pastas/SED?aba=metas');
  const aba = await screen.findByRole('tab', { selected: true });
  expect(aba.textContent).toMatch(/OKRs/);
  expect(caminho()).toContain('SED');
  expect(document.title).toContain('SED');
});

test('trocar o filtro de Pasta em Metas muda o endereço sem criar passo no Voltar', async () => {
  abrir('/metas');
  const passos = window.history.length;
  fireEvent.change(await screen.findByLabelText('Filtrar por Pasta'), { target: { value: 'SES' } });
  expect(window.location.search).toBe('?pasta=SES');
  expect(window.history.length).toBe(passos);
});

test('dados desatualizados abrem por cima e o Voltar da página retorna à mesma tela', async () => {
  abrir('/indices/ips-2026');
  fireEvent.click((await screen.findAllByText('Ver quais'))[0]);
  expect(window.location.pathname).toBe('/dados-desatualizados');
  fireEvent.click(await screen.findByRole('button', { name: 'Voltar para onde eu estava' }));
  await waitFor(() => expect(window.location.pathname).toBe('/indices/ips-2026'));
});

test('endereço errado mostra um aviso, e não uma tela em branco', () => {
  abrir('/nao-existe');
  expect(screen.getByText('Esta página não existe')).toBeTruthy();
});
