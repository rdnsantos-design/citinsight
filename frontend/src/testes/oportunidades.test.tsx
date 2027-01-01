import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { ENTREGAS, FIM_DO_PRAZO, OPORTUNIDADES, REGRAS } from '../data/oportunidadesCidadao';

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}
const PAGINA = '/cidadao/oportunidades';

test('a ordem de impacto e a de execução ficam separadas', async () => {
  expect((await abrir(PAGINA)).textContent).toBe('Oportunidades');
  const [impacto, execucao] = within(screen.getByRole('region', { name: 'Duas ordens diferentes' })).getAllByRole('list');
  expect(within(impacto).getAllByRole('listitem')[0].textContent).toContain('Consulta no posto');
  const passos = within(execucao).getAllByRole('listitem');
  expect(passos[0].textContent).toContain('Manifestação que chega ao lugar certo');
  expect(passos[1].textContent).toContain('Consulta no posto');
  expect(passos.slice(2).every((p) => p.textContent!.startsWith('–'))).toBe(true);
  expect(passos).toHaveLength(OPORTUNIDADES.length);
});

test('nenhuma medida proposta tem valor, e todo número tem período e fonte', async () => {
  await abrir(PAGINA);
  const entregas = screen.getByRole('region', { name: 'As duas primeiras entregas' });
  expect(within(entregas).getAllByText('Sem dado')).toHaveLength(8);
  expect(ENTREGAS.flatMap((e) => e.medidas)).toHaveLength(8);
  for (const n of OPORTUNIDADES.flatMap((o) => o.numeros)) {
    expect(n.quando, n.id).toBeTruthy();
    expect(n.fonte.url, n.id).toMatch(/^https:/);
  }
});

test('os textos batem com os números: um em cada sete, e as partes por cem', () => {
  const valor = (id: string) => OPORTUNIDADES.flatMap((o) => o.numeros).find((n) => n.id === id)!.valor;
  expect(Math.round(75577 / valor('R24_SEM_DESTINO_2025'))).toBe(7);
  const porCem = [valor('R24_SEM_DESTINO_2025') / 75577, valor('R24_SEM_DESTINO_2024') / 77657].map((x) =>
    Math.round(x * 100)
  );
  expect(ENTREGAS[0].ponto).toContain(`${porCem[0]} de cada 100`);
  expect(ENTREGAS[0].ponto).toContain(`em 2024, ${porCem[1]}`);
  expect(FIM_DO_PRAZO).toBe('2027-01-17');
  expect(REGRAS.join(' ')).toContain('já estão dentro dos 75.577');
});

test('a página do serviço leva às oportunidades só quando ele está em uma', async () => {
  await abrir('/cidadao/servicos/requerer-alvara-sanitario');
  const nome = OPORTUNIDADES[3].nome;
  expect(screen.getByRole('link', { name: nome }).getAttribute('href')).toBe(PAGINA);
  expect(OPORTUNIDADES.flatMap((o) => [...o.servicos, ...o.ligados])).toHaveLength(8);
});
