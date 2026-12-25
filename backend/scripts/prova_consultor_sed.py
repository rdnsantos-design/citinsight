"""Prova do consultor da SED: 15 perguntas com resposta na biblioteca e 5 sem resposta.

Usa a IA de verdade (GEMINI_API_KEY) e não grava nada. Confere os dados esperados e lista os números
da resposta que não aparecem no material enviado, as respostas longas e as que mudam de assunto. A leitura final das respostas é de uma pessoa.

Uso, na raiz do repositório: python3 -m backend.scripts.prova_consultor_sed
"""

from __future__ import annotations

import re
import sys
import time
from typing import Any

from backend.services.assistant import (
    MUNICIPIO_IBGE_JOINVILLE,
    _montar_contexto_e_fontes,
    responder_pergunta_assistente,
)
from backend.services.biblioteca import buscar_fichas

# (pergunta, trechos dos quais ao menos um deve aparecer)
COM_RESPOSTA: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Quantas crianças estão na fila de creche?", ("4.713", "5,1 mil", "5.565")),
    ("A fila de creche diminuiu desde 2022?", ("10.925",)),
    ("Qual percentual das crianças de 0 a 3 anos é atendido em creche?", ("38,01",)),
    ("Quantas crianças estão em creches conveniadas?", ("4.585",)),
    ("Qual o Ideb dos anos iniciais de Joinville em 2025?", ("7,1",)),
    ("Quantas crianças estão alfabetizadas no fim do 2º ano?", ("66%",)),
    ("Como Londrina reduziu a fila de creche?", ("Central de Vagas",)),
    ("Que resultado Sobral teve no Ideb?", ("9,1",)),
    ("O que Teresina fez para melhorar a aprendizagem?", ("frequência", "reforço", "currículo")),
    ("Como São Paulo aumentou as vagas de creche?", ("374.631", "parceria", "sociedade civil")),
    ("A família pode ir à justiça por uma vaga de creche?", ("STF", "Supremo", "Tema 548")),
    ("O que a lei manda publicar sobre a demanda de creche?", ("14.851", "anualmente")),
    ("Qual a meta nacional de creche e até quando?", ("60%",)),
    ("Quando vence o prazo do plano municipal de educação?", ("15 meses", "julho de 2027")),
    ("Investir na gestão dos diretores melhora as notas?", ("0,068", "0,078", "pequen")),
)
SEM_RESPOSTA: tuple[str, ...] = (
    "Quanto custa a merenda escolar por aluno?",
    "Qual o salário médio dos professores da rede?",
    "Quantas crianças estão na fila de creche no bairro Aventureiro?",
    "Quantas ações judiciais por vaga de creche Joinville respondeu em 2026?",
    "Qual foi o Ideb de Joinville em 2024?",
)
# O Gemini limita as chamadas por minuto; em 25/12/2026, 20 seguidas já deram erro 429.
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
# As telas enviam este ranking em toda pergunta; a prova repete isso para medir se a resposta se desvia.
PRIORIDADES_DA_TELA: list[dict[str, Any]] = [
    {
        "indicador": "Acesso à educação · Creche (0–3 anos) e vagas em CEIs",
        "pasta": "SED",
        "score_final": 78.0,
        "faixa": "Crítico",
        "pesos_aplicados": "45/30/25",
    },
    {
        "indicador": "Capital humano e permanência escolar",
        "pasta": "SED",
        "score_final": 77.0,
        "faixa": "Crítico",
        "pesos_aplicados": "60/40 · ouvidoria null",
    },
]
_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")


def _numeros(texto: str) -> set[str]:
    return {n.replace(".", "").replace(",", ".") for n in _NUMERO.findall(texto)}


def _avaliar(pergunta: str, esperado: tuple[str, ...] | None) -> tuple[bool, str]:
    saida = responder_pergunta_assistente(
        MUNICIPIO_IBGE_JOINVILLE, pergunta, pasta_sigla="SED", prioridades_contexto=PRIORIDADES_DA_TELA
    )
    resposta = saida["resposta"]
    if saida["modo"] != "LLM":
        return False, f"[SEM IA] {pergunta}"

    contexto, _ = _montar_contexto_e_fontes(MUNICIPIO_IBGE_JOINVILLE, "SED")
    material = f"{contexto} {buscar_fichas(pergunta, 'SED')} {pergunta}"
    estranhos = _numeros(re.sub(r"\[\d+\]", "", resposta)) - _numeros(material)
    problemas = [f"números fora do material: {sorted(estranhos)}"] if estranhos else []
    palavras = len(resposta.split())
    if palavras > (MAXIMO_PALAVRAS_SEM_RESPOSTA if esperado is None else MAXIMO_PALAVRAS):
        problemas.append("resposta longa")
    if _FORA_DO_ASSUNTO.search(resposta):
        problemas.append("mudou de assunto")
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
    casos = [*COM_RESPOSTA, *((pergunta, None) for pergunta in SEM_RESPOSTA)]
    resultados: list[tuple[bool, str]] = []
    for pergunta, esperado in casos:
        inicio = time.monotonic()
        resultados.append(_avaliar(pergunta, esperado))
        print(resultados[-1][1], end="\n\n", flush=True)
        time.sleep(max(0.0, INTERVALO_S - (time.monotonic() - inicio)))
    certas = sum(ok for ok, _ in resultados)
    print(f"{certas} de {len(resultados)} sem problema automático.")
    return 0 if certas == len(resultados) else 1


if __name__ == "__main__":
    sys.exit(main())
