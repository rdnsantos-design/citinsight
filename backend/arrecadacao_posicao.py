"""Posição da cidade em dois eixos (CP-03), imposto principal e o que falta para igualar condições.

Só leitura. A matriz mostra o que se observa: as linhas são a cidade do meio entre as outras, e não uma
conta com regras iguais. Não há nota única, cor de desempenho nem recomendação.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from typing import Any, Literal

from fastapi import Depends, HTTPException, Query

from .arrecadacao import MINIMO_PARA_POSICAO, NOMES, Consulta, Tributo, _fonte, _pct, _r, obter_consulta
from .arrecadacao_aliquotas import MINIMO_DE_SERVICOS
from .arrecadacao_investigacoes import router
from .arrecadacao_s2 import Mensal, _comparar, _fontes, obter_mensal
from .services.arrecadacao_aliquotas import CAMINHO_ALIQUOTAS, CAMINHO_MUDANCAS, CAMINHO_SERVICOS
from .services.arrecadacao_complementos import CAMINHO_ECONOMIA, CAMINHO_MENSAL, ler
from .services.arrecadacao_investigacoes import CAMINHO_SETORES
from .services.condicoes_iguais import COBERTURA_MINIMA_PCT, METODO, REQUISITOS, aliquota_em
from .services.medidas_arrecadacao import MEDIDAS, VERSAO, posicionar, quadrantes_por

Unidade = Literal["estabelecimento", "empresa_servicos", "ocupado"]
TributoDaMatriz = Literal["ISS", "IPTU", "ITBI", "TAXAS"]

UNIDADES: dict[str, dict[str, str]] = {
    "estabelecimento": {
        "medida": "iss_estabelecimento",
        "nome": "Empresas de todos os setores",
        "rotulo": "ISS por empresa",
        "por": "empresa",
        "explica": "Conta também indústria, comércio e órgãos públicos, que pagam pouco ou nenhum ISS.",
    },
    "empresa_servicos": {
        "medida": "iss_empresa_servicos",
        "nome": "Só empresas de serviços",
        "rotulo": "ISS por empresa de serviços",
        "por": "empresa de serviços",
        "explica": "Conta construção, informação, atividades profissionais e administrativas, educação, "
        "saúde, cultura e outros serviços. Bancos, transporte, hotéis e imobiliárias ficam fora da contagem, "
        "mas o ISS que pagam está no valor.",
    },
    "ocupado": {
        "medida": "iss_ocupado",
        "nome": "Pessoas ocupadas",
        "rotulo": "ISS por pessoa ocupada",
        "por": "pessoa ocupada",
        "explica": "Conta quem trabalha em todos os setores, também na indústria e no governo.",
    },
}
# Cada tributo tem o próprio pagador. Sem a contagem dele, não há eixo, nem com aproximação.
PAGADOR_QUE_FALTA = {
    "IPTU": "Falta quantos imóveis pagam IPTU em cada cidade, separados entre casa e comércio, com valor e "
    "isenções. Domicílio do Censo não serve: inclui imóvel isento.",
    "ITBI": "Falta quantas vendas de imóvel pagaram ITBI em cada cidade e o valor delas.",
    "TAXAS": "Cada taxa tem o próprio pagador e o próprio custo. Faltam as licenças e os serviços cobrados "
    "por tipo. E taxa menor não é melhor por si: ela precisa cobrir o serviço.",
}
AVISO = (
    "Empresa registrada e pessoa ocupada não são quem paga o ISS. A posição não mostra se o imposto pesa "
    "mais ou menos, nem se a cidade cobra bem."
)


def _ano_do_cadastro(consulta: Consulta) -> int:
    """Último ano em que há cadastro de empresas e receita do mesmo ano."""
    cidades = ler(CAMINHO_ECONOMIA)["cidades"].values()
    com_dado = {int(a) for v in cidades for a, d in v.items() if d.get("estabelecimentos") is not None}
    return max(com_dado & set(consulta.dados.anos))


def _contagem(unidade: str, ano: int) -> Callable[[str], int | None]:
    if unidade == "empresa_servicos":
        setores = ler(CAMINHO_SETORES)
        if setores["ano_setores"] != ano:
            return lambda _: None
        return lambda c: setores["cidades"].get(c, {}).get("servicos", {}).get("estabelecimentos")
    campo = "estabelecimentos" if unidade == "estabelecimento" else "pessoas_ocupadas"
    cidades = ler(CAMINHO_ECONOMIA)["cidades"]
    return lambda c: cidades.get(c, {}).get(str(ano), {}).get(campo)


def montar_matriz(consulta: Consulta, unidade: str) -> dict[str, Any]:
    dados, base = consulta.dados, consulta.codigo_base
    ano = _ano_do_cadastro(consulta)
    contar = _contagem(unidade, ano)
    codigos = list(dict.fromkeys([*consulta.grupo, base]))

    def por_unidade(codigo: str) -> float | None:
        receita, quantidade = dados.valor(codigo, ano, "ISS", "liquida"), contar(codigo)
        return None if receita is None or not quantidade else receita / quantidade

    resultado = posicionar(
        {c: por_unidade(c) for c in codigos},
        {c: dados.por_habitante(c, ano, "ISS", "liquida") for c in codigos},
        base,
    )
    pontos = resultado["pontos"]
    # Cidade avaliada fora da faixa aparece no gráfico, mas a lista de posições fica com o grupo.
    com_posicao = len(pontos) >= MINIMO_PARA_POSICAO and consulta.codigo_base in consulta.grupo
    populacao = dados.ano_populacao(ano)
    linhas = []
    for codigo, p in pontos.items():
        linhas.append(
            {
                **consulta.cidade(codigo),
                "por_habitante": _r(p["por_habitante"]),
                "por_unidade": _r(p["por_unidade"]),
                "unidades_por_mil_habitantes": _r(
                    contar(codigo) / dados.populacao[codigo][populacao] * 1000, 1
                ),
                "diferenca_habitante_pct": _r(p["diferenca_habitante_pct"], 1),
                "diferenca_unidade_pct": _r(p["diferenca_unidade_pct"], 1),
                "posicao_habitante": p["posicao_habitante"] if com_posicao else None,
                "posicao_unidade": p["posicao_unidade"] if com_posicao else None,
                "quadrante": p["quadrante"],
            }
        )
    return {
        "ano": ano,
        "n": len(pontos),
        "N": len(codigos),
        "mediana_habitante": _r(resultado["mediana_habitante"]),
        "mediana_unidade": _r(resultado["mediana_unidade"]),
        "pontos": sorted(linhas, key=lambda linha: linha["por_unidade"]),
        "sem_dado": [
            f"{dados.cidades[c].nome} ({dados.cidades[c].uf})" for c in codigos if c not in pontos
        ],
    }


@router.get("/posicionamento")
def posicionamento(
    consulta: Consulta = Depends(obter_consulta),
    tributo: TributoDaMatriz = "ISS",
    unidade: Unidade = "estabelecimento",
) -> dict[str, Any]:
    """Receita por habitante e por unidade, com as mesmas linhas de referência para todas as cidades."""
    escolhida = UNIDADES[unidade]
    resposta: dict[str, Any] = {
        "versao": VERSAO,
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "tributo": tributo,
        "nome": NOMES[tributo],
        "unidade": {"id": unidade, **{k: v for k, v in escolhida.items() if k != "medida"}},
        "unidades": [{"id": k, "nome": v["nome"]} for k, v in UNIDADES.items()],
        "leitura": {
            "habitante": MEDIDAS["receita_habitante"].como_dict(),
            "unidade": MEDIDAS[escolhida["medida"]].como_dict(),
        },
        "quadrantes": quadrantes_por(escolhida["por"]),
        "aviso": AVISO,
        "matriz": None,
        "motivo_sem_matriz": PAGADOR_QUE_FALTA.get(tributo),
        "fontes": [],
    }
    if tributo == "ISS":
        cadastro = CAMINHO_SETORES if unidade == "empresa_servicos" else CAMINHO_ECONOMIA
        resposta["matriz"] = montar_matriz(consulta, unidade)
        resposta["fontes"] = [
            _fonte(consulta.dados),
            *(f for f in _fontes(cadastro) if "Empresas" in f["fonte"]),
        ]
    return resposta


@router.get("/principal")
def principal(m: Mensal = Depends(obter_mensal), tributo: Tributo = "ISS") -> dict[str, Any]:
    """Imposto principal ao lado do total, nas mesmas cidades, no último ano fechado.

    Principal é o imposto sem multa, juros e dívida ativa. Só entra cidade em que a soma dos meses bate
    com a declaração anual.
    """
    consulta, dados = m.consulta, m.consulta.dados
    ano = dados.anos[-1]
    codigos = list(dict.fromkeys([*consulta.grupo, consulta.codigo_base]))
    partes = {
        c: soma
        for c in codigos
        if m.confere(c, tributo) and (soma := m.acumulado(c, ano, 12, tributo)) is not None
    }

    def por_habitante(indices: tuple[int, ...]) -> Callable[[str], float | None]:
        def medir(codigo: str) -> float | None:
            if codigo not in partes:
                return None
            soma = sum(partes[codigo][i] for i in indices)
            return soma / dados.populacao[codigo][dados.ano_populacao(ano)]

        return medir

    medidas = {
        "total": por_habitante((0, 1, 2)),
        "principal": por_habitante((0,)),
        "multas_e_juros": por_habitante((1,)),
        "divida_ativa": por_habitante((2,)),
    }
    linhas = [
        {
            **consulta.cidade(c),
            **{nome: _r(medir(c)) for nome, medir in medidas.items()},
            "parte_principal_pct": _r(_pct(partes[c][0], sum(partes[c])), 1),
        }
        for c in partes
    ]
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "tributo": tributo,
        "nome": NOMES[tributo],
        "ano": ano,
        "medidas": {nome: _comparar(consulta, medir) for nome, medir in medidas.items()},
        "linhas": sorted(linhas, key=lambda linha: -linha["total"]),
        "sem_dado": [
            {
                "cidade": f"{dados.cidades[c].nome} ({dados.cidades[c].uf})",
                "motivo": "Os meses enviados ao Tesouro não somam a declaração anual, ou faltam meses.",
            }
            for c in codigos
            if c not in partes
        ],
        "fontes": [_fonte(dados), *(f for f in _fontes(CAMINHO_MENSAL) if "Matriz" in f["fonte"])],
    }


# Piloto da pesquisa ISS-04D: seis serviços em seis cidades. Nenhuma combinação tem todos os dados.
PILOTO = {"servicos": 6, "cidades": 6, "combinacoes": 36, "prontas": 0}


def _leituras(m: Mensal) -> list[dict[str, Any]]:
    """As leituras do ISS lado a lado: o que se observa, o que é aproximação e o que ninguém publica."""
    consulta, dados = m.consulta, m.consulta.dados
    ano = dados.anos[-1]
    economia = ler(CAMINHO_ECONOMIA)["cidades"]
    setores = ler(CAMINHO_SETORES)
    ano_empresas, ano_pib = setores["ano_setores"], setores["ano_pib"]

    def por_empresa(c: str) -> float | None:
        receita = dados.valor(c, ano_empresas, "ISS", "liquida")
        empresas = economia.get(c, {}).get(str(ano_empresas), {}).get("estabelecimentos")
        return None if receita is None or not empresas else receita / empresas

    def servicos_por_habitante(c: str) -> float | None:
        valor = setores["cidades"].get(c, {}).get("valor_adicionado", {}).get("servicos_privados")
        return None if valor is None else valor / dados.populacao[c][dados.ano_populacao(ano_pib)]

    def linha(id_: str, nome: str, situacao: str, nota: str, medida: Any = None) -> dict[str, Any]:
        """Sem medida, o valor vai nulo: a tela escreve o motivo, e nunca zero."""
        ano_, comparacao = medida or (None, {"valor": None, "mediana": None, "posicao": None, "n": 0})
        return {
            "id": id_,
            "nome": nome,
            "situacao": situacao,
            "nota": nota,
            "ano": ano_,
            "N": len(consulta.grupo),
            **{k: comparacao.get(k) for k in ("valor", "mediana", "posicao", "ordem", "n")},
        }

    ordem_empresa = MEDIDAS["iss_estabelecimento"].ordem
    return [
        linha(
            "observada",
            "Receita observada, por habitante",
            "pronto",
            "O que entrou de ISS, como declarado ao Tesouro. Inclui multa, juros e dívida ativa.",
            (ano, _comparar(consulta, lambda c: dados.por_habitante(c, ano, "ISS", "liquida"))),
        ),
        linha(
            "base_economica",
            "Tamanho da economia de serviços, por habitante",
            "aproximado",
            "Valor produzido pelos serviços privados, do IBGE. Não é a base do imposto.",
            (ano_pib, _comparar(consulta, servicos_por_habitante)),
        ),
        linha(
            "por_registrada",
            "Receita por empresa registrada",
            "aproximado",
            "Conta empresas abertas de todos os setores, e não quem paga ISS.",
            (ano_empresas, _comparar(consulta, por_empresa, ordem=ordem_empresa)),
        ),
        linha("por_pagador", "Receita por empresa que paga ISS", "falta", REQUISITOS["pagadores"] + "."),
        linha("base", "Base do imposto declarada", "falta", REQUISITOS["base"] + "."),
        linha(
            "realizacao",
            "Parte do imposto devido que foi paga",
            "falta",
            "Precisa do imposto devido e do pago, do mesmo mês e do mesmo serviço.",
        ),
        linha(
            "igualada",
            "Receita com a mesma regra para todas as cidades",
            "falta",
            "Precisa da lei da época, da base, do devido e do pago. Dividir o total por uma alíquota "
            "daria um número falso.",
        ),
    ]


@router.get("/condicoes-iguais")
def condicoes_iguais(m: Mensal = Depends(obter_mensal)) -> dict[str, Any]:
    """O que já existe e o que falta para comparar o ISS com a mesma regra em todas as cidades.

    Não há arquivo com base, imposto devido e pago por serviço em nenhuma cidade. A conta está pronta em
    `services/condicoes_iguais.py`, e nenhum valor sai daqui antes de o dado existir e ser conferido.
    """
    consulta = m.consulta
    ano = consulta.dados.anos[-1]
    grupo = consulta.grupo
    cadastro = ler(CAMINHO_ALIQUOTAS)
    nomes = ler(CAMINHO_SERVICOS)
    situacao = {
        "regra": (
            "parcial",
            sum(len(cadastro["cidades"].get(c, {})) >= MINIMO_DE_SERVICOS for c in grupo),
            f"Há a alíquota que as cidades informaram ao cadastro da nota em {_br(cadastro['data_do_cadastro'])}. "
            f"Isso não prova a lei de {ano} nem mostra descontos.",
        ),
        "total": (
            "pronto",
            sum(m.confere(c, "ISS") for c in grupo),
            "A soma dos meses bate com a declaração anual.",
        ),
        "base": ("falta", 0, "Só a Prefeitura de cada cidade tem."),
        "devido": ("falta", 0, "Só a Prefeitura de cada cidade tem."),
        "pago": ("falta", 0, "A conta pública traz o total do ISS, sem o serviço nem o mês a que se refere."),
        "pagadores": ("falta", 0, "O cadastro público conta empresas abertas, e não as que pagaram."),
    }
    codigo = consulta.codigo_base
    mudancas = [
        {
            "desde": mudanca["desde"],
            "ato": mudanca["ato"],
            "url": mudanca["url"],
            "servicos": [
                {
                    "codigo": s,
                    "nome": nomes[s],
                    f"em_{ano}": aliquota_em(codigo, s, date(ano, 12, 31)),
                    "depois": aliquota_em(codigo, s, date.fromisoformat(mudanca["desde"])),
                }
                for s in mudanca["servicos"]
            ],
        }
        for mudanca in ler(CAMINHO_MUDANCAS).get(codigo, {}).get("mudancas", [])
        if int(mudanca["desde"][:4]) > ano
    ]
    return {
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "ano": ano,
        "metodo": METODO,
        "estado": "BLOQUEADO_DADOS",
        "encaminhamento": "BUSCAR_DADOS",
        "cidades_prontas": 0,
        "N": len(grupo),
        "cobertura_minima_pct": COBERTURA_MINIMA_PCT,
        "requisitos": [
            {"id": id_, "nome": nome, "estado": situacao[id_][0], "n": situacao[id_][1], "nota": situacao[id_][2]}
            for id_, nome in REQUISITOS.items()
        ],
        "leituras": _leituras(m),
        "piloto": PILOTO,
        "regras_que_mudaram_depois": mudancas,
        "fontes": [
            _fonte(consulta.dados),
            *_fontes(CAMINHO_ALIQUOTAS),
            *(f for f in _fontes(CAMINHO_MENSAL) if "Matriz" in f["fonte"]),
            *_fontes(CAMINHO_ECONOMIA),
        ],
    }


def _br(iso: str) -> str:
    return "/".join(reversed(iso.split("-")))


def posicionamento_para_ia(consulta: Consulta) -> dict[str, Any]:
    """Só a cidade avaliada, em cada forma de contar, com o aviso junto."""
    leituras = []
    for id_, unidade in UNIDADES.items():
        matriz = montar_matriz(consulta, id_)
        ponto = next((p for p in matriz["pontos"] if p["codigo_ibge"] == consulta.codigo_base), None)
        if ponto is None:
            continue
        titulos = quadrantes_por(unidade["por"])
        leituras.append(
            {
                "conta": unidade["rotulo"],
                "ano": matriz["ano"],
                "valor": ponto["por_unidade"],
                "mediana_das_outras_cidades": matriz["mediana_unidade"],
                "posicao": ponto["posicao_unidade"],
                "ordem": MEDIDAS[unidade["medida"]].ordem,
                "iss_por_habitante": ponto["por_habitante"],
                "iss_por_habitante_mediana": matriz["mediana_habitante"],
                "onde_fica": titulos[ponto["quadrante"]]["titulo"] if ponto["quadrante"] else None,
                "n": matriz["n"],
            }
        )
    return {"aviso": AVISO, "leituras": leituras}
