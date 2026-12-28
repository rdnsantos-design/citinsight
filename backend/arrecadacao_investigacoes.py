"""Investigações de Arrecadação: taxas por tipo e os casos em que a cidade pode arrecadar melhor.

O caso mostra o que os dados públicos dizem, o que pode explicar e o que falta saber. Não decide
nem recomenda aumento ou redução. Os textos ficam em `data/investigacoes_arrecadacao.json`; os
números são calculados aqui. Meta, cobrança e resultado ficam em Gestão.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from .arrecadacao import (
    JOINVILLE,
    NOMES,
    POP_MAX_PADRAO,
    POP_MIN_PADRAO,
    Consulta,
    _fonte,
    _pct,
    _r,
    obter_consulta,
    obter_dados,
)
from .arrecadacao_aliquotas import (
    MINIMO_DE_SERVICOS,
    mediana_da_contagem,
    regioes,
    repete,
    router,
    uma_aliquota,
)
from .arrecadacao_s2 import Mensal, _comparar, _fontes, obter_mensal
from .services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_MUDANCAS,
    CAMINHO_SERVICOS,
)
from .services.arrecadacao_complementos import (
    CAMINHO_DIVIDA,
    CAMINHO_ECONOMIA,
    CAMINHO_MENSAL,
    ler,
)
from .services.arrecadacao_investigacoes import CAMINHO_CASOS, CAMINHO_SETORES, CAMINHO_TAXAS

NOMES_TAXAS = {
    "fiscalizacao": "Fiscalização e licenças",
    "inspecao": "Inspeção e fiscalização geral",
    "sanitaria": "Vigilância sanitária",
    "ambiental": "Controle ambiental",
    "servicos": "Prestação de serviços",
    "residuos": "Coleta de lixo",
}
# A conta de cima já contém estas: não somar.
DENTRO_DE = {
    "inspecao": "fiscalizacao",
    "sanitaria": "fiscalizacao",
    "ambiental": "fiscalizacao",
    "residuos": "servicos",
}
# Distância mínima, em pontos percentuais, para uma alíquota entrar na lista a rever. É só triagem.
DISTANCIA_DO_PAIS = 2.0
# Onde o ISS do serviço é pago, pela LC 116/2003, art. 3º. Sem registro aqui: na sede do prestador.
PAGO_NO_LOCAL_DA_OBRA = ("07.02", "07.04", "07.05")
NOMES_SETORES = {
    "construcao": "construção",
    "imobiliarias": "atividades imobiliárias",
    "seguros_e_corretagem": "seguros, corretagem e serviços financeiros de apoio",
}


def _ultimo_ano_taxas() -> int:
    return max(int(a) for a in ler(CAMINHO_TAXAS)["cidades"][JOINVILLE])


def _taxa_por_habitante(consulta: Consulta, tipo: str, ano: int) -> Callable[[str], float | None]:
    cidades, dados = ler(CAMINHO_TAXAS)["cidades"], consulta.dados

    def medir(codigo: str) -> float | None:
        valor = cidades.get(codigo, {}).get(str(ano), {}).get(tipo)
        if valor is None:
            return None
        return valor / dados.populacao[codigo][dados.ano_populacao(ano)]

    return medir


def _semestres(codigo: str) -> list[dict[str, Any]]:
    """Soma por semestre, para o pico aparecer. `ate` é o último mês enviado do semestre."""
    meses = ler(CAMINHO_TAXAS)["mensal"].get(codigo, {})
    grupos: dict[tuple[int, int], list[str]] = {}
    for periodo in sorted(meses):
        ano, mes = (int(p) for p in periodo.split("-"))
        grupos.setdefault((ano, 1 if mes <= 6 else 2), []).append(periodo)
    return [
        {
            "ano": ano,
            "semestre": semestre,
            "ate": int(periodos[-1][-2:]),
            **{
                tipo: _r(sum(v for p in periodos if (v := meses[p][tipo]) is not None))
                for tipo in ("inspecao", "fiscalizacao", "servicos")
            },
        }
        for (ano, semestre), periodos in grupos.items()
    ]


@router.get("/taxas")
def taxas(consulta: Consulta = Depends(obter_consulta), ano: int | None = None) -> dict[str, Any]:
    """Taxas separadas entre fiscalização e serviços, em valor líquido."""
    documento, codigo = ler(CAMINHO_TAXAS), consulta.codigo_base
    anos = [int(a) for a in documento["cidades"][JOINVILLE]]
    ano = ano or anos[-1]
    if ano not in anos:
        raise HTTPException(422, f"Há taxas por tipo de {anos[0]} a {anos[-1]}.")
    proprias = documento["cidades"][codigo]
    com_lixo = [
        c
        for c in consulta.grupo
        if documento["cidades"].get(c, {}).get(str(ano), {}).get("residuos") is not None
    ]
    return {
        "ano": ano,
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "tipos": [
            {
                "tipo": tipo,
                "nome": nome,
                "dentro_de": DENTRO_DE.get(tipo),
                "total": proprias[str(ano)][tipo],
                **_comparar(consulta, _taxa_por_habitante(consulta, tipo, ano)),
            }
            for tipo, nome in NOMES_TAXAS.items()
        ],
        "lixo": {
            "cidades": len(com_lixo),
            "N": len(consulta.grupo),
            "cidade_informa": proprias[str(ano)]["residuos"] is not None,
        },
        "historico": [
            {
                "ano": a,
                "fiscalizacao": proprias[str(a)]["fiscalizacao"],
                "servicos": proprias[str(a)]["servicos"],
            }
            for a in anos
        ],
        "semestres": _semestres(codigo),
        "fontes": _fontes(CAMINHO_TAXAS),
    }


def _aliquotas_a_rever(consulta: Consulta) -> dict[str, Any]:
    """Serviços com alíquota bem abaixo do país em todas as leituras e sem mudança desde 2017."""
    codigo = consulta.codigo_base
    documento = ler(CAMINHO_ALIQUOTAS)
    completas = {
        c: v for c, v in documento["cidades"].items() if len(v) >= MINIMO_DE_SERVICOS
    }
    atuais = completas.get(codigo, {})
    do_grupo = [completas[c] for c in consulta.grupo if c in completas]
    variadas = [v for v in do_grupo if not repete(v)]
    por_regiao = regioes(consulta.dados.cidades[codigo].uf)
    mudou = {
        s for m in ler(CAMINHO_MUDANCAS)[codigo]["mudancas"] for s in m["servicos"]
    }

    def mediana_grupo(cidades: list[dict[str, list[float]]], servico: str) -> float | None:
        contagem: dict[str, int] = {}
        for cidade in cidades:
            if (a := uma_aliquota(cidade.get(servico))) is not None:
                contagem[str(a)] = contagem.get(str(a), 0) + 1
        return mediana_da_contagem(contagem)

    servicos = []
    for servico, nome in ler(CAMINHO_SERVICOS).items():
        propria = uma_aliquota(atuais.get(servico))
        # Sem as cidades que repetem a mesma alíquota, que puxam a mediana do país para 5%.
        medianas = {
            sigla: mediana_da_contagem(r["sem_repetidas"]["servicos"][servico])
            for sigla, r in por_regiao.items()
        }
        leituras = [
            *medianas.values(),
            mediana_grupo(do_grupo, servico),
            mediana_grupo(variadas, servico),
        ]
        if propria is None or servico in mudou or None in leituras:
            continue
        if medianas["BR"] - propria < DISTANCIA_DO_PAIS or propria >= min(leituras):
            continue
        servicos.append(
            {
                "codigo": servico,
                "nome": nome,
                "aliquota": propria,
                "mediana_grupo": mediana_grupo(variadas, servico),
                "mediana_estado": medianas.get(consulta.dados.cidades[codigo].uf),
                "mediana_pais": medianas["BR"],
                "pago_no_local": servico in PAGO_NO_LOCAL_DA_OBRA,
            }
        )
    return {
        "data_do_cadastro": documento["data_do_cadastro"],
        "distancia_minima": DISTANCIA_DO_PAIS,
        "cidades_grupo": len(variadas),
        "cidades_estado": por_regiao["SC"]["sem_repetidas"]["cidades"],
        "cidades_pais": por_regiao["BR"]["sem_repetidas"]["cidades"],
        "servicos": servicos,
    }


def _numeros(m: Mensal) -> dict[str, list[dict[str, Any]]]:
    """Os números de cada caso, sempre com ano, mediana, posição e cobertura."""
    consulta, dados, codigo = m.consulta, m.consulta.dados, m.consulta.codigo_base
    ano, ano_taxas = dados.anos[-1], _ultimo_ano_taxas()
    economia = ler(CAMINHO_ECONOMIA)["cidades"]
    setores = ler(CAMINHO_SETORES)
    ano_setores, ano_pib = setores["ano_setores"], setores["ano_pib"]
    saldos = ler(CAMINHO_DIVIDA)["cidades"]

    def linha(
        nome: str, unidade: str, ano_: int, medir: Callable[[str], float | None]
    ) -> dict[str, Any]:
        casas = 1 if unidade == "pct" else 2
        return {"nome": nome, "unidade": unidade, "ano": ano_, **_comparar(consulta, medir, casas)}

    def por_habitante(tributo: str, base: str = "liquida") -> dict[str, Any]:
        sufixo = " antes do desconto" if base == "bruta" else ""
        return linha(
            f"{NOMES[tributo]} por habitante{sufixo}",
            "reais",
            ano,
            lambda c: dados.por_habitante(c, ano, tributo, base),
        )

    def taxa(tipo: str) -> dict[str, Any]:
        medir = _taxa_por_habitante(consulta, tipo, ano_taxas)
        return linha(f"{NOMES_TAXAS[tipo]}, por habitante", "reais", ano_taxas, medir)

    def setor(id_: str) -> dict[str, Any]:
        populacao = dados.ano_populacao(ano_setores)

        def medir(c: str) -> float | None:
            valor = setores["cidades"].get(c, {}).get(id_, {}).get("estabelecimentos")
            return None if valor is None else valor / dados.populacao[c][populacao] * 1000

        return linha(f"Empresas de {NOMES_SETORES[id_]} por mil habitantes", "numero", ano_setores, medir)

    def valor_adicionado(c: str, campo: str) -> float | None:
        return setores["cidades"].get(c, {}).get("valor_adicionado", {}).get(campo)

    def iss_por_empresa(c: str) -> float | None:
        receita = dados.valor(c, ano_setores, "ISS", "liquida")
        empresas = economia.get(c, {}).get(str(ano_setores), {}).get("estabelecimentos")
        return None if receita is None or not empresas else receita / empresas

    def saldo(c: str, ano_: int) -> float | None:
        partes = list(saldos.get(c, {}).get(str(ano_), {}).values())
        return None if not partes or None in partes else sum(partes)

    def alta_do_saldo(c: str) -> float | None:
        variacao = _pct(saldo(c, ano), saldo(c, ano - 1))
        return None if variacao is None else variacao - 100

    def recebido(c: str) -> float | None:
        soma = m.acumulado(c, ano, 12, "TOTAL_IMPOSTOS_TAXAS")
        return _pct(soma[2], saldo(c, ano - 1)) if soma else None

    def saldo_por_habitante(c: str) -> float | None:
        valor = saldo(c, ano)
        return None if valor is None else valor / dados.populacao[c][dados.ano_populacao(ano)]

    def desconto(c: str) -> float | None:
        bruto, liquido = (dados.valor(c, ano, "COSIP", b) for b in ("bruta", "liquida"))
        return None if not bruto or liquido is None else (bruto - liquido) / bruto * 100

    return {
        "taxas": [por_habitante("TAXAS"), taxa("fiscalizacao"), taxa("servicos")],
        "aliquotas": [setor(id_) for id_ in NOMES_SETORES],
        "iss": [
            por_habitante("ISS"),
            linha("ISS por empresa, de todos os setores", "reais", ano_setores, iss_por_empresa),
            linha(
                "ISS sobre o valor produzido pelos serviços privados",
                "pct",
                ano_pib,
                lambda c: _pct(
                    dados.valor(c, ano_pib, "ISS", "liquida"),
                    valor_adicionado(c, "servicos_privados"),
                ),
            ),
            linha(
                "Peso da indústria na economia",
                "pct",
                ano_pib,
                lambda c: _pct(valor_adicionado(c, "industria"), valor_adicionado(c, "total")),
            ),
        ],
        "iptu": [
            por_habitante("IPTU"),
            linha(
                "Parte do IPTU que veio de dívida ativa",
                "pct",
                ano,
                lambda c: m.parte_divida(c, ano, "IPTU"),
            ),
        ],
        "divida_ativa": [
            linha("Aumento do saldo no ano", "pct", ano, alta_do_saldo),
            linha("Recebido no ano sobre o saldo inicial", "pct", ano, recebido),
            linha("Saldo por habitante", "reais", ano, saldo_por_habitante),
        ],
        "cosip": [
            por_habitante("COSIP"),
            por_habitante("COSIP", "bruta"),
            linha("Parte descontada", "pct", ano, desconto),
        ],
        "itbi": [por_habitante("ITBI")],
    }


def montar(m: Mensal) -> dict[str, Any]:
    consulta, documento = m.consulta, ler(CAMINHO_CASOS)
    resposta: dict[str, Any] = {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "escrito_em": documento["escrito_em"],
        "casos": [],
        "aliquotas_a_rever": None,
        "fontes": [],
    }
    # Os textos foram escritos para uma cidade. Para outra, não há caso, e não um texto genérico.
    if consulta.codigo_base != documento["cidade"]:
        return resposta
    numeros = _numeros(m)
    arquivos = (CAMINHO_MENSAL, CAMINHO_DIVIDA, CAMINHO_SETORES, CAMINHO_ALIQUOTAS)
    return {
        **resposta,
        "casos": [{**caso, "numeros": numeros[caso["id"]]} for caso in documento["casos"]],
        "aliquotas_a_rever": _aliquotas_a_rever(consulta),
        "fontes": [_fonte(consulta.dados), *(f for a in arquivos for f in _fontes(a))],
    }


@router.get("/investigacoes")
def investigacoes(m: Mensal = Depends(obter_mensal)) -> dict[str, Any]:
    """Casos de Joinville com situação, números, explicações possíveis e o que falta saber."""
    return montar(m)


def casos_para_ia(db: Session) -> dict[str, Any] | None:
    """Os casos com o grupo padrão, para o consultor da SEFAZ. Nulo enquanto não há carga."""
    try:
        dados = obter_dados(db)
    except HTTPException:
        return None
    consulta = obter_consulta(dados, JOINVILLE, POP_MIN_PADRAO, POP_MAX_PADRAO, None, "liquida")
    resposta = montar(obter_mensal(consulta))
    # A meta sugerida fica fora: quem a cria é a pessoa, no formulário de Gestão.
    casos = [{k: v for k, v in c.items() if k != "meta"} for c in resposta["casos"]]
    rever = resposta["aliquotas_a_rever"]
    return {
        "grupo": resposta["grupo"]["descricao"],
        "casos": casos,
        "aliquotas_a_rever": {
            "data_do_cadastro": rever["data_do_cadastro"],
            "cidades_na_mediana": {
                "mesmo_porte": rever["cidades_grupo"],
                "santa_catarina": rever["cidades_estado"],
                "brasil": rever["cidades_pais"],
            },
            "servicos": rever["servicos"],
        },
    }
