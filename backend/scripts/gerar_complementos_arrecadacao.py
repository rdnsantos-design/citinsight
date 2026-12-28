"""Gera os arquivos da S2 de Arrecadação em `backend/data/`.

    python3 -m backend.scripts.gerar_complementos_arrecadacao economia   # IBGE, segundos
    python3 -m backend.scripts.gerar_complementos_arrecadacao divida     # Siconfi, meia hora
    python3 -m backend.scripts.gerar_complementos_arrecadacao mensal     # Siconfi, algumas horas

`divida` e `mensal` guardam o que já leram em `--cache`, para continuar de onde pararam. O Siconfi
aceita uma consulta por segundo: não rodar os dois ao mesmo tempo.
"""

from __future__ import annotations

import argparse
import json
import threading
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any

from backend.scripts.gerar_receitas_tributarias import _series_ibge
from backend.services.arrecadacao_complementos import (
    CAMINHO_DIVIDA,
    CAMINHO_ECONOMIA,
    CAMINHO_MENSAL,
    extrair_divida,
    extrair_mes,
    ler,
)
from backend.services.cidades_arrecadacao import CAMINHO_CIDADES_MAIORES, codigos_do_modulo
from backend.services.etl.ibge_siconfi import (
    SICONFI_DCA_URL,
    _executar_com_retry,
    _http_get_json,
    coletar_siconfi_dca,
)
from backend.services.receitas_tributarias import ANOS

URL_MSC = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/msc_orcamentaria"
JOINVILLE = "4209102"
# A matriz usa o ementário atual desde 2022. As demais cidades entram a partir de 2025, o bastante
# para comparar o acumulado do ano com o do ano anterior.
INICIO_JOINVILLE = 2022
INICIO_DEMAIS = 2025

# Cada resposta leva alguns segundos: consultas em paralelo, mas uma nova por segundo no máximo.
CONSULTAS_EM_PARALELO = 4
INTERVALO_SEGUNDOS = 1.0
_fila = threading.Lock()


def _esperar_a_vez() -> None:
    with _fila:
        time.sleep(INTERVALO_SEGUNDOS)


def _com_cache(tarefas: dict[Path, Callable[[], Any]]) -> None:
    """Lê do Siconfi o que ainda não está em arquivo. Falha numa consulta interrompe a coleta."""
    faltam = {arquivo: ler_fonte for arquivo, ler_fonte in tarefas.items() if not arquivo.exists()}
    print(f"{len(faltam)} de {len(tarefas)} consultas a fazer", flush=True)

    def gravar(arquivo: Path, ler_fonte: Callable[[], Any]) -> None:
        arquivo.write_text(json.dumps(ler_fonte()), encoding="utf-8")

    with ThreadPoolExecutor(CONSULTAS_EM_PARALELO) as executor:
        futuros = [executor.submit(gravar, *tarefa) for tarefa in faltam.items()]
        try:
            for futuro in futuros:
                futuro.result()
        except BaseException:
            executor.shutdown(wait=False, cancel_futures=True)
            raise


def _gravar(
    caminho: Path,
    fontes: dict[str, Any],
    cidades: dict[str, dict[str, Any]],
    **extras: Any,
) -> None:
    """Uma linha por cidade e período, para a revisão ser legível."""
    linhas = ",\n".join(
        f'  "{c}": {{\n'
        + ",\n".join(f'   "{p}": {json.dumps(v)}' for p, v in sorted(periodos.items()))
        + "\n  }"
        for c, periodos in cidades.items()
    )
    cabecalho = json.dumps(
        {"coletado_em": date.today().isoformat(), "fontes": fontes, **extras},
        ensure_ascii=False,
        indent=1,
    ).removesuffix("\n}")
    texto = f'{cabecalho},\n "cidades": {{\n{linhas}\n }}\n}}\n'
    json.loads(texto)
    caminho.write_text(texto, encoding="utf-8")
    print(f"{len(cidades)} cidades gravadas em {caminho}")


def gerar_economia() -> None:
    codigos = codigos_do_modulo()
    cidades = f"N6[{','.join(codigos)}]"
    # O PIB sai em mil reais.
    series = {
        "pib": ("5938/periodos/2019|2020|2021|2022|2023/variaveis/37", 1000),
        "estabelecimentos": ("9509/periodos/2022|2023|2024/variaveis/706", 1),
        "pessoas_ocupadas": ("9509/periodos/2022|2023|2024/variaveis/707", 1),
    }
    saida: dict[str, dict[str, Any]] = {c: {} for c in codigos}
    for indicador, (caminho, fator) in series.items():
        for codigo, serie in _series_ibge(caminho, cidades).items():
            for ano, valor in serie.items():
                # O IBGE usa "X", "..." e "-" para dado sigiloso, ausente ou inexistente.
                saida[codigo].setdefault(ano, {})[indicador] = (
                    int(valor) * fator if valor.isdigit() else None
                )
    fontes = {
        "PIB": {
            "fonte": "IBGE (PIB dos Municípios, Tabela 5938)",
            "url": "https://sidra.ibge.gov.br/tabela/5938",
        },
        "CEMPRE": {
            "fonte": "IBGE (Cadastro Central de Empresas, Tabela 9509)",
            "url": "https://sidra.ibge.gov.br/tabela/9509",
        },
    }
    _gravar(CAMINHO_ECONOMIA, fontes, saida)


