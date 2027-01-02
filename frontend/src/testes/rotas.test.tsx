import { expect, test } from 'vitest';
import { temVisualNovo } from '../navegacao/modulos';
import { lerEndereco, montarEndereco, type Rota } from '../navegacao/rotas';

const ENDERECOS: [string, Rota][] = [
  ['/', { secao: 'prefeita' }],
  ['/implantacao', { secao: 'prefeita', implantacao: true }],
  ['/acompanhamento', { secao: 'prefeita', acompanhamento: true }],
  ['/indices/clp-2026', { secao: 'prefeita', indice: 'clp-2026' }],
  ['/indices/clp-2026/pastas/SED', { secao: 'prefeita', indice: 'clp-2026', pasta: 'SED' }],
  ['/prefeita/pastas/SES?aba=metas', { secao: 'prefeita', pasta: 'SES', abaPasta: 'metas' }],
  ['/ouvidoria', { secao: 'ouvidoria' }],
  ['/ouvidoria/pastas/SEINFRA', { secao: 'ouvidoria', pasta: 'SEINFRA' }],
  ['/pastas', { secao: 'pastas' }],
  ['/pastas/indicadores', { secao: 'pastas', aba: 'indicadores' }],
  ['/pastas/SEFAZ', { secao: 'pastas', pasta: 'SEFAZ' }],
  ['/pastas/SEFAZ?aba=arvore', { secao: 'pastas', pasta: 'SEFAZ', abaPasta: 'arvore' }],
  ['/pastas/SES?aba=comparar', { secao: 'pastas', pasta: 'SES', abaPasta: 'comparar' }],
  ['/metas', { secao: 'pastas', aba: 'metas' }],
  ['/metas?pasta=SED', { secao: 'pastas', aba: 'metas', filtro: 'SED' }],
  ['/metas?meta=abc-1', { secao: 'pastas', aba: 'metas', meta: 'abc-1' }],
  ['/colegiado', { secao: 'colegiado' }],
  ['/status-do-banco', { secao: 'banco' }],
  ['/rankings', { secao: 'indices' }],
  ['/rankings/csc', { secao: 'indices', aba: 'csc' }],
  ['/comparar/series', { secao: 'benchmarking', aba: 'series' }],
  ['/arrecadacao', { secao: 'arrecadacao' }],
  ['/arrecadacao/mensal', { secao: 'arrecadacao', aba: 'mensal' }],
  ['/arrecadacao/casos/iss', { secao: 'arrecadacao', caso: 'iss' }],
  ['/cidadao', { secao: 'cidadao' }],
  ['/cidadao/indicadores', { secao: 'cidadao', aba: 'indicadores' }],
  ['/cidadao/oportunidades', { secao: 'cidadao', aba: 'oportunidades' }],
  [
    '/cidadao/oportunidades/orientar-na-entrada',
    { secao: 'cidadao', aba: 'oportunidades', entrega: 'orientar-na-entrada' },
  ],
  ['/cidadao/jornadas', { secao: 'cidadao', aba: 'jornadas' }],
  [
    '/cidadao/jornadas/exame-de-laboratorio',
    { secao: 'cidadao', aba: 'jornadas', jornada: 'exame-de-laboratorio' },
  ],
  [
    '/cidadao/jornadas/abordagem-social',
    { secao: 'cidadao', aba: 'jornadas', jornada: 'abordagem-social' },
  ],
  ['/cidadao/catalogo', { secao: 'cidadao', aba: 'catalogo' }],
  ['/cidadao/catalogo?grupo=nucleo', { secao: 'cidadao', aba: 'catalogo', grupo: 'nucleo' }],
  ['/cidadao/servicos/obter-vacinas', { secao: 'cidadao', ficha: 'obter-vacinas' }],
  ['/cidadao/percepcao', { secao: 'cidadao', aba: 'percepcao' }],
  ['/cidadao/servicos/creche', { secao: 'cidadao', servico: 'creche' }],
  ['/configuracoes/etl', { secao: 'tecnico', aba: 'etl' }],
  ['/dados-desatualizados?item=area-risco', { secao: 'desatualizados', item: 'area-risco' }],
];

test.each(ENDERECOS)('%s abre a tela certa e a tela volta ao mesmo endereço', (endereco, rota) => {
  expect(lerEndereco(endereco)).toEqual(rota);
  expect(montarEndereco(rota)).toBe(endereco);
});

test('aceita sigla em minúsculas e barra no fim', () => {
  expect(lerEndereco('/pastas/sed/')).toEqual({ secao: 'pastas', pasta: 'SED' });
});

test('os endereços da antiga Visão do Secretário seguem abrindo', () => {
  expect(lerEndereco('/secretario')).toEqual({ secao: 'pastas' });
  expect(lerEndereco('/secretario/pastas/CAJ')).toEqual({ secao: 'pastas', pasta: 'CAJ' });
});

test.each([
  '/nao-existe',
  '/cidadao/servicos/outro',
  '/pastas/XYZ',
  '/indices/outro',
  '/rankings/outra',
  '/metas/SED',
  '/colegiado/SED',
  '/arrecadacao/casos',
  '/pastas/%',
])('%s não corresponde a nenhuma tela', (endereco) => {
  expect(lerEndereco(endereco)).toBeNull();
});

test('o visual novo vale só nas telas já trocadas', () => {
  const novo = (endereco: string) => temVisualNovo(lerEndereco(endereco)!, true);
  for (const e of ['/', '/implantacao', '/acompanhamento', '/pastas', '/pastas/SES', '/metas', '/colegiado', '/arrecadacao', '/arrecadacao/casos/divida_ativa', '/cidadao', '/cidadao/catalogo', '/cidadao/jornadas', '/cidadao/percepcao', '/cidadao/servicos/posto-de-saude'])
    expect(novo(e), e).toBe(true);
  for (const e of ['/indices/clp-2026', '/ouvidoria', '/eleicoes', '/status-do-banco'])
    expect(novo(e), e).toBe(false);
});
