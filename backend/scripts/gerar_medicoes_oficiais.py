"""Gera `backend/data/medicoes_oficiais.json` com Siconfi (DCA) + IBGE e IDEB (Inep).

Para atualizar só as contas do Siconfi e a população, sem baixar o IDEB:

    python3 -m backend.scripts.gerar_medicoes_oficiais

Para atualizar também o IDEB, com as planilhas de municípios baixadas de https://download.inep.gov.br/ideb/resultados/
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
from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED
from backend.services.dados_oficiais import CAMINHO_MEDICOES_OFICIAIS
from backend.services.etl.ibge_siconfi import executar_coleta_ibge_siconfi

# 2025 é o ano das telas. 2023 fica no arquivo porque já está no banco e no relatório FEPESE.
ANO_SICONFI = 2025
# O IBGE não estimou a população de 2023: aquele exercício usa a estimativa de 2024.
ANO_POPULACAO_POR_EXERCICIO = {2023: 2024, 2025: 2025}
CICLOS_IDEB = (2019, 2021, 2023, 2025)
URL_SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca"
URL_IDEB = "https://download.inep.gov.br/ideb/resultados/"

# Indicador -> (coluna da coleta, anexo da DCA, usa população no cálculo)
COLUNAS_SICONFI = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": ("receita_per_capita", "Anexo I-C, receita líquida", True),
    "DESPESA_EMPENHADA_PER_CAPITA": ("despesa_per_capita", "Anexo I-D", True),
    "INVESTIMENTO_PER_CAPITA": ("investimento_per_capita", "Anexo I-D", True),
    "DESPESA_TI_SUBFUNCAO_126_PER_CAPITA": ("despesa_ti_per_capita", "Anexo I-E", True),
    "PCT_DESPESA_TI_SUBFUNCAO_126": ("pct_despesa_subfuncao_126_ti", "Anexos I-D e I-E", False),
}


def fonte_siconfi(indicador: str, ano: int) -> str:
    _, anexo, usa_populacao = COLUNAS_SICONFI[indicador]
    fonte = f"Siconfi (DCA {ano}, {anexo})"
    return f"{fonte} + população IBGE {ANO_POPULACAO_POR_EXERCICIO[ano]}" if usa_populacao else fonte


def incorporar_siconfi(documento: dict[str, Any], linhas: list[dict[str, Any]]) -> None:
    """Grava o exercício `ANO_SICONFI` no documento, sem apagar os exercícios anteriores."""
    ano = str(ANO_SICONFI)
    for ind, (coluna, _, _) in COLUNAS_SICONFI.items():
        for linha in linhas:
            medicoes = documento["medicoes"].setdefault(linha["codigo_ibge"], {})
            medicoes.setdefault(ind, {})[ano] = linha[coluna]
        anos = sorted({a for m in documento["medicoes"].values() for a in m.get(ind, {})})
        documento["fontes"][ind] = {
            "fonte": fonte_siconfi(ind, ANO_SICONFI),
            "fonte_por_ano": {a: fonte_siconfi(ind, int(a)) for a in anos},
            "url": URL_SICONFI,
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
    parser.add_argument("--ideb-iniciais", help="sem as duas planilhas, o IDEB do arquivo fica")
    parser.add_argument("--ideb-finais")
    args = parser.parse_args()
    if bool(args.ideb_iniciais) != bool(args.ideb_finais):
        parser.error("informe as duas planilhas do IDEB, ou nenhuma")

    codigos = [m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED]
    linhas = executar_coleta_ibge_siconfi(
        ANO_SICONFI, codigos_ibge=codigos, salvar_em_disco=False
    )["linhas"]
    obrigatorias = ("receita_per_capita", "despesa_per_capita", "investimento_per_capita")
    incompletas = [r["municipio"] for r in linhas if any(r[c] is None for c in obrigatorias)]
    if len(linhas) != len(codigos) or incompletas:
        raise SystemExit(f"Coleta do Siconfi/IBGE incompleta, nada gravado: {incompletas}")

    documento = json.loads(CAMINHO_MEDICOES_OFICIAIS.read_text(encoding="utf-8"))
    documento["coletado_em"] = date.today().isoformat()
    incorporar_siconfi(documento, linhas)

    if args.ideb_iniciais:
        sem_rede = {str(ano): None for ano in CICLOS_IDEB}
        for ind, caminho in {
            "IDEB_ANOS_INICIAIS": args.ideb_iniciais,
            "IDEB_ANOS_FINAIS": args.ideb_finais,
        }.items():
            notas = ler_ideb(caminho, set(codigos))
            for codigo in codigos:
                documento["medicoes"][codigo][ind] = notas.get(codigo, sem_rede)
            documento["fontes"][ind] = {
                "fonte": "Inep (planilha oficial IDEB 2025, rede municipal)",
                "url": URL_IDEB,
            }

    incorporar_clp(documento)
    CAMINHO_MEDICOES_OFICIAIS.write_text(
        json.dumps(documento, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(f"{len(linhas)} municípios gravados em {CAMINHO_MEDICOES_OFICIAIS}")


if __name__ == "__main__":
    main()
