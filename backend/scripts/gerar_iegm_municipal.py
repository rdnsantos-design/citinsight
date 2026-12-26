"""Gera a nota do IEGM por município (Joinville e cidades comparadas).

Uso:
    python3 -m backend.scripts.gerar_iegm_municipal

Entrada: `backend/data/iegm_municipal_2023_2024.csv`, recorte dos arquivos oficiais
`geral_iegm_<ano>_<tribunal>_municipio.zip` publicados em
https://iegm.irbcontas.org.br/index.php?r=site/dados-abertos. Traz todos os municípios de
Santa Catarina e as cidades da comparação do CLP que têm dado; o arquivo de SC de 2025 está vazio.
Saída: `backend/data/iegm_municipal.json`, lida pelo assistente e pelas telas.
Nenhum valor é estimado: cidade sem dado fica de fora.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
ENTRADA = REPO_ROOT / "backend" / "data" / "iegm_municipal_2023_2024.csv"
SAIDA = REPO_ROOT / "backend" / "data" / "iegm_municipal.json"
COMPARATIVO_CLP = REPO_ROOT / "frontend" / "src" / "data" / "clp2026Comparativo.json"

JOINVILLE = "4209102"
GERAL = "IEGM"
# código da dimensão -> (coluna da nota, coluna da faixa)
COLUNAS = {
    GERAL: ("pct_iegm_municipio", "ind_iegm_municipio"),
    "i-Amb": ("pct_iamb", "ind_iamb"),
    "i-Cidade": ("pct_icidade", "ind_icidade"),
    "i-Educ": ("pct_ieduc", "ind_ieduc"),
    "i-Fiscal": ("pct_ifiscal", "ind_ifiscal"),
    "i-GovTI": ("pct_igov_ti", "ind_igov_ti"),
    "i-Saúde": ("pct_isaude", "ind_isaude"),
    "i-Plan": ("pct_iplan", "ind_iplan"),
}


def _nota(linha: dict[str, str], codigo: str) -> float | None:
    texto = linha[COLUNAS[codigo][0]].strip()
    return float(texto.replace(",", ".")) if texto else None


def _posicao(linhas: list[dict[str, str]], codigo: str, nota: float | None) -> dict[str, int] | None:
    """Lugar da nota no grupo; empatados dividem o mesmo lugar."""
    notas = [n for n in (_nota(linha, codigo) for linha in linhas) if n is not None]
    if nota is None or not notas:
        return None
    return {"posicao": 1 + sum(n > nota for n in notas), "total": len(notas)}


def gerar() -> dict[str, Any]:
    with ENTRADA.open(encoding="utf-8", newline="") as arquivo:
        linhas = list(csv.DictReader(arquivo, delimiter=";"))
    comparadas = {
        c["ibge"]: c for c in json.loads(COMPARATIVO_CLP.read_text("utf-8"))["cidades"]
    }

    joinville: dict[str, Any] = {}
    for ano in ("2023", "2024"):
        do_ano = [linha for linha in linhas if linha["ano_ref"] == ano]
        de_sc = [linha for linha in do_ano if linha["tribunal"] == "TCESC"]
        do_porte = [
            linha for linha in do_ano
            if comparadas.get(linha["codigo_ibge"], {}).get("mesmoPorte")
        ]
        cidade = next(linha for linha in de_sc if linha["codigo_ibge"] == JOINVILLE)
        joinville[ano] = {
            codigo: {
                "nota": _nota(cidade, codigo),
                "faixa": cidade[COLUNAS[codigo][1]].strip() or None,
                "sc": _posicao(de_sc, codigo, _nota(cidade, codigo)),
                "porte": _posicao(do_porte, codigo, _nota(cidade, codigo)),
            }
            for codigo in COLUNAS
        }

    cidades_2024 = [
        {
            "ibge": linha["codigo_ibge"],
            "nome": comparadas[linha["codigo_ibge"]]["nome"],
            "uf": comparadas[linha["codigo_ibge"]]["uf"],
            "nota": _nota(linha, GERAL),
            "faixa": linha[COLUNAS[GERAL][1]].strip() or None,
            "mesmoPorte": comparadas[linha["codigo_ibge"]]["mesmoPorte"],
        }
        for linha in linhas
        if linha["ano_ref"] == "2024" and linha["codigo_ibge"] in comparadas
    ]
    return {
        "fonte": "IEGM Brasil, dados abertos por município (IRB / Tribunais de Contas)",
        "url": "https://iegm.irbcontas.org.br/index.php?r=site/dados-abertos",
        "cidades_do_porte": sum(1 for c in comparadas.values() if c["mesmoPorte"]),
        "joinville": joinville,
        "cidades_2024": sorted(cidades_2024, key=lambda c: -(c["nota"] or 0)),
    }


if __name__ == "__main__":
    SAIDA.write_text(json.dumps(gerar(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Gravado: {SAIDA.relative_to(REPO_ROOT)}")
