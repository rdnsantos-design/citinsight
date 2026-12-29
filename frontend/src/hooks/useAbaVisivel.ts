import { useEffect, useRef } from 'react';

/** Em faixa de abas que rola para o lado, traz a aba aberta para a parte visível. */
export function useAbaVisivel<T extends HTMLElement>(aba: string | undefined) {
  const faixaRef = useRef<T>(null);
  useEffect(() => {
    const faixa = faixaRef.current;
    const aberta = faixa?.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
    if (!faixa || !aberta) return;
    const caixa = faixa.getBoundingClientRect();
    const item = aberta.getBoundingClientRect();
    if (item.left < caixa.left || item.right > caixa.right) {
      faixa.scrollLeft += item.left - caixa.left - (caixa.width - item.width) / 2;
    }
  }, [aba]);
  return faixaRef;
}
