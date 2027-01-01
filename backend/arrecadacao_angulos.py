"""Cada tributo por mais de um ângulo, e o antes e depois das reduções do ISS.

A receita por habitante sozinha não diz se mais gente paga ou se cada um paga mais. Aqui a regra de
cobrança, quem paga, o valor por pagador e o valor por habitante aparecem juntos. Nas reduções, as
empresas do setor são comparadas com as de cidades que seguem com a alíquota antiga. Nada aqui prova
causa nem recomenda mudar alíquota.
"""

from __future__ import annotations

from collections.abc import Callable
from statistics import median, quantiles
from typing import Any

from fastapi import Depends

from .arrecadacao import NOMES, Consulta, _fonte, _pct, _r, obter_consulta
from .arrecadacao_aliquotas import MINIMO_DE_SERVICOS, repete, router, uma_aliquota
from .arrecadacao_investigacoes import NOMES_TAXAS
from .arrecadacao_s2 import _comparar, _fontes
from .services.arrecadacao_aliquotas import CAMINHO_ALIQUOTAS, CAMINHO_MUDANCAS, CAMINHO_SERVICOS
from .services.arrecadacao_angulos import CAMINHO_ANGULOS, CAMINHO_EMPRESAS
from .services.arrecadacao_complementos import CAMINHO_ECONOMIA, ler
from .services.arrecadacao_investigacoes import CAMINHO_TAXAS
from .services.medidas_arrecadacao import posicao

LINHAS = ("ISS", "IPTU", "ITBI", "fiscalizacao", "sanitaria", "COSIP")
ANO_INICIO = 2022
# Mudança menor que esta, em %, é lida como estável.
ESTAVEL_PCT = 1
# Com menos empresas que isso na partida, uma abertura ou um fechamento muda demais a porcentagem.
MINIMO_NA_COMPARACAO = 10
POUCAS_EMPRESAS = 50
MINIMO_DE_CIDADES = 10
FORA_DO_SIMPLES = 0


def _rumo(variacao: float | None) -> str | None:
    if variacao is None:
        return None
    if abs(variacao) < ESTAVEL_PCT:
        return "igual"
    return "mais" if variacao > 0 else "menos"


def ler_angulos(base: float | None, por_pagador: float | None, por_habitante: float | None) -> str:
    """Frase fixa a partir dos sinais. Descreve, sem dizer o motivo nem o que fazer."""
    habitante = {
        "mais": "A cidade recebe mais por habitante",
        "menos": "A cidade recebe menos por habitante",
        "igual": "A receita por habitante ficou estável",
        None: "Sem dado da receita por habitante",
    }[_rumo(por_habitante)]
    if base is None or por_pagador is None:
        return f"{habitante}. Falta saber se mudou o número de quem paga ou o valor de cada um."
    quem = {"mais": "a base cresceu", "menos": "a base diminuiu", "igual": "a base é a mesma"}
    cada = {"mais": "cada um paga mais", "menos": "cada um paga menos", "igual": "cada um paga o mesmo"}
    return f"{habitante}: {quem[_rumo(base)]}, e {cada[_rumo(por_pagador)]}, em média."


def _crescimento(antes: float | None, depois: float | None) -> float | None:
    return None if antes is None or depois is None or antes <= 0 else (depois / antes - 1) * 100


