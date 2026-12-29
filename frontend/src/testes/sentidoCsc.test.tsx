import { expect, test } from 'vitest';
import { COMPARATIVO_CSC_2026 } from '../data/comparativoIndicadores';
import { getIndicadoresDoIndice } from '../data/indicesCatalogoHome';

const lista = getIndicadoresDoIndice('csc-2026');

test('cada indicador do CSC tem o mesmo sentido da comparação entre cidades', () => {
  const porNome = new Map(lista.map((i) => [i.nome, i.polaridade]));
  const foraDaLista = COMPARATIVO_CSC_2026.indicadores
    .filter((i) => porNome.get(i.nome) !== i.polaridade)
    .map((i) => i.nome);

  // A população de rua usa o Cadastro Único na comparação, com outro nome.
  expect(foraDaLista).toEqual(['Famílias em situação de rua no Cadastro Único']);
  expect(lista.find((i) => i.id === 'csc-csc_hab_sem_teto')?.polaridade).toBe('menor_melhor');
});

test('22 dos 75 indicadores do CSC melhoram quando o número cai', () => {
  expect(lista).toHaveLength(75);
  expect(lista.filter((i) => i.polaridade === 'menor_melhor')).toHaveLength(22);
});
