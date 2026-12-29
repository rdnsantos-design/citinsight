"""Metas compartilhadas: leitura com código de acesso e edição com o código da equipe central."""

from __future__ import annotations

import re
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .acesso import (
    TAMANHO_MINIMO_CODIGO,
    codigo_configurado,
    codigo_confere,
    codigos_exigidos,
    exigir_leitura_metas,
)
from .cidade_gestao import cidade_da_gestao
from .database import get_db
from .models import (
    IndicadorOperacionalPasta,
    Okr,
    OkrDetalhe,
    OkrHistorico,
    OkrKeyResult,
    Secretaria,
    utc_now,
)
from .services.dados_desatualizados import aviso_congelado, dado_congelado
from .services.limite_uso import limite_assistente
from .services.proposta_okr import (
    IndicadorCongelado,
    IndicadorDesconhecido,
    PropostaIndisponivel,
    listar_indicadores,
    propor_okr,
)

LIMITE_TITULO = 200
PADRAO_CHAVE = r"^[A-Za-z0-9_-]{1,80}$"

router = APIRouter(
    prefix="/api/v1/metas", tags=["Metas"], dependencies=[Depends(exigir_leitura_metas)]
)


def codigo_metas_configurado() -> str:
    """Código da equipe central."""
    return codigo_configurado("METAS_CODIGO")


def verificar_codigo_metas(
    x_metas_codigo: str | None = Header(default=None, alias="X-Metas-Codigo"),
) -> None:
    if not codigos_exigidos():
        return
    esperado = codigo_metas_configurado()
    if not esperado:
        raise HTTPException(
            status_code=503,
            detail=(
                "Edição de metas desativada: defina METAS_CODIGO no servidor, "
                f"com pelo menos {TAMANHO_MINIMO_CODIGO} caracteres."
            ),
        )
    if not codigo_confere(x_metas_codigo, esperado):
        raise HTTPException(status_code=401, detail="Código da equipe central inválido ou ausente.")


