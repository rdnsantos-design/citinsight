"""Orquestrador sequencial dos coletores ETL do CitInsight.

Executa os coletores da Onda 1 (IBGE + Siconfi, SNIS + Inep/IDEB, DataSUS + TCE-SC)
e da Torre 2 (Anatel + RedeSIM) em sequência, isolando exceções por fonte para que
uma falha pontual não derrube o pipeline inteiro, e grava um log estruturado em
JSON em `dados_brutos/`.
"""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from .anatel_redesim import executar_coleta_anatel_redesim
from .datasus_tcesc import executar_coleta_datasus_tcesc
from .ibge_siconfi import DADOS_BRUTOS_DIR, executar_coleta_ibge_siconfi
from .snis_inep import executar_coleta_snis_inep

logger = logging.getLogger(__name__)

ETL_LOG_PATH = DADOS_BRUTOS_DIR / "etl_execucao_log.json"

CollectorFn = Callable[[], dict[str, Any]]


def executar_todos_coletores(
    ano_referencia_siconfi: int = 2023,
    ano_referencia_snis_inep: int = 2023,
    ano_referencia_datasus_tcesc: int = 2024,
    ano_referencia_torre2: int = 2024,
    log_path: Path | None = None,
) -> dict[str, Any]:
    """Executa todos os coletores ETL em sequência com isolamento de falhas por fonte."""
    destino_log = log_path or ETL_LOG_PATH
    destino_log.parent.mkdir(parents=True, exist_ok=True)

    iniciado_em = datetime.now(timezone.utc)
    inicio_perf = time.perf_counter()

    etapas: list[tuple[str, CollectorFn]] = [
        (
            "ibge_siconfi",
            lambda: executar_coleta_ibge_siconfi(ano_referencia=ano_referencia_siconfi),
        ),
        (
            "snis_inep",
            lambda: executar_coleta_snis_inep(ano_referencia=ano_referencia_snis_inep),
        ),
        (
            "datasus_tcesc",
            lambda: executar_coleta_datasus_tcesc(ano_referencia=ano_referencia_datasus_tcesc),
        ),
        (
            "anatel_redesim",
            lambda: executar_coleta_anatel_redesim(ano_referencia=ano_referencia_torre2),
        ),
    ]

    resultados_fontes: list[dict[str, Any]] = []
    sucessos = 0
    falhas = 0

    for nome_fonte, fn in etapas:
        etapa_inicio = datetime.now(timezone.utc)
        etapa_perf = time.perf_counter()
        try:
            logger.info("Iniciando coletor ETL: %s", nome_fonte)
            saida = fn()
            duracao = round(time.perf_counter() - etapa_perf, 3)
            resultados_fontes.append(
                {
                    "fonte": nome_fonte,
                    "status": "sucesso",
                    "iniciado_em": etapa_inicio.isoformat(),
                    "finalizado_em": datetime.now(timezone.utc).isoformat(),
                    "duracao_segundos": duracao,
                    "detalhes": saida,
                    "erro": None,
                }
            )
            sucessos += 1
        except Exception as exc:  # noqa: BLE001
            duracao = round(time.perf_counter() - etapa_perf, 3)
            logger.exception("Falha isolada no coletor ETL '%s': %s", nome_fonte, exc)
            resultados_fontes.append(
                {
                    "fonte": nome_fonte,
                    "status": "erro",
                    "iniciado_em": etapa_inicio.isoformat(),
                    "finalizado_em": datetime.now(timezone.utc).isoformat(),
                    "duracao_segundos": duracao,
                    "detalhes": None,
                    "erro": f"{type(exc).__name__}: {exc}",
                }
            )
            falhas += 1

    if falhas == 0:
        status_geral = "concluido"
    elif sucessos > 0:
        status_geral = "parcial"
    else:
        status_geral = "erro"

    log_estruturado: dict[str, Any] = {
        "pipeline": "citinsight_etl",
        "status": status_geral,
        "iniciado_em": iniciado_em.isoformat(),
        "finalizado_em": datetime.now(timezone.utc).isoformat(),
        "duracao_total_segundos": round(time.perf_counter() - inicio_perf, 3),
        "resumo": {
            "total_fontes": len(etapas),
            "sucessos": sucessos,
            "falhas": falhas,
        },
        "fontes": resultados_fontes,
    }

    destino_log.write_text(
        json.dumps(log_estruturado, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    logger.info(
        "Orquestração ETL finalizada (status=%s, sucessos=%d, falhas=%d) -> %s",
        status_geral,
        sucessos,
        falhas,
        destino_log,
    )
    return log_estruturado


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resumo = executar_todos_coletores()
    print(json.dumps(resumo, ensure_ascii=False, indent=2))
