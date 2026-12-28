"""Leva a `backend/data/medicoes_oficiais.json` seis indicadores do CLP 2026 e a população do IBGE.

Uso, depois de `python3 -m backend.scripts.gerar_comparativos`:

    python3 -m backend.scripts.gerar_medicoes_clp

O CLP publica os dados de SINISA, e-Gestor, Radar da Transparência, Anatel e Redesim por município.
Os valores e os anos são os da planilha oficial; dado ausente fica `null`. A população vem do IBGE
(`receitas_tributarias.json`), e não do CLP, que traz outro número para Aracaju.
"""

from __future__ import annotations

import json
from typing import Any

from backend.scripts.gerar_comparativos import SAIDA_CLP
from backend.services.benchmark import ANO_BASE_POPULACAO_PADRAO, MUNICIPIOS_PUBLICOS_SEED
from backend.services.dados_oficiais import CAMINHO_MEDICOES_OFICIAIS
from backend.services.receitas_tributarias import CAMINHO_RECEITAS

URL_CLP = "https://plataforma.clp.org.br/ranking-2026"

# código do CitInsight -> nome do indicador na planilha do CLP
INDICADORES_CLP = {
    "COLETA_ESGOTO_PCT": "Cobertura da coleta de esgoto",
    "COBERTURA_ATENCAO_BASICA_PCT": "Cobertura da atenção primária",
    "INDICE_TRANSPARENCIA_TCESC": "Transparência municipal",
    "ANATEL_SCM_POR_100_HAB": "Acessos de banda larga",
    "ANATEL_SMP_POR_100_HAB": "Acessos de telefonia móvel",
    "REDESIM_TEMPO_ABERTURA_HORAS": "Tempo para abertura de empresas",
}


def incorporar_clp(documento: dict[str, Any]) -> dict[str, Any]:
    """Acrescenta os indicadores do CLP e a população ao documento, sem mexer nos demais."""
    clp = json.loads(SAIDA_CLP.read_text(encoding="utf-8"))
    posicao = {cidade["ibge"]: i for i, cidade in enumerate(clp["cidades"])}
    por_nome = {indicador["nome"]: indicador for indicador in clp["indicadores"]}
    codigos = [m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED]
    faltando = [c for c in codigos if c not in posicao]
    if faltando:
        raise SystemExit(f"Municípios ausentes no comparativo do CLP, nada gravado: {faltando}")

    for codigo, nome in INDICADORES_CLP.items():
        indicador = por_nome[nome]
        documento["fontes"][codigo] = {
            "fonte": f"{indicador['fonte']} {indicador['ano']}, via CLP 2026",
            "url": URL_CLP,
        }
        for ibge in codigos:
            valor = indicador["valores"][posicao[ibge]]
            documento["medicoes"][ibge][codigo] = {
                indicador["ano"]: None if valor is None else round(valor, 2)
            }
    ano = str(ANO_BASE_POPULACAO_PADRAO)
    ibge_por_ano = json.loads(CAMINHO_RECEITAS.read_text(encoding="utf-8"))["populacao"]
    documento["populacao"] = {ibge: {ano: ibge_por_ano[ibge][ano]} for ibge in codigos}
    return documento


def main() -> None:
    documento = json.loads(CAMINHO_MEDICOES_OFICIAIS.read_text(encoding="utf-8"))
    CAMINHO_MEDICOES_OFICIAIS.write_text(
        json.dumps(incorporar_clp(documento), ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(f"{len(documento['populacao'])} municípios atualizados em {CAMINHO_MEDICOES_OFICIAIS}")


if __name__ == "__main__":
    main()
