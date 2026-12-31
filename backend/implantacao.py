"""Implantação do ano: a prefeita escolhe prioridades, as Pastas confirmam as metas e as regras valem."""

from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path as Caminho
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import Field, field_validator
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .acesso import exigir_leitura_metas
from .cidade_gestao import cidade_da_gestao
from .database import get_db
from .metas import PADRAO_CHAVE, _Contrato, _iso, verificar_codigo_metas
from .models import Implantacao, Okr, OkrDetalhe, utc_now
from .services.dados_desatualizados import aviso_congelado, dado_congelado
from .services.indicadores_pasta import INDICADORES_DIR, listar_indicadores

PROPOSTAS_DIR = INDICADORES_DIR.parent / "implantacao"
TOTAL_SUGERIDAS = 5
CAMPOS_NOTA = (
    "parcial", "falta", "distancia", "importancia", "autonomia", "peso", "classe", "justificativaClasse",
    "posicao", "totalCidades", "medidaMostrada", "municipal",
    "quaseAtendido", "confiancaClasse", "competencia",
)
# Medição mais velha que isto, contada do ano da implantação, não vem marcada.
ANOS_DE_VALIDADE = 5

# Casos em que a IA espera a prefeita antes de enviar. Os cinco foram escolhidos por Rodrigo em 26/12/2026.
Caso = Literal["JUSTICA", "IMPRENSA", "PESSOA", "TERCEIRA_COBRANCA", "ENTRE_PASTAS", "PRIMEIRA_COBRANCA"]
CASOS_PADRAO: list[Caso] = ["JUSTICA", "IMPRENSA", "PESSOA", "TERCEIRA_COBRANCA", "ENTRE_PASTAS"]
Resumo = Literal["SEGUNDA", "DIAS_UTEIS"]

router = APIRouter(
    prefix="/api/v1/metas/implantacao",
    tags=["Implantação"],
    dependencies=[Depends(exigir_leitura_metas)],
)
EDICAO = [Depends(verificar_codigo_metas)]
Ciclo = Path(pattern=r"^20\d{2}$")


class PrioridadeIn(_Contrato):
    id: str = Field(pattern=PADRAO_CHAVE)
    metaId: str | None = Field(default=None, pattern=PADRAO_CHAVE)
    medicao: str | None = Field(default=None, max_length=1000)


class ImplantacaoIn(_Contrato):
    # Versão lida pela tela. None cria; um número só grava se ninguém mudou antes.
    versao: int | None = Field(default=None, ge=1)
    prioridades: list[PrioridadeIn] = Field(max_length=20)
    # O que a prefeita viu e não escolheu. None: a tela não informou, e fica como estava.
    respostas: dict[str, Literal["NAO", "COLEGIADO"]] | None = Field(default=None, max_length=300)
    # O que ela disse do método que ordena os assuntos. None: idem.
    metodo: Literal["CONCORDA", "DISCUTIR"] | None = None
    consultarAntes: list[Caso] = Field(max_length=6)
    resumo: Resumo

    @field_validator("prioridades")
    @classmethod
    def _sem_repeticao(cls, itens: list[PrioridadeIn]) -> list[PrioridadeIn]:
        if len({item.id for item in itens}) != len(itens):
            raise ValueError("prioridade repetida")
        return itens


class RespostaIn(_Contrato):
    situacao: Literal["CONFIRMADA", "AJUSTE"]
    texto: str | None = Field(default=None, max_length=2000)
    # Termos que a Pasta leu na tela: se mudaram nesse meio tempo, a resposta não vale.
    termos: dict[str, Any]


def _ler(arquivo: Caminho, vazio: Any) -> Any:
    return json.loads(arquivo.read_text(encoding="utf-8")) if arquivo.is_file() else vazio