def _linhas(consulta: Consulta) -> list[dict[str, Any]]:
    dados, codigo = consulta.dados, consulta.codigo_base
    taxas = ler(CAMINHO_TAXAS)["cidades"]
    empresas = {
        int(a): v["estabelecimentos"]
        for a, v in ler(CAMINHO_ECONOMIA)["cidades"].get(codigo, {}).items()
        if v.get("estabelecimentos") is not None
    }
    textos = ler(CAMINHO_ANGULOS)["cidades"].get(codigo, {})
    mudancas = ler(CAMINHO_MUDANCAS).get(codigo)
    fonte_empresas = next(f for f in _fontes(CAMINHO_ECONOMIA) if "9509" in f["fonte"])

    def receita(c: str, ano: int, tipo: str) -> float | None:
        if tipo in NOMES_TAXAS:
            valor = taxas.get(c, {}).get(str(ano), {}).get(tipo)
        else:
            valor = dados.valor(c, ano, tipo, "liquida")
        return None if valor is None else valor * dados.fator_real(ano, "real")

    def por_habitante(c: str, ano: int, tipo: str) -> float | None:
        valor = receita(c, ano, tipo)
        return None if valor is None else valor / dados.populacao[c][dados.ano_populacao(ano)]

    saida = []
    for tipo in LINHAS:
        texto = textos.get(tipo, {})
        pagadores = texto.get("pagadores")
        regra = {k: texto.get(k) for k in ("regra", "mudanca", "ato", "url")}
        falta = texto.get("falta", "A regra de cobrança e quem paga, nesta cidade.")
        if tipo == "ISS":
            falta = "Quantas empresas pagam o ISS de fato e quanto cada serviço recolhe. Só a Prefeitura tem."
            pagadores = {
                "nome": "Empresas e filiais em atividade",
                "anos": {str(a): v for a, v in empresas.items()},
                "nota": "É aproximação: conta empresas de todos os setores, e não só as que pagam ISS.",
                "fontes": [{"ano": max(empresas), **fonte_empresas}],
            } if empresas else None
            if mudancas:
                total = sum(len(m["servicos"]) for m in mudancas["mudancas"])
                regra = {
                    "regra": "De 2% a 5% do valor do serviço, conforme o serviço.",
                    "mudanca": f"{total} dos {len(ler(CAMINHO_SERVICOS))} serviços tiveram redução "
                    "desde 2022. "
                    + ("Nenhum teve aumento." if mudancas["base"]["aumentos"] == 0 else ""),
                    "ato": mudancas["base"]["ato"],
                    "url": mudancas["base"]["url"],
                }
        fim = dados.anos[-1]
        contagem = {int(a): v for a, v in (pagadores or {}).get("anos", {}).items()}
        if contagem:
            # Receita e contagem sempre do mesmo ano.
            fim = min(fim, max(contagem))
        base_de, base_ate = contagem.get(ANO_INICIO), contagem.get(fim)

        def por_pagador(ano: int, t: str = tipo, c: dict[int, int] = contagem) -> float | None:
            valor = receita(codigo, ano, t)
            return None if valor is None or not c.get(ano) else valor / c[ano]

        def variacao(c: str, t: str = tipo, f: int = fim) -> float | None:
            return _crescimento(por_habitante(c, ANO_INICIO, t), por_habitante(c, f, t))

        cada_de, cada_ate = por_pagador(ANO_INICIO), por_pagador(fim)
        habitante = variacao(codigo)
        variacao_base = _crescimento(base_de, base_ate)
        variacao_cada = _crescimento(cada_de, cada_ate)
        saida.append(
            {
                "tipo": tipo,
                "nome": NOMES_TAXAS.get(tipo) or NOMES[tipo],
                "ano_inicio": ANO_INICIO,
                "ano_fim": fim,
                **regra,
                "pagadores": None
                if base_de is None or base_ate is None
                else {
                    "nome": pagadores["nome"],
                    "nota": pagadores["nota"],
                    "fontes": pagadores["fontes"],
                    "inicio": base_de,
                    "fim": base_ate,
                    "variacao": _r(variacao_base, 1),
                },
                "por_pagador": None
                if cada_de is None or cada_ate is None
                else {"inicio": _r(cada_de), "fim": _r(cada_ate), "variacao": _r(variacao_cada, 1)},
                "por_habitante": {
                    "inicio": _r(por_habitante(codigo, ANO_INICIO, tipo)),
                    "fim": _r(por_habitante(codigo, fim, tipo)),
                    **_comparar(consulta, variacao, 1),
                },
                "leitura": ler_angulos(variacao_base, variacao_cada, habitante),
                "falta": falta,
            }
        )
    return saida


