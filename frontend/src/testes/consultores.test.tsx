import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
import { CONSULTORES_POR_PASTA, PASTAS_COM_CONSULTOR } from '../data/consultores';
import { obterModeloOkr } from '../data/okrsLocalStore';

test('cada arquivo de Pasta é encontrado sozinho, na ordem de sempre', () => {
  expect(PASTAS_COM_CONSULTOR).toEqual(expect.arrayContaining(['SAMA', 'SES', 'SED', 'SEINFRA', 'SITEC']));
  expect(PASTAS_COM_CONSULTOR[0]).toBe('SAMA');
  const ids = Object.values(CONSULTORES_POR_PASTA).flatMap((c) => c.matrizIpa.map((item) => item.id));
  for (const consultor of Object.values(CONSULTORES_POR_PASTA)) {
    expect(ids).toEqual(expect.arrayContaining(Object.keys(consultor.termosIpa ?? {})));
  }
  expect(obterModeloOkr('SEFAZ')?.pastaSigla).toBe('SEFAZ');
});

// O jsdom não rola a página.
Element.prototype.scrollIntoView = () => undefined;

test.each([
  ['SEFAZ', /a biblioteca desta Pasta tem \d+ fichas com fonte/],
  ['PGM', /ainda não possui calibração dedicada/],
])('sem servidor, o resumo da %s diz a verdade sobre a biblioteca', async (sigla, texto) => {
  render(<LowPolyAssistant pastaSigla={sigla} />);
  fireEvent.change(await screen.findByLabelText(`Pergunte à IA da ${sigla}`, { selector: 'input' }), {
    target: { value: `Qual o diagnóstico da Pasta ${sigla}?` },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Perguntar' }));
  expect(await screen.findByText(texto)).toBeTruthy();
});
