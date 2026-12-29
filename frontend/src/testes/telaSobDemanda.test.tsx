import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { expect, test, vi } from 'vitest';
import { Protecao } from '../components/Protecao';
import { telaSobDemanda } from '../navegacao/telaSobDemanda';

const mostrar = (Tela: React.ComponentType) =>
  render(
    <Protecao parte="esta tela">
      <Suspense fallback={<p>Abrindo…</p>}>
        <Tela />
      </Suspense>
    </Protecao>
  );

test('abre a tela depois de baixar', async () => {
  mostrar(telaSobDemanda(async () => () => <p>Tela aberta</p>));
  expect(await screen.findByText('Tela aberta')).toBeTruthy();
});

test('arquivo que sumiu recarrega uma vez e, na segunda, mostra o aviso', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  window.sessionStorage.clear();
  const recarregar = vi.fn();
  vi.stubGlobal('location', { ...window.location, reload: recarregar });
  const sumiu = () => Promise.reject(new TypeError('arquivo não encontrado'));

  const primeira = mostrar(telaSobDemanda(sumiu));
  await vi.waitFor(() => expect(recarregar).toHaveBeenCalledTimes(1));
  expect(screen.getByText('Abrindo…')).toBeTruthy();
  primeira.unmount();

  mostrar(telaSobDemanda(sumiu));
  expect(await screen.findByText('Não foi possível mostrar esta tela')).toBeTruthy();
  expect(recarregar).toHaveBeenCalledTimes(1);
});