def ler_complementos(ciclo: str) -> list[dict[str, Any]]:
    """O que a nota não diz sobre alguns temas: um arquivo por Pasta em docs/knowledge/implantacao/<ano>/."""
    return [c for arquivo in sorted((PROPOSTAS_DIR / ciclo).glob("*.json")) for c in _ler(arquivo, [])]


def _ler_notas(ciclo: str) -> dict[str, Any]:
    return _ler(PROPOSTAS_DIR / f"{ciclo}-notas.json", {})


def _ler_autonomia(ciclo: str) -> dict[tuple[str, str], dict[str, Any]]:
    """Quanto a Prefeitura resolve sem depender de outros, com o motivo e a lei."""
    dados = _ler(PROPOSTAS_DIR / f"{ciclo}-autonomia.json", {"bases": {}, "assuntos": []})
    return {
        (a["pasta"], a["assunto"]): {
            **{campo: a[campo] for campo in ("nivel", "motivo", "dependeDe", "confianca")},
            "base": dados["bases"][a["base"]],
        }
        for a in dados["assuntos"]
    }


def _avisos(indicador: dict[str, Any] | None, queda: dict[str, Any] | None) -> dict[str, Any]:
    """O que a nota não enxerga: piora recente e meta pública não cumprida. Não muda a nota."""
    meta = (indicador or {}).get("meta")
    if meta:
        sobra = indicador["valor"] - meta["valor"]
        if (sobra if indicador["sentido"] == "maior_melhor" else -sobra) >= 0:
            meta = None
    return {"queda": queda, "metaNaoCumprida": meta}


def _sem_acento(texto: str) -> str:
    simples = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", simples).strip("-")


def id_sem_ficha(pasta: str, assunto: str) -> str:
    """Id do assunto que ainda não tem número na biblioteca da Pasta."""
    return f"nota-{_sem_acento(pasta)}-{_sem_acento(assunto)}"[:80]


def _montar_nota(a: dict[str, Any], ciclo: str) -> dict[str, Any]:
    """Nota como a tela lê. Fração vira percentual, com três algarismos significativos."""
    unidade = a.get("unidade")
    fator = 100 if unidade == "Porcentagem" else 1
    unidade = "%" if fator == 100 else unidade
    valor, meio = (
        None if v is None else round(v * fator, 1) if abs(v * fator) >= 100 else float(f"{v * fator:.3g}")
        for v in (a.get("valor"), a.get("mediana"))
    )
    if unidade and unidade.startswith("Nota normalizada de 0 a 10"):
        unidade = "na escala de 0 a 10"
    elif unidade and unidade[1:2].islower():
        unidade = unidade[0].lower() + unidade[1:]
    ano = re.search(r"\d{4}", str(a.get("ano") or ""))
    edicao = ano and "edição" in a["ano"]
    return {
        **{campo: a.get(campo) for campo in CAMPOS_NOTA},
        "valor": a["nota"],
        "medido": valor,
        "meio": meio,
        "unidade": unidade,
        "ano": f"edição {ano.group()}" if edicao else a.get("ano"),
        "observacao": a.get("observacao") or None,
        "antiga": bool(ano) and int(ciclo) - int(ano.group()) > ANOS_DE_VALIDADE,
    }


FALTA_MEDIR = (
    "A biblioteca da Pasta ainda não tem o número deste assunto.",
    "Falta combinar com a Pasta como medir.",
)


def _impedimento(c: dict[str, Any]) -> str | None:
    """Por que o assunto não pode ser sugerido, seja qual for a nota."""
    nota = c["nota"]
    if nota is None or nota["valor"] is None:
        return "O assunto não tem nota."
    if not nota["municipal"]:
        return "A Prefeitura não controla este resultado."
    if nota["classe"] == "Interno":
        return "É um assunto interno: o cidadão não percebe direto."
    # Quase tudo atendido é para manter; número antigo se confere antes de propor.
    if c["congelado"] or nota["antiga"]:
        return "O dado está desatualizado."
    if nota["quaseAtendido"]:
        return "Quase todos já são atendidos: é um assunto para manter."
    # Sem indicador e forma de medir, a meta não anda.
    if not c["indicador"]:
        return FALTA_MEDIR[0]
    if not c["medicao"]:
        return FALTA_MEDIR[1]
    return None


