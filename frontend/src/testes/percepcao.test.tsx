import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { APOIO_BASE, APOIO_NA_CIDADE, juntarBairros } from '../data/percepcaoPorBairro';
import { semAcento } from '../utils/texto';
import { Percepcao } from '../views/PercepcaoView';

const linhasDaTabela = () => screen.getAllByRole('row').slice(1).map((l) => l.textContent ?? '');

test('a soma dos bairros fecha com o resultado oficial do TSE', () => {
  expect(APOIO_NA_CIDADE.votos).toBe(244321);
  expect(APOIO_NA_CIDADE.validos).toBe(310497);
  expect(APOIO_NA_CIDADE.percentual?.toFixed(2)).toBe('78.69');
  expect(APOIO_NA_CIDADE.locais).toBe(105);
  const nomes = APOIO_BASE.bairros.map((b) => semAcento(b.bairro));
  expect(new Set(nomes).size).toBe(nomes.length);
  for (const b of APOIO_BASE.bairros) expect(b.votos).toBeLessThanOrEqual(b.validos);
});

test('a tela abre com o apoio base, e o que falta aparece como sem dado', async () => {
  window.history.pushState(null, '', '/cidadao/percepcao');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Percepção da população' })).toBeTruthy();
  const principal = within(screen.getByRole('main'));
  expect(principal.getAllByText('Sem dado')).toHaveLength(2);
  expect(principal.queryByRole('columnheader', { name: 'Ouvidoria' })).toBeNull();
  expect(principal.getAllByText('78,7%').length).toBeGreaterThan(0);
});

test('a ordem e a busca funcionam, com ou sem acento', () => {
  render(<Percepcao />);
  expect(linhasDaTabela()[0]).toContain('Vila Cubatão');
  fireEvent.change(screen.getByLabelText('Ordem'), { target: { value: 'menor' } });
  expect(linhasDaTabela()[0]).toContain('Bucarein');
  fireEvent.change(screen.getByLabelText('Buscar bairro'), { target: { value: 'iririu' } });
  expect(linhasDaTabela()).toHaveLength(2);
});

test('Ouvidoria e pesquisa entram na mesma tabela quando chegarem', () => {
  render(
    <Percepcao
      ouvidoria={{ ano: 2026, bairros: [{ bairro: 'IRIRIU', manifestacoes: 7, principalAssunto: 'Assunto de teste' }] }}
      pesquisa={{ ano: 2027, bairros: [{ bairro: 'Jarivatuba', respostas: 10, satisfeitos: 6 }] }}
    />
  );
  const linha = (nome: string) => linhasDaTabela().find((l) => l.startsWith(nome)) ?? '';
  expect(linha('Iririú')).toContain('7Assunto de teste');
  expect(linha('Jarivatuba')).toMatch(/^JarivatubaSem dado.*60,0% de 10$/);
  // Quem não tem apoio fica no fim.
  expect(linhasDaTabela().at(-1)).toContain('Jarivatuba');
});

test('bairro ausente em uma medida fica null, e zero continua zero', () => {
  const [a, b] = juntarBairros(
    [{ bairro: 'A', locais: 1, votos: 0, validos: 5 }],
    [{ bairro: 'B', manifestacoes: 0, principalAssunto: null }]
  );
  expect(a).toMatchObject({ apoio: 0, manifestacoes: null, satisfacao: null });
  expect(b).toMatchObject({ apoio: null, votos: null, manifestacoes: 0 });
});
