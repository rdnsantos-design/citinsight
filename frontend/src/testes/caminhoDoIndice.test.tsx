import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import App from '../App';
import { ASSUNTOS, PERGUNTAS } from '../data/caminhoDoIndice';
import * as okrs from '../data/okrsLocalStore';
import { fimDoCicloPadrao } from '../data/okrsLocalStore';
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
  const dialogo = await screen.findByRole('dialog');
  expect(within(dialogo).getByText('Obesidade')).toBeTruthy();
  expect(within(dialogo).getByDisplayValue(fimDoCicloPadrao())).toBeTruthy();
});

test('assunto que já tem meta mostra o andamento e não oferece outra igual', async () => {
  const obesidade = ASSUNTOS.find((a) => a.assunto === 'Obesidade')!;
  const metas = vi.spyOn(okrs, 'carregarOkrs').mockReturnValue([
    {
      id: 'm', pastaSigla: obesidade.pasta, indicadorEstrategicoId: obesidade.id, indicadorOrigem: 'Obesidade',
      objetivo: 'Reduzir a obesidade', status: 'PLANEJADO', prazo: '2027-12-31', krs: [], criadoEm: '2026-12-29',
    } as unknown as okrs.OkrSalvoPasta,
  ]);
  abrir('/pastas/indicadores');
  fireEvent.click(await screen.findByRole('button', { name: 'Ver o caminho: Obesidade' }));
  expect(screen.getByText('Meta criada')).toBeTruthy();
  expect(screen.getByText('Reduzir a obesidade')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Criar meta' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Acompanhar na página da Pasta' }).getAttribute('href')).toContain('SES');
  metas.mockRestore();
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

test('Status do banco mostra a proposta com o número público e sem dono confirmado', async () => {
  abrir('/status-do-banco');
  fireEvent.change(await screen.findByLabelText('Nossa sugestão'), { target: { value: 'INDICADOR' } });
  expect(screen.getByText(/^34 indicadores estratégicos/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Pasta'), { target: { value: 'CAJ' } });
  expect(screen.getByText('319 litros por ligação por dia em 2025')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Ver a proposta: Litros de água/ }));
  expect(screen.getByText('A definir com a Pasta')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'PRONTO' } });
  expect(screen.getByText(/^0 indicadores estratégicos/)).toBeTruthy();
});

test('as propostas não entram na conta dos indicadores operacionais', () => {
  expect(Object.keys(PERGUNTAS).length).toBe(161);
  expect(ASSUNTOS.filter((a) => a.perguntas.length > 0).length).toBe(59);
  expect(ASSUNTOS.filter((a) => a.sugestao && a.situacao !== 'SEM_OPERACIONAL')).toEqual([]);
});

test('sem ação com fonte, a aba não mostra zero ação nem lista vazia', async () => {
  abrir('/pastas/indicadores');
  fireEvent.click(await screen.findByRole('tab', { name: 'Resumo da FEPESE e do CLP' }));
  expect(await screen.findByText(/Panorama Real da FEPESE/)).toBeTruthy();
  expect(screen.queryByText(/Ações que melhoram os índices/)).toBeNull();
  expect(screen.queryByText('Ações mapeadas')).toBeNull();
});
