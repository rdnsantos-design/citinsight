"""Gera `arrecadacao_cidades_maiores.json`: receitas das cidades com mais de 200 mil habitantes.

    python3 -m backend.scripts.gerar_cidades_arrecadacao --cache <pasta>

São as que não estão no cadastro do sistema. Brasília fica de fora: ela soma impostos de estado e de
cidade. As respostas do Siconfi ficam em `--cache`, para continuar de onde parou. A coleta completa
leva cerca de uma hora.
"""

from __future__ import annotations

import argparse
import gzip
import json
import time
from datetime import date
from pathlib import Path
from typing import Any

from backend.scripts.gerar_receitas_tributarias import _series_ibge, coletar_populacao
from backend.services.cidades_arrecadacao import CAMINHO_CIDADES_MAIORES, CODIGOS_CADASTRO
from backend.services.etl.ibge_siconfi import (
    _executar_com_retry,
    _http_get_json,
    coletar_siconfi_dca,
)
from backend.services.receitas_tributarias import ANOS, TOTAL, extrair_receitas

POPULACAO_MINIMA = 200_000
BRASILIA = "5300108"
URL_MUNICIPIOS = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"


def ler_declaracao(cache: Path, codigo: str, ano: int) -> list[dict[str, Any]]:
    """Anexo I-C da cidade no ano, do cache ou do Siconfi. Lista vazia: a cidade não enviou."""
    arquivo = cache / str(ano) / f"{codigo}.json.gz"
    if arquivo.exists():
        return json.loads(gzip.decompress(arquivo.read_bytes()))
    itens = coletar_siconfi_dca(codigo, ano, "DCA-Anexo I-C")
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_bytes(gzip.compress(json.dumps(itens).encode()))
    time.sleep(1)
    print(codigo, ano, len(itens), flush=True)
    return itens


def listar_cidades() -> dict[str, dict[str, str]]:
    """Nome e estado das cidades acima do mínimo de habitantes em 2025, fora as do cadastro."""
    estimativas = _series_ibge("6579/periodos/2025/variaveis/9324", "N6[all]")
    codigos = [
        c
        for c, serie in estimativas.items()
        if serie["2025"].isdigit()
        and int(serie["2025"]) > POPULACAO_MINIMA
        and c not in CODIGOS_CADASTRO
        and c != BRASILIA
    ]
    nomes = _executar_com_retry(
        lambda: _http_get_json(URL_MUNICIPIOS, {"view": "nivelado"}, timeout=60),
        contexto="IBGE localidades",
    )
    por_codigo = {
        str(m["municipio-id"]): {"nome": m["municipio-nome"], "uf": m["UF-sigla"]} for m in nomes
    }
    return {c: por_codigo[c] for c in sorted(codigos)}


def main(cache: Path) -> None:
    cidades = listar_cidades()
    print(len(cidades), "cidades", flush=True)
    receitas: dict[str, dict[str, Any]] = {}
    for codigo in cidades:
        receitas[codigo] = {}
        for ano in ANOS:
            valores = extrair_receitas(ler_declaracao(cache, codigo, ano), ano)
            # Sem o total, a declaração não veio: o ano fica nulo, e não com impostos zerados.
            receitas[codigo][str(ano)] = None if valores[TOTAL] is None else valores

    documento = {
        "coletado_em": date.today().isoformat(),
        "cidades": cidades,
        "populacao": coletar_populacao(list(cidades)),
    }
    linhas = ",\n".join(
        f'  "{c}": {{\n'
        + ",\n".join(f'   "{a}": {json.dumps(v)}' for a, v in anos.items())
        + "\n  }"
        for c, anos in receitas.items()
    )
    inicio = json.dumps(documento, ensure_ascii=False, indent=1).removesuffix("\n}")
    texto = f'{inicio},\n "receitas": {{\n{linhas}\n }}\n}}\n'
    json.loads(texto)
    CAMINHO_CIDADES_MAIORES.write_text(texto, encoding="utf-8")
    sem_dado = [f"{c}/{a}" for c, anos in receitas.items() for a, v in anos.items() if v is None]
    print(f"{len(cidades)} cidades gravadas; sem declaração: {sem_dado}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    main(parser.parse_args().cache)
