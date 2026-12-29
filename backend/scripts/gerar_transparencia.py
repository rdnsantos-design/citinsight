"""Grava em dadosOficiaisRecentes.json a transparência de 2026 (Atricon) e a nota da CGU de 2025/2026.

    python3 -m backend.scripts.gerar_transparencia avaliacoes_pntp_2026.xlsx avaliacao_cgu.xls

As duas planilhas são baixadas à mão; os endereços estão em docs/dados/dados-recentes.md.
A da CGU é um .xls antigo: precisa de `pip install xlrd`, que o servidor não usa.
Troca só estes dois indicadores. Cidade ausente fica nula; cidade repetida interrompe a carga.
"""

from __future__ import annotations

import json
import sys
import unicodedata
from typing import Any

import openpyxl

from backend.scripts.gerar_comparativos import SAIDA_CLP

SAIDA = SAIDA_CLP.parent / "dadosOficiaisRecentes.json"
PORTAL = "Transparência do portal da Prefeitura"
RESPOSTA = "Resposta ao cidadão e transparência, nota da CGU"
COLUNAS_ATRICON = ("nome", "uf", "poder", "esfera", "indice_final")


def chave(texto: str) -> str:
    """Nome sem acento, espaço nem pontuação. A planilha da Atricon traz acentos trocados."""
    try:
        texto = texto.encode("mac_roman").decode("utf-8")
    except (UnicodeDecodeError, UnicodeEncodeError):
        pass
    decomposto = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in decomposto if c.isascii() and c.isalpha())


def _guardar(notas: dict[Any, float], cidade: Any, nota: Any) -> None:
    if cidade in notas:
        raise ValueError(f"Cidade repetida na planilha: {cidade}")
    notas[cidade] = round(float(str(nota).replace(",", ".")), 2)


def notas_do_portal(linhas: list[tuple[Any, ...]]) -> dict[tuple[str, str], float]:
    """Índice final de cada Prefeitura, por nome do órgão e estado."""
    colunas = list(linhas[0])
    orgao, uf, poder, esfera, nota = (colunas.index(c) for c in COLUNAS_ATRICON)
    notas: dict[tuple[str, str], float] = {}
    for linha in linhas[1:]:
        if linha[poder] == "Executivo" and linha[esfera] == "Municipal" and linha[nota] is not None:
            nome = chave(linha[orgao])
            if nome.startswith("prefeitura"):
                _guardar(notas, (nome, linha[uf]), linha[nota])
    return notas


def notas_da_cgu(linhas: list[list[Any]]) -> dict[str, float]:
    """Nota de 0 a 10 por código IBGE. Os estados vêm sem código e ficam de fora."""
    colunas = linhas[0]
    nota, ibge = colunas.index("Nota Avaliação"), colunas.index("Código IBGE")
    notas: dict[str, float] = {}
    for linha in linhas[1:]:
        codigo = str(linha[ibge]).split(".")[0].strip()
        if codigo and linha[nota] != "":
            _guardar(notas, codigo, linha[nota])
    return notas


def do_portal(notas: dict[tuple[str, str], float], cidade: dict[str, Any]) -> float | None:
    """Nome completo, para não confundir Londrina com Nova Londrina."""
    achadas = [
        notas[(prefixo + chave(cidade["nome"]), cidade["uf"])]
        for prefixo in ("prefeituramunicipalde", "prefeituramunicipaldo", "prefeituramunicipalda", "prefeiturade")
        if (prefixo + chave(cidade["nome"]), cidade["uf"]) in notas
    ]
    if len(achadas) > 1:
        raise ValueError(f"Mais de uma prefeitura para {cidade['nome']}")
    return achadas[0] if achadas else None


def montar(cidades: list[dict[str, Any]], portal: dict[tuple[str, str], float], cgu: dict[str, float]) -> list[dict[str, Any]]:
    comum = {
        "indices": [],
        "dimensao": "Transparência",
        "pilar": "Transparência",
        "pasta": "CGM",
        "polaridade": "maior_melhor",
        "correcoes": {},
        "anterior": None,
    }
    return [
        comum
        | {
            "nome": PORTAL,
            "descricao": "Parte dos critérios de transparência que o portal da Prefeitura atende, no Programa Nacional de Transparência Pública. Não inclui a Câmara.",
            "unidade": "%",
            "fonte": "Atricon, Programa Nacional de Transparência Pública 2026",
            "ano": "2026",
            "aviso": "Campos dos Goytacazes, São Gonçalo, Santo André e Feira de Santana têm só a nota que a própria cidade informou, sem conferência do Tribunal de Contas.",
            "semEvolucao": "O CLP 2026 usa o dado de 2025 e junta Prefeitura e Câmara. Os dois números não se comparam.",
            "valores": [do_portal(portal, c) for c in cidades],
        },
        comum
        | {
            "nome": RESPOSTA,
            "descricao": "A CGU confere o portal e envia três pedidos de informação sem se identificar, para ver o prazo e o conteúdo da resposta.",
            "unidade": "nota de 0 a 10",
            "fonte": "CGU, Escala Brasil Transparente 2025/2026",
            "ano": "2026",
            "aviso": "As Prefeituras podem contestar a nota até 1º de janeiro de 2027.",
            "semEvolucao": "A CGU mudou o método e avisa que esta edição não se compara com as anteriores.",
            "valores": [cgu.get(c["ibge"]) for c in cidades],
        },
    ]


def main(planilha_atricon: str, planilha_cgu: str) -> None:
    import xlrd

    folha = openpyxl.load_workbook(planilha_atricon, read_only=True, data_only=True).worksheets[0]
    cgu = xlrd.open_workbook(planilha_cgu).sheet_by_index(0)
    dados = json.loads(SAIDA.read_text("utf-8"))
    novos = montar(
        dados["cidades"],
        notas_do_portal(list(folha.iter_rows(values_only=True))),
        notas_da_cgu([cgu.row_values(i) for i in range(cgu.nrows)]),
    )
    outros = [i for i in dados["indicadores"] if i["nome"] not in {PORTAL, RESPOSTA}]
    dados["indicadores"] = [*outros, *novos]
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:3])
