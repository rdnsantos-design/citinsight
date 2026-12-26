"""Ingestão e análise somente leitura das planilhas oficiais IPS Brasil (2024–2026) e IEGM Brasil (2022–2025).

Regras inegociáveis do CitInsight:
- Nunca inventar scores, posições ou valores numéricos fictícios para Joinville.
- Deduplicar arquivos idênticos via SHA256 e expor trilha de auditoria transparente.
- Declarar explicitamente a granularidade UF/Tribunal das planilhas do IEGM Brasil.
"""

from __future__ import annotations

import csv
import hashlib
import math
import re
import statistics
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PLANILHAS_DIR = REPO_ROOT / "public" / "assets" / "aistudio"

MUNICIPIO_PADRAO = "Joinville"
UF_PADRAO = "SC"

DIMENSOES_IPS: list[dict[str, str]] = [
    {"codigo": "nhb", "nome": "Necessidades Humanas Básicas"},
    {"codigo": "fbe", "nome": "Fundamentos do Bem-estar"},
    {"codigo": "opo", "nome": "Oportunidades"},
]

COMPONENTES_IPS: list[dict[str, str]] = [
    {"codigo": "nutricao", "nome": "Nutrição e Cuidados Médicos Básicos", "dimensao": "Necessidades Humanas Básicas"},
    {"codigo": "agua_saneamento", "nome": "Água e Saneamento", "dimensao": "Necessidades Humanas Básicas"},
    {"codigo": "moradia", "nome": "Moradia", "dimensao": "Necessidades Humanas Básicas"},
    {"codigo": "seguranca_pessoal", "nome": "Segurança Pessoal", "dimensao": "Necessidades Humanas Básicas"},
    {"codigo": "conhecimento_basico", "nome": "Acesso ao Conhecimento Básico", "dimensao": "Fundamentos do Bem-estar"},
    {"codigo": "info_comunicacao", "nome": "Acesso à Informação e Comunicação", "dimensao": "Fundamentos do Bem-estar"},
    {"codigo": "saude_bem_estar", "nome": "Saúde e Bem-estar", "dimensao": "Fundamentos do Bem-estar"},
    {"codigo": "meio_ambiente", "nome": "Qualidade do Meio Ambiente", "dimensao": "Fundamentos do Bem-estar"},
    {"codigo": "direitos_individuais", "nome": "Direitos Individuais", "dimensao": "Oportunidades"},
    {"codigo": "liberdades_individuais", "nome": "Liberdades Individuais e de Escolha", "dimensao": "Oportunidades"},
    {"codigo": "inclusao_social", "nome": "Inclusão Social", "dimensao": "Oportunidades"},
    {"codigo": "educacao_superior", "nome": "Acesso à Educação Superior", "dimensao": "Oportunidades"},
]