def cidades_sem_reducao(
    cidade: str, servicos: list[str], aliquota: float, com_repetidas: bool = False
) -> list[str]:
    """Cidades que hoje cobram, em todos esses serviços, o que a cidade avaliada cobrava antes.

    O cadastro é uma foto: não diz se a cidade já cobrou menos. Como 5% é o teto da lei federal, quem
    está em 5% não pode ter vindo de uma alíquota maior.
    """
    return [
        c
        for c, v in ler(CAMINHO_ALIQUOTAS)["cidades"].items()
        if c != cidade
        and len(v) >= MINIMO_DE_SERVICOS
        and all(uma_aliquota(v.get(s)) == aliquota for s in servicos)
        and (com_repetidas or not repete(v))
    ]


def situar(proprio: float | None, outras: list[float]) -> dict[str, Any]:
    """A cidade entre as outras: cidade do meio, metade central e posição, da maior alta para a menor."""
    if proprio is None or len(outras) < MINIMO_DE_CIDADES:
        return {
            "valor": _r(proprio, 1), "mediana": None, "baixo": None, "alto": None,
            "posicao": None, "n": len(outras), "lugar": None,
        }
    baixo, _, alto = quantiles(outras, n=4, method="inclusive")
    lugar = "acima" if proprio > alto else "abaixo" if proprio < baixo else "no_meio"
    return {
        "valor": _r(proprio, 1),
        "mediana": _r(median(outras), 1),
        "baixo": _r(baixo, 1),
        "alto": _r(alto, 1),
        "posicao": posicao([proprio, *outras], proprio, "maior"),
        "n": len(outras),
        "lugar": lugar,
    }


def _conclusao(depois: dict[str, Any], antes: dict[str, Any], anos: int) -> dict[str, str]:
    """O que dá para dizer da base. Nunca diz que a redução causou a diferença."""
    if depois["lugar"] is None:
        return {"id": "sem_comparacao", "texto": "Não há cidades bastantes para comparar."}
    if anos < 2:
        return {"id": "cedo", "texto": "Ainda é cedo: a redução tem menos de um ano."}
    if depois["lugar"] == "no_meio":
        return {
            "id": "sem_diferenca",
            "texto": "Não se vê efeito na quantidade de empresas: ela mudou como nas cidades que não "
            "reduziram.",
        }
    if depois["lugar"] == antes["lugar"]:
        rumo = "mais" if depois["lugar"] == "acima" else "menos"
        return {
            "id": "ja_era_assim",
            "texto": f"A quantidade cresceu {rumo} que nas cidades que não reduziram, mas já era assim "
            "antes da redução.",
        }
    if depois["lugar"] == "acima":
        return {
            "id": "cresceu_mais",
            "texto": "Depois da redução, a quantidade de empresas cresceu mais que nas cidades que não "
            "reduziram. É um sinal a favor, não uma prova.",
        }
    return {
        "id": "cresceu_menos",
        "texto": "Depois da redução, a quantidade de empresas cresceu menos que nas cidades que não "
        "reduziram.",
    }


def _receita_do_setor(mudanca: dict[str, Any], consulta: Consulta, de: float, para: float) -> Any:
    """Receita antes e depois sem inflação, e o valor de serviços que ela representa em cada alíquota."""
    registro = mudanca.get("receita")
    if registro is None:
        return None
    pontos = {
        quando: registro[quando]["valor"] * consulta.dados.fator_real(registro[quando]["ano"], "real")
        for quando in ("antes", "depois")
    }
    servicos = {"antes": pontos["antes"] / de * 100, "depois": pontos["depois"] / para * 100}
    return {
        "ano_antes": registro["antes"]["ano"],
        "ano_depois": registro["depois"]["ano"],
        "ano_precos": consulta.dados.anos[-1],
        "antes": _r(pontos["antes"]),
        "depois": _r(pontos["depois"]),
        "variacao": _r(_crescimento(pontos["antes"], pontos["depois"]), 1),
        "servicos_antes": _r(servicos["antes"]),
        "servicos_depois": _r(servicos["depois"]),
        "servicos_variacao": _r(_crescimento(servicos["antes"], servicos["depois"]), 1),
        **{k: registro[k] for k in ("fonte", "url", "limite")},
    }


