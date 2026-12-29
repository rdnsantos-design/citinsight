"""Guarda por alguns minutos, na memória do servidor, um resultado que muda pouco."""

from __future__ import annotations

from collections.abc import Callable, Hashable
from copy import deepcopy
from threading import Lock
from time import monotonic
from typing import Any

LIMITE_DE_ITENS = 32


class MemoriaTemporaria:
    def __init__(self, validade_s: float) -> None:
        self.validade_s = validade_s
        self._itens: dict[Hashable, tuple[float, Any]] = {}
        self._geracao = 0
        self._trava = Lock()

    def obter(self, chave: Hashable, calcular: Callable[[], Any]) -> Any:
        """Devolve uma cópia do resultado guardado ou calcula de novo quando ele venceu."""
        with self._trava:
            guardado = self._itens.get(chave)
            geracao = self._geracao
        if guardado and monotonic() - guardado[0] < self.validade_s:
            return deepcopy(guardado[1])
        valor = calcular()
        with self._trava:
            # Se os dados mudaram durante o cálculo, o resultado serve a este pedido, mas não fica.
            if geracao == self._geracao:
                if len(self._itens) >= LIMITE_DE_ITENS:
                    self._itens.clear()
                self._itens[chave] = (monotonic(), deepcopy(valor))
        return valor

    def esquecer(self) -> None:
        with self._trava:
            self._itens.clear()
            self._geracao += 1
