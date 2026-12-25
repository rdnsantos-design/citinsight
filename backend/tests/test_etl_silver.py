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
from backend.services.etl import (
    anatel_redesim,
    datasus_tcesc,
    ibge_siconfi,
    run_all,
    snis_inep,
)

CODIGOS_IBGE_ESPERADOS = {
    "4209102",  # Joinville
    "4205407",  # Florianópolis
    "4202404",  # Blumenau
    "4113700",  # Londrina
    "4305108",  # Caxias do Sul
}
CODIGOS_IBGE_SC = {"4209102", "4205407", "4202404"}
CODIGOS_IBGE_FORA_SC = {"4113700", "4305108"}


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
    silver_datasus_tcesc = tmp_path / "camada_silver_torre1_datasus_tcesc.csv"
    silver_torre2 = tmp_path / "camada_silver_torre2_conectividade_redesim.csv"
    etl_log = tmp_path / "etl_execucao_log.json"

    monkeypatch.setattr(ibge_siconfi, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(ibge_siconfi, "BRONZE_PATH", bronze)
    monkeypatch.setattr(ibge_siconfi, "SILVER_ONDA1_PATH", silver_onda1)

    monkeypatch.setattr(snis_inep, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(snis_inep, "SILVER_SNIS_INEP_PATH", silver_snis_inep)
    monkeypatch.setattr(snis_inep, "LOCAL_SNIS_CANDIDATES", [])
    monkeypatch.setattr(snis_inep, "LOCAL_INEP_CANDIDATES", [])

    monkeypatch.setattr(datasus_tcesc, "DADOS_BRUTOS_DIR", tmp_path)
    monkeypatch.setattr(datasus_tcesc, "SILVER_DATASUS_TCESC_PATH", silver_datasus_tcesc)
    monkeypatch.setattr(datasus_tcesc, "LOCAL_DATASUS_CANDIDATES", [])
    monkeypatch.setattr(datasus_tcesc, "LOCAL_TCESC_CANDIDATES", [])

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
        "silver_datasus_tcesc": silver_datasus_tcesc,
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

    resultado = ibge_siconfi.executar_coleta_ibge_siconfi(
        ano_referencia=2023,
        codigos_ibge=sorted(CODIGOS_IBGE_ESPERADOS),
        salvar_em_disco=True,
        pausa_siconfi_segundos=0.0,
    )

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


def test_silver_datasus_tcesc_schema_faixas_e_escopo_sc(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Valida DataSUS [0,100] / >=0 e regra estrita de escopo estadual SC para TCE-SC."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)

    resultado = datasus_tcesc.executar_coleta_datasus_tcesc(ano_referencia=2024)

    assert resultado["registros"] == 5
    assert paths["silver_datasus_tcesc"].exists()

    df = pd.read_csv(paths["silver_datasus_tcesc"], dtype={"codigo_ibge": str})

    colunas_esperadas = [
        "codigo_ibge",
        "municipio",
        "uf",
        "ano_referencia",
        "cobertura_atencao_basica_pct",
        "leitos_por_mil_hab",
        "indice_transparencia_tcesc",
        "origem_dado_datasus",
        "origem_dado_tce",
        "origem_dado",
    ]
    assert list(df.columns) == colunas_esperadas
    assert set(df["codigo_ibge"]) == CODIGOS_IBGE_ESPERADOS
    assert len(df) == 5

    colunas_sem_nulo = [c for c in colunas_esperadas if c != "indice_transparencia_tcesc"]
    assert not df[colunas_sem_nulo].isna().any().any()

    assert pd.api.types.is_numeric_dtype(df["cobertura_atencao_basica_pct"])
    assert ((df["cobertura_atencao_basica_pct"] >= 0) & (df["cobertura_atencao_basica_pct"] <= 100)).all()
    assert pd.api.types.is_numeric_dtype(df["leitos_por_mil_hab"])
    assert (df["leitos_por_mil_hab"] >= 0).all()

    # Municípios catarinenses devem possuir índice TCE-SC válido em [0, 100]
    df_sc = df[df["codigo_ibge"].isin(CODIGOS_IBGE_SC)]
    assert len(df_sc) == 3
    assert df_sc["indice_transparencia_tcesc"].notna().all()
    assert ((df_sc["indice_transparencia_tcesc"] >= 0) & (df_sc["indice_transparencia_tcesc"] <= 100)).all()
    assert df_sc["origem_dado_tce"].str.contains("TCE-SC").all()

    # Municípios fora de SC (Londrina/PR e Caxias do Sul/RS) devem ter nulo explícito
    df_fora_sc = df[df["codigo_ibge"].isin(CODIGOS_IBGE_FORA_SC)]
    assert len(df_fora_sc) == 2
    assert df_fora_sc["indice_transparencia_tcesc"].isna().all()
    assert (df_fora_sc["origem_dado_tce"] == "nao_aplicavel_fora_sc").all()


def test_silver_datasus_tcesc_local_respeita_escopo_fora_sc(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Garante prioridade de arquivos locais mantendo nulo fora de SC mesmo com linha extra."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)

    arq_saude = tmp_path / "datasus_saude.csv"
    pd.DataFrame(
        [
            {
                "codigo_ibge": "4209102",
                "cobertura_atencao_basica_pct": 79.5,
                "leitos_por_mil_hab": 2.48,
            }
        ]
    ).to_csv(arq_saude, index=False)

    arq_tce = tmp_path / "tcesc_indicadores.csv"
    pd.DataFrame(
        [
            {"codigo_ibge": "4209102", "indice_transparencia_tcesc": 96.4},
            # Linha fora de SC propositalmente incluída para testar proteção de escopo
            {"codigo_ibge": "4113700", "indice_transparencia_tcesc": 88.0},
        ]
    ).to_csv(arq_tce, index=False)

    monkeypatch.setattr(datasus_tcesc, "LOCAL_DATASUS_CANDIDATES", [arq_saude])
    monkeypatch.setattr(datasus_tcesc, "LOCAL_TCESC_CANDIDATES", [arq_tce])

    datasus_tcesc.executar_coleta_datasus_tcesc(ano_referencia=2024)
    df = pd.read_csv(paths["silver_datasus_tcesc"], dtype={"codigo_ibge": str})

    jvl = df[df["codigo_ibge"] == "4209102"].iloc[0]
    assert jvl["cobertura_atencao_basica_pct"] == pytest.approx(79.5, rel=1e-4)
    assert jvl["leitos_por_mil_hab"] == pytest.approx(2.48, rel=1e-4)
    assert jvl["indice_transparencia_tcesc"] == pytest.approx(96.4, rel=1e-4)
    assert "arquivo local: datasus_saude.csv" in jvl["origem_dado_datasus"]
    assert "arquivo local: tcesc_indicadores.csv" in jvl["origem_dado_tce"]

    londrina = df[df["codigo_ibge"] == "4113700"].iloc[0]
    assert pd.isna(londrina["indice_transparencia_tcesc"])
    assert londrina["origem_dado_tce"] == "nao_aplicavel_fora_sc"


def test_silver_anatel_redesim_schema_e_cruzamento_ibge(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Valida schema da Torre 2, 5 códigos IBGE, ausência de nulos e cruzamento populacional."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)
    monkeypatch.setattr(ibge_siconfi, "coletar_populacao_ibge", _mock_populacao_ibge)
    monkeypatch.setattr(ibge_siconfi, "coletar_siconfi_dca", _mock_siconfi_dca)
    monkeypatch.setattr(anatel_redesim, "_verificar_disponibilidade_endpoint", lambda _url: False)

    ibge_siconfi.executar_coleta_ibge_siconfi(
        ano_referencia=2023,
        codigos_ibge=sorted(CODIGOS_IBGE_ESPERADOS),
        salvar_em_disco=True,
        pausa_siconfi_segundos=0.0,
    )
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
    """Garante isolamento das 4 fontes no pipeline e geração do log JSON estruturado."""
    paths = _patch_etl_paths(monkeypatch, tmp_path)

    def _falha_simulada(ano_referencia: int = 2023) -> dict[str, Any]:
        raise RuntimeError(f"Timeout simulado Siconfi ({ano_referencia})")

    monkeypatch.setattr(run_all, "executar_coleta_ibge_siconfi", _falha_simulada)
    monkeypatch.setattr(anatel_redesim, "_verificar_disponibilidade_endpoint", lambda _url: False)

    resumo = run_all.executar_todos_coletores(log_path=paths["etl_log"])

    assert resumo["status"] == "parcial"
    assert resumo["resumo"] == {"total_fontes": 4, "sucessos": 3, "falhas": 1}
    assert paths["etl_log"].exists()
    assert paths["silver_snis_inep"].exists()
    assert paths["silver_datasus_tcesc"].exists()
    assert paths["silver_torre2"].exists()

    log_lido = json.loads(paths["etl_log"].read_text(encoding="utf-8"))
    assert log_lido["status"] == "parcial"
    status_por_fonte = {item["fonte"]: item["status"] for item in log_lido["fontes"]}
    assert status_por_fonte == {
        "ibge_siconfi": "erro",
        "snis_inep": "sucesso",
        "datasus_tcesc": "sucesso",
        "anatel_redesim": "sucesso",
    }


def test_database_url_normalizacao_postgresql_e_fallback_sqlite() -> None:
    """Valida normalização de URLs Neon/PostgreSQL para psycopg v3 e fallback SQLite."""
    assert normalize_database_url(None) == DEFAULT_DATABASE_URL
    assert normalize_database_url("   ") == DEFAULT_DATABASE_URL
    assert (
        normalize_database_url("postgres://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url(
            "postgresql+psycopg2://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
        )
        == "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url(
            "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
        )
        == "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
    )

    sqlite_kwargs = build_engine_kwargs("sqlite:///./joinville_hub.db")
    assert sqlite_kwargs["connect_args"] == {"check_same_thread": False}

    pg_kwargs = build_engine_kwargs(
        "postgresql+psycopg://usuario:senha@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert "connect_args" not in pg_kwargs
    assert pg_kwargs["pool_pre_ping"] is True
    assert pg_kwargs["pool_recycle"] == 300


def test_benchmark_faixa_populacional_estatisticas_e_cobertura_exata() -> None:
    """Valida média, mediana, posição, percentil e cobertura exata n/N na faixa 500k–1M (32 cidades)."""
    from backend.services.benchmark import (
        MUNICIPIOS_PUBLICOS_SEED,
        calcular_benchmark_faixa,
    )

    pop_min, pop_max = 500_000, 1_000_000
    na_faixa = [
        {
            "codigo_ibge": m["codigo_ibge"],
            "nome": m["nome"],
            "uf": m["uf"],
            "is_principal": m["is_principal"],
            "populacao_ibge": m["populacao_2024"],
            "ano_base": 2024,
        }
        for m in MUNICIPIOS_PUBLICOS_SEED
        if pop_min <= m["populacao_2024"] <= pop_max
    ]
    assert len(na_faixa) == 32

    medicoes_por_indicador: dict[str, dict[str, float | None]] = {}
    for m in MUNICIPIOS_PUBLICOS_SEED:
        for ind_cod, val in m["medicoes"].items():
            medicoes_por_indicador.setdefault(ind_cod, {})[m["codigo_ibge"]] = val

    resultado = calcular_benchmark_faixa(
        municipios_faixa=na_faixa,
        medicoes_por_indicador=medicoes_por_indicador,
        codigo_base="4209102",
        pop_min=pop_min,
        pop_max=pop_max,
        ano_base=2024,
    )

    assert resultado["ano_base_ibge"] == 2024
    assert resultado["total_municipios_faixa"] == 32
    assert resultado["base_dentro_da_faixa"] is True

    por_ind = {item["indicador_codigo"]: item for item in resultado["indicadores"]}

    # Siconfi Receita per Capita tem cobertura total (32/32) -> Amostra boa (seguro FEPESE)
    receita = por_ind["RECEITA_ORCAMENTARIA_PER_CAPITA"]
    assert receita["n_municipios_calculo"] == 32
    assert receita["total_municipios_faixa"] == 32
    assert receita["cobertura_pct"] == 100.0
    assert receita["confianca_amostral"]["nivel"] == "boa"
    assert receita["confianca_amostral"]["seguro_fepese"] is True

    # TCE-SC tem escopo estadual (2/32 em SC) -> Cobertura baixa/pendente (nunca zerado fora de SC)
    tce = por_ind["INDICE_TRANSPARENCIA_TCESC"]
    assert tce["n_municipios_calculo"] == 2
    assert tce["total_municipios_faixa"] == 32
    assert tce["confianca_amostral"]["nivel"] == "baixa"
    assert tce["media"] == pytest.approx((94.2 + 91.8) / 2, rel=1e-4)

    # RedeSIM (menor_e_melhor): 10 cidades com dado público, Joinville em 3º
    redesim = por_ind["REDESIM_TEMPO_ABERTURA_HORAS"]
    assert redesim["n_municipios_calculo"] == 10
    assert redesim["posicao"] == 3


def test_classificacao_confianca_amostral_e_oito_bases_onda1() -> None:
    """Garante selos de confiança amostral (boa/parcial/baixa) e catálogo exato das 8 bases públicas."""
    from backend.services.benchmark import (
        BASES_PUBLICAS_ONDA1,
        classificar_confianca_amostral,
    )

    assert len(BASES_PUBLICAS_ONDA1) == 8
    nomes = [b["nome"] for b in BASES_PUBLICAS_ONDA1]
    assert nomes == [
        "IBGE",
        "Siconfi",
        "SNIS",
        "Inep/IDEB",
        "DataSUS",
        "TCE-SC",
        "Anatel",
        "RedeSIM",
    ]

    boa = classificar_confianca_amostral(32, 32)
    assert boa["nivel"] == "boa"
    assert boa["rotulo"] == "Amostra boa"
    assert boa["seguro_fepese"] is True

    parcial = classificar_confianca_amostral(20, 32)
    assert parcial["nivel"] == "parcial"
    assert parcial["rotulo"] == "Amostra parcial"
    assert parcial["seguro_fepese"] is False

    baixa = classificar_confianca_amostral(10, 32)
    assert baixa["nivel"] == "baixa"
    assert baixa["rotulo"] == "Cobertura baixa/pendente"
    assert baixa["seguro_fepese"] is False


def test_seed_nao_estima_anos_anteriores_ao_ano_base() -> None:
    """Garante que o seed só grava o ano-base e que a série histórica mantém lacunas como None."""
    from backend.services.benchmark import (
        INDICADORES_PUBLICOS_META,
        MUNICIPIOS_PUBLICOS_SEED,
        calcular_serie_historica,
        gerar_medicoes_ano_base_seed,
    )

    na_faixa = [m for m in MUNICIPIOS_PUBLICOS_SEED if 500_000 <= m["populacao_2024"] <= 1_000_000]
    meds_ideb: dict[int, dict[str, float | None]] = {}
    for m in MUNICIPIOS_PUBLICOS_SEED:
        registros = gerar_medicoes_ano_base_seed(m)
        assert len(registros) == sum(v is not None for v in m["medicoes"].values())
        for ind, ano, val in registros:
            assert ano == INDICADORES_PUBLICOS_META[ind]["ano_competencia_padrao"]
            assert val == pytest.approx(m["medicoes"][ind])
            if ind == "IDEB_ANOS_INICIAIS" and m in na_faixa:
                meds_ideb.setdefault(ano, {})[m["codigo_ibge"]] = val

    serie_ideb = calcular_serie_historica(
        municipios_faixa=na_faixa,
        medicoes_por_ano=meds_ideb,
        indicador_codigo="IDEB_ANOS_INICIAIS",
        codigo_base="4209102",
        ano_inicio=2019,
        ano_fim=2024,
    )
    por_ano = {p["ano"]: p for p in serie_ideb["serie"]}
    assert por_ano[2023]["valor_base"] == pytest.approx(6.9, abs=0.01)
    for ano in (2019, 2020, 2021, 2022, 2024):
        assert por_ano[ano]["valor_base"] is None
        assert por_ano[ano]["n_municipios_calculo"] == 0
