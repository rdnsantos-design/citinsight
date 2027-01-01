"""Investigações de Arrecadação: taxas por tipo e os casos em que a cidade pode arrecadar melhor.

O caso mostra o que os dados públicos dizem, o que pode explicar e o que falta saber. Não decide
nem recomenda aumento ou redução. O que a equipe descobre entra por `achados.py` e pode mudar a
situação. Os textos ficam em `data/investigacoes_arrecadacao.json`; os
números são calculados aqui. Meta, cobrança e resultado ficam em Gestão.
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Mapping
from typing import Any

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from .achados import achados_por_caso, aplicar_achados
from .acesso import pode_ler_metas
from .arrecadacao import (
    JOINVILLE,
    MINIMO_PARA_POSICAO,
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
from .arrecadacao_iptu import iptu_para_ia
from .arrecadacao_s2 import Mensal, _comparar, _fontes, obter_mensal
from .database import get_db
from .models import AchadoArrecadacao
from .services.alertas_juridicos import alertas_da_cidade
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
from .services.arrecadacao_investigacoes import (
    CAMINHO_CASOS,
    CAMINHO_SETORES,
    CAMINHO_SIMPLES,
    CAMINHO_TAXAS,
)
from .services.clausula_cp01 import (
    IDENTIFICACAO,
    conformidade,
    selecionar_candidatas,
    validar_caso,
)
from .services.medidas_arrecadacao import MEDIDAS, Ordem
from .services.praticas_municipais import (
    CAMINHO_DECLARADAS,
    CAMINHO_DOCUMENTADAS,
    TIPOS_DE_DOCUMENTO,
    comparar_resposta,
    sinal_da_rotina,
)
from .services.receitas_tributarias import TOTAL

logger = logging.getLogger(__name__)

# Pergunta do questionário dos Tribunais de Contas sobre empresa que para de emitir nota.
ROTINA_DE_QUEDA = "M04Q01000"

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


def _anos_taxas() -> list[int]:
    return sorted({int(a) for v in ler(CAMINHO_TAXAS)["cidades"].values() for a in v})


def _ultimo_ano_taxas() -> int:
    return max(_anos_taxas())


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
    anos = _anos_taxas()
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


# O que faria a base crescer em cada linha, e quem tem a contagem. Sem ela, só se vê o valor por habitante.
O_QUE_E_A_BASE = {
    TOTAL: "Soma de bases diferentes",
    "ISS": "Empresas e serviços prestados",
    "IPTU": "Imóveis no cadastro e o valor deles. Só a Prefeitura tem, ano a ano",
    "ITBI": "Vendas de imóveis e o valor delas. Só a Prefeitura tem",
    "IRRF": "Salários e pagamentos da própria Prefeitura",
    "TAXAS": "Soma de bases diferentes",
    "fiscalizacao": "Atividades e obras licenciadas ou fiscalizadas. Só a Prefeitura tem",
    "inspecao": "Licenças, obras e publicidade. Só a Prefeitura tem",
    "sanitaria": "Estabelecimentos sujeitos à vigilância. Só a Prefeitura tem",
    "ambiental": "Licenças ambientais. Só a Prefeitura tem",
    "servicos": "Serviços pagos por quem usa. Só a Prefeitura tem",
    "COSIP": "Contas de luz",
}


@router.get("/base")
def base(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any]:
    """Variação por habitante sem inflação e, no ISS, quanto veio de mais empresas ou de mais valor.

    Começa em 2022: é o ano do Censo, da divisão atual das taxas e da contagem atual de empresas.
    Receita por habitante sozinha não separa base de preço. Sempre em valor líquido.
    """
    dados, codigo = consulta.dados, consulta.codigo_base
    taxas_cidades = ler(CAMINHO_TAXAS)["cidades"]
    economia = ler(CAMINHO_ECONOMIA)["cidades"]
    inicio, fim = min(_anos_taxas()), dados.anos[-1]
    fim_empresas = max(
        int(a)
        for anos in economia.values()
        for a, v in anos.items()
        if v.get("estabelecimentos") is not None
    )

    def receita(c: str, ano: int, tipo: str) -> float | None:
        if tipo in NOMES_TAXAS:
            valor = taxas_cidades.get(c, {}).get(str(ano), {}).get(tipo)
        else:
            valor = dados.valor(c, ano, tipo, "liquida")
        return None if valor is None else valor * dados.fator_real(ano, "real")

    def por_habitante(c: str, ano: int, tipo: str) -> float | None:
        valor = receita(c, ano, tipo)
        return None if valor is None else valor / dados.populacao[c][dados.ano_populacao(ano)]

    def empresas(c: str, ano: int) -> float | None:
        return economia.get(c, {}).get(str(ano), {}).get("estabelecimentos")

    def iss_por_empresa(c: str, ano: int) -> float | None:
        valor, quantidade = receita(c, ano, "ISS"), empresas(c, ano)
        return None if valor is None or not quantidade else valor / quantidade

    def variacao(
        medir: Callable[[str, int], float | None], ate: int
    ) -> Callable[[str], float | None]:
        def calcular(c: str) -> float | None:
            antes, depois = medir(c, inicio), medir(c, ate)
            # Partida zerada ou negativa não tem variação em porcentagem.
            return None if antes is None or depois is None or antes <= 0 else _pct(depois - antes, antes)

        return calcular

    def comparada(medir: Callable[[str, int], float | None], ate: int) -> dict[str, Any]:
        return {
            "inicio": _r(medir(codigo, inicio)),
            "fim": _r(medir(codigo, ate)),
            **_comparar(consulta, variacao(medir, ate), 1),
        }

    ordem = [TOTAL, "ISS", "IPTU", "ITBI", "IRRF", "TAXAS", *NOMES_TAXAS, "COSIP"]
    return {
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "ano_inicio": inicio,
        "ano_fim": fim,
        "ano_precos": fim,
        "linhas": [
            {
                "tipo": tipo,
                "nome": NOMES_TAXAS.get(tipo) or NOMES[tipo],
                "nivel": 0 if tipo not in NOMES_TAXAS else 2 if tipo in DENTRO_DE else 1,
                "base": O_QUE_E_A_BASE[tipo],
                **comparada(lambda c, a, t=tipo: por_habitante(c, a, t), fim),
            }
            for tipo in ordem
            # A coleta de lixo não é taxa em Joinville e só uma parte das cidades informa.
            if tipo != "residuos"
        ],
        "iss": {
            "ano_fim": fim_empresas,
            "receita": comparada(lambda c, a: receita(c, a, "ISS"), fim_empresas),
            "empresas": comparada(empresas, fim_empresas),
            "por_empresa": comparada(iss_por_empresa, fim_empresas),
        },
        "fontes": [
            _fonte(dados),
            *(f for f in _fontes(CAMINHO_ECONOMIA) if "9509" in f["fonte"]),
        ],
    }


def _aliquotas_a_rever(consulta: Consulta) -> dict[str, Any]:
    """Serviços com alíquota bem abaixo do país em todas as leituras e sem mudança desde 2017."""
    codigo = consulta.codigo_base
    documento = ler(CAMINHO_ALIQUOTAS)
    completas = {
        c: v for c, v in documento["cidades"].items() if len(v) >= MINIMO_DE_SERVICOS
    }
    atuais = completas.get(codigo, {})
    # Cidade que repete a mesma alíquota não está na contagem do estado e do país.
    contadas = {} if not atuais or repete(atuais) else atuais
    # As outras cidades: a avaliada não entra na mediana.
    do_grupo = [completas[c] for c in consulta.grupo if c in completas and c != codigo]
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
            sigla: mediana_da_contagem(
                r["sem_repetidas"]["servicos"][servico],
                uma_aliquota(contadas.get(servico)),
            )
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
        "cidades_grupo": len(variadas) + bool(contadas),
        "cidades_estado": por_regiao["SC"]["sem_repetidas"]["cidades"],
        "cidades_pais": por_regiao["BR"]["sem_repetidas"]["cidades"],
        "servicos": servicos,
    }


def _simples_por_habitante(consulta: Consulta, ano: int) -> Callable[[str], float | None]:
    """Repasse do ano por habitante, em reais do último ano. Falta de um mês anula a cidade."""
    cidades, dados = ler(CAMINHO_SIMPLES)["cidades"], consulta.dados

    def medir(codigo: str) -> float | None:
        meses = [cidades.get(codigo, {}).get(f"{ano}-{m:02d}") for m in range(1, 13)]
        if None in meses:
            return None
        repasse = sum(meses) * dados.fator_real(ano, "real")
        return repasse / dados.populacao[codigo][dados.ano_populacao(ano)]

    return medir


def _simples_nacional(consulta: Consulta) -> dict[str, Any]:
    """Repasse do Simples ao lado do ISS total, nas cidades do grupo com o dado.

    São duas fontes que não foram conciliadas: não subtrair uma da outra para achar o ISS das
    empresas fora do Simples.
    """
    documento, dados = ler(CAMINHO_SIMPLES), consulta.dados
    ano = documento["anos"][-1]
    medir = _simples_por_habitante(consulta, ano)
    cidades = [
        {
            **consulta.cidade(codigo),
            "repasse_por_habitante": _r(repasse),
            "iss_por_habitante": _r(dados.por_habitante(codigo, ano, "ISS", "liquida")),
        }
        for codigo in consulta.grupo
        if (repasse := medir(codigo)) is not None
    ]
    return {
        "ano": ano,
        "N": len(consulta.grupo),
        "cidades": sorted(cidades, key=lambda c: -c["repasse_por_habitante"]),
        "limites": documento["limites"],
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
        nome: str,
        unidade: str,
        ano_: int,
        medir: Callable[[str], float | None],
        ordem: Ordem = "maior",
    ) -> dict[str, Any]:
        casas = 1 if unidade == "pct" else 2
        comparacao = _comparar(consulta, medir, casas, ordem)
        return {"nome": nome, "unidade": unidade, "ano": ano_, **comparacao}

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
        partes = list((saldos.get(c, {}).get(str(ano_)) or {}).values())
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

    anos_simples = ler(CAMINHO_SIMPLES)["anos"]
    simples = {a: _simples_por_habitante(consulta, a) for a in (anos_simples[0], anos_simples[-1])}

    def crescimento_do_simples(c: str) -> float | None:
        antes, depois = simples[anos_simples[0]](c), simples[anos_simples[-1]](c)
        return None if not antes or depois is None else (depois / antes - 1) * 100

    def desconto(c: str, tributo: str = "COSIP", ano_: int = ano) -> float | None:
        bruto, liquido = (dados.valor(c, ano_, tributo, b) for b in ("bruta", "liquida"))
        return None if not bruto or liquido is None else (bruto - liquido) / bruto * 100

    return {
        "taxas": [por_habitante("TAXAS"), taxa("fiscalizacao"), taxa("servicos")],
        "aliquotas": [setor(id_) for id_ in NOMES_SETORES],
        "iss": [
            por_habitante("ISS"),
            linha(
                "Repasse do Simples Nacional por habitante",
                "reais",
                anos_simples[-1],
                simples[anos_simples[-1]],
            ),
            linha(
                f"Variação do repasse do Simples por habitante desde {anos_simples[0]}, sem inflação",
                "pct",
                anos_simples[-1],
                crescimento_do_simples,
            ),
            linha(
                "ISS por empresa, de todos os setores",
                "reais",
                ano_setores,
                iss_por_empresa,
                MEDIDAS["iss_estabelecimento"].ordem,
            ),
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
        "iptu_deducoes": [
            linha("Parte descontada do IPTU", "pct", a, lambda c, a=a: desconto(c, "IPTU", a))
            for a in (ano, ano - 1)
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


def nomes_do_grupo(consulta: Consulta) -> dict[str, str]:
    """Nome de cada cidade do grupo, para as respostas que chegam só com o código."""
    return {c: f"{consulta.cidade(c)['nome']} ({consulta.cidade(c)['uf']})" for c in consulta.grupo}


def _cidades_em_estudo(m: Mensal, documento: dict[str, Any]) -> dict[str, Any]:
    """As cidades que a pesquisa do ISS estuda, com a receita e o que declararam. Sem posição."""
    consulta, dados = m.consulta, m.consulta.dados
    ano, estudo = dados.anos[-1], documento["cidades_em_estudo"]
    rotina = next(
        p for p in ler(CAMINHO_DECLARADAS)["perguntas"] if p["codigo"] == ROTINA_DE_QUEDA
    )["respostas"]

    def principal(codigo: str) -> float | None:
        """Imposto sem multa, juros e dívida ativa, só quando os meses batem com a declaração anual."""
        soma = m.acumulado(codigo, ano, 12, "ISS") if m.confere(codigo, "ISS") else None
        return None if soma is None else soma[0] / dados.populacao[codigo][dados.ano_populacao(ano)]

    return {
        "ano": ano,
        "aviso": estudo["aviso"],
        "cidades": [
            {
                **consulta.cidade(c),
                "iss_por_habitante": _r(dados.por_habitante(c, ano, "ISS", "liquida")),
                "principal_por_habitante": _r(principal(c)),
                "rotina_de_queda": rotina.get(c),
            }
            for c in (consulta.codigo_base, *estudo["codigos"])
            if c in dados.cidades
        ],
    }


def _com_praticas(caso: dict[str, Any], consulta: Consulta) -> dict[str, Any]:
    """Junta ao caso o que as cidades declararam e o que está em documento, com o limite de cada um."""
    declaradas = [
        comparar_resposta(p, consulta.codigo_base, consulta.grupo)
        for p in ler(CAMINHO_DECLARADAS)["perguntas"]
        if p["codigo"] in caso.get("praticas", [])
    ]
    documentadas = [
        {
            **{k: p[k] for k in ("id", "data", "texto", "limite", "url", "conferido_na_fonte")},
            "tipo": TIPOS_DE_DOCUMENTO[p["tipo"]],
            "cidade": consulta.cidade(p["cidade"]),
            "funcoes": p.get("funcoes", []),
        }
        for p in ler(CAMINHO_DOCUMENTADAS)["praticas"]
        if caso["id"] in p["casos"]
    ]
    return {
        **caso,
        # Sem outra cidade com resposta no grupo escolhido, não há sinal para contar.
        "sinal": caso.get("sinal")
        or (sinal_da_rotina(declaradas[0]) if declaradas and declaradas[0]["n"] else None),
        "praticas_declaradas": declaradas,
        "praticas_documentadas": documentadas,
    }


def _casos_conformes(casos: list[dict[str, Any]], cidade: str = JOINVILLE) -> list[dict[str, Any]]:
    """Só os casos que cumprem a CP-01, com a eficiência interna (P0) na frente."""
    aceitos = []
    for caso in casos:
        if erros := validar_caso(caso):
            logger.error("Caso %s fora da %s: %s", caso["id"], IDENTIFICACAO, "; ".join(erros))
            continue
        cp01 = {**caso["cp01"], "conformidade": conformidade(caso)}
        if cp01["normalizacao"]["estado"] == "BLOQUEADO_DADOS":
            cp01["normalizacao"] = selecionar_candidatas(
                cidade, [], MINIMO_PARA_POSICAO, bloqueio=cp01["normalizacao"]["motivo"]
            )
        aceitos.append({**caso, "cp01": cp01})
    ordem = {"P0": 0, "HABILITADORA": 1, "P1": 2, "P2": 3}
    return sorted(
        aceitos, key=lambda c: (c["situacao"] == "descartado", ordem[c["cp01"]["finalidade"]])
    )


def montar(m: Mensal, achados: Mapping[str, list[AchadoArrecadacao]]) -> dict[str, Any]:
    consulta, documento = m.consulta, ler(CAMINHO_CASOS)
    resposta: dict[str, Any] = {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "escrito_em": documento["escrito_em"],
        "diretriz": IDENTIFICACAO,
        "casos": [],
        "aliquotas_a_rever": None,
        "simples_nacional": None,
        "cidades_em_estudo": None,
        "alertas": alertas_da_cidade(consulta.codigo_base),
        "fontes": [],
    }
    # Os textos foram escritos para uma cidade. Para outra, não há caso, e não um texto genérico.
    if consulta.codigo_base != documento["cidade"]:
        return resposta
    numeros = _numeros(m)
    acima = {c["id"]: c.get("parte_de") for c in documento["casos"]}

    def principal(id_: str) -> str:
        return principal(acima[id_]) if acima[id_] else id_

    # As linhas de investigação sem número próprio partem do mesmo número do caso principal.
    for id_ in acima:
        numeros.setdefault(id_, numeros[principal(id_)][:1] if acima[id_] else [])
    arquivos = (CAMINHO_MENSAL, CAMINHO_DIVIDA, CAMINHO_SETORES, CAMINHO_SIMPLES, CAMINHO_ALIQUOTAS, CAMINHO_DECLARADAS)
    return {
        **resposta,
        "casos": _casos_conformes(
            [
                aplicar_achados(
                    _com_praticas({**c, "numeros": numeros[c["id"]]}, consulta),
                    achados.get(c["id"], []),
                )
                for c in documento["casos"]
            ],
            consulta.codigo_base,
        ),
        "aliquotas_a_rever": _aliquotas_a_rever(consulta),
        "simples_nacional": _simples_nacional(consulta),
        "cidades_em_estudo": _cidades_em_estudo(m, documento),
        "ano_das_respostas": ler(CAMINHO_DECLARADAS)["ano"],
        "nomes": nomes_do_grupo(consulta),
        "fontes": [_fonte(consulta.dados), *(f for a in arquivos for f in _fontes(a))],
    }


@router.get("/investigacoes")
def investigacoes(
    m: Mensal = Depends(obter_mensal),
    db: Session = Depends(get_db),
    liberada: bool = Depends(pode_ler_metas),
) -> dict[str, Any]:
    """Casos de Joinville com situação, números, explicações possíveis e o que falta saber."""
    achados = achados_por_caso(db, m.consulta.codigo_base)
    # O registro da equipe é interno: sem o código, a tela avisa que ele existe e mostra só o público.
    return {**montar(m, achados if liberada else {}), "achados_ocultos": bool(achados) and not liberada}


def _caso_para_ia(caso: dict[str, Any], consulta: Consulta) -> dict[str, Any]:
    # A meta sugerida fica fora: quem a cria é a pessoa, no formulário de Gestão.
    enxuto = {k: v for k, v in caso.items() if k not in ("meta", "praticas")}
    enxuto["praticas_documentadas"] = [
        {k: v for k, v in p.items() if k != "funcoes"} for p in caso["praticas_documentadas"]
    ]
    # Quantas cidades deram cada resposta, com nome, no lugar do código.
    enxuto["praticas_declaradas"] = [
        {
            "pergunta": p["pergunta"],
            "ano": ler(CAMINHO_DECLARADAS)["ano"],
            "resposta_da_cidade": p["resposta"],
            "outras_cidades": [
                {"resposta": o["resposta"], "cidades": [consulta.cidade(c)["nome"] for c in o["cidades"]]}
                for o in p["outras"]
            ],
        }
        for p in caso["praticas_declaradas"]
    ]
    return enxuto


def casos_para_ia(db: Session, cidade: str = JOINVILLE) -> dict[str, Any] | None:
    """Os casos com o grupo padrão, para o consultor da SEFAZ. Nulo enquanto não há carga.

    Só Joinville tem casos escritos. As outras cidades recebem a posição delas, sem caso emprestado.
    """
    # Importação tardia: os três usam as rotas deste arquivo.
    from .arrecadacao_angulos import angulos_para_ia
    from .arrecadacao_posicao import posicionamento_para_ia
    from .arrecadacao_praticas import como_fazem_para_ia

    try:
        dados = obter_dados(db)
        consulta = obter_consulta(dados, cidade, POP_MIN_PADRAO, POP_MAX_PADRAO, None, "liquida")
    except HTTPException:
        return None
    resposta = montar(obter_mensal(consulta), achados_por_caso(db, cidade))
    casos = [_caso_para_ia(c, consulta) for c in resposta["casos"]]
    rever = resposta["aliquotas_a_rever"]
    return {
        "cidade": resposta["cidade"]["nome"],
        "grupo": resposta["grupo"]["descricao"],
        "casos": casos,
        "simples_nacional": resposta["simples_nacional"],
        "cidades_em_estudo": resposta["cidades_em_estudo"],
        "como_as_cidades_fazem": como_fazem_para_ia(consulta),
        "posicionamento": posicionamento_para_ia(consulta),
        "alertas_juridicos": resposta["alertas"],
        "iptu_mesmo_imovel": iptu_para_ia(consulta),
        "angulos": angulos_para_ia(consulta),
        "aliquotas_a_rever": rever
        and {
            "data_do_cadastro": rever["data_do_cadastro"],
            "cidades_na_mediana": {
                "mesmo_porte": rever["cidades_grupo"],
                "santa_catarina": rever["cidades_estado"],
                "brasil": rever["cidades_pais"],
            },
            "servicos": rever["servicos"],
        },
    }
