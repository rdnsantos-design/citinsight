import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { FICHAS } from '../data/cartaServicos';
import { AVISOS, ETAPAS, JORNADAS, RELACOES, nomeDoServico, papelDe } from '../data/jornadasServicos';
import { OBSERVADOS } from '../data/servicosObservados';

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}

test('os 94 têm etapa, e a jornada não vira serviço', () => {
  expect(ETAPAS.map((e) => e.id).sort()).toEqual(OBSERVADOS.map((o) => o.id).sort());
  for (const e of ETAPAS) expect(papelDe(e).passos.length).toBeGreaterThan(2);
  expect(FICHAS).toHaveLength(486);
  const ids = [...JORNADAS.flatMap((j) => j.servicos), ...RELACOES.flatMap((r) => [r.de, r.para]).filter((p) => !p.nome).map((p) => p.id)];
  for (const id of ids) expect(nomeDoServico(id)).not.toBe(id);
});

test('a tela mostra os caminhos sem somar e separa canal de serviço', async () => {
  expect((await abrir('/cidadao/jornadas')).textContent).toBe('Jornadas');
  expect(screen.getByText(/23 dos 94 serviços se juntam em 9 caminhos/)).toBeTruthy();
  const caminhos = screen.getByRole('region', { name: 'Os 9 caminhos' });
  expect(within(caminhos).getAllByText('hipótese')).toHaveLength(9);
  expect(within(caminhos).queryByText(/Joinville Fácil/)).toBeNull();
  expect(screen.getByRole('region', { name: '10 serviços só informam' })).toBeTruthy();
});

test('a página do serviço diz etapa, o que se conta e o que não somar', async () => {
  await abrir('/cidadao/servicos/requerer-certificado-de-vistoria-e-conclusao-de-obra-cvco');
  const bloco = screen.getByRole('region', { name: 'Onde entra na jornada da pessoa' });
  expect(bloco.textContent).toContain('A obra passa por vistoria e recebe o certificado.');
  expect(within(bloco).getByRole('link', { name: /Habite-se Sanitário/ })).toBeTruthy();
  expect(bloco.textContent).toContain('Os números de 2024 e 2025 não mudam por isso.');
  expect(bloco.textContent).toContain('Falta a Pasta confirmar');
});

test('o aviso da Carta só aparece em página que continua no catálogo', () => {
  const catalogo = new Set(FICHAS.map((f) => f.id));
  expect(Object.keys(AVISOS)).toHaveLength(7);
  for (const id of Object.keys(AVISOS)) expect(catalogo.has(id)).toBe(true);
});