# Catálogo canônico completo dos 57 indicadores ativos no IPS Brasil 2026 + 1 histórico (2024: Trabalho Infantil).
# Todas as siglas de Pastas pertencem às 25 Pastas oficiais de Joinville (21 Diretas + 4 Indiretas).
CATALOGO_INDICADORES_IPS: list[dict[str, Any]] = [
    # 1. Nutrição e Cuidados Médicos Básicos
    {
        "codigo": "cobertura_vacinal_polio",
        "nome": "Cobertura Vacinal (Poliomielite)",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Nutrição e Cuidados Médicos Básicos",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA", "IEGM"],
        "aliases": ["Cobertura Vacinal (Poliomielite)", "Cobertura Vacinal (poliomielite)"],
        "ativo_2026": True,
    },
    {
        "codigo": "hospitalizacoes_csap",
        "nome": "Hospitalizações por Condições Sensíveis à Atenção Primária",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Nutrição e Cuidados Médicos Básicos",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ"],
        "sobreposicao_indices": ["IGMA", "IEGM"],
        "aliases": ["Hospitalizações por Condições Sensíveis à Atenção Primária"],
        "ativo_2026": True,
    },
    {
        "codigo": "mortalidade_csap",
        "nome": "Mortalidade Ajustada por Condições Sensíveis à Atenção Primária",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Nutrição e Cuidados Médicos Básicos",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ"],
        "sobreposicao_indices": ["IGMA"],
        "aliases": ["Mortalidade Ajustada por Condições Sensíveis à Atenção Primária"],
        "ativo_2026": True,
    },
    {
        "codigo": "mortalidade_infantil_5_anos",
        "nome": "Mortalidade Infantil até 5 Anos",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Nutrição e Cuidados Médicos Básicos",
        "polaridade": "menor_melhor",
        "unidade": "por 1.000 NV",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ", "SAS"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA", "REMF"],
        "aliases": ["Mortalidade Infantil até 5 Anos", "Mortalidade Infantil até 5 anos"],
        "ativo_2026": True,
    },
    {
        "codigo": "subnutricao",
        "nome": "Subnutrição",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Nutrição e Cuidados Médicos Básicos",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": ["CSC"],
        "aliases": ["Subnutrição"],
        "ativo_2026": True,
    },
    # 2. Água e Saneamento
    {
        "codigo": "abastecimento_agua_rede",
        "nome": "Abastecimento de Água via Rede de Distribuição",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Água e Saneamento",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "CAJ",
        "pastas_corresponsaveis": ["SAMA", "SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA", "REMF"],
        "aliases": [
            "Abastecimento de Água via Rede de Distribuição",
            "Abastecimento de Água Via Rede de Distribuição",
        ],
        "ativo_2026": True,
    },
    {
        "codigo": "esgotamento_sanitario_adequado",
        "nome": "Esgotamento Sanitário Adequado",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Água e Saneamento",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "CAJ",
        "pastas_corresponsaveis": ["SAMA", "SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA", "REMF"],
        "aliases": ["Esgotamento Sanitário Adequado"],
        "ativo_2026": True,
    },
    {
        "codigo": "indice_abastecimento_agua",
        "nome": "Índice de Abastecimento de Água",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Água e Saneamento",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "CAJ",
        "pastas_corresponsaveis": ["SAMA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA"],
        "aliases": ["Índice de Abastecimento de Água"],
        "ativo_2026": True,
    },
    {
        "codigo": "perdas_agua_distribuicao",
        "nome": "Índice de Perdas de Água na Distribuição",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Água e Saneamento",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "CAJ",
        "pastas_corresponsaveis": ["SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "ISO37122"],
        "aliases": ["Índice de Perdas de Água na Distribuição"],
        "ativo_2026": True,
    },
    # 3. Moradia
    {
        "codigo": "coleta_residuos_adequada",
        "nome": "Domicílios com Coleta de Resíduos Adequada",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Moradia",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA", "REMF", "IEGM"],
        "aliases": ["Domicílios com Coleta de Resíduos Adequada"],
        "ativo_2026": True,
    },
    {
        "codigo": "iluminacao_eletrica_adequada",
        "nome": "Domicílios com Iluminação Elétrica Adequada",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Moradia",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SEINFRA",
        "pastas_corresponsaveis": ["SEHAB"],
        "sobreposicao_indices": ["ISO37120"],
        "aliases": ["Domicílios com Iluminação Elétrica Adequada"],
        "ativo_2026": True,
    },
    {
        "codigo": "paredes_adequadas",
        "nome": "Domicílios com Paredes Adequadas",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Moradia",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SEHAB",
        "pastas_corresponsaveis": ["SEPUR", "SAS"],
        "sobreposicao_indices": ["ISO37120"],
        "aliases": ["Domicílios com Paredes Adequadas"],
        "ativo_2026": True,
    },
    {
        "codigo": "piso_adequado",
        "nome": "Domicílios com Pisos Adequados",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Moradia",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SEHAB",
        "pastas_corresponsaveis": ["SEPUR", "SAS"],
        "sobreposicao_indices": ["ISO37120"],
        "aliases": ["Domicílios com Piso Adequado", "Domicílios com Pisos Adequados"],
        "ativo_2026": True,
    },
    # 4. Segurança Pessoal
    {
        "codigo": "assassinatos_jovens",
        "nome": "Assassinatos de Jovens",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Segurança Pessoal",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil",
        "pasta_principal": "SEPROT",
        "pastas_corresponsaveis": ["SAS", "SES"],
        "sobreposicao_indices": ["IGMA"],
        "aliases": ["Assassinatos de Jovens"],
        "ativo_2026": True,
    },
    {
        "codigo": "assassinatos_mulheres",
        "nome": "Assassinatos de Mulheres",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Segurança Pessoal",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil",
        "pasta_principal": "SEPROT",
        "pastas_corresponsaveis": ["SAS", "SES"],
        "sobreposicao_indices": ["CSC"],
        "aliases": ["Assassinatos de Mulheres"],
        "ativo_2026": True,
    },
    {
        "codigo": "homicidios",
        "nome": "Homicídios",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Segurança Pessoal",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SEPROT",
        "pastas_corresponsaveis": ["SES"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA"],
        "aliases": ["Homicídios"],
        "ativo_2026": True,
    },
    {
        "codigo": "mortes_acidente_transporte",
        "nome": "Mortes por Acidentes de Transporte",
        "dimensao": "Necessidades Humanas Básicas",
        "componente": "Segurança Pessoal",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "DETRANS",
        "pastas_corresponsaveis": ["SEPROT", "SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA"],
        "aliases": ["Mortes por Acidente de Transporte", "Mortes por Acidentes de Transporte"],
        "ativo_2026": True,
    },
    # 5. Acesso ao Conhecimento Básico
    {
        "codigo": "abandono_ensino_fundamental",
        "nome": "Abandono no Ensino Fundamental",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": ["IGMA", "IEGM"],
        "aliases": ["Abandono no Ensino Fundamental"],
        "ativo_2026": True,
    },
    {
        "codigo": "abandono_ensino_medio",
        "nome": "Abandono no Ensino Médio",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": ["CSC"],
        "aliases": ["Abandono no Ensino Médio"],
        "ativo_2026": True,
    },
    {
        "codigo": "distorcao_idade_serie_em",
        "nome": "Distorção Idade-Série no Ensino Médio",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": ["IGMA"],
        "aliases": ["Distorção Idade-Série no Ensino Médio"],
        "ativo_2026": True,
    },
    {
        "codigo": "evasao_ensino_medio",
        "nome": "Evasão no Ensino Médio",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Evasão no Ensino Médio"],
        "ativo_2026": True,
    },
    {
        "codigo": "ideb_ensino_fundamental",
        "nome": "Ideb Ensino Fundamental",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "maior_melhor",
        "unidade": "nota (0–10)",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SITEC"],
        "sobreposicao_indices": ["CSC", "IGMA", "IEGM", "REMF"],
        "aliases": ["Ideb Ensino Fundamental"],
        "ativo_2026": True,
    },
    {
        "codigo": "reprovacao_ensino_medio",
        "nome": "Reprovação Escolar no Ensino Médio",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso ao Conhecimento Básico",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": [],
        "sobreposicao_indices": [],
        "aliases": ["Reprovação Escolar no Ensino Médio"],
        "ativo_2026": True,
    },
    # 6. Acesso à Informação e Comunicação
    {
        "codigo": "cobertura_internet_movel",
        "nome": "Cobertura de Internet Móvel (4G/5G)",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso à Informação e Comunicação",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SITEC",
        "pastas_corresponsaveis": ["SEPUR", "SDE"],
        "sobreposicao_indices": ["CSC", "ISO37122", "IGMA"],
        "aliases": ["Cobertura de Internet Móvel (4G/5G)"],
        "ativo_2026": True,
    },
    {
        "codigo": "densidade_banda_larga_fixa",
        "nome": "Densidade de Internet Banda Larga Fixa",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso à Informação e Comunicação",
        "polaridade": "maior_melhor",
        "unidade": "acessos/100 dom.",
        "pasta_principal": "SITEC",
        "pastas_corresponsaveis": ["SDE"],
        "sobreposicao_indices": ["CSC", "ISO37120", "ISO37122", "IGMA"],
        "aliases": ["Densidade de Internet Banda Larga Fixa"],
        "ativo_2026": True,
    },
    {
        "codigo": "densidade_telefonia_movel",
        "nome": "Densidade de Telefonia Móvel",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso à Informação e Comunicação",
        "polaridade": "maior_melhor",
        "unidade": "acessos/100 hab.",
        "pasta_principal": "SITEC",
        "pastas_corresponsaveis": [],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Densidade de Telefonia Móvel", "Densidade Telefonia Móvel"],
        "ativo_2026": True,
    },
    {
        "codigo": "qualidade_internet_movel",
        "nome": "Qualidade de Internet Móvel",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Acesso à Informação e Comunicação",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "SITEC",
        "pastas_corresponsaveis": ["SEPUR"],
        "sobreposicao_indices": ["ISO37122"],
        "aliases": ["Qualidade de Internet Móvel"],
        "ativo_2026": True,
    },
    # 7. Saúde e Bem-estar
    {
        "codigo": "consumo_ultraprocessados",
        "nome": "Consumo de Ultraprocessados",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["SED", "SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Consumo de Alimentos Ultraprocessados", "Consumo de ultraprocessados"],
        "ativo_2026": True,
    },
    {
        "codigo": "expectativa_vida",
        "nome": "Expectativa de Vida",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "maior_melhor",
        "unidade": "anos",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ"],
        "sobreposicao_indices": ["ISO37120"],
        "aliases": ["Expectativa de Vida", "Expectativa de Vida "],
        "ativo_2026": True,
    },
    {
        "codigo": "mortalidade_15_50",
        "nome": "Mortalidade entre 15 e 50 anos",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ", "SEPROT"],
        "sobreposicao_indices": [],
        "aliases": ["Mortalidade entre 15 e 50 anos"],
        "ativo_2026": True,
    },
    {
        "codigo": "mortalidade_dcnt",
        "nome": "Mortalidade por Doenças Crônicas Não Transmissíveis",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ", "SESPORTE"],
        "sobreposicao_indices": [],
        "aliases": [
            "Mortalidade por Doenças Crônicas Não Transmissíveis",
            "Mortalidades por Doenças Crônicas Não Transmissíveis",
            "Mortalidades por Doenças Crônicas Não Transmissíveis ",
        ],
        "ativo_2026": True,
    },
    {
        "codigo": "obesidade",
        "nome": "Obesidade",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["SESPORTE", "SED"],
        "sobreposicao_indices": [],
        "aliases": ["Obesidade"],
        "ativo_2026": True,
    },
    {
        "codigo": "suicidios",
        "nome": "Suicídios",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Saúde e Bem-estar",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil hab.",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["SAS", "HMSJ"],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Suicídios"],
        "ativo_2026": True,
    },
    # 8. Qualidade do Meio Ambiente
    {
        "codigo": "areas_verdes_urbanas",
        "nome": "Áreas Verdes Urbanas",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Qualidade do Meio Ambiente",
        "polaridade": "maior_melhor",
        "unidade": "m²/hab.",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEPUR", "SEINFRA"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IEGM"],
        "aliases": ["Áreas Verdes Urbanas"],
        "ativo_2026": True,
    },
    {
        "codigo": "emissoes_co2e_hab",
        "nome": "Emissões de CO₂e por Habitante",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Qualidade do Meio Ambiente",
        "polaridade": "menor_melhor",
        "unidade": "tCO₂e/hab.",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEPUR", "DETRANS"],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Emissões de CO₂e por Habitante"],
        "ativo_2026": True,
    },
    {
        "codigo": "focos_calor",
        "nome": "Focos de Calor",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Qualidade do Meio Ambiente",
        "polaridade": "menor_melhor",
        "unidade": "focos/km²",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEPROT"],
        "sobreposicao_indices": ["IEGM"],
        "aliases": ["Focos de Calor"],
        "ativo_2026": True,
    },
    {
        "codigo": "ivcm",
        "nome": "Índice de Vulnerabilidade Climática dos Municípios (IVCM)",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Qualidade do Meio Ambiente",
        "polaridade": "menor_melhor",
        "unidade": "escore",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEPROT", "SEPUR"],
        "sobreposicao_indices": ["CSC", "IEGM"],
        "aliases": [
            "Índice de Vulnerabilidade Climática dos Municípios",
            "Índice de Vulnerabilidade Climática dos Municípios (IVCM)",
        ],
        "ativo_2026": True,
    },
    {
        "codigo": "supressao_vegetacao",
        "nome": "Supressão da Vegetação Primária e Secundária",
        "dimensao": "Fundamentos do Bem-estar",
        "componente": "Qualidade do Meio Ambiente",
        "polaridade": "menor_melhor",
        "unidade": "ha",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["SEPUR"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IEGM"],
        "aliases": ["Supressão da Vegetação Primária e Secundária"],
        "ativo_2026": True,
    },
    # 9. Direitos Individuais
    {
        "codigo": "acesso_programas_dh",
        "nome": "Acesso a Programas de Direitos Humanos",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "maior_melhor",
        "unidade": "escore",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEGOV"],
        "sobreposicao_indices": [],
        "aliases": ["Acesso a Programas de Direitos Humanos"],
        "ativo_2026": True,
    },
    {
        "codigo": "acoes_direitos_minorias",
        "nome": "Existência de Ações para Direitos de Minorias",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "maior_melhor",
        "unidade": "escore",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEGOV", "SECULT"],
        "sobreposicao_indices": [],
        "aliases": ["Existência de Ações para Direitos de Minorias"],
        "ativo_2026": True,
    },
    {
        "codigo": "atendimento_demanda_justica",
        "nome": "Índice de Atendimento à Demanda de Justiça",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "maior_melhor",
        "unidade": "%",
        "pasta_principal": "PGM",
        "pastas_corresponsaveis": ["SEGOV"],
        "sobreposicao_indices": [],
        "aliases": ["Índice de Atendimento à Demanda de Justiça"],
        "ativo_2026": True,
    },
    {
        "codigo": "resposta_processos_previdenciarios",
        "nome": "Resposta a Processos Previdenciários",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "menor_melhor",
        "unidade": "dias",
        "pasta_principal": "IPREVILLE",
        "pastas_corresponsaveis": ["PGM", "SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Resposta a Processos Previdenciários"],
        "ativo_2026": True,
    },
    {
        "codigo": "resposta_processos_familiares",
        "nome": "Resposta a Processos Familiares",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "menor_melhor",
        "unidade": "dias",
        "pasta_principal": "PGM",
        "pastas_corresponsaveis": ["SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Resposta a Processos Familiares"],
        "ativo_2026": True,
    },
    {
        "codigo": "congestionamento_processos",
        "nome": "Taxa de Congestionamento Líquida de Processos",
        "dimensao": "Oportunidades",
        "componente": "Direitos Individuais",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "PGM",
        "pastas_corresponsaveis": ["CGM"],
        "sobreposicao_indices": [],
        "aliases": [
            "Taxa de Congestionamento Líquido de Processos",
            "Taxa de Congestionamento Líquida de Processos",
        ],
        "ativo_2026": True,
    },
    # 10. Liberdades Individuais e de Escolha
    {
        "codigo": "acesso_cultura_lazer_esporte",
        "nome": "Acesso à Cultura, Lazer e Esporte",
        "dimensao": "Oportunidades",
        "componente": "Liberdades Individuais e de Escolha",
        "polaridade": "maior_melhor",
        "unidade": "escore",
        "pasta_principal": "SECULT",
        "pastas_corresponsaveis": ["SESPORTE"],
        "sobreposicao_indices": ["ISO37120"],
        "aliases": ["Acesso à Cultura, Lazer e Esporte"],
        "ativo_2026": True,
    },
    {
        "codigo": "gravidez_adolescencia",
        "nome": "Gravidez na Adolescência (<19 anos)",
        "dimensao": "Oportunidades",
        "componente": "Liberdades Individuais e de Escolha",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["SED", "SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Gravidez na Adolescência (<19 anos)", "Gravidez na Adolescência (<19)"],
        "ativo_2026": True,
    },
    {
        "codigo": "ivcad",
        "nome": "Índice de Vulnerabilidade das Famílias do CadÚnico (IVCAD)",
        "dimensao": "Oportunidades",
        "componente": "Liberdades Individuais e de Escolha",
        "polaridade": "menor_melhor",
        "unidade": "índice (0–1)",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEHAB", "SDE"],
        "sobreposicao_indices": ["CSC"],
        "aliases": ["Índice de Vulnerabilidade das Famílias do CadÚnico (IVCAD)"],
        "ativo_2026": True,
    },
    {
        "codigo": "pracas_parques_urbanos",
        "nome": "Praças e Parques em Áreas Urbanas",
        "dimensao": "Oportunidades",
        "componente": "Liberdades Individuais e de Escolha",
        "polaridade": "maior_melhor",
        "unidade": "m²/hab.",
        "pasta_principal": "SEPUR",
        "pastas_corresponsaveis": ["SAMA", "SEINFRA", "SESPORTE"],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Praças e Parques em Áreas Urbanas"],
        "ativo_2026": True,
    },
    {
        "codigo": "trabalho_infantil",
        "nome": "Trabalho Infantil (série 2024)",
        "dimensao": "Oportunidades",
        "componente": "Liberdades Individuais e de Escolha",
        "polaridade": "menor_melhor",
        "unidade": "%",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SED"],
        "sobreposicao_indices": [],
        "aliases": ["Trabalho Infantil"],
        "ativo_2026": False,
    },
    # 11. Inclusão Social
    {
        "codigo": "familias_situacao_rua",
        "nome": "Famílias em Situação de Rua",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "menor_melhor",
        "unidade": "por 10 mil famílias do CadÚnico",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEHAB", "SES"],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Famílias em Situação de Rua"],
        "ativo_2026": True,
    },
    {
        "codigo": "paridade_genero_camara",
        "nome": "Paridade de Gênero na Câmara Municipal",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "maior_melhor",
        "unidade": "índice (0–1)",
        "pasta_principal": "SEGOV",
        "pastas_corresponsaveis": ["GAP"],
        "sobreposicao_indices": ["CSC", "ISO37120"],
        "aliases": ["Paridade de Gênero na Câmara Municipal"],
        "ativo_2026": True,
    },
    {
        "codigo": "paridade_negros_camara",
        "nome": "Paridade de Negros na Câmara Municipal",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "maior_melhor",
        "unidade": "índice (0–1)",
        "pasta_principal": "SEGOV",
        "pastas_corresponsaveis": ["GAP"],
        "sobreposicao_indices": [],
        "aliases": ["Paridade de Negros na Câmara Municipal"],
        "ativo_2026": True,
    },
    {
        "codigo": "violencia_indigenas",
        "nome": "Violência contra Indígenas",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEPROT", "SES"],
        "sobreposicao_indices": [],
        "aliases": ["Violência contra Indígenas", "Violência Contra Indígenas"],
        "ativo_2026": True,
    },
    {
        "codigo": "violencia_mulheres",
        "nome": "Violência contra Mulheres",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEPROT", "SES"],
        "sobreposicao_indices": ["CSC"],
        "aliases": ["Violência contra Mulheres", "Violência Contra Mulheres"],
        "ativo_2026": True,
    },
    {
        "codigo": "violencia_negros",
        "nome": "Violência contra Negros",
        "dimensao": "Oportunidades",
        "componente": "Inclusão Social",
        "polaridade": "menor_melhor",
        "unidade": "por 100 mil",
        "pasta_principal": "SAS",
        "pastas_corresponsaveis": ["SEPROT", "SES"],
        "sobreposicao_indices": [],
        "aliases": ["Violência contra Negros", "Violência Contra Negros"],
        "ativo_2026": True,
    },
    # 12. Acesso à Educação Superior
    {
        "codigo": "empregados_ensino_superior",
        "nome": "Empregados com Ensino Superior",
        "dimensao": "Oportunidades",
        "componente": "Acesso à Educação Superior",
        "polaridade": "maior_melhor",
        "unidade": "por 1.000 hab.",
        "pasta_principal": "SDE",
        "pastas_corresponsaveis": ["SED", "SITEC"],
        "sobreposicao_indices": ["CSC", "ISO37120", "IGMA"],
        "aliases": ["Empregados com Ensino Superior"],
        "ativo_2026": True,
    },
    {
        "codigo": "mulheres_empregadas_ensino_superior",
        "nome": "Mulheres Empregadas com Ensino Superior",
        "dimensao": "Oportunidades",
        "componente": "Acesso à Educação Superior",
        "polaridade": "maior_melhor",
        "unidade": "por 1.000 hab.",
        "pasta_principal": "SDE",
        "pastas_corresponsaveis": ["SED", "SAS"],
        "sobreposicao_indices": [],
        "aliases": ["Mulheres Empregadas com Ensino Superior"],
        "ativo_2026": True,
    },
    {
        "codigo": "nota_enem",
        "nome": "Nota Mediana no Enem",
        "dimensao": "Oportunidades",
        "componente": "Acesso à Educação Superior",
        "polaridade": "maior_melhor",
        "unidade": "pontos",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SDE"],
        "sobreposicao_indices": ["CSC", "IGMA"],
        "aliases": ["Nota Média no Enem", "Nota Mediana do Enem", "Nota Mediana no Enem"],
        "ativo_2026": True,
    },
]

