"""Proposta de OKR e plano de ação feita pela IA a partir de um indicador medido da Pasta.

A proposta é um rascunho: nada é gravado aqui. O ponto de partida vem do arquivo de indicadores,
nunca da IA, e só entram no plano ações apoiadas em fichas da biblioteca.
"""

from __future__ import annotations

import json
import logging
import os
import re
import urllib.error
import urllib.request
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from .assistant import (
    GEMINI_GENERATE_CONTENT_URL_TEMPLATE,
    _extrair_texto_generate_content,
    _obter_chave_llm,
    _sanitizar_modelo_gemini,
)
from .biblioteca import Ficha, buscar_fichas, carregar_fichas, fichas_para_contexto
from .clausula_cp01 import DIRETRIZ_IA
from .dados_desatualizados import aviso_congelado, dado_congelado
from .indicadores_pasta import listar_indicadores

logger = logging.getLogger(__name__)

TEMPO_LIMITE_S = 40
MAX_FICHAS = 6
# Ligam o indicador às telas; não ajudam a IA a escrever o OKR.
CAMPOS_INTERNOS = frozenset({"arvore", "substitui", "medida_mensal", "meta"})

INSTRUCOES = """Você ajuda o titular de uma Pasta da Prefeitura de Joinville/SC a escrever um OKR para melhorar um indicador.
Regras:
1. Escreva em português claro, sem jargão. Diga "Pasta", nunca "Secretaria".
2. O objetivo é uma frase curta e inspiradora sobre o que muda para o cidadão, sem números.
3. O primeiro resultado é o próprio indicador informado, na mesma unidade, com um valor-alvo para o ciclo pedido. O alvo precisa melhorar o valor atual e ser alcançável no ciclo.
4. Acrescente um ou dois resultados que ajudem a mover o indicador e que a Pasta consiga medir. Resultado é efeito para o cidadão ou o aluno, não tarefa cumprida, reunião, acompanhamento nem obra entregue. Use um dos outros_indicadores só quando ele influi diretamente no indicador no mesmo ciclo; se tratar de outro assunto, deixe de fora, mesmo que sobre um resultado só. Se um deles for um dos outros_indicadores do material, copie o id em indicador_id; senão, deixe indicador_id vazio.
5. Em base_do_alvo, explique em uma frase por que o alvo é esse, e não maior nem menor, usando só o valor atual, a comparação com outras cidades ou as referências do material. Ao citar outra cidade, diga o nome dela e não a trate como várias. Compare o alvo com as metas citadas de forma coerente: não diga que ele se aproxima de um número que já ultrapassa. Se não houver base no material, diga que é uma sugestão a validar pela Pasta.
6. Proponha de 3 a 5 ações. Cada ação parte de uma ou mais fichas e informa os números delas em fichas. Toda ação precisa agir diretamente sobre o indicador: deixe de fora as fichas de outro assunto, mesmo que restem menos de 3 ações. Diga o que fazer em Joinville, e não só o que a outra cidade fez. Se as fichas mostram que Joinville já começou ou já prevê algo, escreva como concluir, acelerar ou melhorar, e não como novidade.
7. Não invente números, prazos, custos, nomes de programas nem resultados. Número de ficha não aparece no texto, só no campo fichas. Escreva decimais com vírgula.
8. Não proponha cronograma, tarefas detalhadas nem responsáveis: isso é feito no sistema de projetos."""

# A SEFAZ cuida da arrecadação: a proposta segue a CP-01, como a conversa com o consultor.
REGRAS_ARRECADACAO = (
    "\n\nRegras a mais para esta Pasta:\n"
    "9. Não proponha mudar imposto, taxa ou alíquota nem criar desconto, anistia ou isenção. Proponha melhorar o "
    "trabalho da Prefeitura: processo, ferramenta, treinamento e informação.\n"
    "10. Se a observação do indicador disser que a causa ainda não é conhecida, a primeira ação é descobrir a causa. "
    "Escreva as demais como teste ou preparação, e não como decisão tomada."
)

ESQUEMA = {
    "type": "OBJECT",
    "properties": {
        "objetivo": {"type": "STRING"},
        "resultados": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "descricao": {"type": "STRING"},
                    "unidade": {"type": "STRING"},
                    "valor_alvo": {"type": "NUMBER"},
                    "base_do_alvo": {"type": "STRING"},
                    "indicador_id": {"type": "STRING"},
                },
                "required": ["descricao", "unidade", "valor_alvo", "base_do_alvo"],
            },
        },
        "acoes": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "acao": {"type": "STRING"},
                    "fichas": {"type": "ARRAY", "items": {"type": "INTEGER"}},
                },
                "required": ["acao", "fichas"],
            },
        },
    },
    "required": ["objetivo", "resultados", "acoes"],
}


class IndicadorDesconhecido(LookupError):
    """A Pasta não tem esse indicador preparado para a proposta."""


class IndicadorCongelado(RuntimeError):
    """O dado está desatualizado e não pode originar uma proposta."""


class PropostaIndisponivel(RuntimeError):
    """A IA não respondeu ou respondeu fora das regras. Nunca trocamos isso por um texto pronto."""