def _reducao(
    mudanca: dict[str, Any], anteriores: dict[str, float], consulta: Consulta
) -> dict[str, Any]:
    codigo = consulta.codigo_base
    empresas = ler(CAMINHO_EMPRESAS)["cidades"]
    atuais = ler(CAMINHO_ALIQUOTAS)["cidades"].get(codigo, {})
    comparados = mudanca["servicos_comparados"]
    de = anteriores[comparados[0]]
    para = uma_aliquota(atuais.get(comparados[0])) or de
    setor = mudanca["id"]
    anos = sorted(int(a) for a in empresas[codigo][setor])
    partida, fim = int(mudanca["antes"][:4]), anos[-1]
    passados = fim - partida
    previo = max(anos[0], partida - passados)

    def contar(c: str, ano: int, regimes: tuple[int, ...] = (FORA_DO_SIMPLES,)) -> int:
        return sum(empresas[c][setor][str(ano)][r] for r in regimes)

    def medir(grupo: list[str], de_ano: int, ate: int, contar_: Callable[[str, int], int]) -> dict[str, Any]:
        outras = [
            v
            for c in grupo
            if contar_(c, de_ano) >= MINIMO_NA_COMPARACAO
            and (v := _crescimento(contar_(c, de_ano), contar_(c, ate))) is not None
        ]
        return {
            "de": de_ano,
            "ate": ate,
            "inicio": contar_(codigo, de_ano),
            "fim": contar_(codigo, ate),
            **situar(_crescimento(contar_(codigo, de_ano), contar_(codigo, ate)), outras),
        }

    def todas(c: str, ano: int) -> int:
        return contar(c, ano, (0, 1, 2))

    grupo = cidades_sem_reducao(codigo, comparados, de)
    depois = medir(grupo, partida, fim, contar)
    antes = medir(grupo, previo, partida, contar)
    # As mesmas contas de outro jeito: a conclusão só é firme se todas dão o mesmo lugar.
    outras = [
        {
            "nome": "Com as cidades que repetem 5% em quase todos os serviços",
            **medir(cidades_sem_reducao(codigo, comparados, de, True), partida, fim, contar),
        },
        {"nome": "Com as empresas do Simples e os MEI", **medir(grupo, partida, fim, todas)},
    ]
    if passados > 1:
        outras.append({"nome": f"Só até {fim - 1}", **medir(grupo, partida, fim - 1, contar)})
    return {
        "id": setor,
        "titulo": mudanca["titulo"],
        "desde": mudanca["desde"],
        "ato": mudanca["ato"],
        "url": mudanca["url"],
        "aliquota_antes": de,
        "aliquota_depois": para,
        "equilibrio_pct": _r((de / para - 1) * 100, 1),
        "fora_da_conta": mudanca["fora_da_conta"],
        "limite": mudanca["limite"],
        "depois": depois,
        "antes": antes,
        "outras_leituras": outras,
        "firme": all(o["lugar"] == depois["lugar"] for o in outras),
        "serie": [{"ano": a, "fora": contar(codigo, a), "todas": todas(codigo, a)} for a in anos],
        "poucas": depois["inicio"] < POUCAS_EMPRESAS,
        "conclusao": _conclusao(depois, antes, passados),
        "receita": _receita_do_setor(mudanca, consulta, de, para),
        "estimativa_de_queda": mudanca.get("estimativa_de_queda"),
    }


@router.get("/angulos")
def angulos(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any]:
    """Regra, quem paga, valor por pagador e por habitante em cada tributo, sem inflação."""
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "ano_precos": consulta.dados.anos[-1],
        "linhas": _linhas(consulta),
        "fontes": [_fonte(consulta.dados)],
    }