def _sugerir(candidatas: list[dict[str, Any]]) -> dict[str, tuple[bool, str]]:
    """Maiores notas, uma por Pasta, só do que a Prefeitura controla e o cidadão percebe.

    Diz também o porquê de cada assunto, que a tela mostra quando a prefeita pede a sugestão.
    """
    escolhidas: set[str] = set()
    # Assunto de nota maior que a regra pulou só por falta de número ou de forma de medir.
    sem_medida: dict[str, str] = {}
    sugestoes = {}
    for c in candidatas:
        motivo = _impedimento(c)
        sugerida = False
        if motivo in FALTA_MEDIR:
            sem_medida.setdefault(c["pastaSigla"], c["nome"])
        if motivo is None and c["pastaSigla"] in escolhidas:
            motivo = f"A Pasta {c['pastaSigla']} já tem um assunto com nota maior, e a regra é um por Pasta."
        elif motivo is None and len(escolhidas) == TOTAL_SUGERIDAS:
            motivo = f"Há {TOTAL_SUGERIDAS} assuntos com nota maior, de outras Pastas."
        elif motivo is None:
            sugerida = True
            escolhidas.add(c["pastaSigla"])
            motivo = "Está entre as maiores notas do que a Prefeitura controla e já tem como medir, uma por Pasta."
            if pulado := sem_medida.get(c["pastaSigla"]):
                motivo += f" Na {c['pastaSigla']}, “{pulado}” tem nota maior, mas ainda falta como medir."
        sugestoes[c["id"]] = (sugerida, motivo)
    return sugestoes


@lru_cache(maxsize=8)
def listar_candidatas(ciclo: str) -> dict[str, dict[str, Any]]:
    """Temas que podem virar prioridade, da maior nota para a menor; os sem nota vão no fim."""
    medidos = {
        item["id"]: (arquivo.stem.upper(), item)
        for arquivo in sorted(INDICADORES_DIR.glob("*.json"))
        for item in listar_indicadores(arquivo.stem.upper())
    }
    complementos = ler_complementos(ciclo)
    por_assunto = {(c["pasta"], c["assunto"]): c for c in complementos if c.get("assunto")}
    assuntos = _ler_notas(ciclo).get("assuntos", [])
    autonomias = _ler_autonomia(ciclo)
    quedas = {(q["pasta"], q["assunto"]): q for q in _ler(PROPOSTAS_DIR / f"{ciclo}-quedas.json", [])}
    candidatas = []
    for a in assuntos:
        extra = por_assunto.get((a["pasta"], a["assunto"]), {})
        chave = extra.get("id") or id_sem_ficha(a["pasta"], a["assunto"])
        indicador = medidos.get(chave, (None, None))[1]
        nota, fonte = _montar_nota(a, ciclo), a["fonte"]
        if indicador and indicador["comparacao"]:
            # Valor, lugar e fonte saem da mesma medida; a do ranking pode ser outra.
            fonte = indicador["fonte"]
            nota |= {
                "posicao": indicador["comparacao"]["posicao"],
                "totalCidades": indicador["comparacao"]["total"],
                "medidaMostrada": None,
                "meio": None,
                "observacao": None,
            }
        elif indicador:
            fonte = f"{indicador['fonte']}. Comparação: {fonte}"
        candidatas.append(
            {
                "id": chave,
                "pastaSigla": a["pasta"],
                "nome": extra.get("nome") or a["assunto"],
                "motivo": extra.get("motivo"),
                "fonte": fonte,
                "medicao": extra.get("medicao"),
                "indicador": indicador,
                "nota": nota,
                "autonomia": autonomias.get((a["pasta"], a["assunto"])),
                "avisos": _avisos(indicador, quedas.get((a["pasta"], a["assunto"]))),
            }
        )
    candidatas.sort(
        key=lambda c: (
            c["nota"]["valor"] is None,
            not c["nota"]["municipal"],
            -(c["nota"]["valor"] or 0),
        )
    )
    usadas = {c["id"] for c in candidatas}
    extras = {c["id"]: c for c in complementos if not c.get("assunto")}
    for chave, (pasta, item) in medidos.items():
        if chave in usadas:
            continue
        extra = extras.get(chave, {})
        candidatas.append(
            {
                "id": chave,
                "pastaSigla": pasta,
                "nome": extra.get("nome") or item["nome"],
                "motivo": extra.get("motivo"),
                "fonte": extra.get("fonte") or item["fonte"],
                "medicao": extra.get("medicao"),
                "indicador": item,
                "nota": None,
                "autonomia": None,
                "avisos": _avisos(item, None),
            }
        )
    for c in candidatas:
        c["congelado"] = bool(dado_congelado(c["id"]))
    sugestoes = _sugerir(candidatas)
    return {
        c["id"]: {**c, "sugerida": sugestoes[c["id"]][0], "motivoSugestao": sugestoes[c["id"]][1]}
        for c in candidatas
    }


