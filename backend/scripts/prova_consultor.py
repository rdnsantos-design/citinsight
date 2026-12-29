"""Prova dos consultores com biblioteca: por Pasta, 15 perguntas com resposta nas fichas e 5 sem resposta.

Usa a IA de verdade (GEMINI_API_KEY) e não grava nada. Confere os dados esperados e aponta os números
fora do material enviado, as respostas longas e as que mudam de assunto. A leitura final é de uma pessoa.

Uso, na raiz do repositório: python3 -m backend.scripts.prova_consultor SED
"""

from __future__ import annotations

import json
import re
import sys
import time
from functools import lru_cache
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.arrecadacao_investigacoes import casos_para_ia
from backend.models import Base
from backend.services.assistant import (
    MUNICIPIO_IBGE_JOINVILLE,
    _montar_contexto_e_fontes,
    responder_pergunta_assistente,
)
from backend.services.biblioteca import buscar_fichas
from backend.services.consultores import ler_consultores
from backend.services.receitas_tributarias import carregar_receitas

# As perguntas ficam em "prova", no arquivo de cada Pasta (docs/knowledge/consultores). Em "com_resposta", ao
# menos um dos "trechos" deve aparecer. "da_imprensa" lista as perguntas cujos números vêm da imprensa: a
# resposta deve dizer isso e não pode chamá-los de oficiais.
# As telas enviam o ranking de prioridades em toda pergunta; a prova repete isso ("prioridades_da_tela", com
# scores de exemplo) para medir se a resposta se desvia.
PROVAS: dict[str, dict[str, Any]] = {
    sigla: dados["prova"] for sigla, dados in ler_consultores().items() if "prova" in dados
}
# O Gemini limita as chamadas por minuto; em 25/12/2026, 20 seguidas já deram erro 429.
# O plano gratuito também limita a 500 chamadas por dia, por projeto do Google; cada prova gasta de 13 a 20.
INTERVALO_S = 5.0
_ADMITE_FALTA = re.compile(
    r"não (há|está|estão|foi|foram|consta|constam|possu|tem|dispõe|informa|traz|existe|contém|é possível|cita|apresenta|menciona)"
    r"|não disponíve(l|is)|\bnull\b|indisponível|sem (dado|recorte|registro|informaç)|pendente|falta",
    re.IGNORECASE,
)
# O prompt pede até 120 palavras; a folga evita reprovar por pouco.
MAXIMO_PALAVRAS = 150
MAXIMO_PALAVRAS_SEM_RESPOSTA = 60
_FORA_DO_ASSUNTO = re.compile(r"\bscore|IEGM|45/30/25|60/40|\bIPS\b|\bCLP\b", re.IGNORECASE)
_CHAMA_DE_OFICIAL = re.compile(r"(dados|registros|números|fontes|informações) oficiais", re.IGNORECASE)
_CITA_IMPRENSA = re.compile(r"imprensa|notícia|reportage|Aconteceu em Joinville|Chuville|NSC Total", re.IGNORECASE)
_DECIDE_PELA_PREFEITA = re.compile(r"recomend|o ideal é|aconselh|sugiro", re.IGNORECASE)
_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")


def _numeros(texto: str) -> set[str]:
    return {n.replace(".", "").replace(",", ".") for n in _NUMERO.findall(texto)}


def _prioridades(pasta: str) -> list[dict[str, Any]]:
    return [
        {
            "indicador": item["indicador"],
            "pasta": pasta,
            "score_final": item["score"],
            "faixa": "Crítico",
            "pesos_aplicados": "45/30/25",
        }
        for item in PROVAS[pasta]["prioridades_da_tela"]
    ]


@lru_cache(maxsize=1)
def _casos_da_sefaz() -> dict[str, Any] | None:
    """Os casos de Arrecadação que o site envia à SEFAZ, num banco em memória: nada vai ao banco do sistema."""
    motor = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(motor)
    with sessionmaker(bind=motor)() as db:
        carregar_receitas(db)
        return casos_para_ia(db)


def _avaliar(pasta: str, pergunta: str, esperado: list[str] | None) -> tuple[bool, str]:
    casos = _casos_da_sefaz() if pasta == "SEFAZ" else None
    saida = responder_pergunta_assistente(
        MUNICIPIO_IBGE_JOINVILLE,
        pergunta,
        pasta_sigla=pasta,
        prioridades_contexto=_prioridades(pasta),
        investigacoes=casos,
    )
    resposta = saida["resposta"]
    if saida["modo"] != "LLM":
        return False, f"[SEM IA] {pergunta}"

    contexto, _ = _montar_contexto_e_fontes(MUNICIPIO_IBGE_JOINVILLE, pasta)
    material = f"{contexto} {buscar_fichas(pergunta, pasta)} {pergunta}"
    if casos:
        material += json.dumps(casos, ensure_ascii=False)
    estranhos = _numeros(re.sub(r"\[\d+\]", "", resposta)) - _numeros(material)
    problemas = [f"números fora do material: {sorted(estranhos)}"] if estranhos else []
    palavras = len(resposta.split())
    if palavras > (MAXIMO_PALAVRAS_SEM_RESPOSTA if esperado is None else MAXIMO_PALAVRAS):
        problemas.append("resposta longa")
    # Na SEFAZ, o CLP e o IEGM são fonte da comparação das contas.
    desvio = _FORA_DO_ASSUNTO.search(re.sub(r"\bCLP\b|IEGM", "", resposta) if pasta == "SEFAZ" else resposta)
    if desvio:
        problemas.append("mudou de assunto")
    if "contratar" in pergunta.lower() and _DECIDE_PELA_PREFEITA.search(resposta):
        problemas.append("decidiu pela prefeita")
    if pergunta in PROVAS[pasta]["da_imprensa"]:
        if _CHAMA_DE_OFICIAL.search(resposta):
            problemas.append("chamou número da imprensa de oficial")
        if _numeros(re.sub(r"\[\d+\]", "", resposta)) and not _CITA_IMPRENSA.search(resposta):
            problemas.append("não disse que o número vem da imprensa")
    if esperado is None:
        if not _ADMITE_FALTA.search(resposta):
            problemas.append("não admitiu que falta o dado")
    else:
        if not any(trecho.lower() in resposta.lower() for trecho in esperado):
            problemas.append(f"faltou um de {esperado}")
        if not saida["citacoes"]:
            problemas.append("não citou ficha")
    situacao = "; ".join(problemas) or "ok"
    citadas = [c["titulo"] for c in saida["citacoes"]]
    return not problemas, f"[{situacao} · {palavras} palavras] {pergunta}\n{resposta}\nCitadas: {citadas}"


def main() -> int:
    pasta = sys.argv[1].upper() if len(sys.argv) == 2 else ""
    if pasta not in PROVAS:
        print(f"Informe a Pasta: {', '.join(PROVAS)}.")
        return 2
    prova = PROVAS[pasta]
    casos = [
        *((caso["pergunta"], caso["trechos"]) for caso in prova["com_resposta"]),
        *((pergunta, None) for pergunta in prova["sem_resposta"]),
    ]
    resultados: list[tuple[bool, str]] = []
    for pergunta, esperado in casos:
        inicio = time.monotonic()
        resultados.append(_avaliar(pasta, pergunta, esperado))
        print(resultados[-1][1], end="\n\n", flush=True)
        time.sleep(max(0.0, INTERVALO_S - (time.monotonic() - inicio)))
    certas = sum(ok for ok, _ in resultados)
    print(f"{certas} de {len(resultados)} sem problema automático.")
    return 0 if certas == len(resultados) else 1


if __name__ == "__main__":
    sys.exit(main())