def _ler_divida(codigo: str, ano: int) -> dict[str, float | None] | None:
    _esperar_a_vez()
    itens = coletar_siconfi_dca(codigo, ano, "DCA-Anexo I-AB")
    return extrair_divida(itens) if itens else None


def gerar_divida(cache: Path) -> None:
    codigos = codigos_do_modulo()
    arquivos = {(c, a): cache / f"divida-{c}-{a}.json" for c in codigos for a in ANOS}
    _com_cache({f: lambda c=c, a=a: _ler_divida(c, a) for (c, a), f in arquivos.items()})
    saida: dict[str, dict[str, Any]] = {c: {} for c in codigos}
    vazios: list[str] = []
    receitas = ler(CAMINHO_CIDADES_MAIORES)["receitas"]
    for (codigo, ano), arquivo in arquivos.items():
        saldo = json.loads(arquivo.read_text(encoding="utf-8"))
        # Balanço vazio é falha de coleta, a não ser que a cidade não tenha enviado a declaração.
        if saldo is None and receitas.get(codigo, {}).get(str(ano), {}) is not None:
            vazios.append(f"{codigo}/{ano}")
        saida[codigo][str(ano)] = saldo
    if vazios:
        raise SystemExit(f"Balanço vazio, nada gravado: {vazios}")
    fontes = {
        "DCA_IAB": {
            "fonte": "Siconfi, Tesouro Nacional (DCA, Anexo I-AB)",
            "url": SICONFI_DCA_URL,
        }
    }
    _gravar(CAMINHO_DIVIDA, fontes, saida)


def ler_itens_do_mes(codigo: str, ano: int, mes: int) -> list[dict[str, Any]]:
    """Linhas de receita da matriz do mês; lista vazia se a cidade ainda não a enviou."""
    itens: list[dict[str, Any]] = []
    while True:
        _esperar_a_vez()
        pagina = _executar_com_retry(
            lambda: _http_get_json(
                URL_MSC,
                {
                    "id_ente": codigo,
                    "an_referencia": ano,
                    "me_referencia": mes,
                    "co_tipo_matriz": "MSCC",
                    "classe_conta": 6,
                    "id_tv": "period_change",
                    "offset": len(itens),
                },
                timeout=90,
            ),
            contexto=f"MSC {codigo} {ano}-{mes:02d}",
        )
        itens += pagina["items"]
        # As contas vêm em ordem: depois da 6213 não há mais receita.
        if not pagina["hasMore"] or itens[-1]["conta_contabil"] > "6214":
            return itens


def _ler_mes(codigo: str, ano: int, mes: int) -> dict[str, list[float] | None] | None:
    itens = ler_itens_do_mes(codigo, ano, mes)
    return extrair_mes(itens) if itens else None


def gerar_mensal(cache: Path) -> None:
    hoje = date.today()
    arquivos = {
        (codigo, ano, mes): cache / f"{codigo}-{ano}-{mes:02d}.json"
        for codigo in sorted(codigos_do_modulo(), key=lambda c: c != JOINVILLE)
        for ano in range(INICIO_JOINVILLE if codigo == JOINVILLE else INICIO_DEMAIS, hoje.year + 1)
        for mes in range(1, 13)
        if (ano, mes) < (hoje.year, hoje.month)
    }
    _com_cache({f: lambda chave=chave: _ler_mes(*chave) for chave, f in arquivos.items()})
    saida: dict[str, dict[str, Any]] = {}
    for (codigo, ano, mes), arquivo in arquivos.items():
        saida.setdefault(codigo, {})[f"{ano}-{mes:02d}"] = json.loads(
            arquivo.read_text(encoding="utf-8")
        )
    fontes = {
        "MSC": {
            "fonte": "Siconfi, Tesouro Nacional (Matriz de Saldos Contábeis)",
            "url": URL_MSC,
        },
        "IPCA": {
            "fonte": "IBGE (IPCA, número-índice, Tabela 1737)",
            "url": "https://sidra.ibge.gov.br/tabela/1737",
        },
    }
    meses = f"1737/periodos/{INICIO_JOINVILLE}01-{hoje:%Y%m}/variaveis/2266"
    ipca = {
        f"{mes[:4]}-{mes[4:]}": float(valor)
        for mes, valor in _series_ibge(meses, "N1[all]")["1"].items()
    }
    _gravar(CAMINHO_MENSAL, fontes, saida, ipca=ipca)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("conjunto", choices=["economia", "divida", "mensal"])
    parser.add_argument("--cache", type=Path, default=Path("/tmp/msc_mensal"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    if args.conjunto == "economia":
        gerar_economia()
    else:
        {"divida": gerar_divida, "mensal": gerar_mensal}[args.conjunto](args.cache)