def _termos(prioridade: dict[str, Any], detalhe: OkrDetalhe | None) -> dict[str, Any] | None:
    """O que a Pasta confirma: objetivo, alvos, prazo e forma de medir."""
    if detalhe is None:
        return None
    return {
        "objetivo": detalhe.conteudo["objetivo"],
        "prazo": detalhe.conteudo.get("prazo"),
        "medicao": prioridade["medicao"],
        "alvos": [
            {
                "descricao": kr["descricao"],
                "de": kr.get("valorInicial"),
                "para": kr.get("valorAlvo"),
                "unidade": kr.get("unidadeAlvo"),
            }
            for kr in detalhe.conteudo["krs"]
        ],
    }


def _faltas(termos: dict[str, Any] | None) -> list[str]:
    if termos is None:
        return ["meta"]
    faltas = []
    if all(alvo["para"] is None for alvo in termos["alvos"]):
        faltas.append("alvo")
    if not termos["prazo"]:
        faltas.append("prazo")
    if not termos["medicao"]:
        faltas.append("forma de medir")
    return faltas


def _mudou(enviados: dict[str, Any], termos: dict[str, Any]) -> bool:
    """Diz se o combinado mudou. Preencher a partida que faltava, com a 1ª medição, não é mudança."""
    alvos = [
        {**atual, "de": None} if enviado["de"] is None else atual
        for enviado, atual in zip(enviados["alvos"], termos["alvos"])
    ]
    return enviados != {**termos, "alvos": alvos + termos["alvos"][len(alvos) :]}


def _situar(prioridade: dict[str, Any], detalhe: OkrDetalhe | None) -> dict[str, Any]:
    termos = _termos(prioridade, detalhe)
    faltas = _faltas(termos)
    enviados = prioridade["enviados"]
    resposta = prioridade["resposta"]
    if dado_congelado(
        prioridade["id"], detalhe.conteudo.get("indicadorEstrategicoId") if detalhe else None
    ):
        # Nada segue para a Pasta nem é cobrado até o dado ser atualizado.
        situacao, faltas = "CONGELADA", []
    elif faltas:
        situacao = "INCOMPLETA"
    elif enviados is None:
        situacao = "PRONTA"
    elif _mudou(enviados, termos):
        # Alvo, prazo ou medida mudou: o que a Pasta respondeu valia para o texto anterior.
        situacao = "MUDOU"
    elif resposta is None:
        situacao = "AGUARDANDO_PASTA"
    else:
        situacao = resposta["situacao"]
    return {
        **{campo: prioridade[campo] for campo in ("id", "metaId", "medicao", "enviadaEm")},
        "metaId": prioridade["metaId"] if detalhe else None,
        "situacao": situacao,
        "falta": faltas,
        "termos": termos,
        "termosEnviados": enviados,
        "resposta": resposta,
    }


