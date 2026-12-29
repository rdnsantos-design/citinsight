"""Acompanhamento automático: a IA cobra pelas regras da implantação, confere as respostas e resume.

`rodar` é idempotente: cada mensagem tem uma chave fixa, então repetir a chamada não cobra duas vezes.
É chamado uma vez por dia pelo agendamento (.github/workflows/acompanhamento.yml) e ao abrir as telas.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
import hashlib
import logging
from threading import Lock
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .acesso import exigir_leitura_metas
from .cidade_gestao import CIDADES_COM_GESTAO, cidade_da_gestao
from .database import get_db
from .implantacao import _situar, listar_candidatas
from .metas import (
    PADRAO_CHAVE,
    _buscar_detalhe,
    _Contrato,
    _iso,
    buscar_da_cidade,
    exigir_dado_atual,
    verificar_codigo_metas,
)
from .models import (
    Cobranca,
    CobrancaIA,
    CobrancaMensagem,
    Implantacao,
    ResumoPrefeita,
)
from .services import regras_cobranca as regras
from .services.conferencia_ia import conferir, conferir_por_regra
from .services.dados_desatualizados import dado_congelado
from .services.limite_uso import limite_assistente
from .services.visao_prefeita import FUSO_JOINVILLE

logger = logging.getLogger(__name__)

PREFIXO = "/api/v1/metas/acompanhamento"
router = APIRouter(prefix=PREFIXO, tags=["Acompanhamento"])
LEITURA = [Depends(exigir_leitura_metas)]
EDICAO = [Depends(verificar_codigo_metas)]

HORA_DO_RESUMO = 8
# Depois destas falhas da IA, a resposta é conferida pela regra simples, para não ficar parada.
TENTATIVAS_IA = 3
VEZ = {"PRIMEIRA": 1, "SEGUNDA": 2, "TERCEIRA": 3}
SUFIXO = {"PRIMEIRA": "", "SEGUNDA": "-2", "TERCEIRA": "-3", "COMPLEMENTO": "-c", "FECHAMENTO": "-f"}

_trava = Lock()


def _agora() -> datetime:
    return datetime.now(FUSO_JOINVILLE)


def _dia_local(momento: datetime) -> date:
    if momento.tzinfo is None:  # O SQLite devolve a data sem o fuso; ela foi gravada em UTC.
        momento = momento.replace(tzinfo=timezone.utc)
    return momento.astimezone(FUSO_JOINVILLE).date()


def _implantacao_ativa(db: Session, cidade: str, hoje: date) -> Implantacao | None:
    """A do ano corrente ou, na virada, a última ativada; sem ela, a do próximo ano."""
    ativas = (
        db.query(Implantacao)
        .filter(Implantacao.cidade_ibge == cidade, Implantacao.ativada_em.isnot(None))
        .order_by(Implantacao.ciclo.desc())
        .all()
    )
    return next((i for i in ativas if int(i.ciclo) <= hoje.year), ativas[-1] if ativas else None)


def _inicio(item: Implantacao) -> date:
    return max(_dia_local(item.ativada_em), date(int(item.ciclo), 1, 1))


class _Rodada:
    """Uma passada pelas prioridades, com o que todas as regras precisam saber."""

    def __init__(self, db: Session, item: Implantacao, agora: datetime) -> None:
        self.db = db
        self.item = item
        self.cidade = item.cidade_ibge
        self.agora = agora
        self.hoje = agora.date()
        self.inicio = _inicio(item)
        self.candidatas = listar_candidatas(item.ciclo)
        self.consultar = set(item.conteudo["consultarAntes"])

    def ler(self, prioridade: dict[str, Any]) -> dict[str, Any]:
        """Prioridade com a meta de hoje e a situação calculada."""
        detalhe = (
            _buscar_detalhe(self.db, self.cidade, prioridade["metaId"])
            if prioridade["metaId"]
            else None
        )
        situada = _situar(prioridade, detalhe)
        tema = self.candidatas.get(prioridade["id"], {})
        conteudo = detalhe.conteudo if detalhe else None
        return {
            "id": prioridade["id"],
            "nome": tema.get("nome") or (conteudo or {}).get("objetivo") or prioridade["id"],
            "pastaSigla": detalhe.okr.secretaria.sigla if detalhe else tema.get("pastaSigla"),
            "metaId": situada["metaId"],
            "medicao": prioridade["medicao"],
            "detalhe": detalhe,
            "leitura": regras.ler_meta(situada, conteudo, self.inicio, self.hoje),
            "situada": situada,
        }

    def meses(self, lida: dict[str, Any]) -> list[dict[str, str]]:
        """As medições do ano, mês a mês, para o placar da prefeita."""
        detalhe = lida["detalhe"]
        historico = [h.krs for h in sorted(detalhe.okr.historico, key=lambda h: h.id)] if detalhe else []
        return regras.meses_medidos(
            lida["situada"], detalhe.conteudo if detalhe else None, historico, self.inicio, self.hoje
        )


def _mudar(registro: CobrancaIA, acao: str | None, agora: datetime, **valores: Any) -> None:
    """Troca o conteúdo inteiro, porque o banco não percebe mudança dentro do JSON."""
    conteudo = {**registro.conteudo, **valores}
    if acao:
        conteudo["feitos"] = [*conteudo["feitos"], {"acao": acao, "em": agora.isoformat()}]
    registro.conteudo = conteudo


def _enviar(
    db: Session, registro: CobrancaIA, envio: str, texto: str, dias: int, agora: datetime
) -> None:
    """Grava a mensagem da IA em nome da prefeita. A chave fixa impede cobrar duas vezes."""
    c = registro.conteudo
    cobranca = db.get(Cobranca, registro.chave)
    if cobranca is None:
        cobranca = Cobranca(
            chave=registro.chave,
            cidade_ibge=registro.cidade_ibge,
            pasta_sigla=c["pastaSigla"],
            assunto=c["assunto"],
            meta_chave=c["metaId"],
            criada_em=agora.astimezone(timezone.utc),
        )
        db.add(cobranca)
    cobranca.responder_ate = regras.somar_dias_uteis(agora.date(), dias).isoformat()
    cobranca.mensagens.append(
        CobrancaMensagem(
            chave=registro.chave + SUFIXO[envio],
            autor="IA",
            texto=texto,
            criada_em=agora.astimezone(timezone.utc),
        )
    )
    _mudar(registro, envio, agora, pendente=None)


def _enviar_ou_esperar(
    rodada: _Rodada, registro: CobrancaIA, envio: str, texto: str, dias: int, material: str
) -> None:
    """Nos casos que a prefeita marcou, a mensagem fica pronta e espera o sim dela."""
    c = registro.conteudo
    casos = regras.casos_sensiveis(material, c["pastaSigla"])
    if c["analises"]:
        casos |= set(c["analises"][-1]["casos"])
    if envio in ("PRIMEIRA", "TERCEIRA"):
        casos.add(f"{envio}_COBRANCA")
    casos &= rodada.consultar
    if casos:
        pendente = {"envio": envio, "texto": texto, "dias": dias, "casos": sorted(casos)}
        _mudar(registro, "ESPERA", rodada.agora, pendente=pendente)
    else:
        _enviar(rodada.db, registro, envio, texto, dias, rodada.agora)


def _enviou(registro: CobrancaIA, envio: str) -> bool:
    return any(f["acao"] == envio for f in registro.conteudo["feitos"])


def _situar_cobranca(
    registro: CobrancaIA, cobranca: Cobranca | None, hoje: date
) -> tuple[str, str | None]:
    """Com quem está a cobrança e, quando está com a prefeita, por quê."""
    c = registro.conteudo
    if cobranca is not None and cobranca.encerrada_em:
        return "ENCERRADA", None
    if dado_congelado(registro.prioridade_id):
        return "CONGELADA", None
    if c["pendente"]:
        return "PREFEITA", "AUTORIZAR"
    if cobranca is None:
        return "ENCERRADA", None
    if c["colegiadoEm"]:
        return "COLEGIADO", None
    ultima = cobranca.mensagens[-1]
    if ultima.autor == "PASTA":
        analise = _analise_de(c, ultima.chave)
        if analise is None:
            return "CONFERINDO", None
        if analise["completa"]:
            return "PREFEITA", "RESPONDEU"
        falou = any(m.autor == "PREFEITA" for m in cobranca.mensagens)
        if falou or _enviou(registro, "COMPLEMENTO") or "COMPLEMENTO" in c["dispensados"]:
            return "PREFEITA", "INCOMPLETA"
        return "PASTA", None
    atrasada = bool(cobranca.responder_ate) and cobranca.responder_ate < hoje.isoformat()
    if ultima.autor == "PREFEITA" and c.get("medidaApos") == ultima.chave:
        return "PREFEITA", "MEDIU"
    if ultima.autor == "PREFEITA" and atrasada:
        # A IA não cobra mais neste assunto: sem isto, o prazo da prefeita passaria em silêncio.
        return "PREFEITA", "SEM_RESPOSTA"
    if ultima.autor == "IA" and atrasada:
        if ultima.chave.endswith(SUFIXO["COMPLEMENTO"]):
            return "PREFEITA", "INCOMPLETA"
        if _enviou(registro, "TERCEIRA") or {"SEGUNDA", "TERCEIRA"} & set(c["dispensados"]):
            return "PREFEITA", "SEM_RESPOSTA"
    return "PASTA", None


def _analise_de(conteudo: dict[str, Any], mensagem: str) -> dict[str, Any] | None:
    return next((a for a in conteudo["analises"] if a["mensagemId"] == mensagem), None)


def _material_da_conferencia(
    db: Session, prioridade: dict[str, Any], cobranca: Cobranca
) -> dict[str, Any]:
    leitura = prioridade["leitura"]
    detalhe = prioridade["detalhe"]
    medicoes: dict[str, float] = {}
    for ponto in detalhe.okr.historico if detalhe else []:
        for kr in ponto.krs:
            if kr["descricao"] == leitura["resultado"] and kr["medidoEm"] and kr["valorAtual"] is not None:
                medicoes[kr["medidoEm"]] = kr["valorAtual"]
    ultima = cobranca.mensagens[-1]
    outras = (
        db.query(CobrancaMensagem)
        .join(Cobranca, Cobranca.chave == CobrancaMensagem.cobranca_chave)
        .filter(Cobranca.cidade_ibge == cobranca.cidade_ibge)
        .filter(Cobranca.meta_chave == cobranca.meta_chave, CobrancaMensagem.autor == "PASTA")
        .filter(CobrancaMensagem.id < ultima.id)
        .order_by(CobrancaMensagem.id)
        .all()
    ) if cobranca.meta_chave else []
    medido, partida, alvo = (leitura[k] for k in ("medido", "partida", "alvo"))
    return {
        "meta": {
            "tema": prioridade["nome"],
            "resultado": leitura["resultado"],
            "unidade": leitura["unidade"],
            "partida": partida,
            "alvo": alvo,
            "prazo_combinado": leitura["prazo"],
            "forma_de_medir_combinada": prioridade["medicao"],
        },
        "registro": {
            "ultima_medicao": medido,
            "data_da_ultima_medicao": leitura["medidoEm"],
            "mudou_desde_a_partida": None if medido is None else round(abs(medido - partida), 2),
            "falta_para_o_alvo": None if medido is None else round(abs(alvo - medido), 2),
            "caminho_andado_pct": leitura["andouPct"],
            "prazo_passado_pct": leitura["esperadoPct"],
            "medicoes": [{"data": d, "valor": v} for d, v in sorted(medicoes.items())],
        },
        "respostas_anteriores": [
            {"data": _dia_local(m.criada_em).isoformat(), "texto": m.texto} for m in outras[-6:]
        ],
        "conversa": [
            {
                "quem": "Pasta" if m.autor == "PASTA" else "prefeita",
                "data": _dia_local(m.criada_em).isoformat(),
                "texto": m.texto,
            }
            for m in cobranca.mensagens[-6:]
        ],
        "ultima_resposta": ultima.texto,
    }


def _conferir_resposta(
    rodada: _Rodada, registro: CobrancaIA, cobranca: Cobranca, prioridade: dict[str, Any]
) -> None:
    c = registro.conteudo
    ultima = cobranca.mensagens[-1]
    if c["tipo"] == "MEDICAO":
        # A resposta só fecha com o número gravado na meta: não há o que interpretar.
        mes = regras.nome_do_mes(c["periodo"])
        analise = conferir_por_regra(ultima.texto) | {
            "completa": False,
            "faltou": [f"registrar na meta o valor e a data da medição de {mes}"],
        }
    else:
        # Um único visitante: a conferência não pode gastar toda a cota da chave.
        analise = None
        if limite_assistente.permitir("acompanhamento"):
            material = _material_da_conferencia(rodada.db, prioridade, cobranca)
            analise = conferir(material, ultima.texto)
        if analise is None:
            tentativas = c["tentativas"] + 1
            if tentativas < TENTATIVAS_IA:
                _mudar(registro, None, rodada.agora, tentativas=tentativas)
                return
            analise = conferir_por_regra(ultima.texto)
    analise = {**analise, "mensagemId": ultima.chave, "em": rodada.agora.isoformat()}
    _mudar(
        registro, "CONFERIU", rodada.agora, analises=[*c["analises"], analise], tentativas=0
    )


def _avancar(rodada: _Rodada, registro: CobrancaIA, prioridade: dict[str, Any]) -> None:
    """Próximo passo de uma cobrança já aberta. Depois que a prefeita fala, a IA só confere."""
    db, agora, hoje = rodada.db, rodada.agora, rodada.hoje
    c = registro.conteudo
    cobranca = db.get(Cobranca, registro.chave)
    if cobranca is not None and cobranca.encerrada_em:
        return
    falas = cobranca.mensagens if cobranca else []
    prefeita_falou = any(m.autor == "PREFEITA" for m in falas)
    leitura = prioridade["leitura"]

    medida = c["tipo"] == "MEDICAO" and (leitura["ultimaMedicao"] or "")[:7] >= c["periodo"]
    if medida and not prefeita_falou and (cobranca or c["pendente"]):
        if cobranca:
            dia = regras.data_br(leitura["ultimaMedicao"])
            texto = f"A medição chegou e está registrada na meta, com data de {dia}. Cobrança encerrada."
            cobranca.mensagens.append(
                CobrancaMensagem(
                    chave=registro.chave + SUFIXO["FECHAMENTO"],
                    autor="IA",
                    texto=texto,
                    criada_em=agora.astimezone(timezone.utc),
                )
            )
            cobranca.encerrada_em = agora.astimezone(timezone.utc)
        _mudar(registro, "FECHAMENTO", agora, pendente=None)
        return
    if cobranca is None or c["pendente"]:
        return

    ultima = falas[-1]
    if medida and ultima.autor == "PREFEITA" and c.get("medidaApos") != ultima.chave:
        # Quem encerra é a prefeita, mas ela precisa saber que o número chegou.
        _mudar(registro, None, agora, medidaApos=ultima.chave)
        return
    if ultima.autor == "PASTA" and _analise_de(c, ultima.chave) is None:
        _conferir_resposta(rodada, registro, cobranca, prioridade)
        c = registro.conteudo
    if prefeita_falou or c["colegiadoEm"] or not regras.dia_util(hoje):
        return
    if leitura["situacao"] == "SEM_CONFIRMACAO":
        # Alvo, prazo ou medida mudou: a cobrança antiga pode não valer mais.
        return

    envio = texto = None
    dias = regras.DIAS_PARA_RESPONDER[c["tipo"]]
    if ultima.autor == "PASTA":
        analise = _analise_de(c, ultima.chave)
        if analise and not analise["completa"] and not _enviou(registro, "COMPLEMENTO"):
            envio, dias = "COMPLEMENTO", regras.DIAS_COMPLEMENTO
            texto = regras.pedir_complemento(analise["faltou"])
    elif cobranca.responder_ate and cobranca.responder_ate < hoje.isoformat():
        if not _enviou(registro, "COMPLEMENTO") and not _enviou(registro, "TERCEIRA"):
            envio = "TERCEIRA" if _enviou(registro, "SEGUNDA") else "SEGUNDA"
            enviada = _dia_local(ultima.criada_em).isoformat()
            texto = regras.repetir(VEZ[envio], enviada, cobranca.responder_ate, c["pergunta"])
    if envio and envio not in c["dispensados"]:
        ditas = [m.texto for m in falas if m.autor == "PASTA"]
        _enviar_ou_esperar(rodada, registro, envio, texto, dias, " ".join([c["pergunta"], *ditas]))


def _abrir(rodada: _Rodada, prioridade: dict[str, Any], abertas: set[str]) -> CobrancaIA | None:
    """Primeira cobrança de um assunto, quando a regra pede e ele ainda não está em aberto."""
    motivo = regras.motivo_de_cobranca(prioridade["leitura"])
    if motivo is None or motivo[0] in abertas or not regras.dia_util(rodada.hoje):
        return None
    tipo, periodo = motivo
    ciclo, nome = rodada.item.ciclo, prioridade["nome"]
    marca = hashlib.sha1(f"{ciclo}/{prioridade['id']}/{prioridade['metaId']}".encode()).hexdigest()
    chave = f"ia-{tipo.lower()}-{periodo}-{marca[:12]}"
    if rodada.db.get(CobrancaIA, chave) is not None:
        return None
    texto = regras.pergunta(tipo, periodo, nome, prioridade["medicao"], prioridade["leitura"])
    registro = CobrancaIA(
        chave=chave,
        cidade_ibge=rodada.cidade,
        ciclo=ciclo,
        prioridade_id=prioridade["id"],
        conteudo={
            "tipo": tipo,
            "periodo": periodo,
            "pastaSigla": prioridade["pastaSigla"],
            "nome": nome,
            "assunto": regras.assunto(tipo, periodo, nome),
            "metaId": prioridade["metaId"],
            "pergunta": texto,
            "pendente": None,
            "dispensados": [],
            "analises": [],
            "tentativas": 0,
            "colegiadoEm": None,
            "feitos": [],
        },
    )
    rodada.db.add(registro)
    objetivo = prioridade["detalhe"].conteudo["objetivo"]
    dias = regras.DIAS_PARA_RESPONDER[tipo]
    _enviar_ou_esperar(rodada, registro, "PRIMEIRA", texto, dias, f"{texto} {objetivo}")
    return registro


def _registros(db: Session, item: Implantacao) -> list[CobrancaIA]:
    return (
        db.query(CobrancaIA)
        .filter(CobrancaIA.cidade_ibge == item.cidade_ibge, CobrancaIA.ciclo == item.ciclo)
        .order_by(CobrancaIA.chave)
        .all()
    )


def _data_do_resumo(quando: str, agora: datetime) -> date | None:
    """Data do último resumo devido até agora."""
    hoje = agora.date()
    if agora.hour < HORA_DO_RESUMO:
        hoje -= timedelta(days=1)
    if quando == "SEGUNDA":
        return hoje - timedelta(days=hoje.weekday())
    while not regras.dia_util(hoje):
        hoje -= timedelta(days=1)
    return hoje


def _proximo_resumo(rodada: _Rodada) -> date:
    quando = rodada.item.conteudo["resumo"]
    dia = _data_do_resumo(quando, rodada.agora) + timedelta(days=1)
    while dia < rodada.inicio or (
        dia.weekday() != 0 if quando == "SEGUNDA" else not regras.dia_util(dia)
    ):
        dia += timedelta(days=1)
    return dia


def _gerar_resumo(rodada: _Rodada) -> bool:
    db, cidade, ciclo = rodada.db, rodada.cidade, rodada.item.ciclo
    dia = _data_do_resumo(rodada.item.conteudo["resumo"], rodada.agora)
    if dia < rodada.inicio or db.get(ResumoPrefeita, (cidade, ciclo, dia.isoformat())):
        return False
    anterior = _ultimo_resumo(db, rodada.item)
    desde = anterior.conteudo["geradoEm"] if anterior else ""
    registros = _registros(db, rodada.item)
    feitos = [
        {**f, "chave": r.chave, **{k: r.conteudo[k] for k in ("tipo", "pastaSigla", "nome")}}
        for r in registros
        for f in r.conteudo["feitos"]
        if f["em"] > desde
    ]
    quadro = []
    for p in rodada.item.conteudo["prioridades"]:
        lida = rodada.ler(p)
        quadro.append(
            {
                **{k: lida[k] for k in ("id", "nome", "pastaSigla")},
                **lida["leitura"],
                "meses": rodada.meses(lida),
            }
        )
    db.add(
        ResumoPrefeita(
            cidade_ibge=cidade,
            ciclo=ciclo,
            data=dia.isoformat(),
            conteudo={
                "geradoEm": rodada.agora.isoformat(),
                "quadro": quadro,
                "feitos": sorted(feitos, key=lambda f: f["em"]),
                "decisoes": [
                    r.chave
                    for r in registros
                    if _situar_cobranca(r, db.get(Cobranca, r.chave), rodada.hoje)[0] == "PREFEITA"
                ],
            },
        )
    )
    return True


def _ultimo_resumo(db: Session, item: Implantacao) -> ResumoPrefeita | None:
    return (
        db.query(ResumoPrefeita)
        .filter(
            ResumoPrefeita.cidade_ibge == item.cidade_ibge, ResumoPrefeita.ciclo == item.ciclo
        )
        .order_by(ResumoPrefeita.data.desc())
        .first()
    )


def _gravar(db: Session, passo: Callable[[], Any]) -> int:
    """Grava um passo por vez: a falha de uma prioridade não impede as outras."""
    try:
        passo()
        mudou = bool(db.new or db.dirty)
        db.commit()
        return int(mudou)
    except IntegrityError:
        # Outra chamada gravou o mesmo passo primeiro.
        db.rollback()
    except Exception:
        db.rollback()
        logger.exception("Falha em um passo do acompanhamento.")
    return 0


def executar(db: Session, cidade: str, agora: datetime) -> int:
    """Faz o que as regras pedem agora em uma cidade. Devolve quantos passos mudaram alguma coisa."""
    item = _implantacao_ativa(db, cidade, agora.date())
    if item is None or agora.date() < _inicio(item):
        return 0
    rodada = _Rodada(db, item, agora)
    mudancas = 0
    for prioridade in item.conteudo["prioridades"]:

        def _passo(p: dict[str, Any] = prioridade) -> None:
            lida = rodada.ler(p)
            if lida["leitura"]["situacao"] == "CONGELADA":
                return
            abertas = set()
            for registro in _registros(db, item):
                if registro.prioridade_id != p["id"]:
                    continue
                _avancar(rodada, registro, lida)
                fase, _ = _situar_cobranca(
                    registro, db.get(Cobranca, registro.chave), rodada.hoje
                )
                if fase != "ENCERRADA":
                    abertas.add(registro.conteudo["tipo"])
            _abrir(rodada, lida, abertas)

        mudancas += _gravar(db, _passo)
    return mudancas + _gravar(db, lambda: _gerar_resumo(rodada))


@router.post("/rodar")
def rodar(db: Session = Depends(get_db)) -> dict[str, int]:
    """Uma passada por cada cidade.

    Sem código de acesso: não recebe dados, não mostra nada e repetir não muda o resultado.
    """
    with _trava:
        agora = _agora()
        return {"mudancas": sum(executar(db, c, agora) for c in sorted(CIDADES_COM_GESTAO))}


def _serializar_registro(
    registro: CobrancaIA, cobranca: Cobranca | None, hoje: date
) -> dict[str, Any]:
    c = registro.conteudo
    fase, motivo = _situar_cobranca(registro, cobranca, hoje)
    campos = ("tipo", "periodo", "pastaSigla", "nome", "assunto", "metaId", "pendente", "analises")
    return {
        "chave": registro.chave,
        **{campo: c[campo] for campo in campos},
        "fase": fase,
        "motivo": motivo,
        "colegiadoEm": c["colegiadoEm"],
        "cobrancas": sum(f["acao"] in VEZ for f in c["feitos"]),
    }


@router.get("", dependencies=LEITURA)
def ler_acompanhamento(
    db: Session = Depends(get_db), cidade: str = Depends(cidade_da_gestao)
) -> dict[str, Any] | None:
    """Último resumo entregue e as cobranças da IA como estão agora. None antes de ativar."""
    agora = _agora()
    item = _implantacao_ativa(db, cidade, agora.date())
    if item is None:
        return None
    rodada = _Rodada(db, item, agora)
    resumo = _ultimo_resumo(db, item)
    return {
        "ciclo": item.ciclo,
        "ativadaEm": _iso(item.ativada_em),
        "quando": item.conteudo["resumo"],
        "proximoResumo": _proximo_resumo(rodada).isoformat(),
        "resumo": {"data": resumo.data, **resumo.conteudo} if resumo else None,
        "itens": [
            _serializar_registro(r, db.get(Cobranca, r.chave), rodada.hoje)
            for r in _registros(db, item)
        ],
    }


class DecisaoIn(_Contrato):
    acao: Literal["AUTORIZAR", "DISPENSAR", "COLEGIADO", "VOLTAR"]


@router.post("/{chave}/decisao", dependencies=EDICAO)
def decidir(
    dados: DecisaoIn,
    chave: str = Path(pattern=PADRAO_CHAVE),
    db: Session = Depends(get_db),
    cidade: str = Depends(cidade_da_gestao),
) -> dict[str, Any]:
    """Decisão da prefeita sobre uma cobrança da IA. Aceitar a resposta é encerrar a cobrança."""
    agora = _agora()
    with _trava:
        registro = buscar_da_cidade(db, CobrancaIA, cidade, chave)
        if registro is None:
            raise HTTPException(status_code=404, detail="Esta cobrança não é da IA.")
        c = registro.conteudo
        cobranca = db.get(Cobranca, chave)
        if dados.acao in ("AUTORIZAR", "DISPENSAR"):
            pendente = c["pendente"]
            if pendente is None or (cobranca is not None and cobranca.encerrada_em):
                raise HTTPException(status_code=409, detail="Esta cobrança já foi decidida.")
            if dados.acao == "AUTORIZAR":
                exigir_dado_atual(registro.prioridade_id)
                _enviar(db, registro, pendente["envio"], pendente["texto"], pendente["dias"], agora)
            else:
                dispensados = [*c["dispensados"], pendente["envio"]]
                _mudar(registro, "DISPENSADA", agora, pendente=None, dispensados=dispensados)
        elif dados.acao == "COLEGIADO":
            if cobranca is None or cobranca.encerrada_em:
                raise HTTPException(status_code=409, detail="Esta cobrança já foi encerrada.")
            _mudar(registro, "COLEGIADO", agora, colegiadoEm=agora.isoformat(), pendente=None)
        else:
            _mudar(registro, None, agora, colegiadoEm=None)
        db.commit()
        return _serializar_registro(registro, db.get(Cobranca, chave), agora.date())