class _Resultado(BaseModel):
    descricao: str = Field(min_length=1, max_length=2000)
    unidade: str = Field(max_length=40)
    valor_alvo: float = Field(allow_inf_nan=False)
    base_do_alvo: str = Field(min_length=1, max_length=1000)
    indicador_id: str | None = None


class _Acao(BaseModel):
    acao: str = Field(min_length=1, max_length=2000)
    fichas: list[int]


class _RespostaIA(BaseModel):
    objetivo: str = Field(min_length=1, max_length=4000)
    resultados: list[_Resultado] = Field(min_length=1, max_length=5)
    acoes: list[_Acao] = Field(min_length=1, max_length=10)


def _buscar_indicador(pasta_sigla: str, indicador_id: str) -> dict[str, Any]:
    for indicador in listar_indicadores(pasta_sigla):
        if indicador["id"] == indicador_id:
            return indicador
    raise IndicadorDesconhecido("Este indicador ainda não está preparado para a proposta com IA.")


def _escolher_fichas(pasta_sigla: str, indicador: dict[str, Any]) -> list[Ficha]:
    """Fichas do próprio indicador e das referências, mais as que a busca encontra pelo nome."""
    por_id = {ficha.id: ficha for ficha in carregar_fichas(pasta_sigla)}
    ids = [indicador["ficha"], *(ref["ficha"] for ref in indicador["referencias"])]
    escolhidas = [por_id[i] for i in dict.fromkeys(ids) if i in por_id]
    for ficha in buscar_fichas(indicador["nome"], pasta_sigla, limite=MAX_FICHAS):
        if ficha not in escolhidas:
            escolhidas.append(ficha)
    return escolhidas[:MAX_FICHAS]


def chamar_gemini_json(
    instrucoes: str,
    pedido_texto: str,
    esquema: dict[str, Any],
    tempo_limite: int = TEMPO_LIMITE_S,
    modelo: str | None = None,
    raciocinio: str | None = None,
) -> str | None:
    """Pede ao Gemini uma resposta em JSON no esquema dado. None quando não há chave ou resposta.

    `modelo` troca o modelo só neste pedido; `raciocinio` é o quanto ele pensa antes ("minimal", "low"...).
    """
    chave = _obter_chave_llm()
    if not chave:
        return None
    modelo = _sanitizar_modelo_gemini(modelo or os.getenv("GEMINI_MODEL"))
    pedido = urllib.request.Request(
        GEMINI_GENERATE_CONTENT_URL_TEMPLATE.format(model=modelo),
        data=json.dumps(
            {
                "system_instruction": {"parts": [{"text": instrucoes}]},
                "contents": [{"role": "user", "parts": [{"text": pedido_texto}]}],
                "generationConfig": {
                    "responseMimeType": "application/json",
                    "responseSchema": esquema,
                    **({"thinkingConfig": {"thinkingLevel": raciocinio}} if raciocinio else {}),
                },
            }
        ).encode("utf-8"),
        method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": chave},
    )
    try:
        with urllib.request.urlopen(pedido, timeout=tempo_limite) as resposta:
            corpo = json.loads(resposta.read().decode("utf-8"))
        return _extrair_texto_generate_content(corpo) if isinstance(corpo, dict) else None
    except urllib.error.HTTPError as exc:
        logger.warning("O Gemini respondeu %s (modelo=%s).", exc.code, modelo)
    except (OSError, ValueError) as exc:
        logger.warning("Falha ao chamar o Gemini (%s).", type(exc).__name__)
    return None


def _chamar_ia(material: dict[str, Any], ciclo: str, pasta_sigla: str) -> str | None:
    pedido = f"Ciclo do OKR: {ciclo}\n\nMaterial (JSON):\n{json.dumps(material, ensure_ascii=False)}"
    extra = REGRAS_ARRECADACAO + DIRETRIZ_IA if pasta_sigla.upper() == "SEFAZ" else ""
    return chamar_gemini_json(INSTRUCOES + extra, pedido, ESQUEMA)


_NUMERO = re.compile(r"\d+(?:[.,]\d+)*")
_MILHAR = re.compile(r"\d{1,3}(?:\.\d{3})+")


def _valor(numero: str) -> str:
    """Normaliza 4.713, 4713 e 38,010 para comparar textos em português com o material."""
    if _MILHAR.fullmatch(numero):
        numero = numero.replace(".", "")
    elif "," in numero:
        numero = numero.replace(".", "").replace(",", ".")
    try:
        return f"{float(numero):g}" if float(numero) < 1e6 else numero
    except ValueError:
        return numero


def _numeros(texto: str) -> set[str]:
    return {_valor(n) for n in _NUMERO.findall(texto)}


def _numeros_sem_origem(resposta: _RespostaIA, material: dict[str, Any], ciclo: str) -> list[str]:
    """Números do rascunho que não estão no material nem são o alvo proposto."""
    conhecidos = _numeros(json.dumps(material, ensure_ascii=False)) | _numeros(ciclo)
    conhecidos |= {f"{r.valor_alvo:g}" for r in resposta.resultados}
    textos = [resposta.objetivo, *(a.acao for a in resposta.acoes)]
    for r in resposta.resultados:
        textos += [r.descricao, r.base_do_alvo]
    achados = {
        n for texto in textos for n in _NUMERO.findall(texto) if _valor(n) not in conhecidos
    }
    return sorted(achados)


