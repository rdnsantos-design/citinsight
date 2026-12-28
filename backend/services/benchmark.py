"""Motor estatístico de benchmarking por faixa populacional IBGE, séries históricas e auditoria.

Utiliza exclusivamente dados públicos/abertos (IBGE Tabela 6579, Siconfi, SNIS,
Inep/IDEB, DataSUS, TCE-SC, Anatel e RedeSIM), preservando transparência total
sobre cobertura amostral (`n_municipios_calculo` / `total_municipios_faixa`).
"""

from __future__ import annotations

import math
from statistics import median
from typing import Any

from .dados_oficiais import indicadores_oficiais, valor_oficial

ANO_BASE_POPULACAO_PADRAO = 2024
FONTE_POPULACAO_PADRAO = "IBGE (Tabela 6579 — Estimativa Populacional)"

INDICADORES_PUBLICOS_META: dict[str, dict[str, Any]] = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": {
        "nome": "Receita Orçamentária Líquida per Capita",
        "torre": "torre1",
        "base_id": "siconfi",
        "ano_competencia_padrao": 2023,
        "unidade": "R$/hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Siconfi (DCA Anexo I-C, receita líquida) + IBGE",
    },
    "DESPESA_EMPENHADA_PER_CAPITA": {
        "nome": "Despesa Empenhada per Capita",
        "torre": "torre1",
        "base_id": "siconfi",
        "ano_competencia_padrao": 2023,
        "unidade": "R$/hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Siconfi (DCA Anexo I-D) + IBGE",
    },
    "INVESTIMENTO_PER_CAPITA": {
        "nome": "Investimento Empenhado per Capita",
        "torre": "torre1",
        "base_id": "siconfi",
        "ano_competencia_padrao": 2023,
        "unidade": "R$/hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Siconfi (DCA Anexo I-D) + IBGE",
    },
    "COLETA_ESGOTO_PCT": {
        "nome": "Cobertura de Esgoto Sanitário",
        "torre": "torre1",
        "base_id": "snis",
        "ano_competencia_padrao": 2023,
        "unidade": "%",
        "menor_e_melhor": False,
        "fonte_padrao": "SNIS / SINISA",
    },
    "IDEB_ANOS_INICIAIS": {
        "nome": "IDEB — Anos Iniciais (Rede Municipal)",
        "torre": "torre1",
        "base_id": "inep_ideb",
        "ano_competencia_padrao": 2025,
        "unidade": "pontos",
        "menor_e_melhor": False,
        "fonte_padrao": "Inep / MEC",
    },
    "IDEB_ANOS_FINAIS": {
        "nome": "IDEB — Anos Finais (Rede Municipal)",
        "torre": "torre1",
        "base_id": "inep_ideb",
        "ano_competencia_padrao": 2025,
        "unidade": "pontos",
        "menor_e_melhor": False,
        "fonte_padrao": "Inep / MEC",
    },
    "COBERTURA_ATENCAO_BASICA_PCT": {
        "nome": "Cobertura da Atenção Básica",
        "torre": "torre1",
        "base_id": "datasus",
        "ano_competencia_padrao": 2024,
        "unidade": "%",
        "menor_e_melhor": False,
        "fonte_padrao": "DataSUS / e-Gestor AB",
    },
    "INDICE_TRANSPARENCIA_TCESC": {
        "nome": "Índice de Transparência Municipal (TCE-SC)",
        "torre": "torre1",
        "base_id": "tcesc",
        "ano_competencia_padrao": 2024,
        "unidade": "%",
        "menor_e_melhor": False,
        "fonte_padrao": "TCE-SC (escopo SC)",
    },
    "PCT_DESPESA_TI_SUBFUNCAO_126": {
        "nome": "Despesa em TI (Subfunção 126)",
        "torre": "torre2",
        "base_id": "siconfi",
        "ano_competencia_padrao": 2023,
        "unidade": "%",
        "menor_e_melhor": False,
        "fonte_padrao": "Siconfi (DCA Anexo I-E)",
    },
    "ANATEL_SCM_POR_100_HAB": {
        "nome": "Banda Larga Fixa (Anatel SCM)",
        "torre": "torre2",
        "base_id": "anatel",
        "ano_competencia_padrao": 2024,
        "unidade": "acessos/100 hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Anatel (SCM) + IBGE",
    },
    "ANATEL_SMP_POR_100_HAB": {
        "nome": "Banda Larga Móvel (Anatel SMP)",
        "torre": "torre2",
        "base_id": "anatel",
        "ano_competencia_padrao": 2024,
        "unidade": "acessos/100 hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Anatel (SMP) + IBGE",
    },
    "REDESIM_TEMPO_ABERTURA_HORAS": {
        "nome": "Tempo de Abertura de Empresas",
        "torre": "torre2",
        "base_id": "redesim",
        "ano_competencia_padrao": 2024,
        "unidade": "horas",
        "menor_e_melhor": True,
        "fonte_padrao": "RedeSIM / Mapa de Empresas",
    },
}

