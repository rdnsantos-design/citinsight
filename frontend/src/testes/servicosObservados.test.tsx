import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../App';
import { FICHAS, ligacaoDe, temComparacao } from '../data/cartaServicos';
import { OUVIDORIA_EVOLUCAO_2024_2025 } from '../data/ouvidoria2025Data';
import {
  GRUPO_DA_ROTA,
  OBSERVADOS,
  TESTES_DE_CONCENTRACAO,
  contarObservados,
  participacao,
} from '../data/servicosObservados';
import { FONTES, NUMEROS, servicoObservado } from '../data/servicosObservadosDetalhe';

async function abrir(endereco: string) {
  window.history.pushState(null, '', endereco);
  render(<App />);
  return screen.findByRole('heading', { level: 1 });
}

test('são 94 serviços, 47 no núcleo, 16 aprofundados e 31 selecionados', () => {
  expect(Object.values(GRUPO_DA_ROTA).map((g) => contarObservados((o) => o.grupo === g))).toEqual([47, 16, 31]);
  expect(new Set(OBSERVADOS.map((o) => o.id)).size).toBe(94);
});

test('o catálogo é um só: fora dele fica apenas a página da Casa da Cultura', () => {
  const catalogo = new Set(FICHAS.map((f) => f.id));
  expect(FICHAS).toHaveLength(486);
  expect(OBSERVADOS.filter((o) => !catalogo.has(o.id)).map((o) => o.id)).toEqual([
    'realizar-inscricao-em-cursos-da-casa-da-cultura',
  ]);
});

test('todo número tem fonte, ano, unidade e cuidado', () => {
  for (const n of NUMEROS) {
    expect(FONTES[n.fonte]?.nome).toBeTruthy();
    expect(Number.isFinite(n.valor) && n.ano >= 2024 && n.unidade && n.cuidado).toBeTruthy();
  }
});

test('os números que não batem continuam os dois, e o percentual retirado não volta', () => {
  const valores = (id: string) => servicoObservado(id)!.numeros.map((n) => n.valor);
  expect(valores('obter-consulta-medica-na-atencao-basica')).toEqual(expect.arrayContaining([19.18, 19.8667]));
  expect(valores('requerer-castracao-de-animal-domestico')).toEqual(expect.arrayContaining([14191, 14163]));
  expect(JSON.stringify(NUMEROS)).not.toMatch(/62[.,]75/);
});

test('a Ouvidoria repete o mesmo total que o sistema já tinha', () => {
  const asfalto = NUMEROS.find((n) => n.id === 'OBS_CI47PUB_ASFALTO_SINAL')!;
  const antes = OUVIDORIA_EVOLUCAO_2024_2025.find((o) => o.valor2025 === asfalto.valor);
  expect(antes?.assunto).toMatch(/asf[aá]lt/i);
});

test('sem os dois lados da conta não há resultado, e zero só aparece quando é dado', () => {
  expect(participacao(null, 100)).toBeNull();
  expect(participacao(10, null)).toBeNull();
  expect(participacao(0, 0)).toBeNull();
  expect(participacao(120, 100)).toBeNull();
  expect(participacao(0, 100)).toBe(0);
  expect(participacao(80, 100)).toBe(80);
  for (const t of TESTES_DE_CONCENTRACAO) expect(participacao(t.parte, t.total)).toBeNull();
});

test('do catálogo à página: número, fonte, falta e comparação', async () => {
  await abrir('/cidadao/catalogo?grupo=nucleo');
  expect(await screen.findByText(/^47 serviços\./)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Buscar serviço'), { target: { value: 'emergência em saúde' } });
  fireEvent.click(await screen.findByRole('link', { name: /Ver o que se sabe/ }));
  expect(await screen.findByRole('heading', { level: 1, name: /emergência em saúde/ })).toBeTruthy();
  expect(screen.getByText('2.141.717 registros')).toBeTruthy();
  expect(screen.getByRole('link', { name: /Apresentação anual da Saúde/ }).getAttribute('href')).toMatch(/^https/);
  expect(screen.getAllByText('Sem dado').length).toBeGreaterThanOrEqual(3);
});

test('o serviço só escolhido não mostra número nenhum', async () => {
  await abrir('/cidadao/servicos/realizar-curativos');
  expect(screen.getByText('Por que observar')).toBeTruthy();
  const bloco = screen.getByRole('region', { name: 'O que se sabe do serviço' });
  expect(within(bloco).getAllByText('Sem dado')).toHaveLength(4);
});

test('serviço fora dos 94 diz isso em vez de abrir vazio', async () => {
  expect((await abrir('/cidadao/servicos/servico-que-nao-existe')).textContent).toContain('ainda não está em observação');
});

test('comparação do núcleo: posição quando há melhor e pior, só valores quando não há', async () => {
  await abrir('/cidadao/servicos/reclamar-ou-sugerir-manutencao-de-via-publica-pavimentada');
  const cidades = screen.getByRole('region', { name: 'Outras cidades' });
  expect(cidades.textContent).toMatch(/73,8%\. 32º de 33 cidades/);
  expect(cidades.textContent).toMatch(/Censo 2022/);
});

test('mamografia mostra o conflito e não dá posição', async () => {
  await abrir('/cidadao/servicos/realizar-exame-preventivo-de-cancer-de-mamas');
  const cidades = screen.getByRole('region', { name: 'Outras cidades' });
  expect(cidades.textContent).toMatch(/0,52/);
  expect(cidades.textContent).not.toMatch(/\dº/);
});

test('o núcleo sem número comparável continua sem dado', async () => {
  const nucleo = OBSERVADOS.filter((o) => o.grupo === 'NUCLEO');
  const comparados = nucleo.filter((o) => {
    const ligacao = ligacaoDe(o.id);
    return ligacao && temComparacao(ligacao);
  });
  expect(comparados).toHaveLength(36);
  await abrir('/cidadao/servicos/denunciar-poluicao-sonora');
  expect(within(screen.getByRole('region', { name: 'Outras cidades' })).getByText('Sem dado')).toBeTruthy();
});
