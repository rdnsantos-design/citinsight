"""Limite de chamadas pagas ao Gemini, em memória, por visitante e no total do servidor.

O código de acesso é compartilhado: sem limite, uma só pessoa consegue gastar a cota da chave.
Ao atingir o limite, o assistente continua respondendo pelo modo determinístico.
"""

from __future__ import annotations

from collections import deque
from collections.abc import Callable
import os
from threading import Lock
import time

JANELA_VISITANTE_S = 60
JANELA_TOTAL_S = 3600
LIMITE_VISITANTE_PADRAO = 20
LIMITE_TOTAL_PADRAO = 200


def _limite_do_ambiente(nome: str, padrao: int) -> int:
    try:
        return max(0, int(os.getenv(nome, "")))
    except ValueError:
        return padrao


class LimiteUso:
    def __init__(self, relogio: Callable[[], float] = time.monotonic) -> None:
        self._relogio = relogio
        self._trava = Lock()
        self._total: deque[float] = deque()
        self._por_visitante: dict[str, deque[float]] = {}

    def permitir(self, visitante: str) -> bool:
        """Registra o uso e devolve False quando algum dos limites já foi atingido."""
        limite_visitante = _limite_do_ambiente(
            "ASSISTENTE_LIMITE_POR_MINUTO", LIMITE_VISITANTE_PADRAO
        )
        limite_total = _limite_do_ambiente("ASSISTENTE_LIMITE_POR_HORA", LIMITE_TOTAL_PADRAO)
        agora = self._relogio()
        with self._trava:
            _descartar_antigos(self._total, agora - JANELA_TOTAL_S)
            for chave in list(self._por_visitante):
                usos = self._por_visitante[chave]
                _descartar_antigos(usos, agora - JANELA_VISITANTE_S)
                if not usos:
                    del self._por_visitante[chave]

            usos_visitante = self._por_visitante.get(visitante, deque())
            if len(self._total) >= limite_total or len(usos_visitante) >= limite_visitante:
                return False
            usos_visitante.append(agora)
            self._por_visitante[visitante] = usos_visitante
            self._total.append(agora)
            return True


def _descartar_antigos(usos: deque[float], corte: float) -> None:
    while usos and usos[0] <= corte:
        usos.popleft()


limite_assistente = LimiteUso()
