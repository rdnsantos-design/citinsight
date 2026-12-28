"""Gera os dados que só a aba Investigações usa: taxas por tipo e tamanho de alguns setores.

    python3 -m backend.scripts.gerar_investigacoes_arrecadacao taxas --cache <pasta>
    python3 -m backend.scripts.gerar_investigacoes_arrecadacao setores

`taxas` lê a declaração anual das cidades (DCA, Anexo I-C) e a matriz mensal de Joinville.
`setores` lê empresas e pessoas ocupadas nos setores com alíquota a rever (IBGE).
"""

from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path
from typing import Any

from backend.scripts.gerar_complementos_arrecadacao import (
    JOINVILLE,
    _gravar,
    ler_itens_do_mes,
)
from backend.scripts.gerar_cidades_arrecadacao import ler_declaracao
from backend.scripts.gerar_receitas_tributarias import _series_ibge
from backend.services.arrecadacao_investigacoes import (
    CAMINHO_SETORES,
    CAMINHO_TAXAS,
    extrair_taxas_do_ano,
    extrair_taxas_do_mes,
)
from backend.services.cidades_arrecadacao import codigos_do_modulo
from backend.services.etl.ibge_siconfi import SICONFI_DCA_URL

# As contas de taxas têm o mesmo código desde 2022.
ANOS = (2022, 2023, 2024, 2025)
INICIO_MENSAL = (2024, 1)
# Categorias da CNAE na Tabela 9510 do IBGE.
SETORES = {"construcao": 117329, "imobiliarias": 117667, "seguros_e_corretagem": 117654}
# Seções da CNAE em que quase toda empresa presta serviço sujeito ao ISS: construção, informação,
# atividades profissionais e administrativas, educação, saúde, cultura e outros serviços. Transporte,
# bancos, hotéis e imobiliárias ficam fora do recorte, embora também paguem ISS.
SECOES_SERVICOS = {
    "F": 117329, "J": 117555, "M": 117673, "N": 117714, "P": 117788, "Q": 117810, "R": 117838, "S": 117861,
}
ANO_SETORES = "2024"
# Valor de cada setor no PIB, em mil reais (Tabela 5938 do IBGE). O IBGE não abriu 2022 e 2023 por setor.
VALOR_ADICIONADO = {"total": 498, "industria": 517, "servicos_privados": 6575}
ANO_PIB = "2021"


def gerar_taxas(cache: Path) -> None:
    cidades: dict[str, dict[str, Any]] = {}
    for codigo in codigos_do_modulo():
        cidades[codigo] = {}
        for ano in ANOS:
            # Sem declaração no ano, todos os tipos ficam nulos.
            cidades[codigo][str(ano)] = extrair_taxas_do_ano(ler_declaracao(cache, codigo, ano))

    mensal = {}
    ano, mes = INICIO_MENSAL
    while (ano, mes) <= (date.today().year, date.today().month):
        itens = ler_itens_do_mes(JOINVILLE, ano, mes)
        if itens:
            mensal[f"{ano}-{mes:02d}"] = extrair_taxas_do_mes(itens)
        print(ano, mes, bool(itens), flush=True)
        ano, mes = (ano + 1, 1) if mes == 12 else (ano, mes + 1)

    documento = {
        "coletado_em": date.today().isoformat(),
        "fontes": {
            "DCA_IC": {
                "fonte": "Siconfi, Tesouro Nacional (DCA, Anexo I-C)",
                "url": SICONFI_DCA_URL,
            },
            "MSC": {
                "fonte": "Siconfi, Tesouro Nacional (Matriz de Saldos Contábeis)",
                "url": "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/msc_orcamentaria",
            },
        },
    }
    cabecalho = json.dumps(documento, ensure_ascii=False, indent=1).removesuffix("\n}")
    por_cidade = ",\n".join(
        f'  "{c}": {{\n' + ",\n".join(f'   "{a}": {json.dumps(v)}' for a, v in anos.items()) + "\n  }"
        for c, anos in cidades.items()
    )
    por_mes = ",\n".join(f'   "{m}": {json.dumps(v)}' for m, v in mensal.items())
    CAMINHO_TAXAS.write_text(
        f'{cabecalho},\n "cidades": {{\n{por_cidade}\n }},\n'
        f' "mensal": {{\n  "{JOINVILLE}": {{\n{por_mes}\n  }}\n }}\n}}\n',
        encoding="utf-8",
    )
    json.loads(CAMINHO_TAXAS.read_text(encoding="utf-8"))


def gerar_setores() -> None:
    codigos = codigos_do_modulo()
    saida: dict[str, dict[str, Any]] = {c: {} for c in codigos}
    cidades = f"N6[{','.join(codigos)}]"
    for setor, categoria in SETORES.items():
        for medida, variavel in (("estabelecimentos", 706), ("pessoas_ocupadas", 707)):
            series = _series_ibge(
                f"9510/periodos/{ANO_SETORES}/variaveis/{variavel}",
                cidades,
                {"classificacao": f"12762[{categoria}]"},
            )
            for codigo, serie in series.items():
                # O IBGE usa "X", "..." e "-" para dado sigiloso, ausente ou inexistente.
                valor = serie[ANO_SETORES]
                saida[codigo].setdefault(setor, {})[medida] = int(valor) if valor.isdigit() else None
    for codigo in codigos:
        saida[codigo]["servicos"] = {"estabelecimentos": 0, "pessoas_ocupadas": 0}
    for categoria in SECOES_SERVICOS.values():
        for medida, variavel in (("estabelecimentos", 706), ("pessoas_ocupadas", 707)):
            series = _series_ibge(
                f"9510/periodos/{ANO_SETORES}/variaveis/{variavel}",
                cidades,
                {"classificacao": f"12762[{categoria}]"},
            )
            for codigo in codigos:
                valor = series.get(codigo, {}).get(ANO_SETORES, "...")
                soma = saida[codigo]["servicos"]
                # Uma seção sem dado anula a soma: o total ficaria parcial.
                if soma[medida] is not None:
                    soma[medida] = soma[medida] + int(valor) if valor.isdigit() else None
    for medida, variavel in VALOR_ADICIONADO.items():
        series = _series_ibge(f"5938/periodos/{ANO_PIB}/variaveis/{variavel}", cidades)
        for codigo, serie in series.items():
            valor = serie[ANO_PIB]
            saida[codigo].setdefault("valor_adicionado", {})[medida] = (
                int(valor) * 1000 if valor.isdigit() else None
            )
    fontes = {
        "CEMPRE": {
            "fonte": "IBGE (Cadastro Central de Empresas, Tabela 9510)",
            "url": "https://sidra.ibge.gov.br/tabela/9510",
        },
        "PIB": {
            "fonte": "IBGE (PIB dos Municípios, Tabela 5938)",
            "url": "https://sidra.ibge.gov.br/tabela/5938",
        },
    }
    anos = {"ano_setores": int(ANO_SETORES), "ano_pib": int(ANO_PIB)}
    _gravar(CAMINHO_SETORES, fontes, saida, **anos)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("parte", choices=["taxas", "setores"])
    parser.add_argument("--cache", type=Path, help="Declarações já lidas, para `taxas`")
    opcoes = parser.parse_args()
    if opcoes.parte == "setores":
        gerar_setores()
    elif opcoes.cache is None:
        parser.error("`taxas` precisa de --cache")
    else:
        gerar_taxas(opcoes.cache)
