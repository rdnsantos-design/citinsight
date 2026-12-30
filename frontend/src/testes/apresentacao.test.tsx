import type React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import App from '../App';
import { FaixaApresentacao } from '../components/apresentacao/ModoApresentacao';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { SemDado } from '../components/dados/SemDado';
import { dispararEtlApi } from '../services/api';
import {
  excluirMetaApi,
  listarMetasApi,
  proporMetaApi,
  rodarAcompanhamentoApi,
} from '../services/metasApi';
import { mudarModoApresentacao } from '../utils/modoApresentacao';

afterEach(() => act(() => mudarModoApresentacao(false)));

const ligar = () => act(() => mudarModoApresentacao(true));

test('a chave do alto liga a faixa, vale na tela seguinte e desliga', async () => {
  render(<App />);
  const alto = within(screen.getAllByRole('banner')[0]);
  const chave = alto.getByRole('switch', { name: 'Modo apresentação' });
  expect(chave.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(chave);
  expect(screen.getByText(/salvar e enviar estão bloqueados/)).toBeTruthy();
  expect(window.localStorage.getItem('citinsight-modo-apresentacao')).toBe('sim');

  fireEvent.click(alto.getByText('Arrecadação'));
  expect(screen.getByText(/salvar e enviar estão bloqueados/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Sair do modo apresentação' }));
  expect(chave.getAttribute('aria-checked')).toBe('false');
  expect(screen.queryByText(/salvar e enviar/)).toBeNull();
});

test.each([
  'Salvar alterações',
  'Salvar as regras',
  'Enviar',
  'Enviar 2 metas às Pastas',
  'Autorizar o envio',
  'Não enviar',
  'Aceitar e encerrar',
  'Levar ao colegiado',
  'Confirmar a meta',
  'Ativar o acompanhamento',
  'Registrar medição',
  'Gravar no caso',
  'Confirmar e continuar',
  'Criar e ir para Gestão',
  'Excluir',
  'Desfazer',
])('com o modo ligado, "%s" fica bloqueado e volta depois', (nome) => {
  const aoClicar = vi.fn();
  render(
    <>
      <FaixaApresentacao />
      <button type="button" onClick={aoClicar}>
        {nome}
      </button>
    </>
  );
  const botao = screen.getByRole('button', { name: nome });
  ligar();
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.hasAttribute('data-bloqueado')).toBe(true);
  fireEvent.click(botao);
  expect(aoClicar).not.toHaveBeenCalled();

  act(() => mudarModoApresentacao(false));
  expect(botao.hasAttribute('data-bloqueado')).toBe(false);
  expect(botao.hasAttribute('aria-disabled')).toBe(false);
  fireEvent.click(botao);
  expect(aoClicar).toHaveBeenCalledOnce();
});

test.each(['Criar meta', 'Cobrar', 'Responder', 'Editar', 'Cancelar', 'Perguntar', 'Continuar para as regras'])(
  '"%s" só abre, navega ou consulta: segue livre',
  (nome) => {
    const aoClicar = vi.fn();
    render(
      <>
        <FaixaApresentacao />
        <button type="button" onClick={aoClicar}>
          {nome}
        </button>
      </>
    );
    ligar();
    const botao = screen.getByRole('button', { name: nome });
    expect(botao.hasAttribute('data-bloqueado')).toBe(false);
    fireEvent.click(botao);
    expect(aoClicar).toHaveBeenCalledOnce();
  }
);

test('formulário aberto depois de ligar também fica bloqueado, com os campos que gravam sozinhos', async () => {
  const aoEnviar = vi.fn((e: React.FormEvent) => e.preventDefault());
  const conteudo = (aberto: boolean) => (
    <>
      <FaixaApresentacao />
      {aberto && (
        <form onSubmit={aoEnviar}>
          <label>
            Como será medido
            <textarea />
          </label>
          <select aria-label="Situação da meta" />
          <select aria-label="Filtrar por Pasta" />
          <input type="range" aria-label="Progresso do resultado 1" />
          <button type="submit">Criar meta</button>
          <div role="button" data-grava="">
            Outro
          </div>
        </form>
      )}
    </>
  );
  const { rerender } = render(conteudo(false));
  ligar();
  rerender(conteudo(true));
  const enviar = screen.getByRole('button', { name: 'Criar meta' });
  await waitFor(() => expect(enviar.hasAttribute('data-bloqueado')).toBe(true));
  for (const nome of ['Como será medido', 'Situação da meta', 'Progresso do resultado 1']) {
    expect(screen.getByLabelText(nome).hasAttribute('data-bloqueado')).toBe(true);
  }
  expect(screen.getByText('Outro').hasAttribute('data-bloqueado')).toBe(true);
  expect(screen.getByLabelText('Filtrar por Pasta').hasAttribute('data-bloqueado')).toBe(false);
  fireEvent.click(enviar);
  expect(aoEnviar).not.toHaveBeenCalled();
});

test('mesmo sem passar pelo botão, nenhuma gravação sai do navegador; consultas e IA seguem', async () => {
  const pedido = vi.fn(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', pedido);
  ligar();
  await expect(excluirMetaApi('m1', 1, '')).rejects.toThrow(/modo apresentação/);
  await expect(rodarAcompanhamentoApi()).rejects.toThrow(/modo apresentação/);
  await expect(dispararEtlApi(['ibge_siconfi'])).rejects.toThrow(/modo apresentação/);
  expect(pedido).not.toHaveBeenCalled();

  await listarMetasApi();
  await proporMetaApi({ pastaSigla: 'SED', indicadorId: 'x', cicloReferencia: '2027' }, '');
  expect(pedido).toHaveBeenCalledTimes(2);

  act(() => mudarModoApresentacao(false));
  await excluirMetaApi('m1', 1, '');
  expect(pedido).toHaveBeenCalledTimes(3);
});

test('botão que só abre a revisão segue livre, mesmo com nome de gravação', () => {
  const abrir = vi.fn();
  render(
    <>
      <FaixaApresentacao />
      <button type="button" data-so-abre="" onClick={abrir}>
        Salvar prioridades e continuar
      </button>
    </>
  );
  ligar();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar prioridades e continuar' }));
  expect(abrir).toHaveBeenCalledOnce();
});

test('ligar em uma aba vale para as outras', () => {
  render(<FaixaApresentacao />);
  window.localStorage.setItem('citinsight-modo-apresentacao', 'sim');
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'citinsight-modo-apresentacao' }));
  });
  expect(screen.getByText(/Somente leitura/)).toBeTruthy();
});

test.each([null, undefined, '', '  ', 'null', Number.NaN])('%s vira "Sem dado", com o motivo', (valor) => {
  const { container } = render(<NumeroComAno valor={valor} ano={2024} motivo="Sem base pública" />);
  expect(container.textContent).toBe('Sem dadoSem base pública');
});

test('"Sem dado" sem motivo conhecido não inventa um', () => {
  const { container } = render(<SemDado motivo={null} />);
  expect(container.textContent).toBe('Sem dado');
});

test('todo número leva o ano, e zero é número', () => {
  const texto = (el: React.ReactElement) => render(el).container.textContent;
  expect(texto(<NumeroComAno valor={27.4} ano={2024} unidade="%" />)).toBe('27,4% (2024)');
  expect(texto(<NumeroComAno valor={3120} ano="2024" unidade="R$" />)).toBe('R$ 3.120 (2024)');
  expect(texto(<NumeroComAno valor={0} ano={2025} unidade="casos" />)).toBe('0 casos (2025)');
  expect(texto(<NumeroComAno valor="35º" ano={null} />)).toBe('35º (ano não informado)');
});
