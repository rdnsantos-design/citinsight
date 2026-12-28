"""Gera `backend/data/simples_nacional.json`: repasse mensal do Simples às cidades do grupo padrão.

    python3 -m backend.scripts.gerar_simples_nacional     # Banco do Brasil, cerca de 15 minutos

O banco aceita no máximo 31 dias por consulta: é uma por cidade e mês. As respostas ficam em
`--cache`, para continuar de onde parou e para guardar o original.
"""

from __future__ import annotations

import argparse
import calendar
import json
import threading
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any

import requests

from backend.arrecadacao import ANO_POPULACAO_GRUPO, POP_MAX_PADRAO, POP_MIN_PADRAO
from backend.services.arrecadacao_complementos import ler
from backend.services.arrecadacao_investigacoes import CAMINHO_SIMPLES, extrair_repasse
from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED
from backend.services.etl.ibge_siconfi import (
    HTTP_RETRY_STATUS_CODES,
    _executar_com_retry,
    _HttpRetryableError,
)
from backend.services.receitas_tributarias import CAMINHO_RECEITAS

API = "https://demonstrativos.api.daf.bb.com.br/v1/demonstrativo/daf"
PAGINA = "https://demonstrativos.apps.bb.com.br/arrecadacao-federal"
FUNDO_SIMPLES = 51
# O último ano fechado e o de partida da leitura "A base está crescendo?".
ANOS_SIMPLES = (2022, 2025)
_fila = threading.Lock()


def _consultar(caminho: str, corpo: dict[str, Any]) -> dict[str, Any]:
    with _fila:
        time.sleep(1)

    def pedir() -> dict[str, Any]:
        try:
            resposta = requests.post(f"{API}/{caminho}", json=corpo, timeout=60)
        except requests.RequestException as exc:
            raise _HttpRetryableError(str(exc)) from exc
        if resposta.status_code in HTTP_RETRY_STATUS_CODES:
            raise _HttpRetryableError(f"HTTP {resposta.status_code}")
        resposta.raise_for_status()
        dados = resposta.json()
        if dados.get("indicadorContinuarPesquisa") != "N":
            raise SystemExit(f"Resposta incompleta ou com erro para {corpo}: {str(dados)[:300]}")
        return dados

    return _executar_com_retry(pedir, contexto=f"Banco do Brasil {corpo}")


def _codigo_no_banco(nome: str, uf: str) -> int:
    decomposto = unicodedata.normalize("NFD", nome.upper())
    entrada = "".join(c for c in decomposto if unicodedata.category(c) != "Mn")
    achados = [
        b["codigoBeneficiarioSaida"]
        for b in _consultar("beneficiario", {"nomeBeneficiarioEntrada": entrada})["listaBeneficiario"]
        if (b["nomeBeneficiarioSaida"].strip(), b["siglaUnidadeFederacaoSaida"]) == (entrada, uf)
    ]
    if len(achados) != 1:
        raise SystemExit(f"{nome} ({uf}): {len(achados)} cidades com este nome no banco")
    return achados[0]


def gerar(cache: Path) -> None:
    populacao = ler(CAMINHO_RECEITAS)["populacao"]
    cidades = [
        m
        for m in MUNICIPIOS_PUBLICOS_SEED
        if POP_MIN_PADRAO
        <= populacao[m["codigo_ibge"]][str(ANO_POPULACAO_GRUPO)]
        <= POP_MAX_PADRAO
    ]

    def coletar(cidade: dict[str, Any]) -> tuple[str, dict[str, float]]:
        codigo, no_banco, meses = cidade["codigo_ibge"], None, {}
        for ano in ANOS_SIMPLES:
            for mes in range(1, 13):
                arquivo = cache / f"{codigo}-{ano}-{mes:02d}.json"
                if not arquivo.exists():
                    no_banco = no_banco or _codigo_no_banco(cidade["nome"], cidade["uf"])
                    fim = calendar.monthrange(ano, mes)[1]
                    resposta = _consultar(
                        "consulta",
                        {
                            "codigoBeneficiario": no_banco,
                            "codigoFundo": FUNDO_SIMPLES,
                            "dataInicio": f"01.{mes:02d}.{ano}",
                            "dataFim": f"{fim}.{mes:02d}.{ano}",
                        },
                    )
                    arquivo.write_text(json.dumps(resposta), encoding="utf-8")
                linhas = [
                    o["nomeBeneficio"]
                    for o in json.loads(arquivo.read_text(encoding="utf-8"))["quantidadeOcorrencia"]
                ]
                meses[f"{ano}-{mes:02d}"] = extrair_repasse(linhas, ano, mes)
        print(cidade["nome"], flush=True)
        return codigo, meses

    with ThreadPoolExecutor(4) as executor:
        saida = dict(executor.map(coletar, cidades))
    documento = {
        "coletado_em": date.today().isoformat(),
        "anos": list(ANOS_SIMPLES),
        "fontes": {
            "BB_DAF": {
                "fonte": "Banco do Brasil, demonstrativo de repasses (fundo Simples Nacional)",
                "url": PAGINA,
            }
        },
        "limites": ler(CAMINHO_SIMPLES)["limites"],
        "cidades": saida,
    }
    CAMINHO_SIMPLES.write_text(
        json.dumps(documento, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/bb_simples"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    gerar(args.cache)