def _serializar(db: Session, cidade: str, ciclo: str, item: Implantacao | None) -> dict[str, Any]:
    conteudo = item.conteudo if item else None
    prioridades = conteudo["prioridades"] if conteudo else []
    chaves = [p["metaId"] for p in prioridades if p["metaId"]]
    detalhes = {
        d.chave: d
        for d in db.query(OkrDetalhe)
        .join(OkrDetalhe.okr)
        .filter(Okr.cidade_ibge == cidade, OkrDetalhe.chave.in_(chaves))
    } if chaves else {}
    return {
        "ciclo": ciclo,
        "versao": item.versao if item else None,
        "ativadaEm": _iso(item.ativada_em) if item else None,
        "pesosNota": _ler_notas(ciclo).get("pesos"),
        "candidatas": list(listar_candidatas(ciclo).values()),
        "prioridades": [_situar(p, detalhes.get(p["metaId"])) for p in prioridades],
        "respostas": (conteudo or {}).get("respostas") or {},
        "metodo": (conteudo or {}).get("metodo"),
        "consultarAntes": conteudo["consultarAntes"] if conteudo else list(CASOS_PADRAO),
        "resumo": conteudo["resumo"] if conteudo else "SEGUNDA",
    }


def _buscar(db: Session, cidade: str, ciclo: str) -> Implantacao:
    item = db.get(Implantacao, (cidade, ciclo))
    if item is None:
        raise HTTPException(status_code=404, detail="A implantação deste ano ainda não começou.")
    return item


def _gravar(db: Session, item: Implantacao, versao: int, **valores: Any) -> dict[str, Any]:
    """Grava só se a versão ainda é a lida, para duas telas não se sobreporem."""
    resultado = db.execute(
        update(Implantacao)
        .where(
            Implantacao.cidade_ibge == item.cidade_ibge,
            Implantacao.ciclo == item.ciclo,
            Implantacao.versao == versao,
        )
        .values(versao=versao + 1, **valores)
        .execution_options(synchronize_session=False)
    )
    if resultado.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="A implantação mudou em outra tela. Confira a versão atual."
        )
    db.commit()
    db.refresh(item)
    return _serializar(db, item.cidade_ibge, item.ciclo, item)


@router.get("/{ciclo}")
def ler_implantacao(
    ciclo: str = Ciclo, db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any]:
    return _serializar(db, cidade, ciclo, db.get(Implantacao, (cidade, ciclo)))


