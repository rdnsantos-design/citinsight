import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { APOIO_BASE } from '../data/percepcaoPorBairro';
import { ELEICOES, somar, validosEm } from '../data/eleicoes';

const linhas = () => within(screen.getByRole('main')).getAllByRole('row').slice(1).map((l) => l.textContent ?? '');

test('cada arquivo está completo e na ordem dos bairros', async () => {
  for (const e of ELEICOES) {
    const r = (await e.carregar()).default;
    expect(r.ano).toBe(e.ano);
    for (const c of [...r.candidatos.map((x) => x.votos), r.brancos, r.nulos]) {
      expect(c).toHaveLength(r.bairros.length);
    }
    for (const c of r.candidatos) expect(c.valido).toBe(c.aviso === undefined);
    expect(new Set(r.candidatos.map((c) => c.numero)).size).toBe(r.candidatos.length);
  }
});

test('prefeito fecha com o apoio base, e vereador tem os 19 eleitos', async () => {
  const [prefeito, vereador] = await Promise.all(
    ['2024-prefeito', '2024-vereador'].map(async (id) => (await ELEICOES.find((e) => e.id === id)!.carregar()).default)
  );
  const eleito = prefeito.candidatos.find((c) => c.situacao === 'Eleito')!;
  APOIO_BASE.bairros.forEach((b) => {
    const i = prefeito.bairros.indexOf(b.bairro);
    expect([eleito.votos[i], validosEm(prefeito, i)]).toEqual([b.votos, b.validos]);
  });
  expect(vereador.candidatos.filter((c) => c.situacao === 'Eleito')).toHaveLength(19);
  expect(validosEm(vereador, null) + somar(vereador.brancos) + somar(vereador.nulos)).toBe(327429);
});

test('a consulta vai do bairro ao candidato e volta', async () => {
  window.history.pushState(null, '', '/eleicoes');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Vereador (2024)' }));
  fireEvent.change(await screen.findByLabelText('Candidato, número ou partido'), { target: { value: '22222' } });
  expect(linhas()).toHaveLength(1);
  expect(linhas()[0]).toContain('9.323');
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /ver por bairro/ }));
  expect(linhas()).toHaveLength(43);
  fireEvent.click(screen.getByRole('button', { name: 'Todos os candidatos' }));
  expect(linhas()).toHaveLength(1); // A busca continua como estava.
  fireEvent.change(screen.getByLabelText('Candidato, número ou partido'), { target: { value: '' } });
  expect(linhas()).toHaveLength(20);
});

test('os seis cargos aparecem, e em 2026 todos os cargos têm o mesmo comparecimento', async () => {
  expect(ELEICOES.map((e) => e.cargo)).toEqual([
    'Prefeito',
    'Vereador',
    'Governador',
    'Senador',
    'Deputado federal',
    'Deputado estadual',
  ]);
  for (const e of ELEICOES.filter((x) => x.ano === 2026)) {
    const r = (await e.carregar()).default;
    const total = [...r.candidatos.map((c) => c.votos), r.brancos, r.nulos].reduce((s, v) => s + somar(v), 0);
    expect(total).toBe(e.cargo === 'Senador' ? 2 * 362520 : 362520);
  }
});