DIMENSOES_IEGM: list[dict[str, Any]] = [
    {
        "codigo": "i-Amb",
        "nome": "Meio Ambiente",
        "pasta_principal": "SAMA",
        "pastas_corresponsaveis": ["CAJ", "SEINFRA"],
    },
    {
        "codigo": "i-Cidade",
        "nome": "Proteção dos Cidadãos (Defesa Civil)",
        "pasta_principal": "SEPROT",
        "pastas_corresponsaveis": ["SEINFRA", "SEPUR"],
    },
    {
        "codigo": "i-Educ",
        "nome": "Educação",
        "pasta_principal": "SED",
        "pastas_corresponsaveis": ["SITEC"],
    },
    {
        "codigo": "i-Fiscal",
        "nome": "Gestão Fiscal",
        "pasta_principal": "SEFAZ",
        "pastas_corresponsaveis": ["CGM", "SAP"],
    },
    {
        "codigo": "i-GovTI",
        "nome": "Governança em Tecnologia da Informação",
        "pasta_principal": "SITEC",
        "pastas_corresponsaveis": ["SAP", "CGM"],
    },
    {
        "codigo": "i-Saúde",
        "nome": "Saúde",
        "pasta_principal": "SES",
        "pastas_corresponsaveis": ["HMSJ"],
    },
    {
        "codigo": "i-Plan",
        "nome": "Planejamento",
        "pasta_principal": "SAP",
        "pastas_corresponsaveis": ["SEPUR", "SEFAZ", "SEGOV"],
    },
]