@router.put("/{ciclo}", dependencies=EDICAO)
def salvar_implantacao(
    dados: ImplantacaoIn,
    ciclo: str = Ciclo,
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Grava as escolhas da prefeita, sem perder o que as Pastas já responderam."""
    candidatas = listar_candidatas(ciclo)
    pedidas = [p.id for p in dados.prioridades]
    desconhecidas = [i for i in [*pedidas, *(dados.respostas or {})] if i not in candidatas]
    if desconhecidas:
        raise HTTPException(status_code=422, detail=f"Prioridade desconhecida: {desconhecidas[0]}.")
    item = db.get(Implantacao, (cidade, ciclo))
    antes = {p["id"]: p for p in item.conteudo["prioridades"]} if item else {}
    novas = [c for p in dados.prioridades if p.id not in antes and (c := dado_congelado(p.id))]
    if novas:
        raise HTTPException(status_code=409, detail=aviso_congelado(novas[0]))
    respostas = dados.respostas
    if respostas is None:
        respostas = (item.conteudo.get("respostas") or {}) if item else {}
    vazia = {"enviados": None, "enviadaEm": None, "resposta": None}
    conteudo = {
        "prioridades": [
            {**vazia, **antes.get(p.id, {}), **p.model_dump(), "medicao": p.medicao or None}
            for p in dados.prioridades
        ],
        # Assunto escolhido deixa de ser recusado.
        "respostas": {i: r for i, r in respostas.items() if i not in pedidas},
        "metodo": dados.metodo or (item.conteudo.get("metodo") if item else None),
        "consultarAntes": dados.consultarAntes,
        "resumo": dados.resumo,
    }
    if item is not None:
        return _gravar(db, item, dados.versao or 0, conteudo=conteudo)
    if dados.versao is not None:
        _buscar(db, cidade, ciclo)
    item = Implantacao(cidade_ibge=cidade, ciclo=ciclo, versao=1, conteudo=conteudo)
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="A implantação mudou em outra tela. Confira a versão atual."
        ) from None
    return _serializar(db, cidade, ciclo, item)


@router.post("/{ciclo}/enviar", dependencies=EDICAO)
def enviar_as_pastas(
    ciclo: str = Ciclo, db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any]:
    """Manda às Pastas as metas completas que elas ainda não receberam nesta versão."""
    item = _buscar(db, cidade, ciclo)
    situadas = {p["id"]: p for p in _serializar(db, cidade, ciclo, item)["prioridades"]}
    prioridades = []
    for p in item.conteudo["prioridades"]:
        atual = situadas[p["id"]]
        if atual["situacao"] in ("PRONTA", "MUDOU"):
            p = {**p, "enviados": atual["termos"], "enviadaEm": _iso(utc_now()), "resposta": None}
        prioridades.append(p)
    if prioridades == item.conteudo["prioridades"]:
        return _serializar(db, cidade, ciclo, item)
    return _gravar(db, item, item.versao, conteudo={**item.conteudo, "prioridades": prioridades})


@router.post("/{ciclo}/prioridades/{chave}/resposta", dependencies=EDICAO)
def responder_prioridade(
    dados: RespostaIn,
    ciclo: str = Ciclo,
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """A Pasta confirma a meta ou pede ajuste. Sem login, quem fala é definido pela tela usada."""
    item = _buscar(db, cidade, ciclo)
    situadas = {p["id"]: p for p in _serializar(db, cidade, ciclo, item)["prioridades"]}
    atual = situadas.get(chave)
    if atual is None or atual["situacao"] not in ("AGUARDANDO_PASTA", "CONFIRMADA", "AJUSTE"):
        raise HTTPException(status_code=409, detail="Esta meta não está esperando a Pasta.")
    if dados.termos != atual["termos"]:
        raise HTTPException(status_code=409, detail="A meta mudou. Confira os novos termos.")
    if dados.situacao == "AJUSTE" and not dados.texto:
        raise HTTPException(status_code=422, detail="Diga o que precisa mudar.")
    resposta = {"situacao": dados.situacao, "texto": dados.texto or None, "em": _iso(utc_now())}
    prioridades = [
        {**p, "resposta": resposta} if p["id"] == chave else p
        for p in item.conteudo["prioridades"]
    ]
    return _gravar(db, item, item.versao, conteudo={**item.conteudo, "prioridades": prioridades})


@router.post("/{ciclo}/ativar", dependencies=EDICAO)
def ativar(
    ciclo: str = Ciclo, db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any]:
    """Começa o acompanhamento. Basta uma meta confirmada; as outras seguem pendentes, à vista."""
    item = _buscar(db, cidade, ciclo)
    if item.ativada_em:
        return _serializar(db, cidade, ciclo, item)
    if not any(p["situacao"] == "CONFIRMADA" for p in _serializar(db, cidade, ciclo, item)["prioridades"]):
        raise HTTPException(
            status_code=409, detail="Nenhuma Pasta confirmou a meta ainda. Falta pelo menos uma."
        )
    return _gravar(db, item, item.versao, ativada_em=utc_now())
