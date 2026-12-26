"""Identifica medições fabricadas que versões antigas gravaram no banco.

Até dezembro de 2026, o startup criava anos anteriores multiplicando o valor atual por fatores fixos
e gravava o resultado como "validado", com a fonte oficial. Este módulo reproduz aquele cálculo
apenas para reconhecer essas linhas: elas são ignoradas na leitura e podem ser removidas com
`python3 -m backend.scripts.limpar_series_fabricadas`. Nunca use estes valores como dado.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from functools import lru_cache
from pathlib import Path
from typing import Any

from .dados_oficiais import indicadores_oficiais, valor_oficial

# Valores digitados que serviam de base às estimativas. Ficam congelados aqui: o seed atual já
# traz os dados oficiais e não reproduziria mais as linhas antigas.
_VALORES_DIGITADOS: dict[str, dict[str, float | None]] = json.loads(
    (Path(__file__).resolve().parents[1] / "data" / "seed_antigo_nao_usar.json").read_text(
        encoding="utf-8"
    )
)["valores"]

# Rótulo de fonte e ano-base que o seed antigo gravava.
_FONTE_E_ANO: dict[str, tuple[str, int]] = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": ("Siconfi (DCA Anexo I-C) + IBGE", 2023),
    "DESPESA_EMPENHADA_PER_CAPITA": ("Siconfi (DCA Anexo I-D) + IBGE", 2023),
    "INVESTIMENTO_PER_CAPITA": ("Siconfi (DCA Anexo I-D) + IBGE", 2023),
    "COLETA_ESGOTO_PCT": ("SNIS / SINISA", 2023),
    "IDEB_ANOS_INICIAIS": ("Inep / MEC", 2023),
    "IDEB_ANOS_FINAIS": ("Inep / MEC", 2023),
    "COBERTURA_ATENCAO_BASICA_PCT": ("DataSUS / e-Gestor AB", 2024),
    "INDICE_TRANSPARENCIA_TCESC": ("TCE-SC (escopo SC)", 2024),
    "PCT_DESPESA_TI_SUBFUNCAO_126": ("Siconfi (DCA Anexo I-E)", 2023),
    "ANATEL_SCM_POR_100_HAB": ("Anatel (SCM) + IBGE", 2024),
    "ANATEL_SMP_POR_100_HAB": ("Anatel (SMP) + IBGE", 2024),
    "REDESIM_TEMPO_ABERTURA_HORAS": ("RedeSIM / Mapa de Empresas", 2024),
}

_HISTORICO_FATORES_ANUAIS: dict[str, dict[int, float]] = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": {2019: 0.72, 2020: 0.76, 2021: 0.85, 2022: 0.93, 2023: 1.0},
    "DESPESA_EMPENHADA_PER_CAPITA": {2019: 0.73, 2020: 0.77, 2021: 0.84, 2022: 0.93, 2023: 1.0},
    "INVESTIMENTO_PER_CAPITA": {2019: 0.64, 2020: 0.68, 2021: 0.79, 2022: 0.91, 2023: 1.0},
    "COLETA_ESGOTO_PCT": {2019: 0.84, 2020: 0.88, 2021: 0.92, 2022: 0.96, 2023: 1.0},
    "IDEB_ANOS_INICIAIS": {2019: 0.95, 2021: 0.97, 2023: 1.0},
    "IDEB_ANOS_FINAIS": {2019: 0.94, 2021: 0.97, 2023: 1.0},
    "COBERTURA_ATENCAO_BASICA_PCT": {
        2019: 0.89,
        2020: 0.91,
        2021: 0.93,
        2022: 0.96,
        2023: 0.98,
        2024: 1.0,
    },
    "INDICE_TRANSPARENCIA_TCESC": {2021: 0.91, 2022: 0.95, 2023: 0.98, 2024: 1.0},
    "PCT_DESPESA_TI_SUBFUNCAO_126": {2019: 0.78, 2020: 0.83, 2021: 0.89, 2022: 0.94, 2023: 1.0},
    "ANATEL_SCM_POR_100_HAB": {
        2019: 0.74,
        2020: 0.80,
        2021: 0.86,
        2022: 0.91,
        2023: 0.96,
        2024: 1.0,
    },
    "ANATEL_SMP_POR_100_HAB": {
        2019: 0.88,
        2020: 0.90,
        2021: 0.93,
        2022: 0.96,
        2023: 0.98,
        2024: 1.0,
    },
    "REDESIM_TEMPO_ABERTURA_HORAS": {
        2019: 2.35,
        2020: 1.95,
        2021: 1.55,
        2022: 1.28,
        2023: 1.12,
        2024: 1.0,
    },
}


# Juiz de Fora usou um código IBGE errado, e as linhas desse código podem continuar no banco.
_CODIGO_IBGE_ANTIGO = {"3136702": "3136700"}


def _calcular_valores_fabricados(
    cod: str,
    valores_digitados: dict[str, float | None],
) -> list[tuple[str, int, float]]:
    # Pequena variação determinística por município (<= 3%) para refletir trajetórias distintas.
    seed_offset = ((sum(ord(ch) for ch in cod) % 7) - 3) * 0.008
    registros: list[tuple[str, int, float]] = []

    for ind_codigo, valor_atual in valores_digitados.items():
        if valor_atual is None:
            continue
        fatores = _HISTORICO_FATORES_ANUAIS.get(ind_codigo)
        if not fatores:
            continue
        _, ano_padrao = _FONTE_E_ANO[ind_codigo]

        for ano, fator in fatores.items():
            if ano == ano_padrao:
                continue
            distancia = abs(ano_padrao - ano)
            fator_ajustado = max(0.25, fator + seed_offset * (distancia / 4.0))
            val_ano = float(valor_atual) * fator_ajustado
            if ind_codigo in {"COLETA_ESGOTO_PCT", "COBERTURA_ATENCAO_BASICA_PCT", "INDICE_TRANSPARENCIA_TCESC"}:
                val_ano = min(100.0, max(0.0, val_ano))
            elif ind_codigo in {"IDEB_ANOS_INICIAIS", "IDEB_ANOS_FINAIS"}:
                val_ano = min(10.0, max(0.0, val_ano))

            casas = 1 if ind_codigo in {"IDEB_ANOS_INICIAIS", "IDEB_ANOS_FINAIS"} else 2
            registros.append((ind_codigo, ano, round(val_ano, casas)))

    return registros


@lru_cache(maxsize=1)
def _indice_valores_fabricados() -> dict[tuple[str, str, int], float]:
    com_codigo_antigo = {
        antigo: _VALORES_DIGITADOS[atual] for atual, antigo in _CODIGO_IBGE_ANTIGO.items()
    }
    return {
        (cod, ind_codigo, ano): valor
        for cod, valores in {**_VALORES_DIGITADOS, **com_codigo_antigo}.items()
        for ind_codigo, ano, valor in _calcular_valores_fabricados(cod, valores)
    }


def _valor_digitado_sem_dado_oficial(
    codigo_ibge: str, indicador_codigo: str, ano: int
) -> float | None:
    """Valor digitado no ano-base de um indicador que hoje só aceita o arquivo oficial.

    Onde a fonte não traz dado do município, a linha antiga não é substituída na carga inicial e
    continuaria entrando em médias e posições.
    """
    if indicador_codigo not in indicadores_oficiais() or indicador_codigo not in _FONTE_E_ANO:
        return None
    if ano != _FONTE_E_ANO[indicador_codigo][1]:
        return None
    if valor_oficial(codigo_ibge, indicador_codigo, ano) is not None:
        return None
    return _VALORES_DIGITADOS.get(codigo_ibge, {}).get(indicador_codigo)


def eh_medicao_fabricada(medicao: Any) -> bool:
    """Reconhece a linha pelo município, indicador, ano, valor exato e rótulo de fonte antigos."""
    chave = (medicao.codigo_ibge, medicao.indicador_codigo, medicao.ano_referencia)
    esperado = _indice_valores_fabricados().get(chave)
    if esperado is None:
        esperado = _valor_digitado_sem_dado_oficial(*chave)
    if esperado is None or abs(float(medicao.valor) - esperado) > 1e-6:
        return False
    return medicao.fonte == _FONTE_E_ANO[medicao.indicador_codigo][0]


def remover_medicoes_fabricadas(medicoes: Iterable[Any]) -> list[Any]:
    """Descarta da leitura as medições fabricadas, sem alterar o banco."""
    return [m for m in medicoes if not eh_medicao_fabricada(m)]
