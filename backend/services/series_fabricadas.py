"""Identifica medições fabricadas que versões antigas gravaram no banco.

Até dezembro de 2026, o startup criava anos anteriores multiplicando o valor atual por fatores fixos
e gravava o resultado como "validado", com a fonte oficial. Este módulo reproduz aquele cálculo
apenas para reconhecer essas linhas: elas são ignoradas na leitura e podem ser removidas com
`python3 -m backend.scripts.limpar_series_fabricadas`. Nunca use estes valores como dado.
"""

from __future__ import annotations

from collections.abc import Iterable
from functools import lru_cache
from typing import Any

from .benchmark import INDICADORES_PUBLICOS_META, MUNICIPIOS_PUBLICOS_SEED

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
    item_municipio: dict[str, Any],
) -> list[tuple[str, int, float]]:
    cod = item_municipio["codigo_ibge"]
    # Pequena variação determinística por município (<= 3%) para refletir trajetórias distintas.
    seed_offset = ((sum(ord(ch) for ch in cod) % 7) - 3) * 0.008
    registros: list[tuple[str, int, float]] = []

    for ind_codigo, valor_atual in item_municipio["medicoes"].items():
        if valor_atual is None:
            continue
        fatores = _HISTORICO_FATORES_ANUAIS.get(ind_codigo)
        meta = INDICADORES_PUBLICOS_META.get(ind_codigo, {})
        ano_padrao = int(meta.get("ano_competencia_padrao", 2023))

        if not fatores:
            continue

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
    com_codigo_antigo = [
        {**item, "codigo_ibge": _CODIGO_IBGE_ANTIGO[item["codigo_ibge"]]}
        for item in MUNICIPIOS_PUBLICOS_SEED
        if item["codigo_ibge"] in _CODIGO_IBGE_ANTIGO
    ]
    return {
        (item["codigo_ibge"], ind_codigo, ano): valor
        for item in [*MUNICIPIOS_PUBLICOS_SEED, *com_codigo_antigo]
        for ind_codigo, ano, valor in _calcular_valores_fabricados(item)
    }


def eh_medicao_fabricada(medicao: Any) -> bool:
    """Reconhece a linha pelo município, indicador, ano, valor exato e rótulo de fonte antigos."""
    esperado = _indice_valores_fabricados().get(
        (medicao.codigo_ibge, medicao.indicador_codigo, medicao.ano_referencia)
    )
    if esperado is None or abs(float(medicao.valor) - esperado) > 1e-6:
        return False
    meta = INDICADORES_PUBLICOS_META.get(medicao.indicador_codigo, {})
    return medicao.fonte == meta.get("fonte_padrao")


def remover_medicoes_fabricadas(medicoes: Iterable[Any]) -> list[Any]:
    """Descarta da leitura as medições fabricadas, sem alterar o banco."""
    return [m for m in medicoes if not eh_medicao_fabricada(m)]
