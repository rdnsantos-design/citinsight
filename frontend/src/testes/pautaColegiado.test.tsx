import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PautaDaPrefeita } from '../components/colegiado/PautaDaPrefeita';
import type { Acompanhamento, Implantacao } from '../services/metasApi';
import { assuntosDoColegiado } from '../utils/assuntosDoColegiado';
import { prioridadesParaIa } from '../utils/prioridadesDaPrefeita';

const tema = (id: string) => ({
  id, nome: `Assunto ${id}`, pastaSigla: 'SEPROT', indicador: null, sugerida: false,
  nota: { posicao: 20, totalCidades: 33, medido: 10, unidade: '%', ano: '2024' },
});
const implantacao = {
  candidatas: [tema('a'), tema('b'), tema('c')],
  prioridades: [{ id: 'b', situacao: 'CONFIRMADA' }],
  respostas: { a: 'COLEGIADO', c: 'NAO' },
  metodo: 'DISCUTIR',
  pesosNota: { distancia: 40, importancia: 35, autonomia: 25 },
} as unknown as Implantacao;
const acompanhamento = {
  itens: [
    { chave: 'x', nome: 'Creche', pastaSigla: 'SED', assunto: 'medição de março', fase: 'COLEGIADO' },
    { chave: 'y', nome: 'Esgoto', pastaSigla: 'CAJ', assunto: 'ritmo', fase: 'PREFEITA' },
  ],
} as unknown as Acompanhamento;

const abrir = (i: Implantacao | null, a: Acompanhamento | null, onPerguntar = vi.fn()) => {
  const { container } = render(
    <PautaDaPrefeita
      assuntos={assuntosDoColegiado(i, a)}
      implantacao={i}
      bloqueado={false}
      onPerguntar={onPerguntar}
      onAbrirImplantacao={vi.fn()}
    />
  );
  return { container, onPerguntar };
};

test('mostra só o que a prefeita mandou para a reunião, dos dois momentos', () => {
  const { onPerguntar } = abrir(implantacao, acompanhamento);
  const itens = screen.getAllByRole('listitem').map((i) => i.textContent);
  expect(itens).toHaveLength(3);
  expect(itens[0]).toContain('Cobrança: medição de março');
  expect(itens[1]).toContain('20ª de 33 cidades do mesmo porte. 10%, em 2024.');
  expect(itens[2]).toContain('40% de distância');
  fireEvent.click(screen.getByRole('button', { name: 'Preparar a discussão sobre Assunto a' }));
  expect(onPerguntar).toHaveBeenCalledWith(
    'O que a reunião precisa saber para decidir sobre "Assunto a" (Pasta SEPROT)?'
  );
});

test('sem nada marcado, a parte não aparece', () => {
  expect(abrir(null, null).container.textContent).toBe('');
  expect(abrir({ ...implantacao, respostas: undefined, metodo: undefined }, null).container.textContent).toBe('');
});

test('a IA sabe o que a prefeita quer discutir, e não supõe quando não há nada', () => {
  const situacao = prioridadesParaIa(implantacao, null)?.situacao;
  expect(situacao).toContain(
    'Não são prioridades escolhidas, mas a prefeita quer discutir no colegiado: Assunto a (Pasta SEPROT): 20ª de 33 cidades do mesmo porte. 10%, em 2024.'
  );
  expect(situacao).toContain('discutir o critério que ordena os assuntos');
  expect(prioridadesParaIa({ ...implantacao, respostas: {}, metodo: null }, null)?.situacao).not.toContain('colegiado');
});
