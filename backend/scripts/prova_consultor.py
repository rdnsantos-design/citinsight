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
from backend.services.receitas_tributarias import carregar_receitas

# Por Pasta: (pergunta, trechos dos quais ao menos um deve aparecer)
COM_RESPOSTA: dict[str, tuple[tuple[str, tuple[str, ...]], ...]] = {
    "SED": (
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
    ),
    "SES": (
        ("Quantas pessoas esperam por reumatologista?", ("2.716",)),
        ("Qual a fila de pequenas cirurgias?", ("4.552",)),
        ("O que a justiça decidiu sobre neurologia?", ("120 dias",)),
        ("Qual a cobertura da atenção primária?", ("94,57", "91,14")),
        ("Quantos pacientes faltam às consultas?", ("18,89", "193.330", "242 mil")),
        ("Qual a taxa de mortalidade infantil?", ("8,5",)),
        ("As crianças estão com a vacina em dia?", ("95%",)),
        ("Quantos casos de dengue tivemos em 2024 e em 2026?", ("80.232",)),
        ("Quanto do orçamento próprio vai para a saúde?", ("33,26",)),
        ("Que cidade reduziu a fila de especialistas e como?", ("Criciúma",)),
        ("O método Wolbachia funciona?", ("69,4",)),
        ("Mandar mensagem lembrando da consulta reduz faltas?", ("78,6", "67,8")),
        ("O que muda no repasse federal da atenção primária em 2027?", ("classificação",)),
        ("Somos obrigados a publicar a lista de espera?", ("17.066", "publicar")),
        ("Atender no mesmo dia melhora o posto de saúde?", ("7,04", "Florianópolis")),
    ),
    "SEINFRA": (
        ("Quantas lâmpadas já foram trocadas por LED?", ("39 mil", "14,4 mil")),
        ("Quanto tempo leva para consertar uma lâmpada queimada?", ("48 horas",)),
        ("Quantos quilômetros de rua sem asfalto temos?", ("590,6",)),
        ("Quantos domicílios correm risco de inundação?", ("35.041", "13,7")),
        ("Quantas obras do plano de drenagem de 2011 foram feitas?", ("uma", "só 1", "apenas 1")),
        ("Como São Paulo acelerou o tapa-buraco?", ("vistori", "inspet")),
        ("O que Belo Horizonte ganhou com a concessão da iluminação?", ("0,5%", "55%")),
        ("Que cidade usa reservatório para evitar alagamento?", ("Curitiba",)),
        ("Como escolher qual rua recapear primeiro?", ("condição", "avalia")),
        ("A Cosip pode pagar câmera de segurança?", ("2023", "149-A")),
        ("Iluminar a rua reduz crime?", ("36%",)),
    ),
    "SAMA": (
        ("Quanto do nosso lixo é reciclado?", ("5,4",)),
        ("O que os catadores reclamam?", ("rejeito", "aluguel")),
        ("Quanto do lixo orgânico queremos tirar do aterro?", ("50%",)),
        ("Como Florianópolis aumentou a compostagem?", ("6.002", "14%")),
        ("Quantos moradores vivem em rua com árvore?", ("55,3", "55,6")),
        ("Plantar árvore salva vidas no calor?", ("2.644", "um terço")),
        ("Quantos animais o Centro de Bem-Estar Animal atendeu?", ("2 mil",)),
        ("O que fazer para reduzir maus-tratos a animais?", ("castra",)),
        ("Qual o prazo máximo para analisar uma licença de operação?", ("3 meses", "três meses")),
        ("Se o prazo da licença vencer, ela sai automaticamente?", ("não",)),
        ("A Prefeitura responde na justiça por carro de som?", ("Tubarão", "secundária")),
    ),
    "SITEC": (
        ("Quantas pessoas usam o Joinville Fácil por mês?", ("15.021",)),
        ("Joinville ganhou algum prêmio de tecnologia?", ("ANCITI",)),
        ("Quantas propostas a consulta de inovação aberta recebeu?", ("147",)),
        ("Como o Recife aumentou o uso do aplicativo?", ("1,8 milhão", "vacina")),
        ("Digitalizar serviço economiza dinheiro?", ("74%", "40%", "R$ 27")),
        ("O que a Lei do Governo Digital manda publicar?", ("tempo médio", "satisfação")),
        ("Qual o prazo para autorizar uma antena?", ("60 dias",)),
        ("Como melhorar o sinal de celular na cidade?", ("operadora", "antena")),
        ("Podemos usar reconhecimento facial nas câmeras?", ("impacto", "LGPD", "finalidade")),
    ),
    "SEFAZ": (
        ("Quanto recebemos de dívida ativa em 2025 e quanto falta receber?", ("73,8", "73,77")),
        ("Posso contratar mais gente sem passar do limite da lei?", ("50,50", "50,5")),
        ("Como estão nossas contas perto das cidades do mesmo tamanho?", ("10,71", "49,72", "2,69")),
        ("Qual é a nossa nota Capag?", ("B+",)),
        ("Como fazer mais gente pagar o IPTU atrasado sem dar desconto?", ("carta", "aviso", "texto")),
        ("O que Salvador fez com a dívida ativa?", ("220 mil", "87%", "51%")),
        ("Atualizar o cadastro de imóveis dá resultado?", ("90 mil", "72.770", "João Pessoa")),
        ("Quem deve à Prefeitura pode fazer acordo com desconto?", ("96", "60 salários", "juros")),
        ("Preciso protestar a dívida antes de ir à justiça?", ("protest",)),
        ("O ISS vai acabar?", ("2033",)),
        ("Vale a pena aumentar a alíquota do ISS para arrecadar mais?", ("decisão", "Câmara", "não recomend")),
    ),
    "CAJ": (
        ("Quanto da nossa água se perde?", ("30,87",)),
        ("Nossa perda de água é maior que a das outras cidades?", ("34,58", "13ª")),
        ("Já cumprimos a meta de perdas de 2033?", ("25",)),
        ("Quantos moradores não têm rede de água?", ("97,9", "2,10")),
        ("Quanto o plano prevê gastar para reduzir as perdas?", ("114,9", "420,8")),
        ("Por que falta água quando a estação Piraí para?", ("moderniza", "obra")),
        ("Quando a estação Piraí Sul fica pronta?", ("não há data", "sem data", "não há previsão", "não informa", "não há uma data")),
        ("Por que a conta de água vai aumentar?", ("2,47",)),
        ("Quantas famílias têm tarifa social?", ("10.031",)),
        ("Que cidade reduziu muito as perdas e como?", ("Campo Grande", "Campinas")),
        ("Vale a pena controlar a pressão da rede?", ("1%", "1,4")),
        ("O que a lei exige sobre perdas de água?", ("plano", "limite")),
        ("Quanto da cidade tem coleta de esgoto?", ("46,44",)),
        ("Qual a meta de esgoto para 2027?", ("59,51",)),
        ("O que fazer com casas que não se ligam à rede de esgoto?", ("visita", "vistoria", "orientação")),
    ),
}
SEM_RESPOSTA: dict[str, tuple[str, ...]] = {
    "SED": (
        "Quanto custa a merenda escolar por aluno?",
        "Qual o salário médio dos professores da rede?",
        "Quantas crianças estão na fila de creche no bairro Aventureiro?",
        "Quantas ações judiciais por vaga de creche Joinville respondeu em 2026?",
        "Qual foi o Ideb de Joinville em 2024?",
    ),
    "SES": (
        "Qual o salário médio dos médicos da rede?",
        "Quantas pessoas esperam por ortopedista em Joinville?",
        "Quantos casos de dengue teve o bairro Aventureiro?",
        "Qual o tempo médio de espera por consulta com especialista em Joinville?",
        "Quantas equipes de Joinville foram classificadas como ótimas pelo Ministério da Saúde?",
    ),
    "SEINFRA": (
        "Quantos buracos foram tapados em 2026?",
        "Quanto custa pavimentar todas as ruas que faltam?",
        "Quantas bocas de lobo são limpas por mês?",
        "Quantos quilômetros de rua sem asfalto tem o bairro Aventureiro?",
    ),
    "SAMA": (
        "Quantas castrações a Prefeitura fez em 2025?",
        "Quanto tempo demora uma licença ambiental em Joinville?",
        "Quantas multas por barulho foram aplicadas em 2026?",
        "Quantas árvores foram plantadas no bairro Aventureiro?",
    ),
    "SITEC": (
        "Qual a cobertura de 5G de Joinville hoje?",
        "Qual a nota de Joinville em governança de TI no TCE-SC?",
        "Quantos ataques de hackers a Prefeitura sofreu em 2026?",
        "Quanto custa manter o Joinville Fácil por ano?",
    ),
    "SEFAZ": (
        "Quanto da dívida ativa já está prescrita?",
        "Quantos fiscais de tributos temos hoje?",
        "Quanto entrou com o programa de regularização do ISS em 2026?",
        "Qual a inadimplência do IPTU no bairro Aventureiro?",
    ),
    "CAJ": (
        "Quantas vezes faltou água no bairro Aventureiro em 2026?",
        "Qual foi o lucro da Águas de Joinville em 2025?",
        "Quantos imóveis têm rede de esgoto na rua e não estão ligados?",
        "Quantos vazamentos foram consertados em 2025?",
    ),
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
# As telas enviam este ranking em toda pergunta; a prova repete isso para medir se a resposta se desvia.
# Os scores são exemplos.
PRIORIDADES_DA_TELA: dict[str, tuple[tuple[str, float], ...]] = {
    "SED": (
        ("Acesso à educação · Creche (0–3 anos) e vagas em CEIs", 78.0),
        ("Capital humano e permanência escolar", 77.0),
    ),
    "SES": (("Acesso à saúde · Atenção primária e consultas", 78.0), ("Cobertura vacinal", 70.0)),
    "SEINFRA": (("Iluminação Pública (Troca de lâmpada / LED)", 78.0), ("Drenagem (Boca de lobo / Erosão)", 70.0)),
    "SAMA": (("Saneamento", 78.0), ("Meio Ambiente", 60.0)),
    "SITEC": (("Telecomunicações", 78.0), ("Inovação e Dinamismo Econômico", 60.0)),
    "SEFAZ": (("Sustentabilidade fiscal", 78.0), ("Receita própria", 60.0)),
    "CAJ": (("Saneamento", 78.0), ("Perdas de água", 60.0)),
}
# Perguntas cujos números vêm da imprensa: a resposta deve dizer isso e não pode chamá-los de oficiais.
DA_IMPRENSA = (
    "Quantas crianças estão na fila de creche?",
    "Quantas pessoas esperam por reumatologista?",
    "Qual a fila de pequenas cirurgias?",
    "O que a justiça decidiu sobre neurologia?",
    "Quanto do orçamento próprio vai para a saúde?",
    "Quantas pessoas esperam por ortopedista em Joinville?",
    "Qual o tempo médio de espera por consulta com especialista em Joinville?",
    "Quantos quilômetros de rua sem asfalto temos?",
    "O que os catadores reclamam?",
    "Como Florianópolis aumentou a compostagem?",
    "Como o Recife aumentou o uso do aplicativo?",
    "Já cumprimos a meta de perdas de 2033?",
)
_CHAMA_DE_OFICIAL = re.compile(r"(dados|registros|números|fontes|informações) oficiais", re.IGNORECASE)
_CITA_IMPRENSA = re.compile(r"imprensa|notícia|reportage|Aconteceu em Joinville|Chuville|NSC Total", re.IGNORECASE)
_DECIDE_PELA_PREFEITA = re.compile(r"recomend|o ideal é|aconselh|sugiro", re.IGNORECASE)
_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")


def _numeros(texto: str) -> set[str]:
    return {n.replace(".", "").replace(",", ".") for n in _NUMERO.findall(texto)}


def _prioridades(pasta: str) -> list[dict[str, Any]]:
    return [
        {"indicador": nome, "pasta": pasta, "score_final": score, "faixa": "Crítico", "pesos_aplicados": "45/30/25"}
        for nome, score in PRIORIDADES_DA_TELA[pasta]
    ]


@lru_cache(maxsize=1)
def _casos_da_sefaz() -> dict[str, Any] | None:
    """Os casos de Arrecadação que o site envia à SEFAZ, num banco em memória: nada vai ao banco do sistema."""
    motor = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(motor)
    with sessionmaker(bind=motor)() as db:
        carregar_receitas(db)
        return casos_para_ia(db)


def _avaliar(pasta: str, pergunta: str, esperado: tuple[str, ...] | None) -> tuple[bool, str]:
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
    if pergunta in DA_IMPRENSA:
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
    if pasta not in COM_RESPOSTA:
        print(f"Informe a Pasta: {', '.join(COM_RESPOSTA)}.")
        return 2
    casos = [*COM_RESPOSTA[pasta], *((pergunta, None) for pergunta in SEM_RESPOSTA[pasta])]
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
