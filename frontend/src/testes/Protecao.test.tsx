import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { Protecao } from '../components/Protecao';

let quebrado = true;
const Parte = () => {
  if (quebrado) throw new Error('falha de teste');
  return <p>Parte funcionando</p>;
};

beforeEach(() => {
  quebrado = true;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

test('uma parte com erro mostra o aviso e não derruba o resto da tela', () => {
  render(
    <>
      <p>Resto da tela</p>
      <Protecao parte="as cobranças">
        <Parte />
      </Protecao>
    </>
  );
  expect(screen.getByText('Resto da tela')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('Não foi possível mostrar as cobranças');
});

test('Tentar de novo mostra a parte quando o erro passou', () => {
  render(
    <Protecao parte="as cobranças">
      <Parte />
    </Protecao>
  );
  quebrado = false;
  fireEvent.click(screen.getByText('Tentar de novo'));
  expect(screen.getByText('Parte funcionando')).toBeTruthy();
});

test('ir para outra tela tira o aviso', () => {
  const tela = (chave: string) => (
    <Protecao parte="esta tela" chave={chave}>
      <Parte />
    </Protecao>
  );
  const { rerender } = render(tela('pasta-a'));
  expect(screen.getByRole('alert')).toBeTruthy();
  quebrado = false;
  rerender(tela('pasta-b'));
  expect(screen.getByText('Parte funcionando')).toBeTruthy();
});
