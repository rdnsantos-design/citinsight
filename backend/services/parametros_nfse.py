"""Consulta aos parâmetros municipais da NFS-e nacional: só leitura, desligada até haver certificado.

Os endereços vêm do manual oficial de 23/11/2026 (versão 1.2). Em 29/12/2026, o servidor pediu
certificado digital até para abrir a documentação, então a estrutura das respostas não é conhecida:
este arquivo guarda a resposta como veio e não tira alíquota dela. Nenhuma tela usa este conector.

Parâmetro cadastrado não é lei conferida, nem base, imposto devido, imposto pago ou pagador. Sozinho,
não libera a comparação em condições iguais (`comparacao_liberada`).
"""

from __future__ import annotations

import hashlib
import os
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

import requests

MANUAL = "Manual dos Municípios Conveniados, API, versão 1.2, de 23/11/2026"
Ambiente = Literal["producao", "homologacao"]
SERVIDORES: dict[str, str] = {
    "producao": "https://adn.nfse.gov.br",
    "homologacao": "https://adn.producaorestrita.nfse.gov.br",
}
# Só as consultas. As de exceção de retenção e de benefício ficam fora: podem trazer quem é o
# beneficiário. Os envios (POST) do manual também não entram.
CONSULTAS: dict[str, str] = {
    "convenio": "/parametrizacao/{municipio}/convenio",
    "aliquota": "/parametrizacao/{municipio}/{servico}/{competencia}/aliquota",
    "historico": "/parametrizacao/{municipio}/{servico}/historicoaliquotas",
    "regimes": "/parametrizacao/{municipio}/{servico}/{competencia}/regimes_especiais",
    "retencoes": "/parametrizacao/{municipio}/{competencia}/retencoes",
    "servicos": "/parametrizacao/{municipio}/{competencia}/servicos",
}
# O manual não diz o formato do serviço nem do mês: aqui só se barra o que mudaria o endereço.
FORMATOS = {
    "municipio": re.compile(r"\d{7}"),
    "servico": re.compile(r"[\d.]{4,20}"),
    "competencia": re.compile(r"[\d-]{6,10}"),
}
# Tudo o que precisa estar provado antes de qualquer conta com a mesma regra (ISS05E).
EXIGENCIAS = (
    "ambiente_real_autorizado",
    "cobertura_historica",
    "crosswalk_validado",
    "vigencia_legal",
    "regime_incidente",
    "base_declarada",
    "obrigacao_conciliada",
    "pagamento_maturado",
    "denominador_comparavel",
    "privacidade_aprovada",
)
Transporte = Callable[..., Any]


@dataclass(frozen=True)
class Resposta:
    """O que o servidor devolveu, com o bastante para refazer e conferir a consulta."""

    consulta: str
    ambiente: str
    # "real" só no ambiente de produção com o transporte de verdade.
    natureza: Literal["real", "homologacao", "simulada"]
    endereco: str
    manual: str
    consultado_em: str
    estado: Literal["DESLIGADO", "SEM_ACESSO", "ERRO", "RECEBIDO_SEM_CONFERIR"]
    codigo_http: int | None = None
    sha256: str | None = None
    conteudo: str | None = None


def endereco(consulta: str, ambiente: Ambiente, **partes: str) -> str:
    if consulta not in CONSULTAS:
        raise ValueError(f"Consulta fora da lista permitida: {consulta}")
    modelo = CONSULTAS[consulta]
    esperadas = set(re.findall(r"{(\w+)}", modelo))
    if set(partes) != esperadas:
        raise ValueError(f"Esta consulta pede: {', '.join(sorted(esperadas))}")
    for nome, valor in partes.items():
        if not FORMATOS[nome].fullmatch(valor):
            raise ValueError(f"Valor inválido em {nome}")
    return SERVIDORES[ambiente] + modelo.format(**partes)


def consultar(
    consulta: str,
    ambiente: Ambiente = "producao",
    *,
    transporte: Transporte | None = None,
    **partes: str,
) -> Resposta:
    """Uma consulta. Sem certificado configurado, não sai pedido nenhum.

    `transporte` serve só para teste, e a resposta dele sai marcada como simulada.
    """
    url = endereco(consulta, ambiente, **partes)
    comum = {
        "consulta": consulta,
        "ambiente": ambiente,
        "natureza": "simulada"
        if transporte
        else "homologacao"
        if ambiente == "homologacao"
        else "real",
        "endereco": url,
        "manual": MANUAL,
        "consultado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    certificado = (os.getenv("NFSE_CERTIFICADO"), os.getenv("NFSE_CHAVE"))
    if transporte is None and not all(certificado):
        return Resposta(**comum, estado="DESLIGADO")
    try:
        recebida = (transporte or requests.get)(
            url, cert=certificado, timeout=30, allow_redirects=False
        )
    except requests.exceptions.SSLError:
        return Resposta(**comum, estado="SEM_ACESSO")
    except requests.exceptions.RequestException:
        return Resposta(**comum, estado="ERRO")
    codigo = recebida.status_code
    if codigo != 200:
        return Resposta(
            **comum, estado="SEM_ACESSO" if codigo in (401, 403) else "ERRO", codigo_http=codigo
        )
    return Resposta(
        **comum,
        estado="RECEBIDO_SEM_CONFERIR",
        codigo_http=codigo,
        sha256=hashlib.sha256(recebida.content).hexdigest(),
        conteudo=recebida.text,
    )


def comparacao_liberada(provas: Mapping[str, Any]) -> dict[str, Any]:
    """Diz o que falta para uma cidade e um serviço entrarem na conta com a mesma regra.

    Com tudo provado, libera a conta para revisão de uma pessoa, e não a publicação.
    """
    falta = [e for e in EXIGENCIAS if provas.get(e) is not True]
    return {
        "estado": "BLOQUEADO_DADOS" if falta else "CONTA_PARA_REVISAO",
        "falta": falta,
        "publicar": False,
    }
