"""Gera `backend/data/legislacao_tributaria.json`: onde está a lei de IPTU, ISS e taxas de cada cidade.

Uso: python -m backend.scripts.gerar_legislacao_tributaria <pasta LEG01 v0.2> <pasta LEG02-A v0.1>

Guarda só o endereço, o código de conferência e o estado de cada texto. Os arquivos das leis ficam fora
do repositório. Nenhum estado é promovido aqui: conferência jurídica é registro de uma pessoa.
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from typing import Any

SAIDA = Path(__file__).resolve().parent.parent / "data" / "legislacao_tributaria.json"
TRIBUTOS = {"iptu": "IPTU", "iss": "ISS", "taxas": "TAXAS"}
ESTADOS = {
    "TEXTO_CANDIDATO_ARQUIVADO_NAO_HOMOLOGADO": "TEXTO_CANDIDATO",
    "FONTE_OFICIAL_CONSULTAVEL_SEM_ARQUIVO": "LOCALIZADA",
}
CLASSES = {
    "TEXTO_JURIDICO_CANDIDATO_NAO_HOMOLOGADO": "TEXTO_CANDIDATO",
    "ARQUIVO_SEM_TEXTO_LEGAL_CONFIRMADO": "BAIXADA",
    "FALHA_DOWNLOAD": "LOCALIZADA",
    "PROJETO_OU_MINUTA_NAO_NORMA": "PROJETO",
}


def _ler(caminho: Path) -> list[dict[str, str]]:
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        return list(csv.DictReader(arquivo))


def _um(pasta: Path, padrao: str) -> Path:
    achados = sorted(pasta.glob(padrao))
    if len(achados) != 1:
        raise SystemExit(f"Esperado um arquivo {padrao} em {pasta}, e há {len(achados)}.")
    return achados[0]


def _espelho(tipo: str) -> bool:
    """Cópia em site que não é o da cidade: vale conferir no original."""
    return "ESPELHO" in tipo


def gerar(leg01: Path, leg02: Path) -> dict[str, Any]:
    fontes: dict[str, dict[str, Any]] = {}
    por_cidade: dict[str, dict[str, set[str]]] = {}

    def incluir(id_: str, r: dict[str, str], estado: str, tipo: str) -> None:
        if id_ in fontes:
            raise SystemExit(f"Fonte repetida: {id_}")
        fontes[id_] = {
            "nome": r["norma"],
            "url": r["url"],
            "estado": estado,
            "espelho": _espelho(tipo),
            "sha256": r["sha256"] or None,
            "consulta": r["consulta"],
        }
        for tributo in r["escopo"].split(";"):
            if tributo in TRIBUTOS.values():
                por_cidade.setdefault(r["ibge7"], {}).setdefault(tributo, set()).add(id_)

    for r in _ler(leg01 / "fontes_classificadas.csv"):
        incluir(r["id"], r, CLASSES[r["classe_acervo"]], r["tipo"])
    for r in _ler(leg02 / "fontes_auditadas.csv"):
        if r["ibge7"].isdigit():
            estado = "BAIXADA" if r["arquivo"] else "LOCALIZADA"
            incluir(r["id"], r, estado, r["classe_evidencia"])

    datas = {
        (r["codigo_ibge"], r["tributo"]): r["status_reconstrucao"] == "RECONSTRUCAO_TEMPORAL_PARCIAL"
        for r in _ler(_um(leg02, "*Matriz_Cadeia_33*.csv"))
    }
    cidades: dict[str, dict[str, Any]] = {}
    for r in _ler(_um(leg01, "*Catalogo_48*.csv")):
        codigo = r["codigo_ibge"]
        tributos = {}
        for campo, tributo in TRIBUTOS.items():
            textos = {i for i in r[f"{campo}_ids_texto"].split(";") if i}
            ids = textos | {i for i in r[f"{campo}_ids_referencia"].split(";") if i}
            ids |= por_cidade.get(codigo, {}).get(tributo, set())
            if fora := ids - set(fontes):
                raise SystemExit(f"{r['municipio']}, {tributo}: fonte sem registro: {fora}")
            tributos[tributo] = {
                "estado": ESTADOS[r[f"{campo}_acervo"]],
                "datas_em_parte": datas.get((codigo, tributo), False),
                "fontes": sorted(ids),
            }
        cidades[codigo] = {"nome": r["municipio"], "tributos": tributos}
    return {
        "coletado_em": "2026-12-30",
        "versao": "LEG01 v0.2 e LEG02-A v0.1",
        "fontes": {
            "pesquisa": {
                "fonte": "Leis e páginas oficiais das cidades, reunidas nas pesquisas LEG01 e LEG02-A "
                "(o link abre as publicações da Prefeitura de Joinville)",
                "url": "https://www.joinville.sc.gov.br/jornal/",
            }
        },
        "documentos": fontes,
        "cidades": cidades,
    }


if __name__ == "__main__":
    SAIDA.write_text(
        json.dumps(gerar(Path(sys.argv[1]), Path(sys.argv[2])), ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8",
    )
    print(SAIDA)