FAIXAS_IEGM_DESCRICAO: dict[str, str] = {
    "A": "Altamente efetiva (>= 0,90)",
    "B+": "Muito efetiva (0,75 a 0,899)",
    "B": "Efetiva (0,60 a 0,749)",
    "C+": "Em fase de adequação (0,50 a 0,599)",
    "C": "Baixo nível de adequação (< 0,50)",
}

_REGEX_CELULA_IEGM = re.compile(r"^\s*([0-9]+(?:[.,][0-9]+)?)\s*([A-C]\+?)\s*$")
_REGEX_ANO_IPS = re.compile(r"IPS[_\s-]*Brasil[_\s-]*(20\d{2})", re.IGNORECASE)


def _normalizar_texto(valor: str) -> str:
    sem_acentos = unicodedata.normalize("NFKD", valor or "")
    sem_acentos = "".join(ch for ch in sem_acentos if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", sem_acentos).strip().lower()


def _parse_float(valor: Any) -> float | None:
    if valor is None:
        return None
    texto = str(valor).strip()
    if not texto or texto in {"-", "—", "NA", "N/A", "nan", "null", "None"}:
        return None
    if "," in texto and "." in texto:
        # Ex.: "1.234,56" -> "1234.56" ou "1,234.56" -> "1234.56"
        if texto.rfind(",") > texto.rfind("."):
            texto = texto.replace(".", "").replace(",", ".")
        else:
            texto = texto.replace(",", "")
    elif "," in texto:
        texto = texto.replace(",", ".")
    try:
        num = float(texto)
    except ValueError:
        return None
    if math.isnan(num) or math.isinf(num):
        return None
    return num


def _parse_int(valor: Any) -> int | None:
    num = _parse_float(valor)
    if num is None:
        return None
    return int(round(num))


def _parse_celula_iegm(bruto: Any) -> dict[str, Any]:
    texto = str(bruto or "").strip()
    if not texto or texto in {"-", "—", "NA"}:
        return {"nota": None, "faixa": None, "texto_bruto": texto}
    m = _REGEX_CELULA_IEGM.match(texto)
    if m:
        nota = _parse_float(m.group(1))
        faixa = m.group(2).strip().upper()
        return {"nota": round(nota, 4) if nota is not None else None, "faixa": faixa, "texto_bruto": f"{m.group(1)} {faixa}"}
    nota = _parse_float(texto)
    return {"nota": round(nota, 4) if nota is not None else None, "faixa": None, "texto_bruto": texto}


def _sha256_arquivo(caminho: Path) -> str:
    h = hashlib.sha256()
    with caminho.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _arredondar(valor: float | None, casas: int = 2) -> float | None:
    if valor is None:
        return None
    return round(float(valor), casas)


def _percentil(valores: list[float], p: float) -> float | None:
    if not valores:
        return None
    ordenados = sorted(valores)
    if len(ordenados) == 1:
        return ordenados[0]
    pos = (len(ordenados) - 1) * p
    baixo = int(math.floor(pos))
    alto = int(math.ceil(pos))
    if baixo == alto:
        return ordenados[baixo]
    frac = pos - baixo
    return ordenados[baixo] * (1.0 - frac) + ordenados[alto] * frac


def _construir_mapa_aliases_ips() -> dict[str, str]:
    mapa: dict[str, str] = {}
    for item in CATALOGO_INDICADORES_IPS:
        for alias in item["aliases"]:
            mapa[_normalizar_texto(alias)] = item["codigo"]
        mapa[_normalizar_texto(item["nome"])] = item["codigo"]
    return mapa


_ALIAS_PARA_CODIGO_IPS: dict[str, str] = _construir_mapa_aliases_ips()
_META_IPS_POR_CODIGO: dict[str, dict[str, Any]] = {item["codigo"]: item for item in CATALOGO_INDICADORES_IPS}


def _rank_desc(valores: list[tuple[str, float | None]], chave_alvo: str) -> tuple[int | None, int]:
    validos = [(k, v) for k, v in valores if v is not None]
    if not validos:
        return None, 0
    validos.sort(key=lambda item: item[1], reverse=True)
    for idx, (k, _) in enumerate(validos, start=1):
        if k == chave_alvo:
            return idx, len(validos)
    return None, len(validos)


def _rank_por_polaridade(
    valores: list[tuple[str, float | None]], chave_alvo: str, polaridade: str
) -> tuple[int | None, int]:
    validos = [(k, v) for k, v in valores if v is not None]
    if not validos:
        return None, 0
    reverse = polaridade != "menor_melhor"
    validos.sort(key=lambda item: item[1], reverse=reverse)
    for idx, (k, _) in enumerate(validos, start=1):
        if k == chave_alvo:
            return idx, len(validos)
    return None, len(validos)


def _carregar_ips_csv(caminho: Path, ano: int) -> dict[str, Any]:
    with caminho.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh)
        header = next(reader)
        header_norm = [_normalizar_texto(col) for col in header]

        idx_municipio = header_norm.index("municipio")
        idx_uf = header_norm.index("uf")
        idx_ips = header_norm.index("indice de progresso social")
        idx_area = next(i for i, h in enumerate(header_norm) if h.startswith("area"))
        idx_pop = next(i for i, h in enumerate(header_norm) if h.startswith("populacao"))
        idx_pib = next(i for i, h in enumerate(header_norm) if h.startswith("pib per capita"))

        dim_indices: dict[str, int] = {}
        for dim in DIMENSOES_IPS:
            alvo = _normalizar_texto(dim["nome"])
            dim_indices[dim["codigo"]] = header_norm.index(alvo)

        comp_indices: dict[str, int] = {}
        for comp in COMPONENTES_IPS:
            alvo = _normalizar_texto(comp["nome"])
            comp_indices[comp["codigo"]] = header_norm.index(alvo)

        ind_indices: dict[str, int] = {}
        colunas_nao_mapeadas: list[str] = []
        colunas_estruturais = {idx_municipio, idx_uf, idx_ips, idx_area, idx_pop, idx_pib}
        colunas_estruturais.update(dim_indices.values())
        colunas_estruturais.update(comp_indices.values())

        for idx, h_norm in enumerate(header_norm):
            if idx in colunas_estruturais:
                continue
            codigo = _ALIAS_PARA_CODIGO_IPS.get(h_norm)
            if codigo:
                ind_indices[codigo] = idx
            else:
                colunas_nao_mapeadas.append(header[idx])

        registros: list[dict[str, Any]] = []
        por_chave: dict[str, dict[str, Any]] = {}

        for row in reader:
            if not row or len(row) <= idx_pib:
                continue
            nome = row[idx_municipio].strip()
            uf = row[idx_uf].strip().upper()
            if not nome or not uf:
                continue
            chave = f"{_normalizar_texto(nome)}|{uf}"
            dimensoes = {cod: _parse_float(row[i]) for cod, i in dim_indices.items()}
            componentes = {cod: _parse_float(row[i]) for cod, i in comp_indices.items()}
            indicadores = {cod: _parse_float(row[i]) for cod, i in ind_indices.items()}
            registro = {
                "chave": chave,
                "municipio": nome,
                "uf": uf,
                "ips_score": _parse_float(row[idx_ips]),
                "area_km2": _parse_float(row[idx_area]),
                "populacao": _parse_int(row[idx_pop]),
                "pib_per_capita": _parse_float(row[idx_pib]),
                "dimensoes": dimensoes,
                "componentes": componentes,
                "indicadores": indicadores,
            }
            registros.append(registro)
            por_chave[chave] = registro

    # Ordena por IPS decrescente para computar posição nacional única
    registros_ordenados = sorted(
        registros,
        key=lambda r: (r["ips_score"] is not None, r["ips_score"] if r["ips_score"] is not None else -1.0),
        reverse=True,
    )
    for pos, reg in enumerate(registros_ordenados, start=1):
        reg["rank_brasil"] = pos if reg["ips_score"] is not None else None

    return {
        "ano": ano,
        "arquivo": caminho.name,
        "total_colunas": len(header),
        "total_municipios": len(registros),
        "total_indicadores": len(ind_indices),
        "indicadores_presentes": sorted(ind_indices.keys()),
        "colunas_nao_mapeadas": colunas_nao_mapeadas,
        "registros": registros_ordenados,
        "por_chave": por_chave,
    }


