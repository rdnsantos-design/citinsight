"""Gera `backend/data/medicoes_oficiais.json` com Siconfi (DCA) + IBGE e IDEB (Inep).

Uso, com as planilhas de municípios baixadas de https://download.inep.gov.br/ideb/resultados/
(`divulgacao_anos_{iniciais,finais}_municipios_2025.zip`):

    python3 -m backend.scripts.gerar_medicoes_oficiais \
        --ideb-iniciais divulgacao_anos_iniciais_municipios_2025.xlsx \
        --ideb-finais divulgacao_anos_finais_municipios_2025.xlsx

O arquivo é lido pelo backend (carga inicial do banco) e pelo frontend (modo sem servidor).
Sem dado na fonte, o valor fica `null`: nada é estimado nem interpolado.
"""

from __future__ import annotations

import argparse
import json
from datetime import date
from typing import Any

import openpyxl

from backend.scripts.gerar_medicoes_clp import incorporar_clp
from backend.services.benchmark import ANO_BASE_POPULACAO_PADRAO, MUNICIPIOS_PUBLICOS_SEED
from backend.services.dados_oficiais import CAMINHO_MEDICOES_OFICIAIS
from backend.services.etl.ibge_siconfi import executar_coleta_ibge_siconfi

ANO_SICONFI = 2023
CICLOS_IDEB = (2019, 2021, 2023, 2025)
URL_SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca"
URL_IDEB = "https://download.inep.gov.br/ideb/resultados/"
POPULACAO = f"população IBGE {ANO_BASE_POPULACAO_PADRAO}"

COLUNAS_SICONFI = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": (
        "receita_per_capita",
        f"Siconfi (DCA {ANO_SICONFI}, Anexo I-C, receita líquida) + {POPULACAO}",
    ),
    "DESPESA_EMPENHADA_PER_CAPITA": (
        "despesa_per_capita",
        f"Siconfi (DCA {ANO_SICONFI}, Anexo I-D) + {POPULACAO}",
    ),
    "INVESTIMENTO_PER_CAPITA": (
        "investimento_per_capita",
        f"Siconfi (DCA {ANO_SICONFI}, Anexo I-D) + {POPULACAO}",
    ),
    "DESPESA_TI_SUBFUNCAO_126_PER_CAPITA": (
        "despesa_ti_per_capita",
        f"Siconfi (DCA {ANO_SICONFI}, Anexo I-E) + {POPULACAO}",
    ),
    "PCT_DESPESA_TI_SUBFUNCAO_126": (
        "pct_despesa_subfuncao_126_ti",
        f"Siconfi (DCA {ANO_SICONFI}, Anexos I-D e I-E)",
    ),
}


def ler_ideb(caminho: str, codigos: set[str]) -> dict[str, dict[str, float | None]]:
    """Lê as notas observadas da rede municipal na planilha oficial do Inep."""
    planilha = openpyxl.load_workbook(caminho, read_only=True).worksheets[0]
    cabecalho: list[Any] | None = None
    notas: dict[str, dict[str, float | None]] = {}
    for linha in planilha.iter_rows(values_only=True):
        if cabecalho is None:
            if "CO_MUNICIPIO" in linha:
                cabecalho = list(linha)
            continue
        registro = dict(zip(cabecalho, linha))
        codigo = str(registro["CO_MUNICIPIO"] or "").split(".")[0]
        if codigo not in codigos or registro["REDE"] != "Municipal":
            continue
        valores = {str(ano): registro[f"VL_OBSERVADO_{ano}"] for ano in CICLOS_IDEB}
        notas[codigo] = {
            ano: float(v) if isinstance(v, (int, float)) else None for ano, v in valores.items()
        }
    if cabecalho is None:
        raise ValueError(f"Planilha do IDEB sem a coluna CO_MUNICIPIO: {caminho}")
    return notas


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ideb-iniciais", required=True)
    parser.add_argument("--ideb-finais", required=True)
    args = parser.parse_args()

    codigos = [m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED]
    linhas = executar_coleta_ibge_siconfi(
        ANO_SICONFI, codigos_ibge=codigos, salvar_em_disco=False
    )["linhas"]
    obrigatorias = ("receita_per_capita", "despesa_per_capita", "investimento_per_capita")
    incompletas = [r["municipio"] for r in linhas if any(r[c] is None for c in obrigatorias)]
    if len(linhas) != len(codigos) or incompletas:
        raise SystemExit(f"Coleta do Siconfi/IBGE incompleta, nada gravado: {incompletas}")

    ideb = {
        "IDEB_ANOS_INICIAIS": ler_ideb(args.ideb_iniciais, set(codigos)),
        "IDEB_ANOS_FINAIS": ler_ideb(args.ideb_finais, set(codigos)),
    }
    sem_rede = {str(ano): None for ano in CICLOS_IDEB}
    medicoes = {
        r["codigo_ibge"]: {
            **{ind: {str(ANO_SICONFI): r[col]} for ind, (col, _) in COLUNAS_SICONFI.items()},
            **{ind: notas.get(r["codigo_ibge"], sem_rede) for ind, notas in ideb.items()},
        }
        for r in linhas
    }
    fontes = {ind: {"fonte": f, "url": URL_SICONFI} for ind, (_, f) in COLUNAS_SICONFI.items()}
    fontes |= {
        ind: {"fonte": "Inep (planilha oficial IDEB 2025, rede municipal)", "url": URL_IDEB}
        for ind in ideb
    }
    documento = {
        "coletado_em": date.today().isoformat(),
        "fontes": fontes,
        "medicoes": medicoes,
    }
    incorporar_clp(documento)
    CAMINHO_MEDICOES_OFICIAIS.write_text(
        json.dumps(documento, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(f"{len(medicoes)} municípios gravados em {CAMINHO_MEDICOES_OFICIAIS}")


if __name__ == "__main__":
    main()
