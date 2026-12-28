"""Gera `backend/data/receitas_tributarias.json` com a receita por tributo, população e IPCA.

Uso (cerca de 10 minutos, porque o Siconfi aceita uma consulta por segundo):

    python3 -m backend.scripts.gerar_receitas_tributarias

Coleta das APIs oficiais: Siconfi (DCA, Anexo I-C) e IBGE (população e IPCA). Sem a conta na
declaração, o valor fica `null`. Se alguma consulta falhar, nada é gravado.
"""

from __future__ import annotations

import json
from datetime import date
from typing import Any

from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED
from backend.services.etl.ibge_siconfi import (
    SICONFI_DCA_URL,
    _executar_com_retry,
    _http_get_json,
    coletar_siconfi_dca,
)
from backend.services.receitas_tributarias import (
    ANOS,
    CAMINHO_RECEITAS,
    TOTAL,
    VERSAO_CONTAS,
    extrair_receitas,
)

URL_AGREGADOS = "https://servicodados.ibge.gov.br/api/v3/agregados"
# O IBGE estimou a população destes anos; a de 2022 é a do Censo. Não há dado de 2023.
ANOS_ESTIMATIVA = (2019, 2020, 2021, 2024, 2025)


def _series_ibge(
    caminho: str, localidades: str, filtros: dict[str, str] | None = None
) -> dict[str, dict[str, str]]:
    dados = _executar_com_retry(
        lambda: _http_get_json(
            f"{URL_AGREGADOS}/{caminho}", {"localidades": localidades, **(filtros or {})}, timeout=60
        ),
        contexto=f"IBGE {caminho}",
    )
    return {s["localidade"]["id"]: s["serie"] for s in dados[0]["resultados"][0]["series"]}


def coletar_populacao(codigos: list[str]) -> dict[str, dict[str, int]]:
    """População de cada cidade nos anos em que o IBGE publicou."""
    cidades = f"N6[{','.join(codigos)}]"
    anos = "|".join(str(a) for a in ANOS_ESTIMATIVA)
    estimativas = _series_ibge(f"6579/periodos/{anos}/variaveis/9324", cidades)
    censo = _series_ibge("4709/periodos/2022/variaveis/93", cidades)
    return {
        c: {ano: int(v) for ano, v in sorted({**estimativas[c], **censo[c]}.items())}
        for c in codigos
    }


def coletar_ipca() -> dict[str, float]:
    """Número-índice mensal do IPCA (dezembro de 1993 = 100)."""
    serie = _series_ibge(
        f"1737/periodos/{ANOS[0]}01-{ANOS[-1]}12/variaveis/2266", "N1[all]"
    )["1"]
    return {f"{mes[:4]}-{mes[4:]}": round(float(v), 2) for mes, v in serie.items()}


def main() -> None:
    codigos = [m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED]
    populacao = coletar_populacao(codigos)
    ipca = coletar_ipca()

    receitas: dict[str, dict[str, Any]] = {}
    falhas = []
    for codigo in codigos:
        receitas[codigo] = {}
        for ano in ANOS:
            valores = extrair_receitas(coletar_siconfi_dca(codigo, ano, "DCA-Anexo I-C"), ano)
            if valores[TOTAL] is None:
                falhas.append(f"{codigo}/{ano}")
            receitas[codigo][str(ano)] = valores
        print(codigo, flush=True)
    if falhas or len(ipca) != 12 * len(ANOS):
        raise SystemExit(f"Coleta incompleta, nada gravado: {falhas or 'IPCA'}")

    documento = {
        "coletado_em": date.today().isoformat(),
        "versao_contas": VERSAO_CONTAS,
        "fontes": {
            "DCA_IC": {
                "fonte": "Siconfi, Tesouro Nacional (DCA, Anexo I-C)",
                "url": SICONFI_DCA_URL,
            },
            "POPULACAO": {
                "fonte": "IBGE (estimativas, Tabela 6579; Censo 2022, Tabela 4709)",
                "url": "https://sidra.ibge.gov.br/tabela/6579",
            },
            "IPCA": {
                "fonte": "IBGE (IPCA, número-índice, Tabela 1737)",
                "url": "https://sidra.ibge.gov.br/tabela/1737",
            },
        },
        "campos_receitas": ["bruto", "deducao_fundeb", "outras_deducoes"],
        "populacao": populacao,
        "ipca": ipca,
        "receitas": receitas,
    }
    # Uma linha por cidade e ano: legível na revisão sem um número por linha.
    linhas = ",\n".join(
        f'  "{c}": {{\n'
        + ",\n".join(f'   "{a}": {json.dumps(v)}' for a, v in por_ano.items())
        + "\n  }"
        for c, por_ano in documento.pop("receitas").items()
    )
    cabecalho = json.dumps(documento, ensure_ascii=False, indent=1).removesuffix("\n}")
    CAMINHO_RECEITAS.write_text(
        f'{cabecalho},\n "receitas": {{\n{linhas}\n }}\n}}\n', encoding="utf-8"
    )
    json.loads(CAMINHO_RECEITAS.read_text(encoding="utf-8"))
    print(f"{len(receitas)} cidades gravadas em {CAMINHO_RECEITAS}")


if __name__ == "__main__":
    main()