def _carregar_iegm_csv(caminho: Path) -> dict[str, Any]:
    with caminho.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        fieldnames = list(reader.fieldnames or [])
        linhas_brutas = list(reader)

    col_tribunal = next((c for c in fieldnames if "tribun" in _normalizar_texto(c)), "Tribuntal")
    col_exercicio = next((c for c in fieldnames if "exerc" in _normalizar_texto(c)), "Exercício")
    col_qtd = next((c for c in fieldnames if "munic" in _normalizar_texto(c)), "Qtd. Municípios")

    exercicio: int | None = None
    tribunais: list[dict[str, Any]] = []

    for row in linhas_brutas:
        uf = str(row.get("UF") or "").strip().upper()
        tribunal = str(row.get(col_tribunal) or "").strip()
        ex_val = _parse_int(row.get(col_exercicio))
        if not uf or not tribunal:
            continue
        if exercicio is None and ex_val is not None:
            exercicio = ex_val

        dimensoes: dict[str, dict[str, Any]] = {}
        for dim in DIMENSOES_IEGM:
            cod = dim["codigo"]
            celula = _parse_celula_iegm(row.get(cod))
            dimensoes[cod] = celula

        iegm_geral = _parse_celula_iegm(row.get("IEGM"))
        qtd_mun = _parse_int(row.get(col_qtd))

        tribunais.append(
            {
                "uf": uf,
                "tribunal": tribunal,
                "exercicio": ex_val or exercicio,
                "qtd_municipios": qtd_mun,
                "iegm_nota": iegm_geral["nota"],
                "iegm_faixa": iegm_geral["faixa"],
                "dimensoes": dimensoes,
                "eh_santa_catarina": uf == "SC",
            }
        )

    tribunais.sort(
        key=lambda t: (t["iegm_nota"] is not None, t["iegm_nota"] if t["iegm_nota"] is not None else -1.0, t["uf"]),
        reverse=True,
    )
    for pos, item in enumerate(tribunais, start=1):
        item["posicao_nacional"] = pos if item["iegm_nota"] is not None else None

    notas_validas = [t["iegm_nota"] for t in tribunais if t["iegm_nota"] is not None]
    sc_row = next((t for t in tribunais if t["uf"] == "SC"), None)

    return {
        "exercicio": exercicio or 0,
        "arquivo": caminho.name,
        "total_tribunais": len(tribunais),
        "total_municipios_avaliados": sum(t["qtd_municipios"] or 0 for t in tribunais),
        "media_nacional": _arredondar(statistics.mean(notas_validas), 3) if notas_validas else None,
        "mediana_nacional": _arredondar(statistics.median(notas_validas), 3) if notas_validas else None,
        "possui_sc": sc_row is not None,
        "santa_catarina": sc_row,
        "tribunais": tribunais,
    }


@lru_cache(maxsize=4)
def _carregar_repositorio_planilhas(base_dir_str: str) -> dict[str, Any]:
    base_dir = Path(base_dir_str)
    arquivos_csv = sorted(base_dir.glob("*.csv")) if base_dir.exists() else []

    auditoria: list[dict[str, Any]] = []
    hashes_vistos: dict[str, str] = {}
    ips_edicoes: dict[int, dict[str, Any]] = {}
    iegm_exercicios: dict[int, dict[str, Any]] = {}

    # Prioriza nomes sem sufixo "__1__" quando houver arquivos idênticos
    arquivos_ordenados = sorted(arquivos_csv, key=lambda p: ("__1__" in p.name, p.name))

    for caminho in arquivos_ordenados:
        nome = caminho.name
        sha = _sha256_arquivo(caminho)
        sha_curto = sha[:16]
        tamanho_bytes = caminho.stat().st_size

        eh_ips = "IPS_Brasil" in nome or nome.upper().startswith("IPS")
        eh_iegm = "IEGM" in nome.upper()
        if not eh_ips and not eh_iegm:
            continue

        tipo = "IPS_BRASIL" if eh_ips else "IEGM_BRASIL"
        if sha in hashes_vistos:
            auditoria.append(
                {
                    "arquivo": nome,
                    "tipo": tipo,
                    "edicao": None,
                    "sha256_curto": sha_curto,
                    "tamanho_bytes": tamanho_bytes,
                    "status": "duplicado_ignorado",
                    "motivo": f"Arquivo idêntico (mesmo SHA-256) a {hashes_vistos[sha]}.",
                }
            )
            continue

        hashes_vistos[sha] = nome

        if eh_ips:
            m_ano = _REGEX_ANO_IPS.search(nome)
            if not m_ano:
                continue
            ano = int(m_ano.group(1))
            edicao = _carregar_ips_csv(caminho, ano)
            ips_edicoes[ano] = edicao
            auditoria.append(
                {
                    "arquivo": nome,
                    "tipo": tipo,
                    "edicao": ano,
                    "sha256_curto": sha_curto,
                    "tamanho_bytes": tamanho_bytes,
                    "linhas": edicao["total_municipios"],
                    "colunas": edicao["total_colunas"],
                    "indicadores_mapeados": edicao["total_indicadores"],
                    "status": "incorporado",
                    "motivo": None,
                }
            )
        else:
            ex_data = _carregar_iegm_csv(caminho)
            ano_ex = int(ex_data["exercicio"])
            iegm_exercicios[ano_ex] = ex_data
            auditoria.append(
                {
                    "arquivo": nome,
                    "tipo": tipo,
                    "edicao": ano_ex,
                    "sha256_curto": sha_curto,
                    "tamanho_bytes": tamanho_bytes,
                    "linhas": ex_data["total_tribunais"],
                    "colunas": 12,
                    "possui_sc": ex_data["possui_sc"],
                    "status": "incorporado",
                    "motivo": None if ex_data["possui_sc"] else "SC/TCESC ausente neste recorte publicado.",
                }
            )

    return {
        "base_dir": str(base_dir),
        "auditoria_arquivos": auditoria,
        "ips_edicoes": ips_edicoes,
        "iegm_exercicios": iegm_exercicios,
    }


