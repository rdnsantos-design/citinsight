"""Gera snapshot JSON real a partir das planilhas oficiais IPS Brasil e IEGM Brasil.

Uso:
    python3 -m backend.scripts.gerar_snapshot_planilhas

Todos os números são extraídos diretamente dos CSVs oficiais em `public/assets/aistudio/`,
sem qualquer dado fictício, para consumo pelo frontend quando o backend FastAPI não estiver
em execução no ambiente de preview estático.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from backend.services.planilhas_indices import (
    montar_ranking_ips,
    montar_resumo_iegm,
    montar_resumo_ips,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_PATH = REPO_ROOT / "frontend" / "src" / "data" / "planilhasIndicesSnapshot.json"
# Edições anteriores do IPS: as telas só baixam este arquivo quando a API falha.
HISTORICO_PATH = OUTPUT_PATH.with_name("planilhasIndicesHistorico.json")
ANO_ATUAL_IPS = "2026"

PARES_BENCHMARK_DETALHADOS = [
    "Florianópolis/SC",
    "Ribeirão Preto/SP",
    "Curitiba/PR",
    "Campinas/SP",
    "Blumenau/SC",
    "Jaraguá do Sul/SC",
    "São José dos Campos/SP",
    "Londrina/PR",
    "Maringá/PR",
    "Uberlândia/MG",
    "Sorocaba/SP",
    "Caxias do Sul/RS",
]


def gerar_snapshot() -> dict[str, Any]:
    resumos_por_ano: dict[str, Any] = {}
    rankings_por_ano: dict[str, Any] = {}
    indicadores_pares_por_ano: dict[str, dict[str, dict[str, float | None]]] = {}

    for ano in (2024, 2025, 2026):
        ano_str = str(ano)
        resumo = montar_resumo_ips(ano=ano)
        resumos_por_ano[ano_str] = resumo

        rankings_por_ano[ano_str] = {
            "porte_500k_1m": montar_ranking_ips(
                ano=ano,
                pop_min=500_000,
                pop_max=1_000_000,
                limit=60,
            ),
            "santa_catarina": montar_ranking_ips(
                ano=ano,
                uf="SC",
                limit=30,
            ),
            "top_brasil": montar_ranking_ips(
                ano=ano,
                limit=30,
            ),
        }

        pares_mapa: dict[str, dict[str, float | None]] = {}
        for peer in PARES_BENCHMARK_DETALHADOS:
            try:
                comp = montar_resumo_ips(ano=ano, comparar_com=peer)
            except LookupError:
                continue
            pares_mapa[peer] = {
                ind["codigo"]: ind["valor_comparacao"]
                for ind in comp["indicadores"]
            }
        indicadores_pares_por_ano[ano_str] = pares_mapa

    iegm = montar_resumo_iegm()

    return {
        "ips": {
            "anos_disponiveis": [2024, 2025, 2026],
            "resumos_por_ano": resumos_por_ano,
            "rankings_por_ano": rankings_por_ano,
            "indicadores_pares_por_ano": indicadores_pares_por_ano,
        },
        "iegm": iegm,
    }


def separar_historico(payload: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Separa a edição atual do IPS, que toda tela usa, das anteriores."""
    atual = {"anos_disponiveis": payload["ips"]["anos_disponiveis"]}
    historico = {}
    for bloco, por_ano in payload["ips"].items():
        if bloco == "anos_disponiveis":
            continue
        atual[bloco] = {ANO_ATUAL_IPS: por_ano[ANO_ATUAL_IPS]}
        historico[bloco] = {ano: dados for ano, dados in por_ano.items() if ano != ANO_ATUAL_IPS}
    return {**payload, "ips": atual}, {"ips": historico}


def main() -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    for caminho, conteudo in zip((OUTPUT_PATH, HISTORICO_PATH), separar_historico(gerar_snapshot())):
        caminho.write_text(
            json.dumps(conteudo, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        size_kb = caminho.stat().st_size / 1024
        print(f"Snapshot gerado com sucesso: {caminho} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
