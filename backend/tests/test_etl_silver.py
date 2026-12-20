"""Testes de validação de schema Silver, orquestração ETL e configuração de banco."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd
import pytest

from backend.database import (
    DEFAULT_DATABASE_URL,
    build_engine_kwargs,
    normalize_database_url,
)
from backend.services.etl import anatel_redesim, ibge_siconfi, run_all, snis_inep

CODIGOS_IBGE_ESPERADOS = {
    "4209102",  # Joinville
    "4205407",  # Florianópolis
    "4202404",  # Blumenau
    "4113700",  # Londrina
    "4305108",  # Caxias do Sul
}


def _mock_populacao_ibge(
    codigos_ibge: list[str],
    ano_referencia: int = 2024,
) -> tuple[dict[str, int], dict[str, Any]]:
    populacoes = {
        cod: ibge_siconfi.POPULACAO_FALLBACK[cod]
        for cod in codigos_ibge
        if cod in ibge_siconfi.POPULACAO_FALLBACK
    }
    return populacoes, {
        "fonte": "IBGE_SIDRA_6579_MOCK",
        "periodo_requisitado": str(ano_referencia),
        "populacao_extraida": populacoes,
    }


def _mock_siconfi_dca(
    codigo_ibge: str,
    ano_exercicio: int,
    anexo: str,
) -> list[dict[str, Any]]:
    escala = (int(codigo_ibge[-2:]) % 5) + 1
    if anexo == "DCA-Anexo I-C":
        return [
            {
                "coluna": "Receitas Brutas Realizadas",
                "conta": "Total das Receitas",
                "valor": 3_500_000_000.0 + escala * 250_000_000.0,
            }
        ]
    if anexo == "DCA-Anexo I-D":
        return [
            {
                "coluna": "Despesas Empenhadas",
                "conta": "Total das Despesas",
                "valor": 3_200_000_000.0 + escala * 200_000_000.0,
            },
            {
                "coluna": "Despesas Empenhadas",
                "conta": "Investimentos",
                "valor": 380_000_000.0 + escala * 20_000_000.0,
            },
        ]
    if anexo == "DCA-Anexo I-E":
        return [
            {
                "coluna": "Despesas Empenhadas",
                "cod_conta": "04.126",
                "conta": "126 - Tecnologia da Informação",
                "valor": 48_000_000.0 + escala * 4_500_000.0,
            }
        ]
    return []


def _patch_etl_paths(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> dict[str, Path]:
    bronze = tmp_path / "camada_bronze_ibge_siconfi.json"
    silver_onda1 = tmp_path / "camada_silver_indicadores_onda1.csv"
    silver_snis_inep = tmp_path / "camada_silver_torre1_snis_inep.csv"
    silver_torre2 = tmp_path / "camada_silver_torre2_conectividade_redesim.csv"
    etl_log = tmp_path / "etl_execucao_log.json"

    monkeypatch.setattr(ibge_siconfi, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(ibge_siconfi, "BRONZE_PATH", bronze)
    monkeypatch.setattr(ibge_siconfi, "SILVER_ONDA1_PATH", silver_onda1)

    monkeypatch.setattr(snis_inep, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(snis_inep, "SILVER_SNIS_INEP_PATH", silver_snis_inep)
    monkeypatch.setattr(snis_inep, "LOCAL_SNIS_CANDIDATES", [])
    monkeypatch.setattr(snis_inep, "LOCAL_INEP_CANDIDATES", [])

    monkeypatch.setattr(anatel_redesim, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(anatel_redesim, "SILVER_ONDA1_PATH", silver_onda1)
    monkeypatch.setattr(anatel_redesim, "SILVER_TORRE2_PATH", silver_torre2)
    monkeypatch.setattr(anatel_redesim, "LOCAL_ANATEL_CANDIDATES", [])
    monkeypatch.setattr(anatel_redesim, "LOCAL_REDESIM_CANDIDATES", [])

    monkeypatch.setattr(run_all, "ETL_LOG_PATH", etl_log)

    return {
        "bronze": bronze,
        "silver_onda1": silver_onda1,
        "silver_snis_inep": silver_snis_inep,
        "silver_torre2": silver_torre2,
        "etl_log": etl_log,
    }


def test_silver_ibge_siconfi_schema_e_integridade(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Valida schema, 5 códigos IBGE, ausência de nulos e cálculos numéricos da Onda 1."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)
    monkeypatch.setattr(ibge_siconfi, "coletar_populacao_ibge", _mock_populacao_ibge)
    monkeypatch.setattr(ibge_siconfi, "coletar_siconfi_dca", _mock_siconfi_dca)

    resultado = ibge_siconfi.executar_coleta_ibge_siconfi(ano_referencia=2023)

    assert resultado["registros"] == 5
    assert paths["bronze"].exists()
    assert paths["silver_onda1"].exists()

    df = pd.read_csv(paths["silver_onda1"], dtype={"codigo_ibge": str})

    colunas_obrigatorias = [
        "codigo_ibge",
        "municipio",
        "uf",
        "ano_referencia",
        "populacao_estimada",
        "receita_orcamentaria_total",
        "despesa_empenhada_total",
        "investimentos_empenhados",
        "despesa_subfuncao_126_ti",
        "receita_per_capita",
        "despesa_per_capita",
        "investimento_per_capita",
        "despesa_ti_per_capita",
        "pct_despesa_subfuncao_126_ti",
        "fonte",
    ]
    assert set(colunas_obrigatorias).issubset(df.columns)
    assert set(df["codigo_ibge"]) == CODIGOS_IBGE_ESPERADOS
    assert len(df) == 5
    assert not df[colunas_obrigatorias].isna().any().any()

    colunas_numericas = [
        "ano_referencia",
        "populacao_estimada",
        "receita_orcamentaria_total",
        "despesa_empenhada_total",
        "investimentos_empenhados",
        "despesa_subfuncao_126_ti",
        "receita_per_capita",
        "despesa_per_capita",
        "investimento_per_capita",
        "despesa_ti_per_capita",
        "pct_despesa_subfuncao_126_ti",
    ]
    for col in colunas_numericas:
        assert pd.api.types.is_numeric_dtype(df[col]), f"Coluna '{col}' deve ser numérica"
        assert (df[col] >= 0).all(), f"Coluna '{col}' contém valores negativos"

    assert (df["populacao_estimada"] > 0).all()
    assert (df["pct_despesa_subfuncao_126_ti"] > 0).all()
    assert (df["pct_despesa_subfuncao_126_ti"] <= 100).all()

    jvl = df[df["codigo_ibge"] == "4209102"].iloc[0]
    esperado_rc = round(jvl["receita_orcamentaria_total"] / jvl["populacao_estimada"], 2)
    assert jvl["receita_per_capita"] == pytest.approx(esperado_rc, rel=1e-4)


def test_silver_snis_inep_schema_e_faixas_validas(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Valida schema Torre 1 (SNIS + Inep), 5 códigos IBGE, percentuais [0,100] e IDEB [0,10]."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)

    resultado = snis_inep.executar_coleta_snis_inep(ano_referencia=2023)

    assert resultado["registros"] == 5
    assert paths["silver_snis_inep"].exists()

    df = pd.read_csv(paths["silver_snis_inep"], dtype={"codigo_ibge": str})

    colunas_obrigatorias = [
        "codigo_ibge",
        "municipio",
        "uf",
        "ano_referencia",
        "cobertura_esgoto_pct",
        "cobertura_agua_pct",
        "ideb_anos_iniciais",
        "ideb_anos_finais",
        "origem_dado",
    ]
    assert list(df.columns) == colunas_obrigatorias
    assert set(df["codigo_ibge"]) == CODIGOS_IBGE_ESPERADOS
    assert len(df) == 5
    assert not df[colunas_obrigatorias].isna().any().any()

    for col in ["cobertura_esgoto_pct", "cobertura_agua_pct"]:
        assert pd.api.types.is_numeric_dtype(df[col]), f"Coluna '{col}' deve ser numérica"
        assert ((df[col] >= 0) & (df[col] <= 100)).all(), f"Coluna '{col}' fora de [0, 100]"

    for col in ["ideb_anos_iniciais", "ideb_anos_finais"]:
        assert pd.api.types.is_numeric_dtype(df[col]), f"Coluna '{col}' deve ser numérica"
        assert ((df[col] >= 0) & (df[col] <= 10)).all(), f"Coluna '{col}' fora de [0, 10]"

    assert df["origem_dado"].str.contains("SNIS").all()
    assert df["origem_dado"].str.contains("Inep/IDEB").all()


def test_silver_snis_inep_prioriza_arquivo_local_lote(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Garante leitura prioritária de arquivo local em dados_brutos/ e registro em origem_dado."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)
    arquivo_snis = tmp_path / "snis_saneamento.csv"
    pd.DataFrame(
        [
            {
                "codigo_ibge": "4209102",
                "cobertura_esgoto_pct": 54.25,
                "cobertura_agua_pct": 99.4,
            }
        ]
    ).to_csv(arquivo_snis, index=False)

    monkeypatch.setattr(snis_inep, "LOCAL_SNIS_CANDIDATES", [arquivo_snis])

    resultado = snis_inep.executar_coleta_snis_inep(ano_referencia=2024)
    assert resultado["arquivo_local_snis"] == "snis_saneamento.csv"

    df = pd.read_csv(paths["silver_snis_inep"], dtype={"codigo_ibge": str})
    jvl = df[df["codigo_ibge"] == "4209102"].iloc[0]
    assert jvl["cobertura_esgoto_pct"] == pytest.approx(54.25, rel=1e-4)
    assert jvl["cobertura_agua_pct"] == pytest.approx(99.4, rel=1e-4)
    assert "arquivo local: snis_saneamento.csv" in jvl["origem_dado"]


def test_silver_anatel_redesim_schema_e_cruzamento_ibge(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Valida schema da Torre 2, 5 códigos IBGE, ausência de nulos e cruzamento populacional."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)
    monkeypatch.setattr(ibge_siconfi, "coletar_populacao_ibge", _mock_populacao_ibge)
    monkeypatch.setattr(ibge_siconfi, "coletar_siconfi_dca", _mock_siconfi_dca)
    monkeypatch.setattr(anatel_redesim, "_verificar_disponibilidade_endpoint", lambda _url: False)

    ibge_siconfi.executar_coleta_ibge_siconfi(ano_referencia=2023)
    resultado = anatel_redesim.executar_coleta_anatel_redesim(ano_referencia=2024)

    assert resultado["registros"] == 5
    assert paths["silver_torre2"].exists()

    df = pd.read_csv(paths["silver_torre2"], dtype={"codigo_ibge": str})

    colunas_obrigatorias = [
        "codigo_ibge",
        "municipio",
        "uf",
        "ano_referencia",
        "populacao_referencia",
        "acessos_scm_fixa",
        "acessos_smp_movel",
        "banda_larga_fixa_scm_por_100_hab",
        "banda_larga_movel_smp_por_100_hab",
        "tempo_abertura_empresas_horas",
        "fonte_conectividade",
        "fonte_redesim",
    ]
    assert set(colunas_obrigatorias).issubset(df.columns)
    assert set(df["codigo_ibge"]) == CODIGOS_IBGE_ESPERADOS
    assert len(df) == 5
    assert not df[colunas_obrigatorias].isna().any().any()

    colunas_numericas = [
        "ano_referencia",
        "populacao_referencia",
        "acessos_scm_fixa",
        "acessos_smp_movel",
        "banda_larga_fixa_scm_por_100_hab",
        "banda_larga_movel_smp_por_100_hab",
        "tempo_abertura_empresas_horas",
    ]
    for col in colunas_numericas:
        assert pd.api.types.is_numeric_dtype(df[col]), f"Coluna '{col}' deve ser numérica"
        assert (df[col] > 0).all(), f"Coluna '{col}' deve ter valores positivos"


def test_orquestrador_run_all_isola_falhas_e_grava_log_json(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Garante que erro em um coletor não derruba o pipeline e gera log JSON estruturado."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)

    def _falha_simulada(ano_referencia: int = 2023) -> dict[str, Any]:
        raise RuntimeError(f"Timeout simulado Siconfi ({ano_referencia})")

    monkeypatch.setattr(run_all, "executar_coleta_ibge_siconfi", _falha_simulada)
    monkeypatch.setattr(anatel_redesim, "_verificar_disponibilidade_endpoint", lambda _url: False)

    resumo = run_all.executar_todos_coletores(log_path=paths["etl_log"])

    assert resumo["status"] == "parcial"
    assert resumo["resumo"] == {"total_fontes": 3, "sucessos": 2, "falhas": 1}
    assert paths["etl_log"].exists()
    assert paths["silver_snis_inep"].exists()
    assert paths["silver_torre2"].exists()

    log_lido = json.loads(paths["etl_log"].read_text(encoding="utf-8"))
    assert log_lido["status"] == "parcial"
    status_por_fonte = {item["fonte"]: item["status"] for item in log_lido["fontes"]}
    assert status_por_fonte == {
        "ibge_siconfi": "erro",
        "snis_inep": "sucesso",
        "anatel_redesim": "sucesso",
    }


def test_database_url_normalizacao_postgresql_e_fallback_sqlite() -> None:
    """Valida normalização de URLs PostgreSQL (inclusive postgres://) e fallback SQLite."""
    assert normalize_database_url(None) == DEFAULT_DATABASE_URL
    assert normalize_database_url("   ") == DEFAULT_DATABASE_URL
    assert (
        normalize_database_url("postgres://usuario:senha@db.exemplo.com:5432/citinsight")
        == "postgresql://usuario:senha@db.exemplo.com:5432/citinsight"
    )
    assert (
        normalize_database_url("postgresql://usuario:senha@db.exemplo.com:5432/citinsight")
        == "postgresql://usuario:senha@db.exemplo.com:5432/citinsight"
    )

    sqlite_kwargs = build_engine_kwargs("sqlite:///./joinville_hub.db")
    assert sqlite_kwargs["connect_args"] == {"check_same_thread": False}

    pg_kwargs = build_engine_kwargs("postgresql://usuario:senha@db.exemplo.com:5432/citinsight")
    assert "connect_args" not in pg_kwargs
    assert pg_kwargs["pool_pre_ping"] is True
    assert pg_kwargs["pool_recycle"] == 300
