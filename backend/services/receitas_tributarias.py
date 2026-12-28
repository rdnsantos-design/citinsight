"""Receita por tributo (Siconfi, DCA Anexo I-C): contas, leitura do arquivo oficial e carga.

O arquivo é gerado por `backend.scripts.gerar_receitas_tributarias`. Conta ausente na DCA fica
`null`, com o motivo em `situacao_dado`; conta informada com zero continua zero.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from ..models import (
    ArrecadacaoLote,
    ArrecadacaoPopulacao,
    IndicePreco,
    Municipio,
    ReceitaTributaria,
)

CAMINHO_RECEITAS = Path(__file__).resolve().parents[1] / "data" / "receitas_tributarias.json"

VERSAO_CONTAS = "2026-12"
ANOS = tuple(range(2019, 2026))
TOTAL = "TOTAL_IMPOSTOS_TAXAS"
COMPONENTES = ("ISS", "IPTU", "ITBI", "IRRF", "TAXAS")
TRIBUTOS = (*COMPONENTES, "COSIP", TOTAL)

# O ementário da receita mudou em 2022: o mesmo imposto tem outro código antes disso.
_CONTAS_2022 = {
    "ISS": "1.1.1.4.51.1.0",
    "IPTU": "1.1.1.2.50.0.0",
    "ITBI": "1.1.1.2.53.0.0",
    "IRRF": "1.1.1.3.03.0.0",
    "TAXAS": "1.1.2.0.00.0.0",
    "COSIP": "1.2.4.0.00.0.0",
    TOTAL: "1.1.0.0.00.0.0",
}
_CONTAS_2018 = {
    **_CONTAS_2022,
    "ISS": "1.1.1.8.02.3.0",
    "IPTU": "1.1.1.8.01.1.0",
    "ITBI": "1.1.1.8.01.4.0",
}


def contas_do_ano(ano: int) -> dict[str, str]:
    """Código da conta de cada tributo no ano. Antes de 2018 a correspondência não foi homologada."""
    if ano >= 2022:
        return _CONTAS_2022
    if ano >= 2018:
        return _CONTAS_2018
    raise ValueError(f"Sem correspondência de contas para {ano}")


def extrair_receitas(itens: list[dict[str, Any]], ano: int) -> dict[str, list[float] | None]:
    """Lê `[bruto, dedução do FUNDEB, outras deduções]` de cada tributo; `None` sem a conta.

    As deduções entram em valor absoluto: parte das cidades as informa com sinal negativo.
    """
    receitas: dict[str, list[float] | None] = {}
    for tributo, conta in contas_do_ano(ano).items():
        linhas = [i for i in itens if i.get("cod_conta") == f"RO{conta}"]
        brutos = [
            i["valor"]
            for i in linhas
            if i["coluna"] == "Receitas Brutas Realizadas" and i["valor"] is not None
        ]
        if not brutos:
            receitas[tributo] = None
            continue
        fundeb = outras = 0.0
        for i in linhas:
            if "Dedu" in i["coluna"]:
                if "FUNDEB" in i["coluna"]:
                    fundeb += abs(i["valor"] or 0)
                else:
                    outras += abs(i["valor"] or 0)
        receitas[tributo] = [round(brutos[0], 2), round(fundeb, 2), round(outras, 2)]
    return receitas


def _dinheiro(valor: float) -> Decimal:
    return Decimal(str(valor)).quantize(Decimal("0.01"))


def montar_receita(
    codigo: str, ano: str, tributo: str, valores: list[float] | None, ausencia: str
) -> ReceitaTributaria:
    """Linha de um tributo no ano. Sem `valores`, fica nula, com o motivo em `ausencia`."""
    linha = ReceitaTributaria(
        codigo_ibge=codigo,
        periodo=ano,
        tributo=tributo,
        origem="total",
        conta_codigo=contas_do_ano(int(ano))[tributo],
        situacao_dado=ausencia,
    )
    if valores is not None:
        bruto, fundeb, outras = (_dinheiro(v) for v in valores)
        linha.valor_bruto = bruto
        linha.deducao_fundeb = fundeb
        linha.outras_deducoes = outras
        linha.valor_liquido = bruto - fundeb - outras
        linha.situacao_dado = "informado"
    return linha


def carregar_receitas(db: Session, caminho: Path = CAMINHO_RECEITAS) -> bool:
    """Publica o arquivo como novo lote e aposenta o anterior. Repetir a carga não muda nada."""
    # Hash do conteúdo, e não dos bytes: o fim de linha pode mudar conforme o sistema.
    doc = json.loads(caminho.read_text(encoding="utf-8"))
    sha256 = hashlib.sha256(json.dumps(doc, sort_keys=True).encode()).hexdigest()
    if db.query(ArrecadacaoLote).filter_by(conjunto="DCA_IC", sha256=sha256).first():
        return False

    coletado_em = datetime.fromisoformat(doc["coletado_em"]).replace(tzinfo=timezone.utc)
    lotes = {}
    for conjunto, fonte in doc["fontes"].items():
        db.query(ArrecadacaoLote).filter_by(conjunto=conjunto, situacao="publicado").update(
            {"situacao": "substituido"}
        )
        lotes[conjunto] = ArrecadacaoLote(
            conjunto=conjunto,
            fonte=fonte["fonte"],
            url=fonte["url"],
            coletado_em=coletado_em,
            sha256=sha256,
            metodo_versao=doc["versao_contas"],
            situacao="publicado",
        )
        db.add(lotes[conjunto])
    db.flush()

    cadastrados = {codigo for (codigo,) in db.query(Municipio.codigo_ibge)}
    for codigo, por_ano in doc["receitas"].items():
        if codigo not in cadastrados:
            continue
        for ano, tributos in por_ano.items():
            for tributo in TRIBUTOS:
                linha = montar_receita(
                    codigo,
                    ano,
                    tributo,
                    None if tributos is None else tributos[tributo],
                    ausencia="nao_coletado" if tributos is None else "nao_informado_na_dca",
                )
                linha.lote_id = lotes["DCA_IC"].id
                db.add(linha)
        for ano, populacao in doc["populacao"][codigo].items():
            db.add(
                ArrecadacaoPopulacao(
                    lote_id=lotes["POPULACAO"].id,
                    codigo_ibge=codigo,
                    ano=int(ano),
                    populacao=populacao,
                )
            )
    for periodo, numero in doc["ipca"].items():
        db.add(
            IndicePreco(
                lote_id=lotes["IPCA"].id, indice="IPCA", periodo=periodo, numero_indice=numero
            )
        )
    db.commit()
    return True