def limpar_cache_planilhas() -> None:
    """Limpa o cache em memória das planilhas (útil em testes unitários)."""
    _carregar_repositorio_planilhas.cache_clear()


def _resolver_chave_municipio(edicao: dict[str, Any], municipio: str, uf: str) -> dict[str, Any] | None:
    chave = f"{_normalizar_texto(municipio)}|{uf.strip().upper()}"
    return edicao["por_chave"].get(chave)


def _calcular_ranks_municipio(edicao: dict[str, Any], alvo: dict[str, Any]) -> dict[str, Any]:
    registros = edicao["registros"]
    chave = alvo["chave"]
    uf = alvo["uf"]

    rank_br, total_br = _rank_desc([(r["chave"], r["ips_score"]) for r in registros], chave)

    da_uf = [r for r in registros if r["uf"] == uf]
    rank_uf, total_uf = _rank_desc([(r["chave"], r["ips_score"]) for r in da_uf], chave)

    porte_500k_1m = [
        r for r in registros if r["populacao"] is not None and 500_000 <= r["populacao"] <= 1_000_000
    ]
    rank_500k_1m, total_500k_1m = _rank_desc([(r["chave"], r["ips_score"]) for r in porte_500k_1m], chave)

    porte_500k_mais = [r for r in registros if r["populacao"] is not None and r["populacao"] >= 500_000]
    rank_500k_mais, total_500k_mais = _rank_desc(
        [(r["chave"], r["ips_score"]) for r in porte_500k_mais], chave
    )

    return {
        "brasil": {"posicao": rank_br, "total": total_br},
        "uf": {"uf": uf, "posicao": rank_uf, "total": total_uf},
        "porte_500k_1m": {"posicao": rank_500k_1m, "total": total_500k_1m},
        "porte_500k_mais": {"posicao": rank_500k_mais, "total": total_500k_mais},
    }


def _resumo_cidade_estruturado(reg: dict[str, Any], edicao: dict[str, Any]) -> dict[str, Any]:
    return {
        "municipio": reg["municipio"],
        "uf": reg["uf"],
        "ips_score": _arredondar(reg["ips_score"]),
        "populacao": reg["populacao"],
        "area_km2": _arredondar(reg["area_km2"]),
        "pib_per_capita": _arredondar(reg["pib_per_capita"]),
        "rankings": _calcular_ranks_municipio(edicao, reg),
        "dimensoes": [
            {
                "codigo": d["codigo"],
                "nome": d["nome"],
                "valor": _arredondar(reg["dimensoes"].get(d["codigo"])),
            }
            for d in DIMENSOES_IPS
        ],
        "componentes": [
            {
                "codigo": c["codigo"],
                "nome": c["nome"],
                "dimensao": c["dimensao"],
                "valor": _arredondar(reg["componentes"].get(c["codigo"])),
            }
            for c in COMPONENTES_IPS
        ],
    }