class _Contrato(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CongressLinkIn(_Contrato):
    congressProjetoId: str | None = Field(default=None, max_length=120)
    congressUrl: str | None = Field(default=None, max_length=1000)
    statusSincronizacao: Literal["nao_vinculado", "pendente_envio", "vinculado", "erro"] = (
        "nao_vinculado"
    )
    ultimoSyncEm: str | None = Field(default=None, max_length=40)
    percentualExecucaoCongress: float | None = Field(default=None, ge=0, le=100)

    @field_validator("congressUrl")
    @classmethod
    def _somente_http(cls, valor: str | None) -> str | None:
        if valor and not re.match(r"^https?://", valor, re.IGNORECASE):
            raise ValueError("o link do projeto deve começar com http:// ou https://")
        return valor or None


class KeyResultIn(_Contrato):
    id: str = Field(min_length=1, max_length=80)
    descricao: str = Field(min_length=1, max_length=2000)
    progressoPct: float | None = Field(ge=0, le=100)
    metaTexto: str | None = Field(default=None, max_length=1000)
    baselineTexto: str | None = Field(default=None, max_length=1000)
    valorAlvo: float | None = Field(default=None, allow_inf_nan=False)
    unidadeAlvo: str | None = Field(default=None, max_length=40)
    # Com ponto de partida, alvo e medição, o progresso é calculado; sem eles, é informado à mão.
    valorInicial: float | None = Field(default=None, allow_inf_nan=False)
    valorAtual: float | None = Field(default=None, allow_inf_nan=False)
    medidoEm: date | None = None

    @model_validator(mode="after")
    def _calcular_progresso(self) -> KeyResultIn:
        if None in (self.valorInicial, self.valorAlvo) or self.valorInicial == self.valorAlvo:
            return self
        if self.valorAtual is None:
            # Sem medição não é 0%: o avanço fica vazio até alguém medir.
            self.progressoPct = None
            return self
        avanco = (self.valorAtual - self.valorInicial) / (self.valorAlvo - self.valorInicial)
        self.progressoPct = max(0.0, min(100.0, round(avanco * 100, 1)))
        return self


class FonteIn(_Contrato):
    titulo: str = Field(min_length=1, max_length=300)
    url: str = Field(max_length=1000, pattern=r"^https://")
    situacao: Literal["aguardando_revisao", "revisada"] = "aguardando_revisao"


class AcaoIn(_Contrato):
    """Ação proposta, sem prazo nem responsável: a execução fica no sistema de projetos."""

    acao: str = Field(min_length=1, max_length=2000)
    fontes: list[FonteIn] = Field(default_factory=list, max_length=10)


class OperacionalIn(_Contrato):
    """Indicador do dia a dia escolhido pela Pasta. Valores em texto livre, vazios quando não há."""

    indicadorEstrategicoId: str = Field(min_length=1, max_length=200)
    indicadorEstrategicoNome: str = Field(min_length=1, max_length=600)
    indiceOrigem: str = Field(max_length=300)
    pastaSigla: str = Field(min_length=1, max_length=20)
    nome: str = Field(min_length=1, max_length=600)
    unidade: str = Field(min_length=1, max_length=40)
    periodicidade: Literal["Semanal", "Quinzenal", "Mensal", "Trimestral", "Anual"]
    baseline: str | None = Field(default=None, max_length=300)
    meta: str | None = Field(default=None, max_length=300)
    okrIdVinculado: str | None = Field(default=None, max_length=80)


class PropostaIn(_Contrato):
    pastaSigla: str = Field(min_length=1, max_length=20)
    indicadorId: str = Field(min_length=1, max_length=80)
    cicloReferencia: str = Field(min_length=1, max_length=32)


class MetaIn(_Contrato):
    # Versão lida pelo editor. None cria; um número atualiza só se ninguém editou antes.
    versao: int | None = Field(default=None, ge=1)
    pastaSigla: str = Field(min_length=1, max_length=20)
    objetivo: str = Field(min_length=1, max_length=4000)
    cicloReferencia: str = Field(min_length=1, max_length=32)
    responsavel: str | None = Field(default=None, max_length=160)
    prazo: date | None = None
    status: Literal["PLANEJADO", "EM_ANDAMENTO", "CONCLUIDO"] = "PLANEJADO"
    origem: Literal["ALAVANCA_RANKING", "CONSULTOR_PASTA", "MANUAL", "REFERENCIA_JOINVILLE"] = (
        "MANUAL"
    )
    indiceOrigem: str | None = Field(default=None, max_length=300)
    indicadorOrigem: str | None = Field(default=None, max_length=600)
    indicadorEstrategicoId: str | None = Field(default=None, max_length=200)
    indicadorOperacionalNome: str | None = Field(default=None, max_length=600)
    scoreAlavancagem: float | None = None
    statusFepese: str | None = Field(default=None, max_length=40)
    indicesImpactados: list[str] | None = Field(default=None, max_length=30)
    alertaClpPilar: str | None = Field(default=None, max_length=300)
    congressLink: CongressLinkIn | None = None
    krs: list[KeyResultIn] = Field(max_length=20)
    planoAcao: list[AcaoIn] | None = Field(default=None, max_length=20)


# Campos que têm coluna própria em `okrs`; os demais ficam em `okr_detalhes.conteudo`.
_CAMPOS_EM_OKRS = {"versao", "pastaSigla", "cicloReferencia", "status"}


def _titulo(texto: str) -> str:
    return texto if len(texto) <= LIMITE_TITULO else texto[: LIMITE_TITULO - 1] + "…"


def _iso(valor: Any) -> str | None:
    return valor.isoformat() if valor else None


def _krs_das_colunas(okr: Okr) -> list[dict[str, Any]]:
    """KRs de uma meta criada fora desta rota. Sem alvo ou valor atual, o progresso fica nulo."""
    itens = []
    for kr in sorted(okr.key_results, key=lambda item: item.id):
        progresso = None
        if kr.meta_valor and kr.meta_valor > 0 and kr.valor_atual is not None:
            progresso = max(0.0, min(100.0, round(kr.valor_atual / kr.meta_valor * 100, 1)))
        itens.append(
            {
                "id": f"kr-{kr.id}",
                "descricao": kr.titulo,
                "progressoPct": progresso,
                "metaTexto": None,
                "baselineTexto": None,
            }
        )
    return itens


def serializar_meta(okr: Okr) -> dict[str, Any]:
    base = {
        "pastaSigla": okr.secretaria.sigla,
        "pastaNome": okr.secretaria.nome,
        "pastaTipo": okr.secretaria.tipo,
        "cicloReferencia": okr.ciclo_referencia,
        "status": okr.status,
        "criadoEm": _iso(okr.created_at),
        "atualizadoEm": _iso(okr.updated_at),
    }
    if okr.detalhe is None:
        return {
            **base,
            "id": f"okr-{okr.id}",
            "versao": None,
            "objetivo": okr.descricao or okr.titulo,
            "origem": "MANUAL",
            "krs": _krs_das_colunas(okr),
        }
    return {
        **okr.detalhe.conteudo,
        **base,
        "id": okr.detalhe.chave,
        "versao": okr.detalhe.versao,
    }


def _serializar_operacional(item: IndicadorOperacionalPasta) -> dict[str, Any]:
    return {**item.conteudo, "id": item.chave, "criadoEm": _iso(item.criado_em)}


def _buscar_pasta(db: Session, sigla: str) -> Secretaria:
    pasta = (
        db.query(Secretaria)
        .filter(Secretaria.sigla == sigla.upper(), Secretaria.ativa.is_(True))
        .first()
    )
    if pasta is None:
        raise HTTPException(status_code=422, detail=f"Pasta não encontrada: {sigla}.")
    return pasta


def _conflito(mensagem: str) -> HTTPException:
    return HTTPException(status_code=409, detail=mensagem)


def exigir_dado_atual(*chaves: str | None) -> None:
    """Recusa a ação que parte de um dado desatualizado. Ler e excluir seguem livres."""
    if item := dado_congelado(*chaves):
        raise _conflito(aviso_congelado(item))


def _buscar_detalhe(db: Session, cidade: str, chave: str) -> OkrDetalhe | None:
    return (
        db.query(OkrDetalhe)
        .join(OkrDetalhe.okr)
        .filter(Okr.cidade_ibge == cidade, OkrDetalhe.chave == chave)
        .first()
    )


def buscar_da_cidade(db: Session, modelo: type[Any], cidade: str, chave: str) -> Any | None:
    """Registro pela chave, só se for desta cidade."""
    return db.query(modelo).filter(modelo.chave == chave, modelo.cidade_ibge == cidade).first()


def _avancar_versao(db: Session, detalhe: OkrDetalhe, versao: int | None) -> None:
    """Troca a versão numa única instrução, para que duas gravações simultâneas não se sobreponham."""
    resultado = db.execute(
        update(OkrDetalhe)
        .where(OkrDetalhe.okr_id == detalhe.okr_id, OkrDetalhe.versao == versao)
        .values(versao=OkrDetalhe.versao + 1)
        .execution_options(synchronize_session=False)
    )
    if resultado.rowcount != 1:
        db.rollback()
        raise _conflito("Outra pessoa alterou esta meta. Abra a edição de novo para ver a versão atual.")
    db.refresh(detalhe)


def _registrar_evolucao(okr: Okr) -> None:
    """Guarda um ponto do histórico quando o status ou alguma medição mudou."""
    krs = [
        {campo: kr.get(campo) for campo in ("id", "descricao", "progressoPct", "valorAtual", "unidadeAlvo", "medidoEm")}
        for kr in okr.detalhe.conteudo["krs"]
    ]

    def _medidas(itens: list[dict[str, Any]]) -> list[tuple[Any, ...]]:
        return [(k["id"], k["progressoPct"], k["valorAtual"], k["medidoEm"]) for k in itens]

    ultimo = okr.historico[-1] if okr.historico else None
    if ultimo and ultimo.status == okr.status and _medidas(ultimo.krs) == _medidas(krs):
        return
    okr.historico.append(OkrHistorico(status=okr.status, krs=krs))


@router.get("")
def listar_metas(
    db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any]:
    """Lista todas as metas e os indicadores operacionais escolhidos pelas Pastas."""
    okrs = db.query(Okr).filter(Okr.cidade_ibge == cidade).order_by(Okr.id.desc()).all()
    return {
        "edicao_disponivel": not codigos_exigidos() or bool(codigo_metas_configurado()),
        "edicao_livre": not codigos_exigidos(),
        "metas": [serializar_meta(okr) for okr in okrs],
        "operacionais": [
            _serializar_operacional(item)
            for item in db.query(IndicadorOperacionalPasta)
            .filter(IndicadorOperacionalPasta.cidade_ibge == cidade)
            .order_by(IndicadorOperacionalPasta.criado_em.desc())
        ],
    }


@router.get("/acesso", dependencies=[Depends(verificar_codigo_metas)])
def conferir_acesso() -> dict[str, bool]:
    """Confere o código da equipe central sem gravar nada."""
    return {"ok": True}


@router.get("/indicadores/{sigla}")
def listar_indicadores_da_pasta(sigla: str = Path(max_length=20)) -> list[dict[str, Any]]:
    """Indicadores com valor e fonte a partir dos quais a IA pode propor um OKR."""
    return list(listar_indicadores(sigla.upper()))


@router.post("/proposta", dependencies=[Depends(verificar_codigo_metas)])
def propor_meta(dados: PropostaIn) -> dict[str, Any]:
    """Rascunho de OKR e plano de ação feito pela IA. Não grava nada."""
    if not limite_assistente.permitir("proposta-okr"):
        raise HTTPException(status_code=429, detail="Limite de uso da IA atingido. Tente mais tarde.")
    try:
        return propor_okr(dados.pastaSigla.upper(), dados.indicadorId, dados.cicloReferencia)
    except IndicadorDesconhecido as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except IndicadorCongelado as exc:
        raise _conflito(str(exc)) from exc
    except PropostaIndisponivel as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.put("/operacionais/{chave}", dependencies=[Depends(verificar_codigo_metas)])
def salvar_operacional(
    dados: OperacionalIn,
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Grava um indicador operacional. Repetir o envio atualiza o mesmo registro."""
    exigir_dado_atual(dados.indicadorEstrategicoId)
    pasta = _buscar_pasta(db, dados.pastaSigla)
    item = buscar_da_cidade(db, IndicadorOperacionalPasta, cidade, chave)
    if item is None:
        item = IndicadorOperacionalPasta(chave=chave, cidade_ibge=cidade)
        db.add(item)
    item.pasta_sigla = pasta.sigla
    item.conteudo = {**dados.model_dump(mode="json"), "pastaSigla": pasta.sigla}
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise _conflito("Este indicador já está gravado.") from None
    db.refresh(item)
    return _serializar_operacional(item)


@router.delete("/operacionais/{chave}", dependencies=[Depends(verificar_codigo_metas)])
def excluir_operacional(
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, bool]:
    """Exclui um indicador operacional. Se outra pessoa já excluiu, também dá certo."""
    item = buscar_da_cidade(db, IndicadorOperacionalPasta, cidade, chave)
    if item is not None:
        db.delete(item)
        db.commit()
    return {"ok": True}


@router.get("/{chave}/historico")
def listar_evolucao(
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> list[dict[str, Any]]:
    """Evolução da meta, da medição mais antiga para a mais recente."""
    detalhe = _buscar_detalhe(db, cidade, chave)
    if detalhe is None:
        raise HTTPException(status_code=404, detail="Esta meta foi excluída.")
    return [
        {"registradoEm": _iso(item.registrado_em), "status": item.status, "krs": item.krs}
        for item in detalhe.okr.historico
    ]


@router.put("/{chave}", dependencies=[Depends(verificar_codigo_metas)])
def salvar_meta(
    dados: MetaIn,
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Cria (sem `versao`) ou atualiza (com a `versao` lida) uma meta."""
    pasta = _buscar_pasta(db, dados.pastaSigla)
    detalhe = _buscar_detalhe(db, cidade, chave)
    exigir_dado_atual(
        dados.indicadorEstrategicoId,
        detalhe.conteudo.get("indicadorEstrategicoId") if detalhe else None,
    )
    if dados.versao is None:
        if detalhe is not None:
            raise _conflito("Esta meta já está gravada.")
        okr = Okr(cidade_ibge=cidade)
        db.add(okr)
        detalhe = OkrDetalhe(chave=chave, versao=1)
        okr.detalhe = detalhe
    else:
        if detalhe is None:
            raise HTTPException(status_code=404, detail="Esta meta foi excluída.")
        _avancar_versao(db, detalhe, dados.versao)
        okr = detalhe.okr

    okr.secretaria = pasta
    okr.titulo = _titulo(dados.objetivo)
    okr.descricao = dados.objetivo
    okr.ciclo_referencia = dados.cicloReferencia
    okr.status = dados.status
    okr.updated_at = utc_now()
    okr.key_results = [OkrKeyResult(titulo=_titulo(kr.descricao)) for kr in dados.krs]
    # Campo não enviado continua ausente na leitura; nulo explícito continua nulo.
    detalhe.conteudo = {
        "origem": dados.origem,
        **dados.model_dump(mode="json", exclude=_CAMPOS_EM_OKRS, exclude_unset=True),
    }
    for kr, lido in zip(detalhe.conteudo["krs"], dados.krs, strict=True):
        kr["progressoPct"] = lido.progressoPct
    _registrar_evolucao(okr)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise _conflito("Esta meta já está gravada.") from None
    db.refresh(okr)
    return serializar_meta(okr)


@router.delete("/{chave}", dependencies=[Depends(verificar_codigo_metas)])
def excluir_meta(
    chave: str = Path(pattern=PADRAO_CHAVE),
    versao: int = Query(ge=1),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, bool]:
    """Exclui uma meta, desde que ninguém a tenha alterado depois da leitura."""
    detalhe = _buscar_detalhe(db, cidade, chave)
    if detalhe is None:
        raise HTTPException(status_code=404, detail="Esta meta já foi excluída.")
    _avancar_versao(db, detalhe, versao)
    db.delete(detalhe.okr)
    db.commit()
    return {"ok": True}
