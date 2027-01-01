"""Arquivos dos tributos vistos por mais de um ângulo."""

from __future__ import annotations

from .arrecadacao_complementos import PASTA_DADOS

# Empresas ativas por setor, cidade e ano, só em totais. Vem de `gerar_empresas_reducao_iss`.
CAMINHO_EMPRESAS = PASTA_DADOS / "empresas_reducao_iss.json"
# Regra, quem paga e o que falta em cada tributo, escritos e conferidos à mão.
CAMINHO_ANGULOS = PASTA_DADOS / "angulos_tributos.json"