@router.get("/reducoes")
def reducoes(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any]:
    """Empresas dos setores com ISS reduzido, antes e depois, ao lado de cidades que não reduziram.

    O grupo de comparação não segue o filtro da tela: são as cidades do módulo que seguem com a
    alíquota antiga. Fora do Simples é onde a alíquota da cidade vale.
    """
    registro = ler(CAMINHO_MUDANCAS).get(consulta.codigo_base)
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "minimo_de_empresas": MINIMO_NA_COMPARACAO,
        "reducoes": []
        if registro is None
        else [
            _reducao(m, registro["aliquotas_anteriores"], consulta) for m in registro["mudancas"]
        ],
        "fontes": [*_fontes(CAMINHO_EMPRESAS), *_fontes(CAMINHO_ALIQUOTAS)],
    }


def _pct(valor: float) -> str:
    return f"{valor:+.1f}%".replace(".", ",")


def _reais(valor: float) -> str:
    return "R$ " + f"{valor:,.2f}".translate(str.maketrans(",.", ".,"))


def _angulos_por_extenso(x: dict[str, Any]) -> str:
    """Uma frase por tributo: com campos soltos, a IA já leu percentual como reais e trocou de taxa."""
    hab, pag, por_pag = x["por_habitante"], x["pagadores"], x["por_pagador"]
    partes = [f"{x['nome']}, de {x['ano_inicio']} a {x['ano_fim']}, sem inflação."]
    partes.append(f"Quem paga: {_pct(pag['variacao'])}." if pag else "Quem paga: sem dado.")
    partes.append(f"Valor por pagador: {_pct(por_pag['variacao'])}." if por_pag else "Valor por pagador: sem dado.")
    if hab["valor"] is None:
        partes.append("Valor por habitante: sem dado.")
    else:
        partes.append(
            f"Valor por habitante: de {_reais(hab['inicio'])} para {_reais(hab['fim'])} ({_pct(hab['valor'])})."
        )
    if hab["mediana"] is not None:
        partes.append(f"No mesmo período, o valor por habitante na cidade do meio variou {_pct(hab['mediana'])}.")
    return " ".join(partes)


def angulos_para_ia(consulta: Consulta) -> dict[str, Any]:
    """Os ângulos de cada tributo e o resultado das reduções, com o que não dá para concluir."""
    registro = reducoes(consulta)["reducoes"]
    return {
        "regra": "Falar de arrecadação maior ou menor sempre com o valor por pagador e por habitante. Se "
        "faltar um deles, dizer o que falta.",
        "tributos": [
            {
                "nome": x["nome"],
                "periodo": f"{x['ano_inicio']} a {x['ano_fim']}, sem inflação",
                "regra_de_cobranca": x["regra"],
                "mudanca_na_regra": x["mudanca"],
                "quatro_angulos": _angulos_por_extenso(x),
                "aviso_dos_pagadores": x["pagadores"] and x["pagadores"]["nota"],
                "leitura": x["leitura"],
                "falta": x["falta"],
            }
            for x in _linhas(consulta)
        ],
        "reducoes_do_iss": [
            {
                "setor": r["titulo"],
                "desde": r["desde"],
                "aliquota": f"de {r['aliquota_antes']:g}% para {r['aliquota_depois']:g}%",
                "conclusao": r["conclusao"]["texto"],
                "empresas_fora_do_simples": {
                    "em_joinville": {k: r["depois"][k] for k in ("de", "ate", "inicio", "fim")},
                    "variacao_em_joinville_pct": r["depois"]["valor"],
                    "cidades_que_seguem_em_5_pct": {
                        "quantas": r["depois"]["n"],
                        "variacao_da_cidade_do_meio_pct": r["depois"]["mediana"],
                    },
                },
                "limite": r["limite"],
                "receita": r["receita"],
            }
            for r in registro
        ],
        "aviso": "Não prova que a redução causou aumento ou queda. Não recomendar mudança de alíquota.",
    }
