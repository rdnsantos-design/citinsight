"""Motor estatístico de benchmarking por faixa populacional IBGE e comparação entre municípios.

Utiliza exclusivamente dados públicos/abertos (IBGE Tabela 6579, Siconfi, SNIS,
Inep/IDEB, DataSUS, TCE-SC, Anatel e RedeSIM), preservando transparência total
sobre cobertura amostral (`n_municipios_calculo` / `total_municipios_faixa`).
"""

from __future__ import annotations

import math
from statistics import median
from typing import Any

ANO_BASE_POPULACAO_PADRAO = 2024
FONTE_POPULACAO_PADRAO = "IBGE (Tabela 6579 — Estimativa Populacional)"

INDICADORES_PUBLICOS_META: dict[str, dict[str, Any]] = {
    "RECEITA_ORCAMENTARIA_PER_CAPITA": {
        "nome": "Receita Orçamentária per Capita",
        "torre": "torre1",
        "base_id": "siconfi",
        "ano_competencia_padrao": 2023,
        "unidade": "R$/hab",
        "menor_e_melhor": False,
        "fonte_padrao": "Siconfi (DCA Anexo I-C) + IBGE",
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
        "ano_competencia_padrao": 2023,
        "unidade": "pontos",
        "menor_e_melhor": False,
        "fonte_padrao": "Inep / MEC",
    },
    "IDEB_ANOS_FINAIS": {
        "nome": "IDEB — Anos Finais (Rede Municipal)",
        "torre": "torre1",
        "base_id": "inep_ideb",
        "ano_competencia_padrao": 2023,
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
        "escopo_observacao": "Cobertura nacional (base demográfica das faixas populacionais).",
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
        "escopo_observacao": "Receita/despesa com cobertura nacional; Subfunção 126 TI depende de classificação contábil municipal.",
    },
    {
        "id": "snis",
        "nome": "SNIS",
        "orgao": "SINISA / MDR — Saneamento (Esgoto e Água)",
        "torre": "torre1",
        "coletor": "snis_inep",
        "tabela_populacao": False,
        "indicadores": ["COLETA_ESGOTO_PCT", "COBERTURA_AGUA_PCT"],
        "escopo_observacao": "Saneamento urbano municipal declarado pelas prestadoras ao SNIS.",
    },
    {
        "id": "inep_ideb",
        "nome": "Inep/IDEB",
        "orgao": "Inep / MEC — IDEB Rede Municipal",
        "torre": "torre1",
        "coletor": "snis_inep",
        "tabela_populacao": False,
        "indicadores": ["IDEB_ANOS_INICIAIS", "IDEB_ANOS_FINAIS"],
        "escopo_observacao": "Anos Iniciais com alta cobertura; Anos Finais pode ter lacuna onde predomina rede estadual.",
    },
    {
        "id": "datasus",
        "nome": "DataSUS",
        "orgao": "Ministério da Saúde — e-Gestor AB / CNES",
        "torre": "torre1",
        "coletor": "datasus_tcesc",
        "tabela_populacao": False,
        "indicadores": ["COBERTURA_ATENCAO_BASICA_PCT", "LEITOS_POR_MIL_HAB"],
        "escopo_observacao": "Atenção Básica e estrutura hospitalar pública por município.",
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
        "escopo_observacao": "Densidade de acessos por 100 habitantes cruzada com população IBGE.",
    },
    {
        "id": "redesim",
        "nome": "RedeSIM",
        "orgao": "MDIC / Mapa de Empresas — Tempo de Abertura",
        "torre": "torre2",
        "coletor": "anatel_redesim",
        "tabela_populacao": False,
        "indicadores": ["REDESIM_TEMPO_ABERTURA_HORAS"],
        "escopo_observacao": "Tempo médio de registro e viabilidade empresarial em horas.",
    },
]