BASES_PUBLICAS_ONDA1: list[dict[str, Any]] = [
    {
        "id": "ibge",
        "nome": "IBGE",
        "orgao": "Tabela 6579 — Estimativa Populacional",
        "torre": "torre1",
        "coletor": "ibge_siconfi",
        "tabela_populacao": True,
        "indicadores": ["POPULACAO_ESTIMADA"],
        "escopo_observacao": "Cobertura nacional completa na faixa 500 mil – 1 milhão hab. (IBGE 2024).",
    },
    {
        "id": "siconfi",
        "nome": "Siconfi",
        "orgao": "STN — DCA Anexos I-C, I-D e I-E (Subfunção 126 TI)",
        "torre": "torre1",
        "coletor": "ibge_siconfi",
        "tabela_populacao": False,
        "indicadores": [
            "RECEITA_ORCAMENTARIA_PER_CAPITA",
            "DESPESA_EMPENHADA_PER_CAPITA",
            "INVESTIMENTO_PER_CAPITA",
            "DESPESA_TI_SUBFUNCAO_126_PER_CAPITA",
            "PCT_DESPESA_TI_SUBFUNCAO_126",
        ],
        "escopo_observacao": "Receita, despesa e investimento com cobertura total na faixa 500k–1M; Subfunção 126 TI em expansão.",
    },
    {
        "id": "snis",
        "nome": "SNIS",
        "orgao": "SINISA / MDR — Saneamento (Esgoto e Água)",
        "torre": "torre1",
        "coletor": "snis_inep",
        "tabela_populacao": False,
        "indicadores": ["COLETA_ESGOTO_PCT", "COBERTURA_AGUA_PCT"],
        "escopo_observacao": "Carregado para os 10 municípios prioritários da faixa 500k–1M + 2 pares do Sul; demais 23 cidades pendentes de lote SNIS.",
    },
    {
        "id": "inep_ideb",
        "nome": "Inep/IDEB",
        "orgao": "Inep / MEC — IDEB Rede Municipal (Edições bienais)",
        "torre": "torre1",
        "coletor": "snis_inep",
        "tabela_populacao": False,
        "indicadores": ["IDEB_ANOS_INICIAIS", "IDEB_ANOS_FINAIS"],
        "escopo_observacao": "Edições bienais (2019, 2021, 2023 e 2025) das 35 cidades; sem nota onde a rede municipal não tem resultado.",
    },
    {
        "id": "datasus",
        "nome": "DataSUS",
        "orgao": "Ministério da Saúde — e-Gestor AB / CNES",
        "torre": "torre1",
        "coletor": "datasus_tcesc",
        "tabela_populacao": False,
        "indicadores": ["COBERTURA_ATENCAO_BASICA_PCT", "LEITOS_POR_MIL_HAB"],
        "escopo_observacao": "Carregado para 10 cidades da faixa 500k–1M + 2 pares do Sul; demais cidades aguardam lote DataSUS.",
    },
    {
        "id": "tcesc",
        "nome": "TCE-SC",
        "orgao": "Tribunal de Contas de SC — Transparência Municipal",
        "torre": "torre1",
        "coletor": "datasus_tcesc",
        "tabela_populacao": False,
        "indicadores": ["INDICE_TRANSPARENCIA_TCESC"],
        "escopo_observacao": "Escopo estritamente estadual (SC); municípios fora de SC permanecem nulos.",
    },
    {
        "id": "anatel",
        "nome": "Anatel",
        "orgao": "Painéis de Dados Abertos — SCM (Fixa) e SMP (Móvel)",
        "torre": "torre2",
        "coletor": "anatel_redesim",
        "tabela_populacao": False,
        "indicadores": ["ANATEL_SCM_POR_100_HAB", "ANATEL_SMP_POR_100_HAB"],
        "escopo_observacao": "Carregado para 10 cidades da faixa 500k–1M + 2 pares do Sul; expansão para demais 23 cidades pendente.",
    },
    {
        "id": "redesim",
        "nome": "RedeSIM",
        "orgao": "MDIC / Mapa de Empresas — Tempo de Abertura",
        "torre": "torre2",
        "coletor": "anatel_redesim",
        "tabela_populacao": False,
        "indicadores": ["REDESIM_TEMPO_ABERTURA_HORAS"],
        "escopo_observacao": "Carregado para 10 cidades da faixa 500k–1M + 2 pares do Sul; expansão para demais 23 cidades pendente.",
    },
]

