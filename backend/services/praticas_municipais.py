"""Como as cidades dizem trabalhar: respostas aos Tribunais de Contas e práticas com documento.

Resposta declarada não é auditoria, e documento não prova resultado. Nada daqui vira nota, peso ou
posição, nem se mistura com receita.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Mapping
from typing import Any

from .arrecadacao_complementos import PASTA_DADOS

CAMINHO_DECLARADAS = PASTA_DADOS / "praticas_declaradas.json"
CAMINHO_DOCUMENTADAS = PASTA_DADOS / "praticas_documentadas.json"
CAMINHO_FICHAS_TI = PASTA_DADOS / "fichas_governanca_ti.json"
CAMINHO_FUNCOES = PASTA_DADOS / "funcoes_iss.json"
CAMINHO_EVENTOS = PASTA_DADOS / "eventos_receita.json"

TIPOS_DE_DOCUMENTO = {
    "PLANO": "Plano",
    "NORMA": "Norma",
    "CASO": "Caso publicado",
    "PAGINA": "Página oficial",
    "CONTRATO": "Exigência de edital",
    "DECLARACAO": "Resposta oficial",
    "NOTICIA": "Notícia",
    "DEMONSTRACAO": "Demonstração de sistema",
    "CONTRATADO": "Contrato",
    "RELATO": "Número informado pela cidade",
}
# Resposta ao questionário entra na mesma lista dos documentos, com nome próprio.
RESPOSTA_DECLARADA = "Resposta ao Tribunal de Contas"
SITUACOES_TI = ("A_CONFIRMAR", "CONFERIR_HOJE", "FALTA_DADO")


def _contagem(respostas: Mapping[str, str]) -> list[dict[str, Any]]:
    """Cada resposta como foi dada, da mais comum à menos comum, com as cidades."""
    grupos: dict[str, list[str]] = {}
    for codigo, resposta in respostas.items():
        grupos.setdefault(resposta, []).append(codigo)
    return [
        {"resposta": r, "cidades": sorted(c)}
        for r, c in sorted(grupos.items(), key=lambda g: (-len(g[1]), g[0]))
    ]


def comparar_resposta(
    pergunta: Mapping[str, Any], cidade: str, grupo: Collection[str]
) -> dict[str, Any]:
    """A resposta da cidade ao lado das outras do grupo que responderam à mesma pergunta.

    Sem resposta da cidade não há comparação: `diferente` fica nulo, e o silêncio nunca vira "Não".
    """
    respostas = pergunta["respostas"]
    propria = respostas.get(cidade)
    outras = {c: r for c, r in respostas.items() if c in grupo and c != cidade}
    totais = Counter(outras.values())
    comum = max(totais.values(), default=0)
    parecida = pergunta["pergunta_parecida"]
    estado = pergunta["estado"]
    return {
        "codigo": pergunta["codigo"],
        "dimensao": pergunta["dimensao"],
        "nome": pergunta["nome"],
        "pergunta": pergunta["pergunta"],
        "resposta": propria,
        "outras": _contagem(outras),
        "n": len(outras),
        "N": len([c for c in grupo if c != cidade]),
        # Só diz que a resposta não é a mais comum. Não diz que é pior.
        "diferente": None if propria is None or not outras else totais[propria] < comum,
        # São Paulo com outro texto ou outras opções: ao lado, nunca somado.
        "parecida": parecida
        and {
            "pergunta": parecida["pergunta"],
            "outras": _contagem(
                {c: r for c, r in parecida["respostas"].items() if c in grupo and c != cidade}
            ),
        },
        # A contagem do estado já veio sem uma cidade: só serve para ela.
        "estado": estado if estado and estado["sem_a_cidade"] == cidade else None,
    }


def sinal_da_rotina(comparada: Mapping[str, Any]) -> str:
    """Uma frase com a resposta da cidade e a das outras, sem dizer que falta a prática hoje."""
    outras = ", ".join(
        f"{len(o['cidades'])} \"{o['resposta']}\"" for o in comparada["outras"]
    )
    return (
        f"Sobre 2024, a cidade declarou \"{comparada['resposta']}\". "
        f"Entre as outras {comparada['n']} com resposta: {outras}."
    )


def validar_ficha_ti(ficha: Mapping[str, Any], perguntas: Collection[str]) -> list[str]:
    """Ficha de tecnologia: pergunta a confirmar, com fonte, limite e critério de descarte."""
    erros = [
        f"sem {campo}"
        for campo in ("titulo", "limite", "proximo_passo", "medida", "refuta", "meta", "pasta_sugerida")
        if not ficha.get(campo)
    ]
    if ficha.get("situacao") not in SITUACOES_TI:
        erros.append("situação desconhecida")
    if not ficha.get("perguntas") or not set(ficha["perguntas"]) <= set(perguntas):
        erros.append("sem pergunta do questionário")
    if ficha.get("depois_de_2024") and not ficha.get("fontes"):
        erros.append("informação posterior sem fonte")
    if ficha.get("situacao") != "FALTA_DADO" and not ficha.get("depois_de_2024"):
        erros.append("sem o que se sabe depois de 2024")
    return erros


def funcoes_por_cidade(
    documento: Mapping[str, Any],
    praticas: Collection[Mapping[str, Any]],
    declaradas: Mapping[str, Any],
) -> list[dict[str, Any]]:
    """Cada função do trabalho com o ISS, com o que há publicado em cada cidade estudada.

    `sem_documento` é desconhecido, e não falta da função: por isso não há contagem por cidade,
    nota nem ordem entre elas.
    """
    perguntas = {p["codigo"]: p for p in declaradas["perguntas"]}
    funcoes = []
    for funcao in documento["funcoes"]:
        registros = [
            {
                **{k: p[k] for k in ("id", "data", "texto", "limite", "url", "conferido_na_fonte")},
                "tipo": TIPOS_DE_DOCUMENTO[p["tipo"]],
                "cidade": p["cidade"],
            }
            for p in praticas
            if funcao["id"] in p.get("funcoes", []) and p["cidade"] in documento["cidades"]
        ]
        if codigo := documento["pergunta_do_questionario"].get(funcao["id"]):
            pergunta = perguntas[codigo]
            registros += [
                {
                    "id": f"{codigo}-{c}",
                    "data": str(declaradas["ano"]),
                    "texto": f'Respondeu "{pergunta["respostas"][c]}" à pergunta: {pergunta["pergunta"]}',
                    "limite": "É o que a cidade declarou, sem auditoria. Pode ter mudado depois.",
                    "url": None,
                    "conferido_na_fonte": True,
                    "tipo": RESPOSTA_DECLARADA,
                    "cidade": c,
                }
                for c in documento["cidades"]
                if pergunta["respostas"].get(c)
            ]
        com_registro = {r["cidade"] for r in registros}
        funcoes.append(
            {
                **funcao,
                "registros": sorted(registros, key=lambda r: documento["cidades"].index(r["cidade"])),
                "sem_documento": [c for c in documento["cidades"] if c not in com_registro],
            }
        )
    return funcoes
