import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import App from '../App';
import { limparConversa } from '../data/colegiadoStore';

const RESPOSTA = {
  modo: 'LLM',
  resposta: 'Há fila nas creches [1].',
  pastas: [
    { sigla: 'SED', nome: 'Educação', texto: 'Havia 4.713 crianças na fila em 2026 [1].', sugestao: false },
    { sigla: 'SAS', nome: 'Assistência Social', texto: 'Pode ajudar com as famílias.', sugestao: true },
  ],
  falta: [{ texto: 'Custo de cada vaga', pasta: 'SED' }],
  fontes: [
    {
      numero: 1,
      tipo: 'ficha',
      titulo: 'Fila de espera por creche em Joinville',
      origem: 'Diagnóstico da Educação Pública',
      pasta: 'SED',
      url: 'https://exemplo.invalid/fila',
      caso: null,
      aguarda_revisao: true,
    },
  ],
  diretriz: null,
};

/** Só o Colegiado responde; o resto do servidor segue fora do ar. */
function servidor(...respostas: { status?: number; corpo: unknown }[]) {
  const pedidos: { pergunta: string; historico: unknown[] }[] = [];
  vi.stubGlobal('fetch', async (url: string, opcoes?: RequestInit) => {
    if (!String(url).endsWith('/assistant/colegiado')) throw new TypeError('Servidor fora do ar no teste');
    pedidos.push(JSON.parse(String(opcoes?.body)));
    const { status = 200, corpo } = respostas.shift()!;
    return new Response(JSON.stringify(corpo), { status });
  });
  return pedidos;
}

async function perguntar(texto: string) {
  const campo = await screen.findByRole('textbox');
  fireEvent.change(campo, { target: { value: texto } });
  const botao = await screen.findByRole('button', { name: 'Perguntar' });
  await vi.waitFor(() => expect((botao as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(botao);
}

beforeEach(() => {
  limparConversa();
  window.history.replaceState(null, '', '/colegiado');
});

test('mostra a resposta, as Pastas, o que falta e as fontes, e guarda a conversa', async () => {
  const pedidos = servidor({ corpo: RESPOSTA }, { corpo: { ...RESPOSTA, resposta: 'Falta o custo.' } });
  render(<App />);
  await perguntar('Como estão as creches?');

  expect(await screen.findByRole('heading', { name: 'Como estão as creches?' })).toBeTruthy();
  expect(screen.getByText('Sugestão da IA, sem fonte.')).toBeTruthy();
  expect(screen.getByText('Custo de cada vaga')).toBeTruthy();
  const fonte = screen.getByRole('link', { name: 'Fila de espera por creche em Joinville' });
  expect(fonte.getAttribute('href')).toBe('https://exemplo.invalid/fila');
  expect(screen.getAllByRole('button', { name: 'Ver a fonte 1' })).toHaveLength(2);

  await perguntar('E quanto custa?');
  expect(await screen.findByText('Falta o custo.')).toBeTruthy();
  expect(pedidos[1].historico).toHaveLength(1);

  // Abrir uma Pasta e voltar não perde a conversa.
  const parte = (nome: string) => within(screen.getByRole('navigation', { name: nome }));
  fireEvent.click(parte('Módulos').getByText('Arrecadação'));
  fireEvent.click(parte('Módulos').getByText('Gestão'));
  fireEvent.click(parte('Gestão').getByText('Colegiado'));
  expect(await screen.findByRole('heading', { name: 'E quanto custa?' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Como estão as creches?' }));
  expect(await screen.findByRole('heading', { name: 'Como estão as creches?' })).toBeTruthy();
});

test('sem IA, avisa e mantém a pergunta no campo', async () => {
  servidor({ corpo: { ...RESPOSTA, modo: 'SEM_IA', resposta: 'A IA não respondeu agora.', pastas: [], falta: [], fontes: [] } });
  render(<App />);
  await perguntar('Como estão as creches?');
  expect((await screen.findByRole('alert')).textContent).toContain('A IA não respondeu agora.');
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Como estão as creches?');
});

test('com os códigos ligados, pede o código', async () => {
  servidor({ status: 401, corpo: { detail: 'Código do consultor inválido ou ausente.' } });
  render(<App />);
  await perguntar('Como estão as creches?');
  expect(await screen.findByLabelText('Código do consultor')).toBeTruthy();
});