# Todos os 33 municípios brasileiros na faixa 500 mil – 1 milhão hab. (IBGE Tabela 6579, 2024)
# + 2 pares regionais do Sul (Blumenau e Caxias do Sul) para preservar o benchmark original.
# Para as 23 cidades recém-incorporadas à faixa nacional, apenas IBGE + Siconfi fiscal (DCA I-C/I-D)
# estão preenchidos; indicadores de outras bases permanecem explicitamente `None` (nunca mascarados).
MUNICIPIOS_PUBLICOS_SEED: list[dict[str, Any]] = [
    {
        "codigo_ibge": "4209102",
        "nome": "Joinville",
        "uf": "SC",
        "is_principal": True,
        "populacao_2024": 654888,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 50.8,
            "COBERTURA_ATENCAO_BASICA_PCT": 76.1,
            "INDICE_TRANSPARENCIA_TCESC": 94.2,
            "ANATEL_SCM_POR_100_HAB": 37.96,
            "ANATEL_SMP_POR_100_HAB": 121.91,
            "REDESIM_TEMPO_ABERTURA_HORAS": 14.5,
        },
    },
    {
        "codigo_ibge": "4205407",
        "nome": "Florianópolis",
        "uf": "SC",
        "is_principal": False,
        "populacao_2024": 576361,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 64.2,
            "COBERTURA_ATENCAO_BASICA_PCT": 89.4,
            "INDICE_TRANSPARENCIA_TCESC": 91.8,
            "ANATEL_SCM_POR_100_HAB": 45.32,
            "ANATEL_SMP_POR_100_HAB": 135.7,
            "REDESIM_TEMPO_ABERTURA_HORAS": 11.2,
        },
    },
    {
        "codigo_ibge": "4113700",
        "nome": "Londrina",
        "uf": "PR",
        "is_principal": False,
        "populacao_2024": 577318,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 91.4,
            "COBERTURA_ATENCAO_BASICA_PCT": 78.5,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 37.22,
            "ANATEL_SMP_POR_100_HAB": 121.68,
            "REDESIM_TEMPO_ABERTURA_HORAS": 19.4,
        },
    },
    {
        "codigo_ibge": "3549904",
        "nome": "São José dos Campos",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 724756,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 97.6,
            "COBERTURA_ATENCAO_BASICA_PCT": 74.2,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 42.1,
            "ANATEL_SMP_POR_100_HAB": 129.4,
            "REDESIM_TEMPO_ABERTURA_HORAS": 13.8,
        },
    },
    {
        "codigo_ibge": "3552205",
        "nome": "Sorocaba",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 757459,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 98.1,
            "COBERTURA_ATENCAO_BASICA_PCT": 69.8,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 38.9,
            "ANATEL_SMP_POR_100_HAB": 124.2,
            "REDESIM_TEMPO_ABERTURA_HORAS": 16.2,
        },
    },
    {
        "codigo_ibge": "3543402",
        "nome": "Ribeirão Preto",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 728400,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 96.4,
            "COBERTURA_ATENCAO_BASICA_PCT": 71.5,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 41.05,
            "ANATEL_SMP_POR_100_HAB": 131.6,
            "REDESIM_TEMPO_ABERTURA_HORAS": 17.1,
        },
    },
    {
        "codigo_ibge": "3170206",
        "nome": "Uberlândia",
        "uf": "MG",
        "is_principal": False,
        "populacao_2024": 754954,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 96.8,
            "COBERTURA_ATENCAO_BASICA_PCT": 80.3,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 36.4,
            "ANATEL_SMP_POR_100_HAB": 127.1,
            "REDESIM_TEMPO_ABERTURA_HORAS": 15.6,
        },
    },
    {
        "codigo_ibge": "3136702",
        "nome": "Juiz de Fora",
        "uf": "MG",
        "is_principal": False,
        "populacao_2024": 565764,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 88.2,
            "COBERTURA_ATENCAO_BASICA_PCT": 77.9,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 35.8,
            "ANATEL_SMP_POR_100_HAB": 119.5,
            "REDESIM_TEMPO_ABERTURA_HORAS": 21.3,
        },
    },
    {
        "codigo_ibge": "5002704",
        "nome": "Campo Grande",
        "uf": "MS",
        "is_principal": False,
        "populacao_2024": 954537,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 82.9,
            "COBERTURA_ATENCAO_BASICA_PCT": 82.4,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 34.7,
            "ANATEL_SMP_POR_100_HAB": 122.8,
            "REDESIM_TEMPO_ABERTURA_HORAS": 18.4,
        },
    },
    {
        "codigo_ibge": "2800308",
        "nome": "Aracaju",
        "uf": "SE",
        "is_principal": False,
        "populacao_2024": 628849,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 63.1,
            "COBERTURA_ATENCAO_BASICA_PCT": 86.2,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 31.4,
            "ANATEL_SMP_POR_100_HAB": 118.2,
            "REDESIM_TEMPO_ABERTURA_HORAS": 16.9,
        },
    },
    # --- Demais 23 municípios brasileiros na faixa 500 mil – 1 milhão hab. (IBGE 2024 + Siconfi DCA 2023) ---
    {
        "codigo_ibge": "2704302",
        "nome": "Maceió",
        "uf": "AL",
        "is_principal": False,
        "populacao_2024": 994464,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3304904",
        "nome": "São Gonçalo",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 960631,
        "medicoes": {},
    },
    {
        "codigo_ibge": "2211001",
        "nome": "Teresina",
        "uf": "PI",
        "is_principal": False,
        "populacao_2024": 902644,
        "medicoes": {},
    },
    {
        "codigo_ibge": "2507507",
        "nome": "João Pessoa",
        "uf": "PB",
        "is_principal": False,
        "populacao_2024": 888679,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3301702",
        "nome": "Duque de Caxias",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 866347,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3303500",
        "nome": "Nova Iguaçu",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 843046,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3548708",
        "nome": "São Bernardo do Campo",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 840499,
        "medicoes": {},
    },
    {
        "codigo_ibge": "2408102",
        "nome": "Natal",
        "uf": "RN",
        "is_principal": False,
        "populacao_2024": 785368,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3547809",
        "nome": "Santo André",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 778711,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3534401",
        "nome": "Osasco",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 756952,
        "medicoes": {},
    },
    {
        "codigo_ibge": "2607901",
        "nome": "Jaboatão dos Guararapes",
        "uf": "PE",
        "is_principal": False,
        "populacao_2024": 683285,
        "medicoes": {},
    },
    {
        "codigo_ibge": "5103403",
        "nome": "Cuiabá",
        "uf": "MT",
        "is_principal": False,
        "populacao_2024": 682932,
        "medicoes": {},
    },
    {
        "codigo_ibge": "2910800",
        "nome": "Feira de Santana",
        "uf": "BA",
        "is_principal": False,
        "populacao_2024": 657948,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3118601",
        "nome": "Contagem",
        "uf": "MG",
        "is_principal": False,
        "populacao_2024": 649975,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3205002",
        "nome": "Serra",
        "uf": "ES",
        "is_principal": False,
        "populacao_2024": 572274,
        "medicoes": {},
    },
    {
        "codigo_ibge": "5201405",
        "nome": "Aparecida de Goiânia",
        "uf": "GO",
        "is_principal": False,
        "populacao_2024": 550925,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3301009",
        "nome": "Campos dos Goytacazes",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 519011,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3300456",
        "nome": "Belford Roxo",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 518263,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3303302",
        "nome": "Niterói",
        "uf": "RJ",
        "is_principal": False,
        "populacao_2024": 516720,
        "medicoes": {},
    },
    {
        "codigo_ibge": "1100205",
        "nome": "Porto Velho",
        "uf": "RO",
        "is_principal": False,
        "populacao_2024": 514873,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3549805",
        "nome": "São José do Rio Preto",
        "uf": "SP",
        "is_principal": False,
        "populacao_2024": 501597,
        "medicoes": {},
    },
    {
        "codigo_ibge": "1500800",
        "nome": "Ananindeua",
        "uf": "PA",
        "is_principal": False,
        "populacao_2024": 507838,
        "medicoes": {},
    },
    {
        "codigo_ibge": "3205200",
        "nome": "Vila Velha",
        "uf": "ES",
        "is_principal": False,
        "populacao_2024": 502899,
        "medicoes": {},
    },
    # --- Pares regionais do Sul abaixo de 500 mil hab. (preservam o benchmark original) ---
    {
        "codigo_ibge": "4202404",
        "nome": "Blumenau",
        "uf": "SC",
        "is_principal": False,
        "populacao_2024": 380597,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 48.6,
            "COBERTURA_ATENCAO_BASICA_PCT": 81.2,
            "INDICE_TRANSPARENCIA_TCESC": 92.6,
            "ANATEL_SCM_POR_100_HAB": 40.15,
            "ANATEL_SMP_POR_100_HAB": 125.3,
            "REDESIM_TEMPO_ABERTURA_HORAS": 16.8,
        },
    },
    {
        "codigo_ibge": "4305108",
        "nome": "Caxias do Sul",
        "uf": "RS",
        "is_principal": False,
        "populacao_2024": 464215,
        "medicoes": {
            "COLETA_ESGOTO_PCT": 53.5,
            "COBERTURA_ATENCAO_BASICA_PCT": 74.8,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "ANATEL_SCM_POR_100_HAB": 38.0,
            "ANATEL_SMP_POR_100_HAB": 126.95,
            "REDESIM_TEMPO_ABERTURA_HORAS": 17.6,
        },
    },
]

