"""Consultas do módulo de Arrecadação: receita por tributo, com comparação entre cidades.

Só leitura e só contas oficiais. Não há alvo, cor de desempenho nem recomendação: a posição 1 é o
maior valor, sem juízo de bom ou ruim. Metas e cobranças ficam em Gestão. A mediana é a das outras
cidades do grupo: a cidade avaliada não entra na própria referência (CP-02).
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from functools import lru_cache
from threading import Lock
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    ArrecadacaoLote,
    ArrecadacaoPopulacao,
    IndicePreco,
    Municipio,
    ReceitaTributaria,
)
from .services.arrecadacao_complementos import ler
from .services.benchmark import classificar_confianca_amostral
from .services.cidades_arrecadacao import CAMINHO_CIDADES_MAIORES
from .services.medidas_arrecadacao import mediana_das_outras, posicao
from .services.memoria_temporaria import MemoriaTemporaria
from .services.receitas_tributarias import COMPONENTES, TOTAL, TRIBUTOS, montar_receita

router = APIRouter(prefix="/api/v1/arrecadacao", tags=["Arrecadação"])

JOINVILLE = "4209102"
POP_MIN_PADRAO = 500_000
POP_MAX_PADRAO = 1_000_000
# A tela manda este número quando a faixa não tem limite de cima.
SEM_TETO = 50_000_000
# O grupo por população usa sempre o mesmo ano, para não mudar de cidade ao trocar o período.
ANO_POPULACAO_GRUPO = 2025
ANO_CENSO = 2022
MINIMO_PARA_POSICAO = 17

DEDUCAO_ALTA_PCT = 10
DIFERENCA_SOMA_PCT = 5
VARIACAO_ALTA_PCT = 60
VARIACAO_QUEDA_PCT = -40

NOMES = {
    "ISS": "ISS",
    "IPTU": "IPTU",
    "ITBI": "ITBI",
    "IRRF": "Imposto de renda retido",
    "TAXAS": "Taxas",
    "COSIP": "COSIP",
    TOTAL: "Impostos e taxas",
}
MOTIVOS = {
    "nao_informado_na_dca": "A cidade não informou esta conta ao Tesouro",
    "nao_coletado": "Declaração da cidade não coletada",
    "nao_enviada": "A cidade não enviou a declaração do ano ao Tesouro",
}

Tributo = Literal["ISS", "IPTU", "ITBI", "IRRF", "TAXAS", "COSIP", "TOTAL_IMPOSTOS_TAXAS"]
Base = Literal["liquida", "bruta"]
Precos = Literal["nominal", "real"]


@dataclass
class Dados:
    """Lotes publicados e as cidades que só existem em arquivo, já em memória."""

    lotes: dict[str, ArrecadacaoLote]
    cidades: dict[str, Municipio]
    receitas: dict[tuple[str, int, str], ReceitaTributaria]
    populacao: dict[str, dict[int, int]]
    ipca: dict[int, float]
    anos: list[int] = field(default_factory=list)

    def valor(self, codigo: str, ano: int, tributo: str, base: str) -> float | None:
        linha = self.receitas.get((codigo, ano, tributo))
        if linha is None:
            return None
        valor = linha.valor_liquido if base == "liquida" else linha.valor_bruto
        return None if valor is None else float(valor)

    def motivo(self, codigo: str, ano: int, tributo: str) -> str:
        linha = self.receitas.get((codigo, ano, tributo))
        return MOTIVOS[linha.situacao_dado if linha else "nao_coletado"]

    def ano_populacao(self, ano: int) -> int:
        """Ano da população usada. O IBGE não publicou 2023: vale a de 2024, como no Siconfi."""
        return min(a for a in next(iter(self.populacao.values())) if a >= ano)

    def por_habitante(self, codigo: str, ano: int, tributo: str, base: str) -> float | None:
        valor = self.valor(codigo, ano, tributo, base)
        return None if valor is None else valor / self.populacao[codigo][self.ano_populacao(ano)]

    def fator_real(self, ano: int, precos: str) -> float:
        return self.ipca[self.anos[-1]] / self.ipca[ano] if precos == "real" else 1.0


@lru_cache(maxsize=1)
def _cidades_maiores() -> tuple[
    dict[str, Municipio], dict[tuple[str, int, str], ReceitaTributaria], dict[str, dict[int, int]]
]:
    """Cidades que só este módulo usa, lidas do arquivo oficial. Nunca vão para o banco."""
    doc = ler(CAMINHO_CIDADES_MAIORES)
    cidades = {
        c: Municipio(codigo_ibge=c, nome=v["nome"], uf=v["uf"], is_principal=False)
        for c, v in doc["cidades"].items()
    }
    receitas = {
        (codigo, int(ano), tributo): montar_receita(
            codigo, ano, tributo, None if tributos is None else tributos[tributo],
            ausencia="nao_enviada" if tributos is None else "nao_informado_na_dca",
        )
        for codigo, por_ano in doc["receitas"].items()
        for ano, tributos in por_ano.items()
        for tributo in TRIBUTOS
    }
    populacao = {c: {int(a): p for a, p in v.items()} for c, v in doc["populacao"].items()}
    return cidades, receitas, populacao


# O arquivo de receitas só é carregado quando o servidor inicia, e toda tela do módulo usa a base inteira.
memoria_dados = MemoriaTemporaria(validade_s=3600, copiar=False)
_uma_leitura_por_vez = Lock()


def obter_dados(db: Session = Depends(get_db)) -> Dados:
    """Base do módulo, guardada por até uma hora no servidor publicado. Ninguém pode alterá-la."""
    if db.get_bind().dialect.name == "sqlite":
        return _ler_dados(db)
    # As telas abrem com vários pedidos juntos: o primeiro lê o banco e os outros aproveitam.
    with _uma_leitura_por_vez:
        return memoria_dados.obter("dados", lambda: _ler_dados(db))


def _ler_dados(db: Session) -> Dados:
    lotes = {
        lote.conjunto: lote
        for lote in db.query(ArrecadacaoLote).filter_by(situacao="publicado")
    }
    if not {"DCA_IC", "POPULACAO", "IPCA"} <= lotes.keys():
        raise HTTPException(503, "Os dados de arrecadação ainda não foram carregados.")

    receitas = {
        (r.codigo_ibge, int(r.periodo), r.tributo): r
        for r in db.query(ReceitaTributaria).filter_by(
            lote_id=lotes["DCA_IC"].id, origem="total"
        )
    }
    populacao: dict[str, dict[int, int]] = defaultdict(dict)
    for p in db.query(ArrecadacaoPopulacao).filter_by(lote_id=lotes["POPULACAO"].id):
        populacao[p.codigo_ibge][p.ano] = p.populacao
    meses: dict[int, list[float]] = defaultdict(list)
    for i in db.query(IndicePreco).filter_by(lote_id=lotes["IPCA"].id, indice="IPCA"):
        meses[int(i.periodo[:4])].append(i.numero_indice)
    cidades = {
        m.codigo_ibge: m
        for m in db.query(Municipio).filter(Municipio.codigo_ibge.in_(populacao))
    }
    # Soltas da sessão, as linhas continuam legíveis depois que o pedido termina.
    for linha in (*lotes.values(), *receitas.values(), *cidades.values()):
        db.expunge(linha)
    demais, receitas_demais, populacao_demais = _cidades_maiores()
    return Dados(
        lotes=lotes,
        cidades={**demais, **cidades},
        receitas={**receitas_demais, **receitas},
        populacao={**populacao_demais, **populacao},
        ipca={ano: sum(v) / len(v) for ano, v in meses.items()},
        anos=sorted({ano for _, ano, _ in receitas}),
    )


@dataclass
class Consulta:
    """Filtros comuns às telas: cidade de referência, grupo de comparação e tipo de valor."""

    dados: Dados
    codigo_base: str
    grupo: list[str]
    descricao: str
    base: str

    def resumo_grupo(self) -> dict[str, Any]:
        return {
            "descricao": self.descricao,
            "total": len(self.grupo),
            "inclui_cidade_base": self.codigo_base in self.grupo,
            "ano_populacao": ANO_POPULACAO_GRUPO,
            "minimo_para_posicao": MINIMO_PARA_POSICAO,
        }

    def cidade(self, codigo: str) -> dict[str, Any]:
        m = self.dados.cidades[codigo]
        return {
            "codigo_ibge": codigo,
            "nome": m.nome,
            "uf": m.uf,
            "populacao": self.dados.populacao[codigo][ANO_POPULACAO_GRUPO],
        }

    def comparar(self, ano: int, tributo: str) -> dict[str, Any]:
        """Mediana das outras cidades, posição e cobertura por habitante."""
        valores = {
            c: v
            for c in self.grupo
            if (v := self.dados.por_habitante(c, ano, tributo, self.base)) is not None
        }
        n, total = len(valores), len(self.grupo)
        proprio = valores.get(self.codigo_base)
        lugar = None
        if proprio is not None and n >= MINIMO_PARA_POSICAO:
            lugar = posicao(list(valores.values()), proprio, "maior")
        return {
            "mediana": mediana_das_outras(valores, self.codigo_base),
            "posicao": lugar,
            "n": n,
            "N": total,
            "confianca": classificar_confianca_amostral(n, total),
        }


def _codigos(texto: str, dados: Dados) -> list[str]:
    codigos = list(dict.fromkeys(c.strip() for c in texto.split(",") if c.strip()))
    if fora := [c for c in codigos if c not in dados.cidades]:
        raise HTTPException(422, f"Cidades sem dados de arrecadação: {', '.join(fora)}")
    return codigos


def obter_consulta(
    dados: Dados = Depends(obter_dados),
    codigo_base: str = Query(default=JOINVILLE, pattern=r"^\d{7}$"),
    pop_min: int = Query(default=POP_MIN_PADRAO, ge=0),
    pop_max: int = Query(default=POP_MAX_PADRAO, ge=0),
    codigos_pares: str | None = Query(
        default=None, max_length=2000, description="Códigos do IBGE separados por vírgula"
    ),
    base: Base = "liquida",
) -> Consulta:
    if codigo_base not in dados.cidades:
        raise HTTPException(404, "Cidade sem dados de arrecadação.")
    if codigos_pares is not None:
        grupo = list(dict.fromkeys([codigo_base, *_codigos(codigos_pares, dados)]))
        descricao = "Cidades escolhidas"
    else:
        if pop_min > pop_max:
            raise HTTPException(422, "A população mínima deve ser menor que a máxima.")
        grupo = [
            c
            for c in dados.cidades
            if pop_min <= dados.populacao[c][ANO_POPULACAO_GRUPO] <= pop_max
        ]
        faixa = f"{pop_min:,} a {pop_max:,}".replace(",", ".")
        descricao = (
            f"Cidades com mais de {pop_min:,} habitantes".replace(",", ".")
            if pop_max >= SEM_TETO
            else f"Cidades de {faixa} habitantes"
        )
    return Consulta(dados, codigo_base, grupo, descricao, base)


def _ano(dados: Dados, ano: int | None) -> int:
    if ano is None:
        return dados.anos[-1]
    if ano not in dados.anos:
        raise HTTPException(422, f"Há dados de {dados.anos[0]} a {dados.anos[-1]}.")
    return ano


def _r(valor: float | None, casas: int = 2) -> float | None:
    return None if valor is None else round(valor, casas)


def _pct(parte: float | None, todo: float | None) -> float | None:
    return None if parte is None or not todo else parte / todo * 100


def _alertas(dados: Dados, codigo: str) -> list[dict[str, Any]]:
    """Valores atípicos da cidade. São mostrados como estão na fonte, sem correção."""
    alertas = []

    def incluir(ano: int, tributo: str, tipo: str, texto: str) -> None:
        alertas.append(
            {
                "codigo_ibge": codigo,
                "cidade": f"{dados.cidades[codigo].nome} ({dados.cidades[codigo].uf})",
                "ano": ano,
                "tributo": tributo,
                "tipo": tipo,
                "texto": texto,
            }
        )

    for tributo in TRIBUTOS:
        anterior: float | None = None
        for ano in dados.anos:
            liquido = dados.valor(codigo, ano, tributo, "liquida")
            bruto = dados.valor(codigo, ano, tributo, "bruta")
            variacao = _pct(liquido, anterior)
            if variacao is not None:
                variacao -= 100
                if variacao > VARIACAO_ALTA_PCT or variacao < VARIACAO_QUEDA_PCT:
                    sentido = "Alta" if variacao > 0 else "Queda"
                    incluir(
                        ano,
                        tributo,
                        "variacao_atipica",
                        f"{sentido} de {abs(variacao):.0f}% sobre {ano - 1}",
                    )
            if bruto and liquido is not None:
                deduzido = _pct(bruto - liquido, bruto) or 0
                if deduzido > DEDUCAO_ALTA_PCT:
                    texto = f"{deduzido:.1f}".replace(".", ",")
                    incluir(ano, tributo, "deducao_alta", f"{texto}% do valor bruto foi deduzido")
            anterior = liquido

    for ano in dados.anos:
        partes = [dados.valor(codigo, ano, t, "liquida") for t in COMPONENTES]
        total = dados.valor(codigo, ano, TOTAL, "liquida")
        # Com parcela ausente, a soma fica menor por falta de dado, e não por erro.
        if total and all(p is not None for p in partes):
            diferenca = sum(p for p in partes if p is not None) / total * 100 - 100
            if abs(diferenca) > DIFERENCA_SOMA_PCT:
                texto = f"{abs(diferenca):.1f}".replace(".", ",")
                lado = "abaixo" if diferenca < 0 else "acima"
                incluir(
                    ano, TOTAL, "soma_nao_fecha", f"A soma dos tributos fica {texto}% {lado} do total"
                )
    return alertas


def _fonte(dados: Dados) -> dict[str, Any]:
    lote = dados.lotes["DCA_IC"]
    return {"fonte": lote.fonte, "url": lote.url, "coletado_em": lote.coletado_em.date().isoformat()}


@router.get("/cidades")
def cidades(dados: Dados = Depends(obter_dados)) -> list[dict[str, Any]]:
    """Cidades com dados no módulo e a população que define o grupo por porte."""
    lista = [
        {
            "codigo_ibge": m.codigo_ibge,
            "nome": m.nome,
            "uf": m.uf,
            "is_principal": m.is_principal,
            "populacao": dados.populacao[m.codigo_ibge][ANO_POPULACAO_GRUPO],
            "ano_populacao": ANO_POPULACAO_GRUPO,
        }
        for m in dados.cidades.values()
    ]
    return sorted(lista, key=lambda c: c["nome"])


@router.get("/resumo")
def resumo(
    consulta: Consulta = Depends(obter_consulta), ano: int | None = None
) -> dict[str, Any]:
    """Um ano da cidade: cada tributo por habitante, posição no grupo e peso no total."""
    dados, codigo = consulta.dados, consulta.codigo_base
    ano = _ano(dados, ano)
    alertas = _alertas(dados, codigo)

    def quadro(tributo: str) -> dict[str, Any]:
        valor = dados.valor(codigo, ano, tributo, consulta.base)
        comparacao = consulta.comparar(ano, tributo)
        # A COSIP não faz parte do total de impostos e taxas: não tem participação nele.
        participacao = participacao_mediana = None
        if tributo in COMPONENTES:
            participacao = _pct(valor, dados.valor(codigo, ano, TOTAL, consulta.base))
            pesos = {
                c: p
                for c in consulta.grupo
                if (
                    p := _pct(
                        dados.valor(c, ano, tributo, consulta.base),
                        dados.valor(c, ano, TOTAL, consulta.base),
                    )
                )
                is not None
            }
            participacao_mediana = mediana_das_outras(pesos, codigo)
        return {
            "tributo": tributo,
            "nome": NOMES[tributo],
            "valor": _r(valor),
            "valor_bruto": _r(dados.valor(codigo, ano, tributo, "bruta")),
            "valor_liquido": _r(dados.valor(codigo, ano, tributo, "liquida")),
            "por_habitante": _r(dados.por_habitante(codigo, ano, tributo, consulta.base)),
            "motivo_ausencia": dados.motivo(codigo, ano, tributo) if valor is None else None,
            "participacao_pct": _r(participacao, 1),
            "participacao_mediana_pct": _r(participacao_mediana, 1),
            **comparacao,
            "mediana": _r(comparacao["mediana"]),
            "alertas": [a for a in alertas if a["ano"] == ano and a["tributo"] == tributo],
        }

    return {
        "ano": ano,
        "anos_disponiveis": dados.anos,
        "base": consulta.base,
        "cidade": consulta.cidade(codigo),
        "ano_populacao": dados.ano_populacao(ano),
        "grupo": consulta.resumo_grupo(),
        "total": quadro(TOTAL),
        "tributos": [quadro(t) for t in COMPONENTES],
        "cosip": quadro("COSIP"),
        "fonte": _fonte(dados),
    }


@router.get("/serie")
def serie(
    consulta: Consulta = Depends(obter_consulta),
    tributo: Tributo = TOTAL,
    precos: Precos = "nominal",
) -> dict[str, Any]:
    """Evolução anual da cidade e da mediana do grupo. Ano sem dado fica nulo, sem interpolação."""
    dados, codigo = consulta.dados, consulta.codigo_base
    pontos = []
    for ano in dados.anos:
        fator = dados.fator_real(ano, precos)
        valor = dados.valor(codigo, ano, tributo, consulta.base)
        habitante = dados.por_habitante(codigo, ano, tributo, consulta.base)
        comparacao = consulta.comparar(ano, tributo)
        mediana = comparacao["mediana"]
        ano_populacao = dados.ano_populacao(ano)
        pontos.append(
            {
                "ano": ano,
                "valor": _r(None if valor is None else valor * fator),
                "por_habitante": _r(None if habitante is None else habitante * fator),
                "motivo_ausencia": dados.motivo(codigo, ano, tributo) if valor is None else None,
                "populacao": dados.populacao[codigo][ano_populacao],
                "ano_populacao": ano_populacao,
                **comparacao,
                "mediana": _r(None if mediana is None else mediana * fator),
            }
        )
    return {
        "tributo": tributo,
        "nome": NOMES[tributo],
        "base": consulta.base,
        "precos": precos,
        "ano_precos": dados.anos[-1] if precos == "real" else None,
        "cidade": consulta.cidade(codigo),
        "grupo": consulta.resumo_grupo(),
        "pontos": pontos,
        "ano_censo": ANO_CENSO,
        "alertas": [a for a in _alertas(dados, codigo) if a["tributo"] == tributo],
        "fonte": _fonte(dados),
    }


@router.get("/comparacao")
def comparacao(
    consulta: Consulta = Depends(obter_consulta),
    tributo: Tributo = TOTAL,
    ano: int | None = None,
) -> dict[str, Any]:
    """Todas as cidades do grupo em um tributo e ano, da maior receita por habitante à menor."""
    dados = consulta.dados
    ano = _ano(dados, ano)
    codigos = list(dict.fromkeys([*consulta.grupo, consulta.codigo_base]))
    linhas, ausentes = [], []
    for c in codigos:
        habitante = dados.por_habitante(c, ano, tributo, consulta.base)
        no_grupo = {"no_grupo": c in consulta.grupo}
        if habitante is None:
            ausentes.append(
                {**consulta.cidade(c), **no_grupo, "motivo": dados.motivo(c, ano, tributo)}
            )
            continue
        linhas.append(
            {
                **consulta.cidade(c),
                **no_grupo,
                "valor": _r(dados.valor(c, ano, tributo, consulta.base)),
                "por_habitante": habitante,
                "alertas": [
                    a for a in _alertas(dados, c) if a["ano"] == ano and a["tributo"] == tributo
                ],
            }
        )
    linhas.sort(key=lambda linha: -linha["por_habitante"])
    resultado = consulta.comparar(ano, tributo)
    com_posicao = resultado["n"] >= MINIMO_PARA_POSICAO
    do_grupo = [linha["por_habitante"] for linha in linhas if linha["no_grupo"]]
    for linha in linhas:
        linha["posicao"] = (
            sum(v > linha["por_habitante"] for v in do_grupo) + 1
            if com_posicao and linha["no_grupo"]
            else None
        )
        linha["por_habitante"] = _r(linha["por_habitante"])
    return {
        "ano": ano,
        "anos_disponiveis": dados.anos,
        "tributo": tributo,
        "nome": NOMES[tributo],
        "base": consulta.base,
        "cidade": consulta.cidade(consulta.codigo_base),
        "ano_populacao": dados.ano_populacao(ano),
        "grupo": consulta.resumo_grupo(),
        **resultado,
        "mediana": _r(resultado["mediana"]),
        "linhas": linhas,
        "ausentes": ausentes,
        "fonte": _fonte(dados),
    }


@router.get("/qualidade")
def qualidade(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any]:
    """Fontes, cobertura de cada tributo por ano e valores atípicos do grupo."""
    dados = consulta.dados
    cobertura = []
    for tributo in TRIBUTOS:
        anos = []
        for ano in dados.anos:
            ausentes = [
                f"{dados.cidades[c].nome} ({dados.cidades[c].uf})"
                for c in consulta.grupo
                if dados.valor(c, ano, tributo, "bruta") is None
            ]
            anos.append(
                {
                    "ano": ano,
                    "n": len(consulta.grupo) - len(ausentes),
                    "N": len(consulta.grupo),
                    "ausentes": ausentes,
                }
            )
        cobertura.append({"tributo": tributo, "nome": NOMES[tributo], "anos": anos})
    codigos = list(dict.fromkeys([consulta.codigo_base, *consulta.grupo]))
    return {
        "anos_disponiveis": dados.anos,
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "fontes": [
            {
                "conjunto": lote.conjunto,
                "fonte": lote.fonte,
                "url": lote.url,
                "coletado_em": lote.coletado_em.date().isoformat(),
            }
            for lote in dados.lotes.values()
        ],
        "cobertura": cobertura,
        "criterios_alerta": {
            "variacao_alta_pct": VARIACAO_ALTA_PCT,
            "variacao_queda_pct": VARIACAO_QUEDA_PCT,
            "deducao_pct": DEDUCAO_ALTA_PCT,
            "diferenca_soma_pct": DIFERENCA_SOMA_PCT,
        },
        "alertas": [a for c in codigos for a in _alertas(dados, c)],
    }