def _melhora(indicador: dict[str, Any], alvo: float) -> bool:
    if indicador["unidade"] == "%" and not 0 <= alvo <= 100:
        return False
    if indicador["sentido"] == "maior_melhor":
        return alvo > indicador["valor"]
    return 0 <= alvo < indicador["valor"]


def _montar_resultado(r: _Resultado, medido: dict[str, Any] | None) -> dict[str, Any]:
    """Ponto de partida e unidade vêm do arquivo de indicadores, nunca da IA."""
    return {
        "descricao": r.descricao.strip(),
        "unidade": medido["unidade"] if medido else r.unidade.strip(),
        "valor_inicial": medido["valor"] if medido else None,
        "valor_alvo": r.valor_alvo,
        "base_do_alvo": r.base_do_alvo.strip(),
        "ponto_de_partida": f"{medido['ano']} · {medido['fonte']}" if medido else None,
    }


def _medida_mensal(indicador: dict[str, Any], outros: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Número que a Pasta informa todo mês, quando a IA não o trouxe. O alvo fica para a Pasta."""
    medida = indicador.get("medida_mensal")
    if medida is None or any(r["unidade"].lower() == medida["unidade"] for r in outros):
        return []
    return [
        {
            **medida,
            "valor_inicial": None,
            "valor_alvo": None,
            "base_do_alvo": "Acompanhado todo mês. O alvo é combinado com a Pasta.",
            "ponto_de_partida": None,
        }
    ]


def propor_okr(pasta_sigla: str, indicador_id: str, ciclo: str) -> dict[str, Any]:
    """Rascunho de OKR com plano de ação. Levanta PropostaIndisponivel quando não há IA."""
    indicador = _buscar_indicador(pasta_sigla, indicador_id)
    if congelado := dado_congelado(indicador_id):
        raise IndicadorCongelado(aviso_congelado(congelado))
    if indicador["unidade"] == "%" and indicador["sentido"] == "maior_melhor" and indicador["valor"] >= 100:
        raise PropostaIndisponivel(
            "Este indicador já está em 100%, o máximo. Para manter o resultado, escreva a meta à mão."
        )
    fichas = _escolher_fichas(pasta_sigla, indicador)
    medidos = {
        i["id"]: i
        for i in listar_indicadores(pasta_sigla)
        if i["id"] != indicador_id and not dado_congelado(i["id"])
    }
    para_ia = {campo: v for campo, v in indicador.items() if campo not in CAMPOS_INTERNOS}
    if para_ia["comparacao"]:
        # "Percentil 80" é jargão e acabava no texto da proposta.
        para_ia["comparacao"] = {c: v for c, v in para_ia["comparacao"].items() if c != "p80"}
    material = {
        "indicador": para_ia,
        "outros_indicadores": [
            {campo: i[campo] for campo in ("id", "nome", "unidade", "valor", "ano", "sentido")}
            for i in medidos.values()
        ],
        "fichas": fichas_para_contexto(fichas),
    }

    texto = _chamar_ia(material, ciclo, pasta_sigla)
    if texto is None:
        raise PropostaIndisponivel(
            "A IA não respondeu agora. Tente mais tarde ou escreva a meta à mão."
        )
    try:
        resposta = _RespostaIA.model_validate_json(texto)
    except ValidationError as exc:
        logger.warning("Proposta de OKR fora do formato: %s erro(s).", exc.error_count())
        raise PropostaIndisponivel("A IA respondeu fora do formato. Tente de novo.") from exc

    principal, *outros = resposta.resultados
    if not _melhora(indicador, principal.valor_alvo):
        raise PropostaIndisponivel(
            "A IA sugeriu um alvo que não melhora o indicador. Tente de novo."
        )

    acoes = []
    for item in resposta.acoes:
        numeros = [n for n in dict.fromkeys(item.fichas) if 1 <= n <= len(fichas)]
        if not numeros:
            continue
        acoes.append(
            {
                "acao": item.acao.strip(),
                "fontes": [
                    {
                        "titulo": fichas[n - 1].titulo,
                        "url": fichas[n - 1].url,
                        "situacao": fichas[n - 1].situacao,
                    }
                    for n in numeros
                ],
            }
        )
    if not acoes:
        raise PropostaIndisponivel("A IA não apoiou as ações em nenhuma ficha. Tente de novo.")

    demais = [
        _montar_resultado(r, medidos.get(r.indicador_id or ""))
        for r in outros
        if r.indicador_id not in medidos or _melhora(medidos[r.indicador_id], r.valor_alvo)
    ]
    return {
        "indicador": indicador,
        "objetivo": resposta.objetivo.strip(),
        "resultados": [
            _montar_resultado(principal, indicador),
            *demais,
            *_medida_mensal(indicador, demais),
        ],
        "acoes": acoes,
        "numeros_a_conferir": _numeros_sem_origem(resposta, material, ciclo),
    }