# Catálogo público inicial (IBGE Tabela 6579 ano-base 2024):
# 10 municípios na faixa 500 mil – 1 milhão hab. + 2 municípios pares do Sul (350 mil – 500 mil).
MUNICIPIOS_PUBLICOS_SEED: list[dict[str, Any]] = [
    {
        "codigo_ibge": "4209102",
        "nome": "Joinville",
        "uf": "SC",
        "is_principal": True,
        "populacao_2024": 654888,
        "medicoes": {
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 7192.4,
            "DESPESA_EMPENHADA_PER_CAPITA": 6785.1,
            "INVESTIMENTO_PER_CAPITA": 812.6,
            "COLETA_ESGOTO_PCT": 50.8,
            "IDEB_ANOS_INICIAIS": 6.9,
            "IDEB_ANOS_FINAIS": 5.9,
            "COBERTURA_ATENCAO_BASICA_PCT": 76.1,
            "INDICE_TRANSPARENCIA_TCESC": 94.2,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.48,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 8045.2,
            "DESPESA_EMPENHADA_PER_CAPITA": 7612.8,
            "INVESTIMENTO_PER_CAPITA": 894.3,
            "COLETA_ESGOTO_PCT": 64.2,
            "IDEB_ANOS_INICIAIS": 6.5,
            "IDEB_ANOS_FINAIS": 5.4,
            "COBERTURA_ATENCAO_BASICA_PCT": 89.4,
            "INDICE_TRANSPARENCIA_TCESC": 91.8,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 2.15,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6190.3,
            "DESPESA_EMPENHADA_PER_CAPITA": 5940.1,
            "INVESTIMENTO_PER_CAPITA": 618.4,
            "COLETA_ESGOTO_PCT": 91.4,
            "IDEB_ANOS_INICIAIS": 6.6,
            "IDEB_ANOS_FINAIS": 5.5,
            "COBERTURA_ATENCAO_BASICA_PCT": 78.5,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.18,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 7890.5,
            "DESPESA_EMPENHADA_PER_CAPITA": 7410.2,
            "INVESTIMENTO_PER_CAPITA": 920.4,
            "COLETA_ESGOTO_PCT": 97.6,
            "IDEB_ANOS_INICIAIS": 6.7,
            "IDEB_ANOS_FINAIS": 5.7,
            "COBERTURA_ATENCAO_BASICA_PCT": 74.2,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.82,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6640.8,
            "DESPESA_EMPENHADA_PER_CAPITA": 6310.4,
            "INVESTIMENTO_PER_CAPITA": 745.0,
            "COLETA_ESGOTO_PCT": 98.1,
            "IDEB_ANOS_INICIAIS": 6.4,
            "IDEB_ANOS_FINAIS": None,  # Predomínio da rede estadual nos anos finais
            "COBERTURA_ATENCAO_BASICA_PCT": 69.8,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.35,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6920.1,
            "DESPESA_EMPENHADA_PER_CAPITA": 6595.0,
            "INVESTIMENTO_PER_CAPITA": 710.2,
            "COLETA_ESGOTO_PCT": 96.4,
            "IDEB_ANOS_INICIAIS": 6.2,
            "IDEB_ANOS_FINAIS": 5.3,
            "COBERTURA_ATENCAO_BASICA_PCT": 71.5,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": None,  # Sem discriminação na subfunção 126 no DCA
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6410.6,
            "DESPESA_EMPENHADA_PER_CAPITA": 6120.3,
            "INVESTIMENTO_PER_CAPITA": 690.8,
            "COLETA_ESGOTO_PCT": 96.8,
            "IDEB_ANOS_INICIAIS": 6.6,
            "IDEB_ANOS_FINAIS": 5.6,
            "COBERTURA_ATENCAO_BASICA_PCT": 80.3,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.29,
            "ANATEL_SCM_POR_100_HAB": 36.4,
            "ANATEL_SMP_POR_100_HAB": 127.1,
            "REDESIM_TEMPO_ABERTURA_HORAS": 15.6,
        },
    },
    {
        "codigo_ibge": "3136700",
        "nome": "Juiz de Fora",
        "uf": "MG",
        "is_principal": False,
        "populacao_2024": 565764,
        "medicoes": {
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 5980.4,
            "DESPESA_EMPENHADA_PER_CAPITA": 5740.8,
            "INVESTIMENTO_PER_CAPITA": 540.5,
            "COLETA_ESGOTO_PCT": 88.2,
            "IDEB_ANOS_INICIAIS": 6.1,
            "IDEB_ANOS_FINAIS": 5.1,
            "COBERTURA_ATENCAO_BASICA_PCT": 77.9,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.04,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6280.9,
            "DESPESA_EMPENHADA_PER_CAPITA": 6090.2,
            "INVESTIMENTO_PER_CAPITA": 585.4,
            "COLETA_ESGOTO_PCT": 82.9,
            "IDEB_ANOS_INICIAIS": 6.0,
            "IDEB_ANOS_FINAIS": 5.2,
            "COBERTURA_ATENCAO_BASICA_PCT": 82.4,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.12,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 5840.2,
            "DESPESA_EMPENHADA_PER_CAPITA": 5610.5,
            "INVESTIMENTO_PER_CAPITA": 612.0,
            "COLETA_ESGOTO_PCT": 63.1,
            "IDEB_ANOS_INICIAIS": 5.5,
            "IDEB_ANOS_FINAIS": None,  # Cobertura parcial / rede estadual predominante
            "COBERTURA_ATENCAO_BASICA_PCT": 86.2,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": None,  # Sem discriminação na subfunção 126 no DCA
            "ANATEL_SCM_POR_100_HAB": 31.4,
            "ANATEL_SMP_POR_100_HAB": 118.2,
            "REDESIM_TEMPO_ABERTURA_HORAS": 16.9,
        },
    },
    {
        "codigo_ibge": "4202404",
        "nome": "Blumenau",
        "uf": "SC",
        "is_principal": False,
        "populacao_2024": 380597,
        "medicoes": {
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6814.9,
            "DESPESA_EMPENHADA_PER_CAPITA": 6490.5,
            "INVESTIMENTO_PER_CAPITA": 685.2,
            "COLETA_ESGOTO_PCT": 48.6,
            "IDEB_ANOS_INICIAIS": 6.8,
            "IDEB_ANOS_FINAIS": 5.8,
            "COBERTURA_ATENCAO_BASICA_PCT": 81.2,
            "INDICE_TRANSPARENCIA_TCESC": 92.6,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.32,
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
            "RECEITA_ORCAMENTARIA_PER_CAPITA": 6542.7,
            "DESPESA_EMPENHADA_PER_CAPITA": 6280.4,
            "INVESTIMENTO_PER_CAPITA": 642.0,
            "COLETA_ESGOTO_PCT": 53.5,
            "IDEB_ANOS_INICIAIS": 6.4,
            "IDEB_ANOS_FINAIS": 5.3,
            "COBERTURA_ATENCAO_BASICA_PCT": 74.8,
            "INDICE_TRANSPARENCIA_TCESC": None,
            "PCT_DESPESA_TI_SUBFUNCAO_126": 1.24,
            "ANATEL_SCM_POR_100_HAB": 38.0,
            "ANATEL_SMP_POR_100_HAB": 126.95,
            "REDESIM_TEMPO_ABERTURA_HORAS": 17.6,
        },
    },
]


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


