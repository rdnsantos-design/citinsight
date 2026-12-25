"""Garante que valores fabricados não chegam à API, mesmo quando já estão no banco."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from backend.services.benchmark import (
    INDICADORES_PUBLICOS_META,
    MUNICIPIOS_PUBLICOS_SEED,
    gerar_medicoes_ano_base_seed,
)
from backend.services.series_fabricadas import (
    _calcular_valores_fabricados,
    eh_medicao_fabricada,
    remover_medicoes_fabricadas,
)


def _medicao(ano: int, valor: float, fonte: str = "Inep / MEC") -> SimpleNamespace:
    return SimpleNamespace(
        codigo_ibge="4209102",
        indicador_codigo="IDEB_ANOS_INICIAIS",
        ano_referencia=ano,
        valor=valor,
        fonte=fonte,
    )


def test_reconhece_valores_que_o_seed_antigo_gravava() -> None:
    assert eh_medicao_fabricada(_medicao(2019, 6.6))
    assert eh_medicao_fabricada(_medicao(2021, 6.7))


def test_reconhece_linhas_do_codigo_ibge_antigo_de_juiz_de_fora() -> None:
    juiz_de_fora = next(m for m in MUNICIPIOS_PUBLICOS_SEED if m["codigo_ibge"] == "3136702")
    antiga = {**juiz_de_fora, "codigo_ibge": "3136700"}
    linhas = _calcular_valores_fabricados(antiga)
    assert linhas
    for indicador, ano, valor in linhas:
        assert eh_medicao_fabricada(
            SimpleNamespace(
                codigo_ibge="3136700",
                indicador_codigo=indicador,
                ano_referencia=ano,
                valor=valor,
                fonte=INDICADORES_PUBLICOS_META[indicador]["fonte_padrao"],
            )
        )


def test_preserva_ano_de_competencia_valor_oficial_e_outra_fonte() -> None:
    reais = [
        _medicao(2023, 6.9),
        _medicao(2019, 7.2),
        _medicao(2019, 6.6, fonte="Inep/IDEB (planilha oficial)"),
    ]
    assert remover_medicoes_fabricadas([*reais, _medicao(2019, 6.6)]) == reais


def test_base_inicial_tem_um_ano_por_indicador() -> None:
    for municipio in MUNICIPIOS_PUBLICOS_SEED:
        linhas = gerar_medicoes_ano_base_seed(municipio)
        assert len({ind for ind, _, _ in linhas}) == len(linhas)


def test_api_e_limpeza_ignoram_linhas_antigas() -> None:
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from backend.database import SessionLocal
    from backend.main import app
    from backend.models import MedicaoIndicador

    chave = {
        "codigo_ibge": "4209102",
        "indicador_codigo": "IDEB_ANOS_INICIAIS",
        "ano_referencia": 2019,
    }
    with TestClient(app) as client:
        with SessionLocal() as db:
            db.query(MedicaoIndicador).filter_by(**chave).delete()
            db.add(MedicaoIndicador(**chave, valor=6.6, fonte="Inep / MEC"))
            db.commit()
        try:
            anos = {m["ano_referencia"] for m in client.get("/api/v1/medicoes", params={
                "codigo_ibge": "4209102", "indicador_codigo": "IDEB_ANOS_INICIAIS"}).json()}
            assert 2019 not in anos and 2023 in anos
        finally:
            with SessionLocal() as db:
                db.query(MedicaoIndicador).filter_by(**chave).delete()
                db.commit()


def test_visao_prefeita_cobra_so_por_indicador_abaixo_do_alvo() -> None:
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from backend.main import app

    with TestClient(app) as client:
        painel = client.get("/api/v1/governanca/prefeita-overview").json()
    status = {p["sigla"]: p["semaforo_status"] for p in painel["semaforo_pastas"]}
    assert status["CAJ"] == "VERMELHO"
    assert status["SED"] == "VERDE"
    assert {c["tipo_motivo"] for c in painel["top_5_cobrancas"]} == {"GAP_ABAIXO_DO_ALVO"}