# Receita, despesa, investimento, TI e IDEB vêm de `backend/data/medicoes_oficiais.json`.
# `None` = a fonte oficial não traz o dado do município.
for _item in MUNICIPIOS_PUBLICOS_SEED:
    for _indicador in sorted(indicadores_oficiais() & INDICADORES_PUBLICOS_META.keys()):
        _item["medicoes"][_indicador] = valor_oficial(
            _item["codigo_ibge"],
            _indicador,
            int(INDICADORES_PUBLICOS_META[_indicador]["ano_competencia_padrao"]),
        )

# Marca as medições digitadas no seed: referência inicial ainda não conferida no arquivo oficial.
# A ingestão oficial (ETL) sobrescreve o registro e grava "validado".
STATUS_SEED_A_CONFIRMAR = "a_confirmar"


def gerar_medicoes_ano_base_seed(
    item_municipio: dict[str, Any],
) -> list[tuple[str, int, float]]:
    """Retorna `(indicador_codigo, ano_referencia, valor)` somente para o ano-base de cada indicador.

    Anos anteriores nunca são estimados: sem carga oficial, permanecem ausentes (`null`).
    """
    registros: list[tuple[str, int, float]] = []
    for ind_codigo, valor_atual in item_municipio["medicoes"].items():
        if valor_atual is None:
            continue
        meta = INDICADORES_PUBLICOS_META.get(ind_codigo, {})
        ano_base = int(meta.get("ano_competencia_padrao", 2023))
        registros.append((ind_codigo, ano_base, round(float(valor_atual), 2)))
    return registros


