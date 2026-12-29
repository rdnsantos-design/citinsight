import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { ASSUNTOS, PERGUNTAS } from '../data/caminhoDoIndice';
import { calcularLacunasOperacionais } from '../data/lacunasOperacionaisData';

const abrir = (endereco: string) => {
  window.history.replaceState(null, '', endereco);
  render(<App />);
};

test('toda pergunta ligada existe, e nenhuma coleta aparece como automática sem confirmação', () => {
  for (const a of ASSUNTOS) for (const codigo of a.perguntas) expect(PERGUNTAS[codigo]).toBeTruthy();
  expect(Object.values(PERGUNTAS).filter((p) => p.coleta === 'AUTOMATICA')).toEqual([]);
});

test('a página da Pasta usa a mesma situação de Do índice à meta', () => {
  const { itens } = calcularLacunasOperacionais(null);
  const situacao = (id: string) => itens.find((i) => i.id === id)?.status;
  // Estavam como prontos, sem pergunta da FEPESE que sustentasse.
  expect(situacao('csc-csc_sau_prontuario_eletronico')).toBe('INEXISTENTE');
  expect(situacao('ips-empregados_ensino_superior')).toBe('INEXISTENTE');
  expect(situacao('ips-homicidios')).toBe('PRONTO');
});

test('Do índice à meta abre pelos sem indicador operacional e cria a meta', async () => {
  abrir('/pastas/indicadores');
  const sem = await screen.findByRole('button', { name: /Sem indicador operacional/ });
  expect(sem.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Ver o caminho: Obesidade' }));
  fireEvent.click(screen.getByRole('button', { name: 'Criar meta' }));
  expect(within(await screen.findByRole('dialog')).getByText('Obesidade')).toBeTruthy();
});

test('assunto com dado congelado não oferece meta', async () => {
  abrir('/pastas/indicadores');
  fireEvent.change(await screen.findByLabelText('Pasta'), { target: { value: 'SEPUR' } });
  fireEvent.click(screen.getByRole('button', { name: /Definido, falta construir/ }));
  fireEvent.click(screen.getByRole('button', { name: /Praças e Parques/ }));
  expect(screen.getByText('Ações congeladas')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Criar meta' })).toBeNull();
});

test('Status do banco filtra pela coleta e mostra só os indicadores que servem', async () => {
  abrir('/status-do-banco');
  fireEvent.change(await screen.findByLabelText('Coleta'), { target: { value: 'SEM_ACESSO' } });
  expect(screen.getAllByText('Não, ainda sem acesso ao dado').length).toBeGreaterThan(0);
  expect(screen.queryByText('Não, depende de planilha')).toBeNull();
});

test('sem ação com fonte, a aba não mostra zero ação nem lista vazia', async () => {
  abrir('/pastas/indicadores');
  fireEvent.click(await screen.findByRole('tab', { name: 'Resumo da FEPESE e do CLP' }));
  expect(await screen.findByText(/Panorama Real da FEPESE/)).toBeTruthy();
  expect(screen.queryByText(/Ações que melhoram os índices/)).toBeNull();
  expect(screen.queryByText('Ações mapeadas')).toBeNull();
});
