import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { FormularioMeta } from '../components/metas/FormularioMeta';
import * as estado from '../components/metas/AcessoMetas';
import * as okrs from '../data/okrsLocalStore';
import * as api from '../services/metasApi';

const indicador = (id: string, nome: string) =>
  ({ id, nome, valor: 10, unidade: '%', ano: '2025', fonte: 'Fonte', comparacao: null, referencias: [], observacao: null }) as unknown as api.IndicadorParaProposta;

afterEach(() => vi.restoreAllMocks());

test('trocar o indicador na lista muda o nome no alto e o indicador gravado', async () => {
  vi.spyOn(estado, 'useEstadoMetas').mockReturnValue({ podeEditar: true } as never);
  vi.spyOn(api, 'listarIndicadoresPropostaApi').mockResolvedValue([indicador('a', 'Suicídio'), indicador('b', 'Vacinas')]);
  const salvar = vi.spyOn(okrs, 'salvarOkr').mockResolvedValue({ id: 'm' } as never);
  render(
    <FormularioMeta
      pastaSigla="SES"
      contexto={{ indicadorId: 'arvore-a', indicadorNome: 'Suicídio', indiceNome: 'IPS', indicadorPropostaId: 'a', resultados: ['Chegar lá'] } as never}
      onFechar={vi.fn()}
    />
  );
  const lista = await screen.findByLabelText('Partir de um indicador da Pasta');
  const noAlto = () => screen.getByText(/^Indicador:/).textContent;
  expect(noAlto()).toBe('Indicador: Suicídio (IPS)');

  fireEvent.change(lista, { target: { value: 'b' } });
  expect(noAlto()).toBe('Indicador: Vacinas');
  fireEvent.change(lista, { target: { value: 'a' } });
  expect(noAlto()).toBe('Indicador: Suicídio (IPS)');

  fireEvent.change(lista, { target: { value: 'b' } });
  fireEvent.change(screen.getByLabelText('Objetivo'), { target: { value: 'Vacinar mais' } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar meta' }));
  await waitFor(() => expect(salvar).toHaveBeenCalled());
  expect(salvar.mock.calls[0][0]).toMatchObject({ indicadorOrigem: 'Vacinas', indicadorEstrategicoId: 'b', indiceOrigem: null });
});