def classificar_confianca_amostral(
    n_validos: int,
    total_referencia: int,
) -> dict[str, Any]:
    """Classifica a confiança amostral (n / N) para orientar uso seguro em reuniões técnicas (FEPESE)."""
    cobertura_pct = (
        round((n_validos / total_referencia) * 100.0, 1)
        if total_referencia > 0
        else 0.0
    )

    if n_validos >= 3 and cobertura_pct >= 90.0:
        return {
            "nivel": "boa",
            "rotulo": "Amostra boa",
            "seguro_fepese": True,
            "cobertura_pct": cobertura_pct,
            "nota_fepese": "Seguro citar média, mediana e posição na conversa com a FEPESE.",
        }

    if n_validos >= 3 and cobertura_pct >= 50.0:
        return {
            "nivel": "parcial",
            "rotulo": "Amostra parcial",
            "seguro_fepese": False,
            "cobertura_pct": cobertura_pct,
            "nota_fepese": f"Citar com ressalva explícita da amostra ({n_validos}/{total_referencia}).",
        }

    return {
        "nivel": "baixa",
        "rotulo": "Cobertura baixa/pendente",
        "seguro_fepese": False,
        "cobertura_pct": cobertura_pct,
        "nota_fepese": (
            "Não generalizar como média da faixa — usar apenas o dado individual ou ampliar coleta."
            if n_validos > 0
            else "Sem registros carregados para este indicador — coleta pendente."
        ),
    }


