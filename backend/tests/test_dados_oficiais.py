"""Garante que os dados oficiais chegam ao banco e que nada digitado volta no lugar deles."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from backend.scripts.gerar_medicoes_clp import INDICADORES_CLP
from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED
from backend.services.dados_oficiais import (
    indicadores_oficiais,
    listar_medicoes_oficiais,
    populacao_oficial,
    valor_oficial,
)
from backend.services.etl import ibge_siconfi
from backend.services.series_fabricadas import eh_medicao_fabricada


def test_valores_de_joinville_conferem_com_a_fonte() -> None:
    assert valor_oficial("4209102", "RECEITA_ORCAMENTARIA_PER_CAPITA", 2023) == 5256.11
    assert valor_oficial("4209102", "IDEB_ANOS_INICIAIS", 2025) == 7.1
    assert valor_oficial("4209102", "IDEB_ANOS_INICIAIS", 2024) is None
    assert valor_oficial("4209102", "COLETA_ESGOTO_PCT", 2024) == 41.45
    assert valor_oficial("4209102", "COLETA_ESGOTO_PCT", 2025) == 46.44
    assert valor_oficial("4209102", "REDESIM_TEMPO_ABERTURA_HORAS", 2025) == 23.8
    assert populacao_oficial("4209102", 2025) == 664541
    # O CLP traz 630.932 para Aracaju; vale a estimativa do IBGE.
    assert populacao_oficial("2800308", 2025) == 621408


def test_contas_de_2025_cobrem_as_cidades_e_preservam_2023() -> None:
    assert valor_oficial("4209102", "RECEITA_ORCAMENTARIA_PER_CAPITA", 2025) == 6876.91
    assert valor_oficial("4209102", "INVESTIMENTO_PER_CAPITA", 2025) == 701.22
    for municipio in MUNICIPIOS_PUBLICOS_SEED:
        for indicador in (
            "RECEITA_ORCAMENTARIA_PER_CAPITA",
            "DESPESA_EMPENHADA_PER_CAPITA",
            "INVESTIMENTO_PER_CAPITA",
        ):
            assert municipio["medicoes"][indicador] == valor_oficial(
                municipio["codigo_ibge"], indicador, 2025
            )
            assert municipio["medicoes"][indicador] is not None
    # Cada exercício leva a própria fonte: 2023 usa a população de 2024.
    fontes = {
        ano: fonte
        for indicador, ano, _, fonte in listar_medicoes_oficiais("4209102")
        if indicador == "RECEITA_ORCAMENTARIA_PER_CAPITA"
    }
    assert fontes == {
        2023: "Siconfi (DCA 2023, Anexo I-C, receita líquida) + população IBGE 2024",
        2025: "Siconfi (DCA 2025, Anexo I-C, receita líquida) + população IBGE 2025",
    }
    # Florianópolis segue sem informar gasto em TI: fica nulo, nunca zero.
    assert valor_oficial("4205407", "PCT_DESPESA_TI_SUBFUNCAO_126", 2025) is None


def test_indicadores_do_clp_cobrem_todas_as_cidades() -> None:
    for municipio in MUNICIPIOS_PUBLICOS_SEED:
        for indicador in INDICADORES_CLP:
            assert municipio["medicoes"][indicador] is not None


def test_valores_digitados_antigos_nao_chegam_as_telas() -> None:
    for indicador, ano, valor, fonte in [
        ("COLETA_ESGOTO_PCT", 2023, 50.8, "SNIS / SINISA"),
        ("COBERTURA_ATENCAO_BASICA_PCT", 2024, 76.1, "DataSUS / e-Gestor AB"),
        ("INDICE_TRANSPARENCIA_TCESC", 2024, 94.2, "TCE-SC (escopo SC)"),
        ("ANATEL_SCM_POR_100_HAB", 2024, 37.96, "Anatel (SCM) + IBGE"),
        ("ANATEL_SMP_POR_100_HAB", 2024, 121.91, "Anatel (SMP) + IBGE"),
        ("REDESIM_TEMPO_ABERTURA_HORAS", 2024, 14.5, "RedeSIM / Mapa de Empresas"),
    ]:
        assert eh_medicao_fabricada(
            SimpleNamespace(
                codigo_ibge="4209102",
                indicador_codigo=indicador,
                ano_referencia=ano,
                valor=valor,
                fonte=fonte,
            )
        )


def test_ideb_so_tem_anos_publicados_e_ausencia_fica_nula() -> None:
    for municipio in MUNICIPIOS_PUBLICOS_SEED:
        for indicador, ano, valor, _ in listar_medicoes_oficiais(municipio["codigo_ibge"]):
            if indicador.startswith("IDEB"):
                assert ano in {2019, 2021, 2023, 2025}
                assert 0 < valor <= 10
    # Londrina não tem nota da rede municipal nos anos finais.
    assert valor_oficial("4113700", "IDEB_ANOS_FINAIS", 2025) is None


def test_filtro_de_series_antigas_nao_esconde_dado_oficial() -> None:
    for municipio in MUNICIPIOS_PUBLICOS_SEED:
        for indicador, ano, valor, fonte in listar_medicoes_oficiais(municipio["codigo_ibge"]):
            assert not eh_medicao_fabricada(
                SimpleNamespace(
                    codigo_ibge=municipio["codigo_ibge"],
                    indicador_codigo=indicador,
                    ano_referencia=ano,
                    valor=valor,
                    fonte=fonte,
                )
            )


def test_receita_liquida_desconta_intra_e_deducoes() -> None:
    def linha(coluna: str, conta: str, valor: float) -> dict[str, object]:
        return {"coluna": coluna, "conta": conta, "valor": valor}

    sem_intra = "RECEITAS (EXCETO INTRA-ORÇAMENTÁRIAS) (I)"
    itens = [
        linha("Receitas Brutas Realizadas", sem_intra, 1000.0),
        linha("Deduções - FUNDEB", sem_intra, 100.0),
        linha("Outras Deduções da Receita", sem_intra, 10.0),
        linha("Receitas Brutas Realizadas", "RECEITAS (INTRA-ORÇAMENTÁRIAS) (II)", 200.0),
        linha("Receitas Brutas Realizadas", "TOTAL DAS RECEITAS (III) = (I + II)", 1200.0),
    ]
    assert ibge_siconfi._extrair_metrica_anexo_ic(itens) == 890.0
    # Só o total bruto não serve de substituto.
    assert ibge_siconfi._extrair_metrica_anexo_ic(itens[-1:]) is None


def test_populacao_usa_virgula_e_ano_base_quando_o_ano_nao_tem_estimativa(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    chamadas: list[tuple[str, str]] = []

    def fake_get(url: str, params: dict[str, str], timeout: int) -> list[object]:
        ano = url.split("/periodos/")[1].split("/")[0]
        chamadas.append((ano, params["localidades"]))
        if ano != "2025":
            return []
        series = [{"localidade": {"id": "4209102"}, "serie": {"2025": "664541"}}]
        return [{"resultados": [{"series": series}]}]

    monkeypatch.setattr(ibge_siconfi, "_http_get_json", fake_get)
    populacao, _ = ibge_siconfi.coletar_populacao_ibge(["4209102", "4205407"], 2023)
    assert populacao == {"4209102": 664541}
    assert chamadas == [("2023", "N6[4209102,4205407]"), ("2025", "N6[4209102,4205407]")]


def test_startup_troca_valor_digitado_e_preserva_carga_validada() -> None:
    pytest.importorskip("fastapi")
    from backend.database import Base, SessionLocal, engine
    from backend.main import seed_municipios
    from backend.models import MedicaoIndicador

    Base.metadata.create_all(engine)
    receita = {
        "codigo_ibge": "4209102",
        "indicador_codigo": "RECEITA_ORCAMENTARIA_PER_CAPITA",
        "ano_referencia": 2023,
    }
    with SessionLocal() as db:
        seed_municipios(db)
        try:
            linha = db.query(MedicaoIndicador).filter_by(**receita).one()
            linha.valor, linha.status_workflow = 7192.4, "a_confirmar"
            db.commit()
            seed_municipios(db)
            linha = db.query(MedicaoIndicador).filter_by(**receita).one()
            assert (linha.valor, linha.status_workflow) == (5256.11, "validado")

            linha.valor = 5300.0  # carga oficial posterior
            db.commit()
            seed_municipios(db)
            assert db.query(MedicaoIndicador).filter_by(**receita).one().valor == 5300.0

            digitadas = db.query(MedicaoIndicador).filter(
                MedicaoIndicador.indicador_codigo.in_(indicadores_oficiais()),
                MedicaoIndicador.status_workflow == "a_confirmar",
            )
            assert digitadas.count() == 0
        finally:
            db.query(MedicaoIndicador).filter_by(**receita).update({"valor": 5256.11})
            db.commit()


def test_valor_digitado_sem_dado_oficial_nao_chega_as_telas() -> None:
    def linha(fonte: str, valor: float) -> SimpleNamespace:
        return SimpleNamespace(
            codigo_ibge="4205407",
            indicador_codigo="PCT_DESPESA_TI_SUBFUNCAO_126",
            ano_referencia=2023,
            valor=valor,
            fonte=fonte,
        )

    # Florianópolis não informou gasto em TI ao Siconfi em 2023; 2,15 era digitado.
    assert valor_oficial("4205407", "PCT_DESPESA_TI_SUBFUNCAO_126", 2023) is None
    assert eh_medicao_fabricada(linha("Siconfi (DCA Anexo I-E)", 2.15))
    # Uma carga oficial posterior, com outra fonte ou outro valor, continua visível.
    assert not eh_medicao_fabricada(linha("Siconfi (DCA 2023, Anexos I-D e I-E)", 2.15))
    assert not eh_medicao_fabricada(linha("Siconfi (DCA Anexo I-E)", 0.4))
