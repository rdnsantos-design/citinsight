import { render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { SituacaoPastas } from '../components/pastas/SituacaoPastas';
import { ASSUNTOS } from '../data/caminhoDoIndice';
import { getIndicadoresDoIndice } from '../data/indicesCatalogoHome';
import { calcularLacunasOperacionais, type ItemCoberturaPastaDetalhe } from '../data/lacunasOperacionaisData';
import { numeroNaLista, resolverPerformanceComparativaJoinville } from '../data/performanceComparativa';
import type { ApiPrefeitaSemaforoPasta } from '../services/api';
import { NUMERO_DA_PRIORIDADE, porQueSemCor, rotuloDaPasta } from '../utils/leituraPasta';

const pasta = (sigla: string, extra: object = {}) =>
  ({
    sigla, nome: sigla, semaforo_status: 'SEM_DADOS', semaforo_motivos: [], indicadores: [],
    total_metas_vencidas: 0, numeros_proprios: [], ...extra,
  }) as unknown as ApiPrefeitaSemaforoPasta;

const SAP = pasta('SAP', {
  numeros_proprios: [
    { nome: 'Dias de um pregão', valor: 56, unidade: 'dias', ano: '2025', anterior: { valor: 38, ano: '2024' } },
  ],
});
const SEPROT = pasta('SEPROT', { indicadores: [{ nome: 'Área de risco', desatualizado: true, ano_competencia: 2022 }] });

test('Pasta sem cor diz o que ela tem', () => {
  expect([SAP, SEPROT, pasta('PGM'), pasta('GAP'), pasta('PGM', { numeros_proprios: undefined })].map(rotuloDaPasta)).toEqual([
    'Só número próprio', 'Número antigo', 'Sem número próprio', 'Gabinete', 'Sem comparação',
  ]);
  expect(porQueSemCor(SAP)).toBe('Dias de um pregão: 56 dias em 2025; em 2024, 38');
  expect(porQueSemCor(SEPROT)).toBe('Área de risco: o número é de 2022');
});

test('os gabinetes ficam fora da contagem, e a Pasta com número próprio entra na lista', () => {
  render(
    <SituacaoPastas
      pastas={[SAP, SEPROT, pasta('PGM'), pasta('GAP'), pasta('GVP')]}
      carregada metas={[]} filtro="TODAS" onFiltrar={vi.fn()} onSelectPasta={vi.fn()}
    />
  );
  expect(screen.getByRole('button', { name: 'Sem comparação, 3' })).toBeTruthy();
  expect(within(screen.getByRole('button', { name: /^SAP/ })).getByText(/56 dias em 2025/)).toBeTruthy();
  expect(screen.getByRole('heading', { name: '1 Pasta sem número próprio' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: '2 gabinetes' })).toBeTruthy();
});

test('indicador do CSC mostra o próprio lugar, e não o do ranking geral', () => {
  const doCsc = calcularLacunasOperacionais(null).itens.filter((i) => i.indiceId === 'csc-2026') as unknown as ItemCoberturaPastaDetalhe[];
  const reciclagem = doCsc.find((i) => i.nome === '% de resíduos sólidos urbanos reciclados')!;
  expect(numeroNaLista(reciclagem)).toBe('5,4% (2024), 5º de 33 cidades');
  expect(resolverPerformanceComparativaJoinville(reciclagem, 'SAMA').gapReferencia).toContain('Cidade do meio');
  // Fora da comparação: sem número de Joinville, base privada ou unidade que não bate.
  expect(doCsc.filter((i) => !numeroNaLista(i)).length).toBeLessThanOrEqual(5);
});

test('o número da prioridade é o do IPS', () => {
  const coleta = getIndicadoresDoIndice('ips-2026').find((i) => /colet/i.test(i.nome))!;
  const texto = NUMERO_DA_PRIORIDADE['Coleta regular de resíduos sólidos'];
  expect(texto).toContain(coleta.valorOficial!.toLocaleString('pt-BR'));
  expect(texto).toContain(`${coleta.termometroPorte!.rank}º de ${coleta.termometroPorte!.total}`);
});

test('nota do Tribunal de Contas aparece com a posição no estado', () => {
  const educacao = ASSUNTOS.find((a) => a.assunto.startsWith('i-Educ'))!;
  expect(educacao.medida).toMatchObject({ valor: 0.52, posicao: 113, total: 295, grupo: 'cidades de Santa Catarina' });
  expect(ASSUNTOS.filter((a) => a.medida.valor === null)).toHaveLength(3);
});