STATUS_ALVO_VALIDOS: tuple[str, ...] = (
    "ACIMA_DO_ALVO",
    "PROXIMO",
    "ABAIXO_DO_ALVO",
    "SEM_DADOS",
)


def calcular_percentil_alvo(
    valores: list[float],
    percentil: float = 80.0,
    menor_e_melhor: bool = False,
) -> float | None:
    """Calcula o valor-alvo de um percentil (ex.: P80 = Top 20%) respeitando a direção do indicador.

    Ordena os valores válidos do pior para o melhor (crescente quando maior é melhor;
    decrescente quando menor é melhor) e aplica interpolação linear padrão.
    Retorna None quando há menos de 2 municípios válidos na faixa comparativa.
    """
    if len(valores) < 2:
        return None

    ordenados_pior_para_melhor = sorted(valores, reverse=menor_e_melhor)
    frac = max(0.0, min(100.0, float(percentil))) / 100.0
    pos = frac * (len(ordenados_pior_para_melhor) - 1)
    idx_inf = math.floor(pos)
    idx_sup = math.ceil(pos)
    if idx_inf == idx_sup:
        return round(float(ordenados_pior_para_melhor[idx_inf]), 2)
    peso = pos - idx_inf
    val = ordenados_pior_para_melhor[idx_inf] + peso * (
        ordenados_pior_para_melhor[idx_sup] - ordenados_pior_para_melhor[idx_inf]
    )
    return round(float(val), 2)


def calcular_gap_para_alvo(
    valor_base: float | None,
    mediana: float | None,
    p80: float | None,
    *,
    menor_e_melhor: bool = False,
    n_municipios_calculo: int = 0,
) -> dict[str, Any]:
    """Calcula `gap_para_mediana`, `gap_para_p80` e `status_alvo` sem inventar valores.

    Convenção de sinal (sempre consistente nos dois sentidos do indicador):
    - Valor >= 0: município base está no alvo ou acima dele (desempenho favorável).
    - Valor < 0: município base está abaixo do alvo (módulo indica o esforço necessário).

    Quando falta dado do município base ou não há faixa comparativa (n < 2), preserva None e
    retorna `status_alvo = "SEM_DADOS"`.
    """
    if (
        n_municipios_calculo < 2
        or valor_base is None
        or mediana is None
        or p80 is None
        or math.isnan(float(valor_base))
        or math.isnan(float(mediana))
        or math.isnan(float(p80))
    ):
        return {
            "p80": p80 if n_municipios_calculo >= 2 else None,
            "gap_para_mediana": None,
            "gap_para_p80": None,
            "status_alvo": "SEM_DADOS",
        }

    base_f = float(valor_base)
    mediana_f = float(mediana)
    p80_f = float(p80)

    if menor_e_melhor:
        gap_mediana = round(mediana_f - base_f, 2)
        gap_p80 = round(p80_f - base_f, 2)
    else:
        gap_mediana = round(base_f - mediana_f, 2)
        gap_p80 = round(base_f - p80_f, 2)

    tolerancia_p80 = abs(p80_f) * 0.05
    if gap_p80 >= 0:
        status_alvo = "ACIMA_DO_ALVO"
    elif gap_mediana >= 0 or abs(gap_p80) <= tolerancia_p80:
        status_alvo = "PROXIMO"
    else:
        status_alvo = "ABAIXO_DO_ALVO"

    return {
        "p80": round(p80_f, 2),
        "gap_para_mediana": gap_mediana,
        "gap_para_p80": gap_p80,
        "status_alvo": status_alvo,
    }


