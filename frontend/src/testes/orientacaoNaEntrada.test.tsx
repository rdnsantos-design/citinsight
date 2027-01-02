import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { FICHAS } from '../data/cartaServicos';
import * as material from '../data/orientacaoNaEntrada';
import { servicoObservado } from '../data/servicosObservadosDetalhe';

const { ACERTOS, CONFIRMACOES, EXEMPLOS, PORTAS, ROTEIRO, TEXTOS } = material;
const PAGINA = '/cidadao/oportunidades/orientar-na-entrada';
const situacoes = PORTAS.flatMap((p) => p.situacoes);

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}

test('traz as 16 rotas, os 12 textos e os 12 pontos da pesquisa, sem código repetido nem solto', () => {
  const rotas = [...situacoes, ...EXEMPLOS.filter((e) => !e.nosso)].map((r) => r.id);
  expect([rotas.length, TEXTOS.length, CONFIRMACOES.length]).toEqual([16, 12, 12]);
  const ids = [...rotas, ...TEXTOS.map((t) => t.id), ...CONFIRMACOES.map((c) => c.id)];
  expect(new Set(ids).size).toBe(40);
  expect(ids.every((id) => id.startsWith('R25_'))).toBe(true);
  const usados = [...situacoes.flatMap((s) => s.textos), ...ROTEIRO.flatMap((r) => r.textos ?? [])];
  expect([...new Set(usados)].sort()).toEqual(TEXTOS.map((t) => t.id).sort());
  for (const id of situacoes.flatMap((s) => s.confirmar)) expect(material.confirmacao(id), id).toBeTruthy();
});

test('toda página citada existe na Carta, e só os 94 têm página nossa', () => {
  const citadas = [...PORTAS.map((p) => p.carta), ...ACERTOS.flatMap((a) => a.paginas), ...EXEMPLOS.map((e) => e.servico)];
  for (const id of citadas) expect(FICHAS.some((f) => f.id === id), id).toBe(true);
  for (const e of EXEMPLOS) {
    expect(Boolean(servicoObservado(e.servico)), e.id).toBe(e.nos94);
    expect(FICHAS.find((f) => f.id === e.servico)!.pastas).toContain(e.pasta);
  }
});

test('pedido de informação e Ouvidoria não se misturam', () => {
  const porta = (id: string) => PORTAS.find((p) => p.id === id)!.situacoes.map((s) => s.id);
  expect(porta('informacao')).toEqual(['R25_R01', 'R25_R05']);
  expect(porta('recurso')).toEqual(['R25_R06']);
  expect(porta('ouvidoria')).toEqual(['R25_R03', 'R25_R02', 'R25_R07']);
  expect(JSON.stringify(material)).not.toMatch(/secretaria/i);
});

test('a página é de revisão: diz que é minuta, separa a nota interna e não registra nada', async () => {
  expect((await abrir(PAGINA)).textContent).toBe('Orientar na entrada');
  const principal = within(screen.getByRole('main'));
  expect(principal.getByText(/É uma minuta/)).toBeTruthy();
  expect(principal.queryByRole('textbox')).toBeNull();
  const textos = within(screen.getByRole('region', { name: 'Os 12 textos para revisar' }));
  expect(textos.getAllByText('Só para quem atende:').every((n) => n.closest('details'))).toBe(true);
  expect(textos.getByText(TEXTOS[0].texto).closest('details')).toBeNull();
});

test('a entrega leva ao material', async () => {
  await abrir('/cidadao/oportunidades');
  expect(screen.getByRole('link', { name: 'Ver o material em revisão' }).getAttribute('href')).toBe(PAGINA);
});
