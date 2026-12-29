"""Cobranças da prefeita às Pastas: ela cobra, a Pasta responde, ela encerra."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import Field
from sqlalchemy.orm import Session, selectinload

from .acesso import exigir_leitura_metas
from .cidade_gestao import cidade_da_gestao
from .database import get_db
from .metas import (
    PADRAO_CHAVE,
    _buscar_detalhe,
    _buscar_pasta,
    _Contrato,
    _iso,
    buscar_da_cidade,
    exigir_dado_atual,
    verificar_codigo_metas,
)
from .models import Cobranca, CobrancaMensagem, utc_now
from .services.visao_prefeita import FUSO_JOINVILLE

router = APIRouter(
    prefix="/api/v1/metas/cobrancas",
    tags=["Cobranças"],
    dependencies=[Depends(exigir_leitura_metas)],
)
EDICAO = [Depends(verificar_codigo_metas)]
Chave = Path(pattern=PADRAO_CHAVE)


class MensagemIn(_Contrato):
    # Gerada pela tela: reenviar depois de uma queda de conexão não duplica a mensagem.
    id: str = Field(pattern=PADRAO_CHAVE)
    # Sem login por pessoa, quem fala é definido pela tela usada, e não conferido aqui.
    autor: Literal["PREFEITA", "PASTA"]
    texto: str = Field(min_length=1, max_length=2000)
    responderAte: date | None = None


class CobrancaIn(_Contrato):
    pastaSigla: str = Field(min_length=1, max_length=20)
    assunto: str = Field(min_length=1, max_length=300)
    metaId: str | None = Field(default=None, pattern=PADRAO_CHAVE)
    responderAte: date | None = None
    texto: str = Field(min_length=1, max_length=2000)


def _serializar(cobranca: Cobranca) -> dict[str, Any]:
    if cobranca.encerrada_em:
        situacao = "ENCERRADA"
    elif cobranca.mensagens[-1].autor == "PASTA":
        situacao = "RESPONDIDA"
    else:
        situacao = "AGUARDANDO_PASTA"
    hoje = datetime.now(FUSO_JOINVILLE).date().isoformat()
    return {
        "id": cobranca.chave,
        "pastaSigla": cobranca.pasta_sigla,
        "assunto": cobranca.assunto,
        "metaId": cobranca.meta_chave,
        "responderAte": cobranca.responder_ate,
        "situacao": situacao,
        "atrasada": situacao == "AGUARDANDO_PASTA"
        and bool(cobranca.responder_ate)
        and cobranca.responder_ate < hoje,
        "criadaEm": _iso(cobranca.criada_em),
        "encerradaEm": _iso(cobranca.encerrada_em),
        "mensagens": [
            {"id": m.chave, "autor": m.autor, "texto": m.texto, "criadaEm": _iso(m.criada_em)}
            for m in cobranca.mensagens
        ],
    }


def _buscar(db: Session, cidade: str, chave: str) -> Cobranca:
    cobranca = buscar_da_cidade(db, Cobranca, cidade, chave)
    if cobranca is None:
        raise HTTPException(status_code=404, detail="Esta cobrança foi excluída.")
    return cobranca


@router.get("")
def listar_cobrancas(
    db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> list[dict[str, Any]]:
    """Todas as cobranças, da mais recente para a mais antiga."""
    itens = (
        db.query(Cobranca)
        .filter(Cobranca.cidade_ibge == cidade)
        .options(selectinload(Cobranca.mensagens))
        .order_by(Cobranca.criada_em.desc())
        .all()
    )
    return [_serializar(item) for item in itens]


@router.put("/{chave}", dependencies=EDICAO)
def criar_cobranca(
    dados: CobrancaIn,
    chave: str = Chave,
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Registra a cobrança. Repetir o envio devolve a que já foi gravada."""
    pasta = _buscar_pasta(db, dados.pastaSigla)
    cobranca = buscar_da_cidade(db, Cobranca, cidade, chave)
    if cobranca is None:
        meta = _buscar_detalhe(db, cidade, dados.metaId) if dados.metaId else None
        exigir_dado_atual(meta.conteudo.get("indicadorEstrategicoId") if meta else None)
        cobranca = Cobranca(
            chave=chave,
            cidade_ibge=cidade,
            pasta_sigla=pasta.sigla,
            assunto=dados.assunto,
            meta_chave=dados.metaId,
            responder_ate=_iso(dados.responderAte),
            mensagens=[CobrancaMensagem(chave=chave, autor="PREFEITA", texto=dados.texto)],
        )
        db.add(cobranca)
        db.commit()
    return _serializar(cobranca)


@router.post("/{chave}/mensagens", dependencies=EDICAO)
def enviar_mensagem(
    dados: MensagemIn,
    chave: str = Chave,
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Resposta da Pasta ou nova fala da prefeita, que reabre a cobrança encerrada."""
    cobranca = _buscar(db, cidade, chave)
    if any(m.chave == dados.id for m in cobranca.mensagens):
        return _serializar(cobranca)
    if dados.autor == "PASTA" and cobranca.encerrada_em:
        raise HTTPException(status_code=409, detail="A prefeita já encerrou esta cobrança.")
    if dados.autor == "PREFEITA":
        cobranca.encerrada_em = None
        # O prazo antigo valia para a pergunta anterior.
        cobranca.responder_ate = _iso(dados.responderAte)
    cobranca.mensagens.append(
        CobrancaMensagem(chave=dados.id, autor=dados.autor, texto=dados.texto)
    )
    db.commit()
    return _serializar(cobranca)


@router.post("/{chave}/encerrar", dependencies=EDICAO)
def encerrar_cobranca(
    chave: str = Chave, db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any]:
    cobranca = _buscar(db, cidade, chave)
    cobranca.encerrada_em = cobranca.encerrada_em or utc_now()
    db.commit()
    return _serializar(cobranca)


@router.delete("/{chave}", dependencies=EDICAO)
def excluir_cobranca(
    chave: str = Chave, db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, bool]:
    """Exclui a cobrança e a conversa. Se já foi excluída, também dá certo."""
    cobranca = buscar_da_cidade(db, Cobranca, cidade, chave)
    if cobranca is not None:
        db.delete(cobranca)
        db.commit()
    return {"ok": True}