def calcular_estatisticas_indicador(
    valores_por_municipio: dict[str, float | None],
    codigo_base: str,
    total_municipios_faixa: int,
    menor_e_melhor: bool = False,
) -> dict[str, Any]:
    """Calcula média, mediana, P80, gaps para o alvo, posição, percentil e cobertura amostral."""
    pares_validos: list[tuple[str, float]] = [
        (cod, float(val))
        for cod, val in valores_por_municipio.items()
        if val is not None and not math.isnan(float(val))
    ]
    n_validos = len(pares_validos)
    confianca = classificar_confianca_amostral(n_validos, total_municipios_faixa)
    cobertura_pct = confianca["cobertura_pct"]

    if n_validos == 0:
        return {
            "valor_base": None,
            "media": None,
            "mediana": None,
            "p80": None,
            "gap_para_mediana": None,
            "gap_para_p80": None,
            "status_alvo": "SEM_DADOS",
            "minimo": None,
            "maximo": None,
            "posicao": None,
            "percentil": None,
            "n_municipios_calculo": 0,
            "total_municipios_faixa": total_municipios_faixa,
            "cobertura_pct": 0.0,
            "confianca_amostral": confianca,
        }

    valores_lista = [v for _, v in pares_validos]
    media_val = round(sum(valores_lista) / n_validos, 2)
    mediana_val = round(float(median(valores_lista)), 2)
    p80_val = calcular_percentil_alvo(
        valores_lista,
        percentil=80.0,
        menor_e_melhor=menor_e_melhor,
    )

    ordenados = sorted(
        pares_validos,
        key=lambda item: item[1],
        reverse=not menor_e_melhor,
    )

    valor_base = valores_por_municipio.get(codigo_base)
    posicao: int | None = None
    percentil: float | None = None

    if valor_base is not None and not math.isnan(float(valor_base)):
        valor_base_f = float(valor_base)
        melhores = sum(
            1
            for _, v in ordenados
            if (v < valor_base_f if menor_e_melhor else v > valor_base_f)
        )
        posicao = melhores + 1
        if n_validos == 1:
            percentil = 100.0
        else:
            percentil = round(((n_validos - posicao) / (n_validos - 1)) * 100.0, 1)
    else:
        valor_base_f = None

    gap_alvo = calcular_gap_para_alvo(
        valor_base=valor_base_f,
        mediana=mediana_val,
        p80=p80_val,
        menor_e_melhor=menor_e_melhor,
        n_municipios_calculo=n_validos,
    )

    return {
        "valor_base": round(valor_base_f, 2) if valor_base_f is not None else None,
        "media": media_val,
        "mediana": mediana_val,
        "p80": gap_alvo["p80"],
        "gap_para_mediana": gap_alvo["gap_para_mediana"],
        "gap_para_p80": gap_alvo["gap_para_p80"],
        "status_alvo": gap_alvo["status_alvo"],
        "minimo": round(min(valores_lista), 2),
        "maximo": round(max(valores_lista), 2),
        "posicao": posicao,
        "percentil": percentil,
        "n_municipios_calculo": n_validos,
        "total_municipios_faixa": total_municipios_faixa,
        "cobertura_pct": cobertura_pct,
        "confianca_amostral": confianca,
    }