def calcular_estatisticas_indicador(
    valores_por_municipio: dict[str, float | None],
    codigo_base: str,
    total_municipios_faixa: int,
    menor_e_melhor: bool = False,
) -> dict[str, Any]:
    """Calcula média, mediana, posição, percentil e cobertura amostral exata para um indicador."""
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
        # Empates recebem a melhor posição (standard competition ranking: 1, 2, 2, 4).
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

    return {
        "valor_base": round(valor_base_f, 2) if valor_base_f is not None else None,
        "media": media_val,
        "mediana": mediana_val,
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
        # Restringe o cálculo estritamente aos municípios pertencentes à faixa populacional.
        mapa_faixa = {cod: mapa_bruto.get(cod) for cod in codigos_faixa}
        stats = calcular_estatisticas_indicador(
            valores_por_municipio=mapa_faixa,
            codigo_base=codigo_base,
            total_municipios_faixa=total_faixa,
            menor_e_melhor=bool(meta["menor_e_melhor"]),
        )
        # Caso o município selecionado esteja fora da faixa atual, ainda exibe seu valor de referência.
        if not dentro_da_faixa and codigo_base in mapa_bruto and mapa_bruto[codigo_base] is not None:
            stats["valor_base"] = round(float(mapa_bruto[codigo_base]), 2)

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