def montar_resumo_ips(
    *,
    ano: int | None = None,
    municipio: str = MUNICIPIO_PADRAO,
    uf: str = UF_PADRAO,
    comparar_com: str | None = None,
    base_dir: Path | None = None,
) -> dict[str, Any]:
    """Retorna o diagnóstico completo do IPS Brasil para o município foco (padrão Joinville/SC)."""
    repo = _carregar_repositorio_planilhas(str(base_dir or DEFAULT_PLANILHAS_DIR))
    edicoes: dict[int, dict[str, Any]] = repo["ips_edicoes"]
    anos_disponiveis = sorted(edicoes.keys())
    if not anos_disponiveis:
        raise ValueError("Nenhuma planilha do IPS Brasil encontrada.")

    ano_alvo = ano if ano in edicoes else anos_disponiveis[-1]
    edicao_alvo = edicoes[ano_alvo]
    alvo = _resolver_chave_municipio(edicao_alvo, municipio, uf)
    if alvo is None:
        raise ValueError(f"Município '{municipio}/{uf}' não encontrado na edição IPS {ano_alvo}.")

    # Evolução completa 2024 -> 2025 -> 2026
    evolucao_edicoes: list[dict[str, Any]] = []
    score_anterior: float | None = None
    score_base = None
    for ano_it in anos_disponiveis:
        ed = edicoes[ano_it]
        reg = _resolver_chave_municipio(ed, municipio, uf)
        if not reg:
            continue
        score = reg["ips_score"]
        if score_base is None:
            score_base = score
        item_ev = _resumo_cidade_estruturado(reg, ed)
        item_ev["ano"] = ano_it
        item_ev["delta_anterior"] = (
            _arredondar(score - score_anterior) if score is not None and score_anterior is not None else None
        )
        item_ev["delta_desde_primeira"] = (
            _arredondar(score - score_base) if score is not None and score_base is not None else None
        )
        evolucao_edicoes.append(item_ev)
        score_anterior = score

    # Cidade opcional para comparação lado a lado (ex: "Florianópolis/SC" ou "Curitiba/PR")
    comparacao_reg: dict[str, Any] | None = None
    comparacao_payload: dict[str, Any] | None = None
    if comparar_com and comparar_com.strip():
        partes = [p.strip() for p in comparar_com.split("/", 1)]
        if len(partes) == 2 and partes[0] and partes[1]:
            comparacao_reg = _resolver_chave_municipio(edicao_alvo, partes[0], partes[1])
        else:
            # Busca pelo nome sem UF (pega o maior IPS)
            norm_q = _normalizar_texto(comparar_com)
            comparacao_reg = next(
                (r for r in edicao_alvo["registros"] if _normalizar_texto(r["municipio"]) == norm_q),
                None,
            )
        if comparacao_reg is None:
            raise LookupError(f"Município de comparação '{comparar_com}' não encontrado na edição IPS {ano_alvo}.")
        comparacao_payload = _resumo_cidade_estruturado(comparacao_reg, edicao_alvo)

    # Conjuntos de referência na edição selecionada
    registros_alvo = edicao_alvo["registros"]
    registros_uf = [r for r in registros_alvo if r["uf"] == alvo["uf"]]
    registros_porte = [
        r for r in registros_alvo if r["populacao"] is not None and 500_000 <= r["populacao"] <= 1_000_000
    ]

    # Dimensões & componentes com evolução 2024 -> 2025 -> 2026
    dimensoes_evolucao: list[dict[str, Any]] = []
    for dim in DIMENSOES_IPS:
        cod = dim["codigo"]
        valores_por_ano: dict[str, float | None] = {}
        for ano_it in anos_disponiveis:
            r_it = _resolver_chave_municipio(edicoes[ano_it], municipio, uf)
            valores_por_ano[str(ano_it)] = _arredondar(r_it["dimensoes"].get(cod)) if r_it else None
        val_atual = _arredondar(alvo["dimensoes"].get(cod))
        val_2024 = valores_por_ano.get("2024")
        val_comp = _arredondar(comparacao_reg["dimensoes"].get(cod)) if comparacao_reg else None
        porte_vals = [r["dimensoes"].get(cod) for r in registros_porte if r["dimensoes"].get(cod) is not None]
        dimensoes_evolucao.append(
            {
                "codigo": cod,
                "nome": dim["nome"],
                "valor_atual": val_atual,
                "valores_por_ano": valores_por_ano,
                "delta_2024_atual": (
                    _arredondar(val_atual - val_2024) if val_atual is not None and val_2024 is not None else None
                ),
                "mediana_porte_500k_1m": _arredondar(statistics.median(porte_vals)) if porte_vals else None,
                "valor_comparacao": val_comp,
            }
        )

    componentes_evolucao: list[dict[str, Any]] = []
    for comp in COMPONENTES_IPS:
        cod = comp["codigo"]
        valores_por_ano = {}
        for ano_it in anos_disponiveis:
            r_it = _resolver_chave_municipio(edicoes[ano_it], municipio, uf)
            valores_por_ano[str(ano_it)] = _arredondar(r_it["componentes"].get(cod)) if r_it else None
        val_atual = _arredondar(alvo["componentes"].get(cod))
        val_2024 = valores_por_ano.get("2024")
        val_comp = _arredondar(comparacao_reg["componentes"].get(cod)) if comparacao_reg else None
        porte_vals = [r["componentes"].get(cod) for r in registros_porte if r["componentes"].get(cod) is not None]
        rank_comp_porte, total_comp_porte = _rank_desc(
            [(r["chave"], r["componentes"].get(cod)) for r in registros_porte],
            alvo["chave"],
        )
        componentes_evolucao.append(
            {
                "codigo": cod,
                "nome": comp["nome"],
                "dimensao": comp["dimensao"],
                "valor_atual": val_atual,
                "valores_por_ano": valores_por_ano,
                "delta_2024_atual": (
                    _arredondar(val_atual - val_2024) if val_atual is not None and val_2024 is not None else None
                ),
                "mediana_porte_500k_1m": _arredondar(statistics.median(porte_vals)) if porte_vals else None,
                "rank_porte_500k_1m": rank_comp_porte,
                "total_porte_500k_1m": total_comp_porte,
                "valor_comparacao": val_comp,
            }
        )

    # Todos os 58 indicadores (57 ativos em 2026 + 1 histórico 2024)
    indicadores_detalhados: list[dict[str, Any]] = []
    contagem_por_pasta: dict[str, int] = {}
    contagem_por_indice_sobreposto: dict[str, int] = {}
    total_ativos_2026 = 0
    total_sobrepostos_ativos = 0

    ano_anterior_valido = next((a for a in reversed(anos_disponiveis) if a < ano_alvo), None)

    for meta in CATALOGO_INDICADORES_IPS:
        cod = meta["codigo"]
        edicoes_presentes = [a for a in anos_disponiveis if cod in edicoes[a]["indicadores_presentes"]]

        valores_por_ano = {}
        for ano_it in anos_disponiveis:
            r_it = _resolver_chave_municipio(edicoes[ano_it], municipio, uf)
            valores_por_ano[str(ano_it)] = _arredondar(r_it["indicadores"].get(cod)) if r_it else None

        val_atual = _arredondar(alvo["indicadores"].get(cod))
        val_2024 = valores_por_ano.get("2024")
        val_ant = valores_por_ano.get(str(ano_anterior_valido)) if ano_anterior_valido else None
        val_comp = _arredondar(comparacao_reg["indicadores"].get(cod)) if comparacao_reg else None

        br_vals = [r["indicadores"].get(cod) for r in registros_alvo if r["indicadores"].get(cod) is not None]
        uf_vals = [r["indicadores"].get(cod) for r in registros_uf if r["indicadores"].get(cod) is not None]
        porte_vals = [r["indicadores"].get(cod) for r in registros_porte if r["indicadores"].get(cod) is not None]

        p80_porte = (
            _percentil(porte_vals, 0.80 if meta["polaridade"] == "maior_melhor" else 0.20)
            if porte_vals
            else None
        )
        rank_porte, total_porte = _rank_por_polaridade(
            [(r["chave"], r["indicadores"].get(cod)) for r in registros_porte],
            alvo["chave"],
            meta["polaridade"],
        )

        if meta["ativo_2026"]:
            total_ativos_2026 += 1
            pasta = meta["pasta_principal"]
            contagem_por_pasta[pasta] = contagem_por_pasta.get(pasta, 0) + 1
            if meta["sobreposicao_indices"]:
                total_sobrepostos_ativos += 1
                for idx_cod in meta["sobreposicao_indices"]:
                    contagem_por_indice_sobreposto[idx_cod] = contagem_por_indice_sobreposto.get(idx_cod, 0) + 1

        indicadores_detalhados.append(
            {
                "codigo": cod,
                "nome": meta["nome"],
                "dimensao": meta["dimensao"],
                "componente": meta["componente"],
                "polaridade": meta["polaridade"],
                "unidade": meta["unidade"],
                "pasta_principal": meta["pasta_principal"],
                "pastas_corresponsaveis": list(meta["pastas_corresponsaveis"]),
                "sobreposicao_indices": list(meta["sobreposicao_indices"]),
                "ativo_2026": bool(meta["ativo_2026"]),
                "edicoes_presentes": edicoes_presentes,
                "valor_atual": val_atual,
                "valores_por_ano": valores_por_ano,
                "delta_2024_atual": (
                    _arredondar(val_atual - val_2024) if val_atual is not None and val_2024 is not None else None
                ),
                "delta_anterior_atual": (
                    _arredondar(val_atual - val_ant) if val_atual is not None and val_ant is not None else None
                ),
                "mediana_brasil": _arredondar(statistics.median(br_vals)) if br_vals else None,
                "mediana_uf": _arredondar(statistics.median(uf_vals)) if uf_vals else None,
                "mediana_porte_500k_1m": _arredondar(statistics.median(porte_vals)) if porte_vals else None,
                "p80_porte_500k_1m": _arredondar(p80_porte),
                "rank_porte_500k_1m": rank_porte,
                "total_porte_500k_1m": total_porte,
                "valor_comparacao": val_comp,
            }
        )

    resumo_atual = _resumo_cidade_estruturado(alvo, edicao_alvo)
    resumo_atual["ano"] = ano_alvo

    return {
        "fonte": "IPS Brasil (Imazon / Instituto Progresso Social) — Planilhas Oficiais",
        "ano_selecionado": ano_alvo,
        "anos_disponiveis": anos_disponiveis,
        "municipio_foco": resumo_atual,
        "comparacao_cidade": comparacao_payload,
        "evolucao_edicoes": evolucao_edicoes,
        "dimensoes": dimensoes_evolucao,
        "componentes": componentes_evolucao,
        "indicadores": indicadores_detalhados,
        "resumo_catalogo": {
            "total_ativos_2026": total_ativos_2026,
            "total_historicos_descontinuados": len(CATALOGO_INDICADORES_IPS) - total_ativos_2026,
            "total_sobrepostos_outros_indices": total_sobrepostos_ativos,
            "total_exclusivos_ips": total_ativos_2026 - total_sobrepostos_ativos,
            "sobreposicao_por_indice": [
                {"indice": k, "quantidade": v}
                for k, v in sorted(contagem_por_indice_sobreposto.items(), key=lambda x: (-x[1], x[0]))
            ],
            "distribuicao_por_pasta": [
                {"pasta": k, "quantidade": v}
                for k, v in sorted(contagem_por_pasta.items(), key=lambda x: (-x[1], x[0]))
            ],
        },
        "auditoria_arquivos": [a for a in repo["auditoria_arquivos"] if a["tipo"] == "IPS_BRASIL"],
    }


