import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import creche from '../../../docs/knowledge/indicadores/sed.json';
import saude from '../../../docs/knowledge/indicadores/ses.json';
import App from '../App';
import { PERGUNTAS as PERGUNTAS_DO_BANCO } from '../data/caminhoDoIndice';
import { FICHAS, LIGACOES, ligacaoDe } from '../data/cartaServicos';
import {
  PERGUNTAS,
  PERGUNTAS_FEPESE,
  SERVICOS,
  piorMedida,
  servicoPorId,
  type Medida,
} from '../data/servicosCidadao';

const medidas = SERVICOS.flatMap((s) => s.respostas.flatMap((r): Medida[] => r.medidas));
const comparada = (nome: string) => {
  const m = medidas.find((x) => x.nome === nome);
  if (m?.tipo !== 'comparada') throw new Error(nome);
  return m.linha;
};

test('todo serviço responde às seis perguntas ou diz o que falta', () => {
  for (const s of SERVICOS) {
    expect(s.respostas.map((r) => r.pergunta)).toEqual(Object.keys(PERGUNTAS));
    for (const r of s.respostas) {
      if (r.medidas.length === 0) expect('falta' in r && r.falta && r.ondeBuscar).toBeTruthy();
    }
  }
});

test('as comparações são as mesmas da página da Pasta', () => {
  const cobertura = saude.find((i) => i.id === 'ses-atencao-primaria')?.comparacao;
  const infantil = creche.find((i) => i.id === 'sed-educacao-infantil')?.comparacao;
  expect(comparada('População que as equipes do posto podem atender').posicaoFoco).toBe(cobertura?.posicao);
  expect(comparada('Crianças de 0 a 5 anos na educação infantil').posicaoFoco).toBe(infantil?.posicao);
  const fila = medidas.find((m) => m.nome === 'Crianças na fila por creche');
  expect(fila?.tipo === 'local' && fila.valor).toBe(creche.find((i) => i.id === 'sed-fila-creche')?.valor);
});

test('partes de uma medida somam o total publicado', () => {
  for (const m of medidas) {
    if (m.tipo === 'local' && m.partes) {
      expect(m.partes.reduce((soma, p) => soma + p.valor, 0)).toBe(m.valor);
    }
  }
});

test('a lista vai do serviço mais atrás ao que não tem comparação', () => {
  const lugares = SERVICOS.map((s) => {
    const linha = piorMedida(s)?.linha;
    return linha ? (linha.posicaoFoco ?? 0) / linha.comDado : -1;
  });
  expect(lugares).toEqual([...lugares].sort((a, b) => b - a));
  expect(piorMedida(servicoPorId('posto-de-saude')!)?.linha.posicaoFoco).toBe(28);
  expect(piorMedida(servicoPorId('iluminacao')!)).toBeNull();
});

test('o percentual de 2025 da região Sul, que não fecha, não aparece', () => {
  window.history.pushState(null, '', '/cidadao/servicos/creche');
  render(<App />);
  return screen.findByRole('heading', { name: 'Conseguir vaga em creche' }).then(() => {
    const texto = document.body.textContent ?? '';
    expect(texto).not.toMatch(/62,7|62,8/);
    expect(texto).toContain('50,2%');
  });
});

const FICHA_DO_ESTUDO = {
  'posto-de-saude': 'obter-consulta-medica-na-atencao-basica',
  creche: 'efetuar-matricula-na-educacao-infantil-de-0-a-3-anos',
  iluminacao: 'reclamar-ou-sugerir-manutencao-de-iluminacao-publica',
};

test('a Carta de Serviços segue sem informar o tempo dos três estudos, como as telas dizem', () => {
  for (const [estudo, id] of Object.entries(FICHA_DO_ESTUDO)) {
    const ligacao = ligacaoDe(id);
    expect(ligacao?.estudo).toBe(estudo);
    expect(ligacao?.ficha.situacaoPrazo).toBe('NAO_INFORMA');
  }
});

test('toda pergunta citada existe, e nenhum número da FEPESE é inventado', () => {
  const citadas = [
    ...LIGACOES.flatMap((l) => l.perguntas),
    ...SERVICOS.flatMap((s) => s.respostas.flatMap((r) => r.fepese ?? [])),
  ];
  for (const codigo of citadas) expect(PERGUNTAS_FEPESE[codigo]?.texto).toBeTruthy();
  for (const [codigo, p] of Object.entries(PERGUNTAS_FEPESE)) {
    if (PERGUNTAS_DO_BANCO[codigo]) expect(p.situacao).toBe(PERGUNTAS_DO_BANCO[codigo].situacao);
  }
});

test('o catálogo não repete serviço e o tempo ausente fica vazio, sem número', () => {
  expect(new Set(FICHAS.map((f) => f.nome.toLowerCase())).size).toBe(FICHAS.length);
  expect(FICHAS.length).toBeGreaterThan(400);
  for (const f of FICHAS) if (!f.prazo) expect(f.situacaoPrazo).toBe('NAO_INFORMA');
});

test('a busca do catálogo ignora acento e soma os filtros', async () => {
  window.history.pushState(null, '', '/cidadao/catalogo');
  render(<App />);
  fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar serviço' }), {
    target: { value: 'iluminacao publica' },
  });
  expect(
    screen.getByRole('heading', { name: /Reclamar ou sugerir manutenção de iluminação pública/ })
  ).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Pasta' }), { target: { value: 'SES' } });
  expect(screen.getByText('Nenhum serviço com esses filtros.')).toBeTruthy();
});
