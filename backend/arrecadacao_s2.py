"""Consultas da S2 de Arrecadação: mês a mês, dívida ativa, economia da cidade e visão da prefeita.

Como na S1, só leitura de contas oficiais, sem alvo, cor de desempenho nem recomendação. A mediana
é a das outras cidades do grupo.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from fastapi import Depends

from .arrecadacao import (
    MINIMO_PARA_POSICAO,
    NOMES,
    Consulta,
    Tributo,
    _fonte,
    _pct,
    _r,
    obter_consulta,
    router,
)
from .services.arrecadacao_complementos import (
    CAMINHO_DIVIDA,
    CAMINHO_ECONOMIA,
    CAMINHO_MENSAL,
    ler,
)
from .services.benchmark import classificar_confianca_amostral
from .services.medidas_arrecadacao import MEDIDAS, Ordem, mediana_das_outras, posicao
from .services.praticas_municipais import CAMINHO_EVENTOS
from .services.receitas_tributarias import COMPONENTES, TOTAL

# A matriz mensal só vale se a soma dos 12 meses bater com a declaração anual (T-21).
TOLERANCIA_REAIS = 1.0
MOTIVO_NAO_ENVIADO = "A cidade não enviou todos os meses do período"
MOTIVO_REPETIDO = "A cidade enviou os mesmos valores em meses diferentes"
MOTIVO_NAO_CONFERE = "A soma dos meses do último ano fechado difere da declaração anual"
# Variação do saldo da dívida ativa que pede explicação da cidade antes de qualquer leitura.
SALTO_SALDO_PCT = 40
# O acumulado das cidades é comparado até o último mês que esta parte do grupo já enviou. Exigir o mês
# mais novo deixaria só quem envia cedo.
PARTE_MINIMA_DO_GRUPO = 0.8
# Diferenças para a mediana: o IRRF vem da própria folha e a COSIP tem destino definido.
TRIBUTOS_DIFERENCA = ("ISS", "IPTU", "ITBI", "TAXAS")


def _fontes(caminho: Any) -> list[dict[str, str]]:
    doc = ler(caminho)
    return [{**f, "coletado_em": doc["coletado_em"]} for f in doc["fontes"].values()]


def _comparar(
    consulta: Consulta,
    medir: Callable[[str], float | None],
    casas: int = 2,
    ordem: Ordem = "maior",
) -> dict[str, Any]:
    """Valor da cidade, mediana, posição e cobertura de uma medida no grupo."""
    valores = {c: v for c in consulta.grupo if (v := medir(c)) is not None}
    proprio = medir(consulta.codigo_base)
    lugar = None
    if consulta.codigo_base in valores and len(valores) >= MINIMO_PARA_POSICAO:
        lugar = posicao(list(valores.values()), valores[consulta.codigo_base], ordem)
    return {
        "valor": _r(proprio, casas),
        "mediana": _r(mediana_das_outras(valores, consulta.codigo_base), casas),
        "posicao": lugar,
        "ordem": ordem,
        "n": len(valores),
        "N": len(consulta.grupo),
        "confianca": classificar_confianca_amostral(len(valores), len(consulta.grupo)),
    }


@dataclass
class Mensal:
    """Receita mês a mês. Cada valor é `[imposto do ano, multas e juros, dívida ativa]`."""

    consulta: Consulta
    cidades: dict[str, dict[str, Any]]
    ipca: dict[str, float]
    repetidas: frozenset[str] = frozenset()

    def partes(self, codigo: str, ano: int, mes: int, tributo: str) -> list[float] | None:
        periodo = self.cidades.get(codigo, {}).get(f"{ano}-{mes:02d}")
        return periodo[tributo] if periodo else None

    def ultimo(self, codigo: str) -> tuple[int, int] | None:
        """Último mês enviado pela cidade."""
        enviados = [p for p, v in self.cidades.get(codigo, {}).items() if v]
        if not enviados:
            return None
        ano, mes = max(enviados).split("-")
        return int(ano), int(mes)

    def mes_da_comparacao(self, ano: int, ate: int) -> int:
        """Último mês, até o da cidade, que quase todo o grupo já enviou."""
        grupo = self.consulta.grupo
        envios = [u for c in grupo if (u := self.ultimo(c))]
        for mes in range(ate, 0, -1):
            if sum(u >= (ano, mes) for u in envios) >= PARTE_MINIMA_DO_GRUPO * len(grupo):
                return mes
        return ate

    def acumulado(
        self, codigo: str, ano: int, ate: int, tributo: str, real: bool = False
    ) -> list[float] | None:
        """Soma de janeiro até o mês. Falta de um mês inteiro anula a soma, para não ficar parcial."""
        meses = [self.cidades.get(codigo, {}).get(f"{ano}-{m:02d}") for m in range(1, ate + 1)]
        if not all(meses):
            return None
        soma, achou = [0.0, 0.0, 0.0], False
        for m, mes in enumerate(meses, start=1):
            # Mês enviado sem a conta: não houve movimento nela.
            if mes[tributo] is None:
                continue
            achou = True
            fator = 1 / self.ipca[f"{ano}-{m:02d}"] if real else 1
            soma = [s + v * fator for s, v in zip(soma, mes[tributo])]
        return soma if achou else None

    def confere(self, codigo: str, tributo: str) -> bool:
        """Compara os 12 meses do último ano fechado com a declaração anual."""
        ano = self.consulta.dados.anos[-1]
        soma = self.acumulado(codigo, ano, 12, tributo)
        anual = self.consulta.dados.valor(codigo, ano, tributo, "liquida")
        return (
            soma is not None and anual is not None and abs(sum(soma) - anual) <= TOLERANCIA_REAIS
        )

    def variacao(
        self, codigo: str, ano: int, ate: int, tributo: str, real: bool = True
    ) -> float | None:
        """Variação do acumulado sobre os mesmos meses do ano anterior, em %."""
        if not self.confere(codigo, tributo):
            return None
        atual = self.acumulado(codigo, ano, ate, tributo, real)
        antes = self.acumulado(codigo, ano - 1, ate, tributo, real)
        if atual is None or antes is None or sum(antes) <= 0:
            return None
        return (sum(atual) / sum(antes) - 1) * 100

    def parte_divida(self, codigo: str, ano: int, tributo: str) -> float | None:
        """Quanto da receita de um ano fechado veio de dívida ativa, em %."""
        if not self.confere(codigo, tributo):
            return None
        soma = self.acumulado(codigo, ano, 12, tributo)
        return _pct(soma[2], sum(soma)) if soma else None

    def ausentes(self, ano: int, ate: int, tributo: str) -> list[dict[str, str]]:
        """Cidades do grupo fora da comparação do acumulado e o motivo."""
        lista = []
        for c in self.consulta.grupo:
            if self.variacao(c, ano, ate, tributo) is not None:
                continue
            if c in self.repetidas:
                motivo = MOTIVO_REPETIDO
            elif any(self.acumulado(c, a, ate, tributo) is None for a in (ano, ano - 1)):
                motivo = MOTIVO_NAO_ENVIADO
                if self.acumulado(c, ano, ate, TOTAL) is not None:
                    motivo = "A cidade não informou esta conta"
            else:
                motivo = MOTIVO_NAO_CONFERE
            cidade = self.consulta.dados.cidades[c]
            lista.append({"cidade": f"{cidade.nome} ({cidade.uf})", "motivo": motivo})
        return lista


def meses_validos(
    cidades: dict[str, dict[str, Any]], ano_fechado: int
) -> tuple[dict[str, dict[str, Any]], frozenset[str]]:
    """Tira do ano aberto o mês enviado vazio ou repetido e diz quais cidades repetiram.

    O ano fechado é conferido com a declaração anual. No aberto, um mês sem ISS nem IPTU não quer
    dizer receita zero: a cidade enviou o arquivo incompleto.
    """
    validos: dict[str, dict[str, Any]] = {}
    repetidas = set()
    for codigo, meses in cidades.items():
        abertos = {p: v for p, v in meses.items() if v and int(p[:4]) > ano_fechado}
        vazios = {p for p, v in abertos.items() if v["ISS"] is None and v["IPTU"] is None}
        cheios = [v for p, v in abertos.items() if p not in vazios]
        repetidos = {p for p, v in abertos.items() if p not in vazios and cheios.count(v) > 1}
        if repetidos:
            repetidas.add(codigo)
        validos[codigo] = {p: None if p in vazios | repetidos else v for p, v in meses.items()}
    return validos, frozenset(repetidas)


def obter_mensal(consulta: Consulta = Depends(obter_consulta)) -> Mensal:
    doc = ler(CAMINHO_MENSAL)
    cidades, repetidas = meses_validos(doc["cidades"], consulta.dados.anos[-1])
    return Mensal(consulta, cidades, doc["ipca"], repetidas)


def _quadro_acumulado(m: Mensal, tributo: str, ano: int, ate: int) -> dict[str, Any]:
    codigo = m.consulta.codigo_base
    atual = m.acumulado(codigo, ano, ate, tributo)
    antes = m.acumulado(codigo, ano - 1, ate, tributo)
    return {
        "tributo": tributo,
        "nome": NOMES[tributo],
        "acumulado": _r(sum(atual)) if atual else None,
        "acumulado_anterior": _r(sum(antes)) if antes else None,
        "divida_ativa": _r(atual[2]) if atual else None,
        "variacao_nominal_pct": _r(m.variacao(codigo, ano, ate, tributo, real=False), 1),
        "variacao_real": _comparar(m.consulta, lambda c: m.variacao(c, ano, ate, tributo), 1),
    }


def _divida(m: Mensal) -> dict[str, Any]:
    """Saldo da dívida ativa da cidade e quanto entrou dela em cada ano fechado."""
    codigo = m.consulta.codigo_base
    saldos = ler(CAMINHO_DIVIDA)["cidades"]

    def saldo(ano: int, cidade: str = codigo) -> float | None:
        """Curto e longo prazo somados. Com uma das contas ausente, a soma seria só uma parte."""
        partes = list((saldos.get(cidade, {}).get(str(ano)) or {}).values())
        return None if not partes or None in partes else sum(partes)

    ultimo = m.consulta.dados.anos[-1]
    anos = []
    for ano in m.consulta.dados.anos:
        soma = m.acumulado(codigo, ano, 12, TOTAL)
        inicio = saldo(ano - 1)
        variacao = _pct(saldo(ano), inicio)
        anos.append(
            {
                "ano": ano,
                "saldo": _r(saldo(ano)),
                "variacao_atipica": variacao is not None
                and abs(variacao - 100) > SALTO_SALDO_PCT,
                "recebido": _r(soma[2]) if soma else None,
                "recebido_sobre_saldo_inicial_pct": _r(_pct(soma[2], inicio), 1) if soma else None,
            }
        )
    publicaram = sum(saldo(ultimo, c) is not None for c in m.consulta.grupo)
    return {
        "anos": anos,
        "parte_da_receita": {
            "ano": ultimo,
            "tributos": [
                {
                    "tributo": t,
                    "nome": NOMES[t],
                    **_comparar(m.consulta, lambda c, t=t: m.parte_divida(c, ultimo, t), 1),
                }
                for t in (TOTAL, "IPTU", "ISS", "TAXAS")
            ],
        },
        "cidades_com_saldo": publicaram,
        # Só as cidades com o balanço já coletado.
        "N": sum(c in saldos for c in m.consulta.grupo),
        "fontes": _fontes(CAMINHO_DIVIDA),
    }


@router.get("/mensal")
def mensal(m: Mensal = Depends(obter_mensal), tributo: Tributo = TOTAL) -> dict[str, Any]:
    """Receita mês a mês, acumulado do ano e parte que veio de dívida ativa."""
    consulta, codigo = m.consulta, m.consulta.codigo_base
    ultimo = m.ultimo(codigo)
    resposta: dict[str, Any] = {
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "tributo": tributo,
        "nome": NOMES[tributo],
        "ultimo_mes": None,
        "divida": _divida(m),
        "eventos": [
            e
            for e in ler(CAMINHO_EVENTOS).get(codigo, [])
            if tributo == TOTAL or tributo in e["tributos"]
        ],
        "fontes": _fontes(CAMINHO_MENSAL),
    }
    if ultimo is None:
        return resposta
    ano, ate = ultimo
    comum = m.mes_da_comparacao(ano, ate)

    def do_mes(a: int, mes: int) -> float | None:
        partes = m.partes(codigo, a, mes, tributo)
        return None if partes is None else _r(sum(partes))

    return {
        **resposta,
        "ultimo_mes": {"ano": ano, "mes": ate},
        "confere_com_anual": m.confere(codigo, tributo),
        "ano_conferido": consulta.dados.anos[-1],
        "meses": [
            {"mes": mes, "atual": do_mes(ano, mes), "anterior": do_mes(ano - 1, mes)}
            for mes in range(1, 13)
        ],
        "acumulado": _quadro_acumulado(m, tributo, ano, ate),
        "comparacao": {
            "ate": comum,
            "tributos": [
                _quadro_acumulado(m, t, ano, comum) for t in (TOTAL, *COMPONENTES, "COSIP")
            ],
            "ausentes": m.ausentes(ano, comum, tributo),
        },
    }


def _economia(consulta: Consulta) -> list[dict[str, Any]]:
    dados = consulta.dados
    cidades = ler(CAMINHO_ECONOMIA)["cidades"]

    def bruto(codigo: str, ano: int, campo: str) -> float | None:
        return cidades.get(codigo, {}).get(str(ano), {}).get(campo)

    def ultimo(campo: str) -> int:
        """Último ano em que o IBGE publicou o dado e há receita do mesmo ano."""
        return max(
            a
            for a in dados.anos
            if any(bruto(c, a, campo) is not None for c in cidades)
        )

    def razao(tributo: str, campo: str, fator: float = 1) -> Callable[[str], float | None]:
        ano = ultimo(campo)

        def medir(codigo: str) -> float | None:
            receita = dados.valor(codigo, ano, tributo, "liquida")
            divisor = bruto(codigo, ano, campo)
            return None if receita is None or not divisor else receita / divisor * fator

        return medir

    def por_populacao(campo: str, fator: float) -> Callable[[str], float | None]:
        ano = ultimo(campo)

        def medir(codigo: str) -> float | None:
            valor, populacao = bruto(codigo, ano, campo), dados.populacao[codigo].get(ano)
            return None if valor is None or not populacao else valor / populacao * fator

        return medir

    ano_pib, ano_empresas = ultimo("pib"), ultimo("estabelecimentos")
    medidas = [
        ("receita_pib", "Impostos e taxas sobre o PIB", "pct", ano_pib, razao(TOTAL, "pib", 100)),
        ("iss_pib", "ISS sobre o PIB", "pct", ano_pib, razao("ISS", "pib", 100)),
        (
            "estabelecimentos_mil",
            "Estabelecimentos por mil habitantes",
            "numero",
            ano_empresas,
            por_populacao("estabelecimentos", 1000),
        ),
        (
            "ocupados_mil",
            "Pessoas ocupadas por mil habitantes",
            "numero",
            ano_empresas,
            por_populacao("pessoas_ocupadas", 1000),
        ),
        (
            "iss_estabelecimento",
            "ISS por estabelecimento",
            "reais",
            ano_empresas,
            razao("ISS", "estabelecimentos"),
        ),
        (
            "iss_ocupado",
            "ISS por pessoa ocupada",
            "reais",
            ano_empresas,
            razao("ISS", "pessoas_ocupadas"),
        ),
    ]
    return [
        {
            "id": id_,
            "nome": nome,
            "unidade": unidade,
            "ano": ano,
            # O cadastro do IBGE conta todos os setores, e não quem paga o imposto.
            "natureza": "oficial" if id_ == "receita_pib" or id_ == "iss_pib" else "aproximacao",
            "polaridade": MEDIDAS[id_].polaridade,
            **_comparar(
                consulta,
                medir,
                2 if unidade == "pct" else 1 if unidade == "numero" else 0,
                MEDIDAS[id_].ordem,
            ),
        }
        for id_, nome, unidade, ano, medir in medidas
    ]


@router.get("/economia")
def economia(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any]:
    """Receita ao lado do tamanho da economia, sempre com os dois números do mesmo ano."""
    cidades = ler(CAMINHO_ECONOMIA)["cidades"].get(consulta.codigo_base, {})
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "medidas": _economia(consulta),
        "historico": [
            {
                "ano": int(ano),
                "estabelecimentos": v["estabelecimentos"],
                "pessoas_ocupadas": v["pessoas_ocupadas"],
            }
            for ano, v in sorted(cidades.items())
            if v.get("estabelecimentos") is not None
        ],
        "fontes": _fontes(CAMINHO_ECONOMIA),
    }


@router.get("/prefeita")
def prefeita(m: Mensal = Depends(obter_mensal)) -> dict[str, Any]:
    """O essencial em uma leitura: ano corrente, lugar entre as cidades e onde se arrecada menos."""
    consulta, codigo = m.consulta, m.consulta.codigo_base
    dados = consulta.dados
    ano = dados.anos[-1]
    populacao = dados.populacao[codigo][dados.ano_populacao(ano)]
    diferencas = []
    for tributo in TRIBUTOS_DIFERENCA:
        proprio = dados.por_habitante(codigo, ano, tributo, consulta.base)
        comparacao = consulta.comparar(ano, tributo)
        if proprio is None or comparacao["mediana"] is None:
            continue
        diferenca = proprio - comparacao["mediana"]
        diferencas.append(
            {
                "tributo": tributo,
                "nome": NOMES[tributo],
                "por_habitante": _r(proprio),
                "mediana": _r(comparacao["mediana"]),
                "posicao": comparacao["posicao"],
                "n": comparacao["n"],
                "N": comparacao["N"],
                "diferenca_por_habitante": _r(diferenca),
                "diferenca_total": _r(diferenca * populacao),
            }
        )
    ultimo = m.ultimo(codigo)
    comum = m.mes_da_comparacao(*ultimo) if ultimo else None
    total = consulta.comparar(ano, TOTAL)
    return {
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "ultimo_mes": {"ano": ultimo[0], "mes": ultimo[1]} if ultimo else None,
        "acumulado": _quadro_acumulado(m, TOTAL, *ultimo) if ultimo else None,
        "comparacao": (
            {"ate": comum, **_quadro_acumulado(m, TOTAL, ultimo[0], comum)} if ultimo else None
        ),
        "ano": ano,
        "por_habitante": {
            "valor": _r(dados.por_habitante(codigo, ano, TOTAL, consulta.base)),
            **total,
            "mediana": _r(total["mediana"]),
        },
        "divida": {
            "ano": ano,
            **_comparar(consulta, lambda c: m.parte_divida(c, ano, TOTAL), 1),
        },
        "diferencas": sorted(diferencas, key=lambda d: d["diferenca_total"]),
        "fontes": [_fonte(dados), *_fontes(CAMINHO_MENSAL)],
    }