def montar_ranking_ips(
    *,
    ano: int | None = None,
    uf: str | None = None,
    pop_min: int | None = None,
    pop_max: int | None = None,
    busca: str | None = None,
    limit: int = 50,
    base_dir: Path | None = None,
) -> dict[str, Any]:
    """Retorna o ranking oficial do IPS Brasil filtrável por edição, UF, porte populacional e busca."""
    repo = _carregar_repositorio_planilhas(str(base_dir or DEFAULT_PLANILHAS_DIR))
    edicoes: dict[int, dict[str, Any]] = repo["ips_edicoes"]
    anos_disponiveis = sorted(edicoes.keys())
    if not anos_disponiveis:
        raise ValueError("Nenhuma planilha do IPS Brasil encontrada.")

    ano_alvo = ano if ano in edicoes else anos_disponiveis[-1]
    edicao = edicoes[ano_alvo]
    registros = edicao["registros"]

    filtrados: list[dict[str, Any]] = []
    uf_alvo = uf.strip().upper() if uf else None
    busca_norm = _normalizar_texto(busca) if busca else None

    for r in registros:
        if uf_alvo and r["uf"] != uf_alvo:
            continue
        pop = r["populacao"]
        if pop_min is not None and (pop is None or pop < pop_min):
            continue
        if pop_max is not None and (pop is None or pop > pop_max):
            continue
        if busca_norm and busca_norm not in _normalizar_texto(f"{r['municipio']} {r['uf']}"):
            continue
        filtrados.append(r)

    limite_seguro = max(1, min(int(limit), 500))
    itens: list[dict[str, Any]] = []
    for pos_recorte, r in enumerate(filtrados[:limite_seguro], start=1):
        itens.append(
            {
                "posicao_recorte": pos_recorte,
                "posicao_brasil": r["rank_brasil"],
                "municipio": r["municipio"],
                "uf": r["uf"],
                "ips_score": _arredondar(r["ips_score"]),
                "populacao": r["populacao"],
                "pib_per_capita": _arredondar(r["pib_per_capita"]),
                "nhb": _arredondar(r["dimensoes"].get("nhb")),
                "fbe": _arredondar(r["dimensoes"].get("fbe")),
                "opo": _arredondar(r["dimensoes"].get("opo")),
                "componentes": {k: _arredondar(v) for k, v in r["componentes"].items()},
                "eh_joinville": r["uf"] == UF_PADRAO and _normalizar_texto(r["municipio"]) == _normalizar_texto(MUNICIPIO_PADRAO),
            }
        )

    return {
        "ano": ano_alvo,
        "anos_disponiveis": anos_disponiveis,
        "filtros": {"uf": uf_alvo, "pop_min": pop_min, "pop_max": pop_max, "busca": busca},
        "total_recorte": len(filtrados),
        "total_brasil": edicao["total_municipios"],
        "itens": itens,
    }


def montar_resumo_iegm(
    *,
    exercicio: int | None = None,
    base_dir: Path | None = None,
) -> dict[str, Any]:
    """Retorna o consolidado das planilhas oficiais do IEGM Brasil (2022–2025) por Tribunal de Contas/UF."""
    repo = _carregar_repositorio_planilhas(str(base_dir or DEFAULT_PLANILHAS_DIR))
    exercicios_map: dict[int, dict[str, Any]] = repo["iegm_exercicios"]
    anos_disponiveis = sorted(exercicios_map.keys())
    if not anos_disponiveis:
        raise ValueError("Nenhuma planilha do IEGM Brasil encontrada.")

    ex_alvo = exercicio if exercicio in exercicios_map else anos_disponiveis[-1]

    # Evolução SC / TCESC nos exercícios em que o estado está presente
    sc_evolucao: list[dict[str, Any]] = []
    for ano_ex in anos_disponiveis:
        dados_ex = exercicios_map[ano_ex]
        sc_row = dados_ex["santa_catarina"]
        sc_evolucao.append(
            {
                "exercicio": ano_ex,
                "presente": sc_row is not None,
                "tribunal": sc_row["tribunal"] if sc_row else "TCESC",
                "qtd_municipios": sc_row["qtd_municipios"] if sc_row else None,
                "iegm_nota": sc_row["iegm_nota"] if sc_row else None,
                "iegm_faixa": sc_row["iegm_faixa"] if sc_row else None,
                "posicao_nacional": sc_row["posicao_nacional"] if sc_row else None,
                "total_tribunais": dados_ex["total_tribunais"],
                "media_nacional": dados_ex["media_nacional"],
                "dimensoes": sc_row["dimensoes"] if sc_row else None,
            }
        )

    # Comparativo direto SC 2023 -> 2024 por dimensão
    sc_2023 = exercicios_map.get(2023, {}).get("santa_catarina")
    sc_2024 = exercicios_map.get(2024, {}).get("santa_catarina")
    dimensoes_sc_comparativo: list[dict[str, Any]] = []
    for dim in DIMENSOES_IEGM:
        cod = dim["codigo"]
        d23 = (sc_2023["dimensoes"].get(cod) if sc_2023 else None) or {"nota": None, "faixa": None}
        d24 = (sc_2024["dimensoes"].get(cod) if sc_2024 else None) or {"nota": None, "faixa": None}
        delta = (
            _arredondar(d24["nota"] - d23["nota"], 2)
            if d24["nota"] is not None and d23["nota"] is not None
            else None
        )
        dimensoes_sc_comparativo.append(
            {
                "codigo": cod,
                "nome": dim["nome"],
                "pasta_principal": dim["pasta_principal"],
                "pastas_corresponsaveis": list(dim["pastas_corresponsaveis"]),
                "nota_2023": d23["nota"],
                "faixa_2023": d23["faixa"],
                "nota_2024": d24["nota"],
                "faixa_2024": d24["faixa"],
                "delta_2023_2024": delta,
            }
        )

    exercicios_lista = [exercicios_map[a] for a in anos_disponiveis]

    return {
        "fonte": "IEGM Brasil (Instituto Rui Barbosa / Tribunais de Contas) — Planilhas Oficiais",
        "granularidade": "UF_TRIBUNAL",
        "possui_dado_municipal_joinville": False,
        "aviso_transparencia": (
            "As 4 planilhas oficiais do IEGM Brasil anexadas (exercícios 2022 a 2025) estão agregadas por "
            "Tribunal de Contas / UF e não trazem o recorte individual do município de Joinville. "
            "Santa Catarina (TCESC) consta nos exercícios de 2023 (282 municípios) e 2024 (295 municípios, 100% do estado), "
            "e não figura nos arquivos de 2022 e 2025. Para o boletim municipal de Joinville, é necessária a planilha "
            "nominal por município publicada diretamente pelo TCE-SC."
        ),
        "exercicio_selecionado": ex_alvo,
        "exercicios_disponiveis": anos_disponiveis,
        "faixas_legenda": FAIXAS_IEGM_DESCRICAO,
        "dimensoes_catalogo": DIMENSOES_IEGM,
        "sc_evolucao": sc_evolucao,
        "sc_dimensoes_2023_2024": dimensoes_sc_comparativo,
        "exercicios": {str(a): exercicios_map[a] for a in anos_disponiveis},
        "resumo_exercicios": [
            {
                "exercicio": ex["exercicio"],
                "total_tribunais": ex["total_tribunais"],
                "total_municipios_avaliados": ex["total_municipios_avaliados"],
                "media_nacional": ex["media_nacional"],
                "mediana_nacional": ex["mediana_nacional"],
                "possui_sc": ex["possui_sc"],
                "sc_iegm_nota": ex["santa_catarina"]["iegm_nota"] if ex["santa_catarina"] else None,
                "sc_iegm_faixa": ex["santa_catarina"]["iegm_faixa"] if ex["santa_catarina"] else None,
            }
            for ex in exercicios_lista
        ],
        "auditoria_arquivos": [a for a in repo["auditoria_arquivos"] if a["tipo"] == "IEGM_BRASIL"],
    }
