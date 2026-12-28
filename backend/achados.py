"""O que a equipe descobriu sobre um caso de Arrecadação, e o efeito disso na situação do caso.

O registro só acrescenta: quem mudou de ideia registra de novo, e o histórico guarda tudo. A CP-01
confere cada mudança. Se a causa é verdadeira, quem responde é a pessoa que conferiu.
"""

from __future__ import annotations

import logging
from collections.abc import Iterable, Mapping
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import Field, model_validator
from sqlalchemy.orm import Session

from .acesso import exigir_leitura_metas
from .database import get_db
from .metas import PADRAO_CHAVE, _Contrato, _iso, verificar_codigo_metas
from .models import AchadoArrecadacao, utc_now
from .services.arrecadacao_complementos import ler
from .services.arrecadacao_investigacoes import CAMINHO_CASOS
from .services.clausula_cp01 import mudar_situacao
from .services.visao_prefeita import FUSO_JOINVILLE

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/api/v1/metas/investigacoes",
    tags=["Arrecadação"],
    dependencies=[Depends(exigir_leitura_metas)],
)

# Confirmada a causa, a CP-01 pede estes campos antes de a ação virar plano.
FALTA_PARA_O_PLANO = "As alternativas de ação, com custo, risco, prazo e forma de medir o resultado."
BUSCA_PARA_O_PLANO = {
    "fonte": "Equipe que executa o trabalho na SEFAZ",
    "responsavel_proposto": "SEFAZ",
    "escopo": "Alternativas de ação, sem nome de contribuinte",
    "criterio": "Cada alternativa com custo, risco, ponto de partida, medida, prazo e responsável",
}


class AchadoIn(_Contrato):
    conclusao: Literal["continua", "causa_confirmada", "descartado"]
    texto: str = Field(min_length=1, max_length=2000)
    fonte: str = Field(min_length=1, max_length=500)
    conferidoPor: str | None = Field(default=None, max_length=200)
    mecanismo: str | None = Field(default=None, max_length=1000)
    proximoPasso: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _conclusao_com_prova(self) -> AchadoIn:
        if self.conclusao != "continua" and not self.conferidoPor:
            raise ValueError("Diga o cargo ou a área de quem conferiu.")
        if self.conclusao == "causa_confirmada" and not (self.mecanismo and self.proximoPasso):
            raise ValueError("Explique como a causa reduz a arrecadação e o que fazer agora.")
        return self


def _aplicar_um(
    original: Mapping[str, Any], caso: Mapping[str, Any], achado: AchadoArrecadacao
) -> dict[str, Any]:
    cp01, anterior = original["cp01"], caso["cp01"]
    dia = achado.criado_em.astimezone(FUSO_JOINVILLE).date().isoformat()
    evidencia = cp01["evidencia"]
    mudancas: dict[str, Any]
    if achado.conclusao == "causa_confirmada":
        situacao, evidencia = "causa_confirmada", "E3"
        falta, passo = [FALTA_PARA_O_PLANO], achado.proximo_passo
        mudancas = {
            "encaminhamento": "BUSCAR_DADOS",
            "busca": BUSCA_PARA_O_PLANO,
            "mecanismo": {
                "estado": "VALIDADO_LOCAL",
                "descricao": achado.mecanismo,
                "a_favor": achado.texto,
                "fonte": achado.fonte,
                "validado_por": achado.conferido_por,
            },
        }
    elif achado.conclusao == "descartado":
        situacao, falta = "descartado", []
        passo = "Nenhum. O caso volta se a equipe registrar informação nova."
        mudancas = {"encaminhamento": "SEM_ACAO", "busca": None, "mecanismo": None}
    else:
        reabre = original["situacao"] == "descartado"
        situacao = "em_investigacao" if reabre else original["situacao"]
        falta = original["falta"]
        concluido = caso["situacao"] in ("causa_confirmada", "descartado")
        passo = achado.proximo_passo or (original if concluido else caso)["proximo_passo"]
        mudancas = {
            "encaminhamento": "AJUSTE_ANALITICO" if reabre else cp01["encaminhamento"],
            "busca": cp01.get("busca"),
            "mecanismo": None,
        }
    return mudar_situacao(
        {**caso, "falta": falta, "proximo_passo": passo},
        situacao,
        evidencia,
        achado.texto,
        # O arquivo de textos pode ter sido revisto depois do achado.
        max(dia, anterior["historico"][-1]["data"]),
        **mudancas,
    )


def aplicar_achados(caso: Mapping[str, Any], achados: Iterable[AchadoArrecadacao]) -> dict[str, Any]:
    """O caso do arquivo com o que a equipe registrou, do mais antigo ao mais novo."""
    atual, registrados = dict(caso), []
    for achado in achados:
        try:
            atual = _aplicar_um(caso, atual, achado)
        except ValueError as erro:
            logger.error("Achado %s não muda o caso %s: %s", achado.chave, caso["id"], erro)
        registrados.append(
            {
                "id": achado.chave,
                "conclusao": achado.conclusao,
                "texto": achado.texto,
                "fonte": achado.fonte,
                "conferido_por": achado.conferido_por,
                "mecanismo": achado.mecanismo,
                "registrado_em": _iso(achado.criado_em),
            }
        )
    return {**atual, "achados": registrados[::-1]}


def achados_por_caso(db: Session, cidade_ibge: str) -> dict[str, list[AchadoArrecadacao]]:
    por_caso: dict[str, list[AchadoArrecadacao]] = {}
    ordem = (AchadoArrecadacao.criado_em, AchadoArrecadacao.chave)
    consulta = db.query(AchadoArrecadacao).filter(AchadoArrecadacao.cidade_ibge == cidade_ibge)
    for achado in consulta.order_by(*ordem):
        por_caso.setdefault(achado.caso_id, []).append(achado)
    return por_caso


@router.put("/{caso_id}/achados/{chave}", dependencies=[Depends(verificar_codigo_metas)])
def registrar_achado(
    dados: AchadoIn,
    caso_id: str,
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    """Registra o achado. Reenviar com a mesma chave não duplica nem muda o que já foi gravado."""
    documento = ler(CAMINHO_CASOS)
    caso = next((c for c in documento["casos"] if c["id"] == caso_id), None)
    if caso is None:
        raise HTTPException(status_code=404, detail="Caso não encontrado.")
    if db.get(AchadoArrecadacao, chave) is not None:
        return {"ok": True}
    achado = AchadoArrecadacao(
        chave=chave,
        cidade_ibge=documento["cidade"],
        caso_id=caso_id,
        conclusao=dados.conclusao,
        texto=dados.texto,
        fonte=dados.fonte,
        conferido_por=dados.conferidoPor or None,
        mecanismo=dados.mecanismo or None,
        proximo_passo=dados.proximoPasso or None,
        criado_em=utc_now(),
    )
    try:
        # Os números são calculados só na leitura; aqui basta que o caso tenha algum.
        _aplicar_um(caso, {**caso, "numeros": [{}]}, achado)
    except ValueError as erro:
        raise HTTPException(status_code=422, detail=f"A CP-01 não aceita: {erro}.") from erro
    db.add(achado)
    db.commit()
    return {"ok": True}