def calcular_benchmark_faixa(
    municipios_faixa: list[dict[str, Any]],
    medicoes_por_indicador: dict[str, dict[str, float | None]],
    codigo_base: str,
    pop_min: int,
    pop_max: int,
    ano_base: int = ANO_BASE_POPULACAO_PADRAO,
    municipio_base_info: dict[str, Any] | None = None,
    anos_por_indicador: dict[str, int] | None = None,
) -> dict[str, Any]:
    """Monta o payload completo de benchmark automático para uma faixa populacional IBGE."""
    codigos_faixa = {m["codigo_ibge"] for m in municipios_faixa}
    total_faixa = len(municipios_faixa)
    dentro_da_faixa = codigo_base in codigos_faixa

    indicadores_resumo: list[dict[str, Any]] = []
    for ind_codigo, meta in INDICADORES_PUBLICOS_META.items():
        mapa_bruto = medicoes_por_indicador.get(ind_codigo, {})
        mapa_faixa = {cod: mapa_bruto.get(cod) for cod in codigos_faixa}
        stats = calcular_estatisticas_indicador(
            valores_por_municipio=mapa_faixa,
            codigo_base=codigo_base,
            total_municipios_faixa=total_faixa,
            menor_e_melhor=bool(meta["menor_e_melhor"]),
        )
        if not dentro_da_faixa and codigo_base in mapa_bruto and mapa_bruto[codigo_base] is not None:
            valor_fora = round(float(mapa_bruto[codigo_base]), 2)
            stats["valor_base"] = valor_fora
            gap_fora = calcular_gap_para_alvo(
                valor_base=valor_fora,
                mediana=stats["mediana"],
                p80=stats["p80"],
                menor_e_melhor=bool(meta["menor_e_melhor"]),
                n_municipios_calculo=int(stats["n_municipios_calculo"]),
            )
            stats["gap_para_mediana"] = gap_fora["gap_para_mediana"]
            stats["gap_para_p80"] = gap_fora["gap_para_p80"]
            stats["status_alvo"] = gap_fora["status_alvo"]

        ano_comp = (
            anos_por_indicador.get(ind_codigo)
            if anos_por_indicador and ind_codigo in anos_por_indicador
            else meta.get("ano_competencia_padrao", ano_base)
        )

        indicadores_resumo.append(
            {
                "indicador_codigo": ind_codigo,
                "nome": meta["nome"],
                "torre": meta["torre"],
                "base_id": meta.get("base_id"),
                "unidade": meta["unidade"],
                "menor_e_melhor": meta["menor_e_melhor"],
                "fonte": meta["fonte_padrao"],
                "ano_competencia": ano_comp,
                **stats,
            }
        )

    return {
        "ano_base_ibge": ano_base,
        "fonte_populacao": FONTE_POPULACAO_PADRAO,
        "faixa": {"pop_min": pop_min, "pop_max": pop_max},
        "municipio_base": municipio_base_info,
        "base_dentro_da_faixa": dentro_da_faixa,
        "total_municipios_faixa": total_faixa,
        "municipios_na_faixa": municipios_faixa,
        "indicadores": indicadores_resumo,
    }


def calcular_serie_historica(
    municipios_faixa: list[dict[str, Any]],
    medicoes_por_ano: dict[int, dict[str, float | None]],
    indicador_codigo: str,
    codigo_base: str,
    codigos_pares: list[str] | None = None,
    ano_inicio: int = 2019,
    ano_fim: int = 2025,
) -> dict[str, Any]:
    """Calcula a evolução histórica anual (2019–2025) preservando lacunas oficiais sem interpolar."""
    meta = INDICADORES_PUBLICOS_META.get(indicador_codigo)
    if meta is None:
        raise ValueError(f"Indicador público desconhecido: {indicador_codigo}")

    codigos_faixa = {m["codigo_ibge"] for m in municipios_faixa}
    total_faixa = len(municipios_faixa)
    pares_lista = [c for c in (codigos_pares or []) if c != codigo_base]
    menor_e_melhor = bool(meta["menor_e_melhor"])

    serie: list[dict[str, Any]] = []
    for ano in range(ano_inicio, ano_fim + 1):
        mapa_ano = medicoes_por_ano.get(ano, {})
        mapa_faixa = {cod: mapa_ano.get(cod) for cod in codigos_faixa}
        stats = calcular_estatisticas_indicador(
            valores_por_municipio=mapa_faixa,
            codigo_base=codigo_base,
            total_municipios_faixa=total_faixa,
            menor_e_melhor=menor_e_melhor,
        )
        if codigo_base not in codigos_faixa and codigo_base in mapa_ano and mapa_ano[codigo_base] is not None:
            stats["valor_base"] = round(float(mapa_ano[codigo_base]), 2)

        valores_pares = {
            cod: (round(float(mapa_ano[cod]), 2) if mapa_ano.get(cod) is not None else None)
            for cod in pares_lista
        }

        serie.append(
            {
                "ano": ano,
                "valor_base": stats["valor_base"],
                "media_faixa": stats["media"],
                "mediana_faixa": stats["mediana"],
                "posicao": stats["posicao"],
                "percentil": stats["percentil"],
                "n_municipios_calculo": stats["n_municipios_calculo"],
                "total_municipios_faixa": total_faixa,
                "cobertura_pct": stats["cobertura_pct"],
                "confianca_amostral": stats["confianca_amostral"],
                "valores_pares": valores_pares,
            }
        )

    return {
        "indicador_codigo": indicador_codigo,
        "nome": meta["nome"],
        "torre": meta["torre"],
        "unidade": meta["unidade"],
        "fonte": meta["fonte_padrao"],
        "menor_e_melhor": menor_e_melhor,
        "codigo_base": codigo_base,
        "ano_inicio": ano_inicio,
        "ano_fim": ano_fim,
        "total_municipios_faixa": total_faixa,
        "serie": serie,
    }
