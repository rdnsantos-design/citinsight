"""API FastAPI do CitInsight — Hub de Indicadores Municipais (Joinville)."""

from __future__ import annotations

import hmac
import logging
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Literal

import pandas as pd
from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session, selectinload

from .acesso import (
    TAMANHO_MINIMO_CODIGO,
    banco_local,
    codigo_configurado,
    codigo_confere,
    codigos_exigidos,
    exigir_leitura_metas,
    pode_ler_metas,
)
from .database import SessionLocal, get_db, init_db
from .models import (
    ExecucaoEtl,
    Indice,
    IndiceIndicador,
    IndicadorGovernanca,
    MedicaoIndicador,
    Municipio,
    Okr,
    OkrKeyResult,
    PopulacaoIbge,
    Secretaria,
    VinculoOperacionalEstrategico,
)
from .acompanhamento import router as acompanhamento_router
from .achados import router as achados_router
from . import arrecadacao_angulos  # noqa: F401  (registra as rotas dos ângulos e das reduções)
from .arrecadacao import memoria_dados, obter_dados
from .arrecadacao_investigacoes import casos_para_ia
from .arrecadacao_legislacao import router as arrecadacao_router
from .arrecadacao_praticas import governanca_ti_para_ia
from .cobrancas import router as cobrancas_router
from .implantacao import router as implantacao_router
from .metas import router as metas_router
from .services.clausula_cp01 import trata_de_arrecadacao
from .services.dados_desatualizados import dado_congelado
from .services.dados_oficiais import indicadores_oficiais, listar_medicoes_oficiais
from .services.benchmark import (
    ANO_BASE_POPULACAO_PADRAO,
    BASES_PUBLICAS_ONDA1,
    FONTE_POPULACAO_PADRAO,
    INDICADORES_PUBLICOS_META,
    MUNICIPIOS_PUBLICOS_SEED,
    STATUS_SEED_A_CONFIRMAR,
    calcular_benchmark_faixa,
    calcular_serie_historica,
    classificar_confianca_amostral,
    gerar_medicoes_ano_base_seed,
)
from .services.governanca import (
    MUNICIPIO_IBGE_JOINVILLE,
    montar_detalhe_secretaria,
    montar_lista_secretarias,
    montar_prefeita_overview,
)
from .services.governanca_seed import (
    seed_governanca_indicadores_canonicos,
    seed_secretarias,
)
from .services.indices import (
    mapear_indices_por_indicador,
    montar_resumo_indices_sobreposicao,
    seed_indices,
)
from .services.memoria_temporaria import MemoriaTemporaria
from .services.matriz_impacto import (
    eh_vinculo_exemplo,
    montar_matriz_impacto,
    normalizar_nivel_impacto,
)
from .services.series_fabricadas import remover_medicoes_fabricadas
from .services.receitas_tributarias import carregar_receitas
from .services.okrs import montar_lista_okrs, montar_matriz_okrs
from .services.csc_matriz import (
    montar_matriz_unificada,
    montar_resumo_csc,
)
from .services.planilhas_indices import (
    montar_ranking_ips,
    montar_resumo_iegm,
    montar_resumo_ips,
)
from .services.assistant import responder_pergunta_assistente
from .services.colegiado import responder_colegiado
from .services.limite_uso import limite_assistente
from .services.etl.anatel_redesim import (
    SILVER_TORRE2_PATH,
    executar_coleta_anatel_redesim,
)
from .services.etl.datasus_tcesc import (
    SILVER_DATASUS_TCESC_PATH,
    executar_coleta_datasus_tcesc,
)
from .services.etl.ibge_siconfi import (
    MUNICIPIOS_BENCHMARK,
    SILVER_ONDA1_PATH,
    executar_coleta_ibge_siconfi,
)
from .services.etl.snis_inep import (
    SILVER_SNIS_INEP_PATH,
    executar_coleta_snis_inep,
)

logger = logging.getLogger(__name__)

memoria_benchmark = MemoriaTemporaria(validade_s=300)


# --- Schemas Pydantic ---


class MunicipioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    codigo_ibge: str
    nome: str
    uf: str
    is_principal: bool
    populacao_ibge: int | None = None
    ano_populacao_ibge: int | None = None
    fonte_populacao_ibge: str | None = None


class MedicaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    codigo_ibge: str
    indicador_codigo: str
    ano_referencia: int
    valor: float
    fonte: str
    status_workflow: str
    atualizado_em: datetime


class ExecutarEtlRequest(BaseModel):
    fontes: list[Literal["ibge_siconfi", "snis_inep", "datasus_tcesc", "anatel_redesim"]] = Field(
        default_factory=lambda: [
            "ibge_siconfi",
            "snis_inep",
            "datasus_tcesc",
            "anatel_redesim",
        ],
        description="Lista de coletores ETL a executar.",
    )
    escopo_ibge_siconfi: Literal["faixa_500k_1m", "todos_banco", "benchmark_5"] = Field(
        default="faixa_500k_1m",
        description="Escopo padrão quando codigos_ibge não é informado: 33 cidades (500k–1M), todos no banco ou 5 de referência.",
    )
    codigos_ibge: list[str] | None = Field(
        default=None,
        description="Lista dinâmica opcional de códigos IBGE (7 dígitos) para coleta IBGE + Siconfi.",
    )
    salvar_em_disco: bool | None = Field(
        default=None,
        description="Controla gravação opcional em dados_brutos/. Em produção (Render), o padrão é False.",
    )
    ano_referencia_siconfi: int = Field(default=2025, ge=2018, le=2030)
    ano_referencia_snis_inep: int = Field(default=2023, ge=2018, le=2030)
    ano_referencia_datasus_tcesc: int = Field(default=2024, ge=2018, le=2030)
    ano_referencia_torre2: int = Field(default=2024, ge=2018, le=2030)


def _etl_token_configurado() -> str:
    return os.getenv("ETL_ADMIN_TOKEN", "").strip()


def verificar_token_etl(
    x_etl_token: str | None = Header(default=None, alias="X-ETL-Token"),
) -> None:
    """Exige o token para disparar o ETL; sem token configurado, só o SQLite local aceita."""
    token_esperado = _etl_token_configurado()
    if not token_esperado:
        if banco_local():
            return
        raise HTTPException(
            status_code=503,
            detail="Carga de dados desativada: defina ETL_ADMIN_TOKEN no servidor para liberá-la.",
        )
    if not x_etl_token or not hmac.compare_digest(
        x_etl_token.strip().encode(), token_esperado.encode()
    ):
        raise HTTPException(
            status_code=401,
            detail="Token de operação ETL inválido ou ausente (envie o cabeçalho X-ETL-Token).",
        )


class ExecucaoEtlOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_id: str
    fontes: str
    status: str
    mensagem: str | None
    iniciado_em: datetime
    finalizado_em: datetime | None


# --- Seed Público e Persistência ---


def _upsert_populacao_ibge(
    db: Session,
    codigo_ibge: str,
    ano_base: int,
    populacao: int,
    fonte: str = FONTE_POPULACAO_PADRAO,
) -> None:
    """Insere ou atualiza a população IBGE oficial de um município para um ano-base."""
    existente = (
        db.query(PopulacaoIbge)
        .filter(
            PopulacaoIbge.codigo_ibge == codigo_ibge,
            PopulacaoIbge.ano_base == ano_base,
        )
        .first()
    )
    agora = datetime.now(timezone.utc)
    if existente:
        existente.populacao = populacao
        existente.fonte = fonte
        existente.atualizado_em = agora
    else:
        db.add(
            PopulacaoIbge(
                codigo_ibge=codigo_ibge,
                ano_base=ano_base,
                populacao=populacao,
                fonte=fonte,
                atualizado_em=agora,
            )
        )


def _upsert_medicao(
    db: Session,
    codigo_ibge: str,
    indicador_codigo: str,
    ano_referencia: int,
    valor: float,
    fonte: str,
) -> None:
    """Insere ou atualiza uma medição garantindo unicidade por município/indicador/ano."""
    existente = (
        db.query(MedicaoIndicador)
        .filter(
            MedicaoIndicador.codigo_ibge == codigo_ibge,
            MedicaoIndicador.indicador_codigo == indicador_codigo,
            MedicaoIndicador.ano_referencia == ano_referencia,
        )
        .first()
    )
    agora = datetime.now(timezone.utc)
    if existente:
        existente.valor = valor
        existente.fonte = fonte
        existente.status_workflow = "validado"
        existente.atualizado_em = agora
    else:
        db.add(
            MedicaoIndicador(
                codigo_ibge=codigo_ibge,
                indicador_codigo=indicador_codigo,
                ano_referencia=ano_referencia,
                valor=valor,
                fonte=fonte,
                status_workflow="validado",
                atualizado_em=agora,
            )
        )


def seed_municipios(db: Session) -> None:
    """Garante o cadastro idempotente dos municípios públicos, população IBGE e base aberta inicial."""
    for item in MUNICIPIOS_PUBLICOS_SEED:
        cod = item["codigo_ibge"]
        existente = db.get(Municipio, cod)
        if existente is None:
            db.add(
                Municipio(
                    codigo_ibge=cod,
                    nome=item["nome"],
                    uf=item["uf"],
                    is_principal=item["is_principal"],
                )
            )
            db.flush()

        pop_existente = (
            db.query(PopulacaoIbge)
            .filter(
                PopulacaoIbge.codigo_ibge == cod,
                PopulacaoIbge.ano_base == ANO_BASE_POPULACAO_PADRAO,
            )
            .first()
        )
        if pop_existente is None:
            _upsert_populacao_ibge(
                db,
                codigo_ibge=cod,
                ano_base=ANO_BASE_POPULACAO_PADRAO,
                populacao=int(item["populacao_ibge"]),
                fonte=FONTE_POPULACAO_PADRAO,
            )

        # Popula somente o ano-base, e apenas para combinações ainda inexistentes no banco.
        # Anos anteriores dependem de carga oficial e nunca são estimados.
        existentes_mun = {
            (row.indicador_codigo, row.ano_referencia): row
            for row in db.query(MedicaoIndicador)
            .filter(MedicaoIndicador.codigo_ibge == cod)
            .all()
        }
        # Dado oficial entra como "validado" e substitui só o valor digitado ainda não conferido.
        for ind_codigo, ano_ref, valor, fonte in listar_medicoes_oficiais(cod):
            atual = existentes_mun.get((ind_codigo, ano_ref))
            if atual is None or atual.status_workflow == STATUS_SEED_A_CONFIRMAR:
                _upsert_medicao(db, cod, ind_codigo, ano_ref, valor, fonte)

        agora = datetime.now(timezone.utc)
        for ind_codigo, ano_ref, valor in gerar_medicoes_ano_base_seed(item):
            if ind_codigo in indicadores_oficiais() or (ind_codigo, ano_ref) in existentes_mun:
                continue
            meta = INDICADORES_PUBLICOS_META.get(ind_codigo, {})
            db.add(
                MedicaoIndicador(
                    codigo_ibge=cod,
                    indicador_codigo=ind_codigo,
                    ano_referencia=ano_ref,
                    valor=float(valor),
                    fonte=str(meta.get("fonte_padrao", "Dados Abertos Públicos")),
                    status_workflow=STATUS_SEED_A_CONFIRMAR,
                    atualizado_em=agora,
                )
            )

    db.commit()


def _persistir_linhas_onda1(db: Session, linhas: list[dict[str, Any]]) -> int:
    """Persiste diretamente no banco os registros estruturados da Onda 1 (sem depender de disco)."""
    if not linhas:
        return 0

    colunas_metricas = [
        ("populacao_estimada", "POPULACAO_ESTIMADA"),
        ("receita_per_capita", "RECEITA_ORCAMENTARIA_PER_CAPITA"),
        ("despesa_per_capita", "DESPESA_EMPENHADA_PER_CAPITA"),
        ("investimento_per_capita", "INVESTIMENTO_PER_CAPITA"),
        ("despesa_ti_per_capita", "DESPESA_TI_SUBFUNCAO_126_PER_CAPITA"),
        ("pct_despesa_subfuncao_126_ti", "PCT_DESPESA_TI_SUBFUNCAO_126"),
    ]

    gravados = 0
    for row in linhas:
        cod = str(row.get("codigo_ibge", "")).strip()
        if not cod:
            continue
        ano = int(row["ano_referencia"])
        fonte = str(row.get("fonte", "IBGE + Siconfi"))

        if db.get(Municipio, cod) is None:
            db.add(
                Municipio(
                    codigo_ibge=cod,
                    nome=str(row.get("municipio") or f"Município {cod}"),
                    uf=str(row.get("uf") or "")[:2],
                    is_principal=False,
                )
            )
            db.flush()

        pop_raw = row.get("populacao_estimada")
        if pop_raw is not None:
            pop_val = pd.to_numeric(pop_raw, errors="coerce")
            if pd.notna(pop_val) and int(pop_val) > 0:
                _upsert_populacao_ibge(db, cod, ANO_BASE_POPULACAO_PADRAO, int(pop_val))

        for col_nome, indicador_cod in colunas_metricas:
            raw_val = row.get(col_nome)
            if raw_val is None:
                continue
            val = pd.to_numeric(raw_val, errors="coerce")
            if pd.notna(val):
                _upsert_medicao(db, cod, indicador_cod, ano, float(val), fonte)
                gravados += 1

    db.commit()
    return gravados


def _persistir_silver_onda1(db: Session) -> int:
    """Lê o CSV silver Onda 1 (quando gravado em disco) e persiste indicadores no banco."""
    if not SILVER_ONDA1_PATH.exists():
        return 0

    df = pd.read_csv(SILVER_ONDA1_PATH, dtype={"codigo_ibge": str})
    linhas = df.where(pd.notna(df), None).to_dict(orient="records")
    return _persistir_linhas_onda1(db, linhas)


def _persistir_silver_torre2(db: Session) -> int:
    """Lê o CSV silver Torre 2 e persiste conectividade e RedeSIM no banco."""
    if not SILVER_TORRE2_PATH.exists():
        return 0

    df = pd.read_csv(SILVER_TORRE2_PATH, dtype={"codigo_ibge": str})
    colunas_metricas = [
        ("banda_larga_fixa_scm_por_100_hab", "ANATEL_SCM_POR_100_HAB", "fonte_conectividade"),
        ("banda_larga_movel_smp_por_100_hab", "ANATEL_SMP_POR_100_HAB", "fonte_conectividade"),
        ("tempo_abertura_empresas_horas", "REDESIM_TEMPO_ABERTURA_HORAS", "fonte_redesim"),
    ]

    gravados = 0
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        ano = int(row["ano_referencia"])
        for col_csv, indicador_cod, col_fonte in colunas_metricas:
            val = pd.to_numeric(row.get(col_csv), errors="coerce")
            if pd.notna(val):
                fonte = str(row.get(col_fonte, "Anatel / RedeSIM"))
                _upsert_medicao(db, cod, indicador_cod, ano, float(val), fonte)
                gravados += 1

    db.commit()
    return gravados


def _persistir_silver_snis_inep(db: Session) -> int:
    """Lê o CSV silver Torre 1 (SNIS + Inep) e persiste indicadores no banco."""
    if not SILVER_SNIS_INEP_PATH.exists():
        return 0

    df = pd.read_csv(SILVER_SNIS_INEP_PATH, dtype={"codigo_ibge": str})
    colunas_metricas = [
        ("cobertura_esgoto_pct", "COLETA_ESGOTO_PCT"),
        ("cobertura_agua_pct", "COBERTURA_AGUA_PCT"),
        ("ideb_anos_iniciais", "IDEB_ANOS_INICIAIS"),
        ("ideb_anos_finais", "IDEB_ANOS_FINAIS"),
    ]

    gravados = 0
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        ano = int(row["ano_referencia"])
        fonte = str(row.get("origem_dado", "SNIS / Inep"))
        for col_csv, indicador_cod in colunas_metricas:
            val = pd.to_numeric(row.get(col_csv), errors="coerce")
            if pd.notna(val):
                _upsert_medicao(db, cod, indicador_cod, ano, float(val), fonte)
                gravados += 1

    db.commit()
    return gravados


def _persistir_silver_datasus_tcesc(db: Session) -> int:
    """Lê o CSV silver Torre 1 (DataSUS + TCE-SC) e persiste medições válidas via ORM.

    Respeita o escopo estadual do TCE-SC: registros com `indice_transparencia_tcesc` nulo
    (municípios fora de SC) não são gravados nem zerados na tabela de medições.
    """
    if not SILVER_DATASUS_TCESC_PATH.exists():
        return 0

    df = pd.read_csv(SILVER_DATASUS_TCESC_PATH, dtype={"codigo_ibge": str})
    colunas_saude = [
        ("cobertura_atencao_basica_pct", "COBERTURA_ATENCAO_BASICA_PCT"),
        ("leitos_por_mil_hab", "LEITOS_POR_MIL_HAB"),
    ]

    gravados = 0
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        uf = str(row.get("uf", "")).strip().upper()
        ano = int(row["ano_referencia"])
        fonte_saude = str(row.get("origem_dado_datasus", "DataSUS"))
        fonte_tce = str(row.get("origem_dado_tce", "TCE-SC"))

        for col_csv, indicador_cod in colunas_saude:
            val = pd.to_numeric(row.get(col_csv), errors="coerce")
            if pd.notna(val):
                _upsert_medicao(db, cod, indicador_cod, ano, float(val), fonte_saude)
                gravados += 1

        if uf == "SC":
            val_tce = pd.to_numeric(row.get("indice_transparencia_tcesc"), errors="coerce")
            if pd.notna(val_tce):
                _upsert_medicao(
                    db,
                    cod,
                    "INDICE_TRANSPARENCIA_TCESC",
                    ano,
                    float(val_tce),
                    fonte_tce,
                )
                gravados += 1

    db.commit()
    return gravados


def _executar_pipeline_background(
    job_id: str,
    fontes: list[str],
    ano_siconfi: int,
    ano_snis_inep: int,
    ano_datasus_tcesc: int,
    ano_torre2: int,
    escopo_ibge_siconfi: str = "faixa_500k_1m",
    codigos_ibge: list[str] | None = None,
    salvar_em_disco: bool | None = None,
) -> None:
    """Executa os coletores selecionados em background e atualiza o status do job."""
    db = SessionLocal()
    try:
        job = db.get(ExecucaoEtl, job_id)
        if job is None:
            return
        job.status = "em_execucao"
        job.mensagem = "Iniciando coleta de dados abertos..."
        db.commit()

        total_medicoes = 0
        detalhes: list[str] = []

        if "ibge_siconfi" in fontes:
            codigos_alvo = codigos_ibge
            if codigos_alvo is None and escopo_ibge_siconfi == "benchmark_5":
                codigos_alvo = [m["codigo_ibge"] for m in MUNICIPIOS_BENCHMARK]

            res_onda1 = executar_coleta_ibge_siconfi(
                ano_referencia=ano_siconfi,
                incluir_faixa_500k_1m=(escopo_ibge_siconfi == "faixa_500k_1m"),
                codigos_ibge=codigos_alvo,
                db=db,
                salvar_em_disco=salvar_em_disco,
            )
            qtd = _persistir_linhas_onda1(db, res_onda1.get("linhas", []))
            total_medicoes += qtd
            detalhes.append(
                f"IBGE/Siconfi ({res_onda1['registros']} municípios, "
                f"Subfunção 126 em {res_onda1.get('cobertura_subfuncao_126', 0)}, {qtd} medições)"
            )

        if "snis_inep" in fontes:
            res_snis = executar_coleta_snis_inep(ano_referencia=ano_snis_inep)
            qtd = _persistir_silver_snis_inep(db)
            total_medicoes += qtd
            detalhes.append(f"SNIS/Inep ({res_snis['registros']} municípios, {qtd} medições)")

        if "datasus_tcesc" in fontes:
            res_saude = executar_coleta_datasus_tcesc(ano_referencia=ano_datasus_tcesc)
            qtd = _persistir_silver_datasus_tcesc(db)
            total_medicoes += qtd
            detalhes.append(
                f"DataSUS/TCE-SC ({res_saude['registros']} municípios, {qtd} medições)"
            )

        if "anatel_redesim" in fontes:
            res_torre2 = executar_coleta_anatel_redesim(ano_referencia=ano_torre2)
            qtd = _persistir_silver_torre2(db)
            total_medicoes += qtd
            detalhes.append(f"Anatel/RedeSIM ({res_torre2['registros']} municípios, {qtd} medições)")

        job.status = "concluido"
        job.mensagem = (
            f"ETL finalizado com sucesso ({total_medicoes} medições persistidas): "
            + "; ".join(detalhes)
        )
        job.finalizado_em = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:  # noqa: BLE001
        logger.exception("Erro na execução do pipeline ETL job_id=%s", job_id)
        job = db.get(ExecucaoEtl, job_id)
        if job is not None:
            job.status = "erro"
            job.mensagem = f"Falha durante execução do ETL: {exc}"
            job.finalizado_em = datetime.now(timezone.utc)
            db.commit()
    finally:
        # As medições podem ter mudado, mesmo se a carga parou no meio.
        memoria_benchmark.esquecer()
        memoria_dados.esquecer()
        db.close()


def _carregar_mapa_medicoes_recentes(
    db: Session,
    codigos_ibge: list[str] | None = None,
) -> tuple[dict[str, dict[str, float | None]], dict[str, int]]:
    """Retorna `(valores_por_indicador, ano_mais_recente_por_indicador)` via ORM parametrizado."""
    query = db.query(MedicaoIndicador)
    if codigos_ibge:
        query = query.filter(MedicaoIndicador.codigo_ibge.in_(codigos_ibge))

    # Ordena por ano crescente para que o valor mais recente prevaleça.
    medicoes = remover_medicoes_fabricadas(
        query.order_by(MedicaoIndicador.ano_referencia.asc()).all()
    )
    mapa: dict[str, dict[str, float | None]] = {}
    anos: dict[str, int] = {}
    for med in medicoes:
        mapa.setdefault(med.indicador_codigo, {})[med.codigo_ibge] = med.valor
        anos[med.indicador_codigo] = max(anos.get(med.indicador_codigo, 0), med.ano_referencia)
    return mapa, anos


def _calcular_benchmark_da_faixa(
    db: Session, municipio_ibge: str, pop_min: int, pop_max: int, ano_base: int
) -> dict[str, Any]:
    """Compara o município com as cidades da faixa, lendo população e medições do banco."""
    registros_faixa = (
        db.query(Municipio, PopulacaoIbge)
        .join(PopulacaoIbge, Municipio.codigo_ibge == PopulacaoIbge.codigo_ibge)
        .filter(
            PopulacaoIbge.ano_base == ano_base,
            PopulacaoIbge.populacao >= pop_min,
            PopulacaoIbge.populacao <= pop_max,
        )
        .order_by(PopulacaoIbge.populacao.desc())
        .all()
    )
    municipios_faixa = [
        {
            "codigo_ibge": mun.codigo_ibge,
            "nome": mun.nome,
            "uf": mun.uf,
            "is_principal": mun.is_principal,
            "populacao_ibge": pop.populacao,
            "ano_base": pop.ano_base,
        }
        for mun, pop in registros_faixa
    ]

    mun_base = db.get(Municipio, municipio_ibge)
    pop_base = (
        db.query(PopulacaoIbge)
        .filter(
            PopulacaoIbge.codigo_ibge == municipio_ibge,
            PopulacaoIbge.ano_base == ano_base,
        )
        .first()
    )
    municipio_base_info = {
        "codigo_ibge": municipio_ibge,
        "nome": mun_base.nome if mun_base else "Joinville",
        "uf": mun_base.uf if mun_base else "SC",
        "is_principal": True,
        "populacao_ibge": pop_base.populacao if pop_base else None,
        "ano_base": ano_base,
    }

    codigos_consulta = list({m["codigo_ibge"] for m in municipios_faixa} | {municipio_ibge})
    mapa_medicoes, anos_indicadores = _carregar_mapa_medicoes_recentes(
        db, codigos_ibge=codigos_consulta
    )
    return calcular_benchmark_faixa(
        municipios_faixa=municipios_faixa,
        medicoes_por_indicador=mapa_medicoes,
        codigo_base=municipio_ibge,
        pop_min=pop_min,
        pop_max=pop_max,
        ano_base=ano_base,
        municipio_base_info=municipio_base_info,
        anos_por_indicador=anos_indicadores,
    )


def _benchmark_da_faixa(
    db: Session, municipio_ibge: str, pop_min: int, pop_max: int, ano_base: int
) -> dict[str, Any]:
    """Comparação da faixa, guardada por alguns minutos no servidor publicado.

    Cada consulta ao banco publicado custa uma viagem até ele. As medições só mudam com carga de
    dados; metas, governança e alavancas não passam por aqui e são sempre lidas na hora.
    """

    def calcular() -> dict[str, Any]:
        return _calcular_benchmark_da_faixa(db, municipio_ibge, pop_min, pop_max, ano_base)

    if db.get_bind().dialect.name == "sqlite":
        return calcular()
    return memoria_benchmark.obter((municipio_ibge, pop_min, pop_max, ano_base), calcular)


# --- Aplicação FastAPI ---


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Inicializa schema do banco e garante o seed dos municípios públicos no startup."""
    init_db()
    db = SessionLocal()
    try:
        seed_municipios(db)
        seed_secretarias(db)
        seed_indices(db)
        seed_governanca_indicadores_canonicos(db)
        try:
            carregar_receitas(db)
            # Já deixa a base pronta, para a primeira visita não esperar por ela.
            obter_dados(db)
        except Exception:  # noqa: BLE001
            # Sem esta carga, só o módulo de Arrecadação fica fora: o resto do site sobe.
            db.rollback()
            logger.exception("Falha ao carregar as receitas tributárias")
    finally:
        db.close()
    yield


app = FastAPI(
    title="CitInsight — Hub de Indicadores Municipais (Joinville)",
    description=(
        "API de gestão estratégica e benchmarking com dados públicos/abertos para a "
        "Prefeitura de Joinville (Torre 1: Serviços Urbanos; Torre 2: Tecnologia/Conectividade)."
    ),
    version="0.3.0",
    lifespan=lifespan,
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(acompanhamento_router)
app.include_router(achados_router)
app.include_router(arrecadacao_router)
app.include_router(cobrancas_router)
app.include_router(implantacao_router)
app.include_router(metas_router)


@app.get("/", tags=["Health"])
def health_check() -> dict[str, Any]:
    """Verifica disponibilidade da API CitInsight e status de proteção do ETL."""
    return {
        "status": "ok",
        "servico": "CitInsight API — Hub de Indicadores Municipais (Joinville)",
        "versao": "0.3.0",
        "etl_token_requerido": bool(_etl_token_configurado()) or not banco_local(),
        "etl_disponivel": bool(_etl_token_configurado()) or banco_local(),
    }


@app.get("/api/v1/municipios", response_model=list[MunicipioOut], tags=["Municípios"])
def listar_municipios(
    ano_base: int = Query(
        default=ANO_BASE_POPULACAO_PADRAO,
        ge=2015,
        le=2035,
        description="Ano-base da população IBGE (Tabela 6579).",
    ),
    db: Session = Depends(get_db),
) -> list[MunicipioOut]:
    """Retorna todos os municípios públicos disponíveis com sua população IBGE."""
    municipios = (
        db.query(Municipio)
        .order_by(Municipio.is_principal.desc(), Municipio.nome.asc())
        .all()
    )
    populacoes = (
        db.query(PopulacaoIbge)
        .filter(PopulacaoIbge.ano_base == ano_base)
        .all()
    )
    pop_map = {p.codigo_ibge: p for p in populacoes}

    saida: list[MunicipioOut] = []
    for mun in municipios:
        pop = pop_map.get(mun.codigo_ibge)
        saida.append(
            MunicipioOut(
                codigo_ibge=mun.codigo_ibge,
                nome=mun.nome,
                uf=mun.uf,
                is_principal=mun.is_principal,
                populacao_ibge=pop.populacao if pop else None,
                ano_populacao_ibge=pop.ano_base if pop else None,
                fonte_populacao_ibge=pop.fonte if pop else None,
            )
        )
    return saida


@app.get("/api/v1/medicoes", response_model=list[MedicaoOut], tags=["Medições"])
def listar_medicoes(
    codigo_ibge: str | None = Query(
        default=None,
        pattern=r"^\d{7}$",
        description="Filtro opcional pelo código IBGE de 7 dígitos (ex.: 4209102).",
    ),
    indicador_codigo: str | None = Query(
        default=None,
        max_length=80,
        description="Filtro opcional pelo código do indicador.",
    ),
    ano_referencia: int | None = Query(
        default=None,
        ge=2015,
        le=2035,
        description="Filtro opcional pelo ano de referência.",
    ),
    db: Session = Depends(get_db),
) -> list[MedicaoIndicador]:
    """Lista medições de indicadores públicos com filtros opcionais."""
    query = db.query(MedicaoIndicador)
    if codigo_ibge:
        query = query.filter(MedicaoIndicador.codigo_ibge == codigo_ibge)
    if indicador_codigo:
        query = query.filter(MedicaoIndicador.indicador_codigo == indicador_codigo)
    if ano_referencia is not None:
        query = query.filter(MedicaoIndicador.ano_referencia == ano_referencia)

    return remover_medicoes_fabricadas(
        query.order_by(
            MedicaoIndicador.ano_referencia.desc(),
            MedicaoIndicador.codigo_ibge.asc(),
            MedicaoIndicador.indicador_codigo.asc(),
        ).all()
    )


@app.get("/api/v1/benchmark/faixa-populacional", tags=["Benchmarking"])
def benchmark_faixa_populacional(
    codigo_base: str = Query(
        default="4209102",
        pattern=r"^\d{7}$",
        description="Município de referência para cálculo de posição e percentil.",
    ),
    pop_min: int = Query(
        default=500000,
        ge=0,
        description="Limite inferior da faixa populacional IBGE.",
    ),
    pop_max: int = Query(
        default=1000000,
        ge=1,
        description="Limite superior da faixa populacional IBGE.",
    ),
    ano_base: int = Query(
        default=ANO_BASE_POPULACAO_PADRAO,
        ge=2015,
        le=2035,
        description="Ano-base da população IBGE (Tabela 6579).",
    ),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Benchmark automático por faixa populacional IBGE com média, mediana, posição, percentil e cobertura."""
    if pop_min > pop_max:
        raise HTTPException(
            status_code=422,
            detail="O limite mínimo de população (pop_min) não pode ser maior que pop_max.",
        )

    mun_base = db.get(Municipio, codigo_base)
    if mun_base is None:
        raise HTTPException(status_code=404, detail="Município de referência não encontrado.")

    registros_faixa = (
        db.query(Municipio, PopulacaoIbge)
        .join(PopulacaoIbge, Municipio.codigo_ibge == PopulacaoIbge.codigo_ibge)
        .filter(
            PopulacaoIbge.ano_base == ano_base,
            PopulacaoIbge.populacao >= pop_min,
            PopulacaoIbge.populacao <= pop_max,
        )
        .order_by(PopulacaoIbge.populacao.desc())
        .all()
    )

    municipios_faixa = [
        {
            "codigo_ibge": mun.codigo_ibge,
            "nome": mun.nome,
            "uf": mun.uf,
            "is_principal": mun.is_principal,
            "populacao_ibge": pop.populacao,
            "ano_base": pop.ano_base,
        }
        for mun, pop in registros_faixa
    ]

    pop_base = (
        db.query(PopulacaoIbge)
        .filter(
            PopulacaoIbge.codigo_ibge == codigo_base,
            PopulacaoIbge.ano_base == ano_base,
        )
        .first()
    )
    municipio_base_info = {
        "codigo_ibge": mun_base.codigo_ibge,
        "nome": mun_base.nome,
        "uf": mun_base.uf,
        "is_principal": mun_base.is_principal,
        "populacao_ibge": pop_base.populacao if pop_base else None,
        "ano_base": ano_base,
    }

    codigos_consulta = list({m["codigo_ibge"] for m in municipios_faixa} | {codigo_base})
    mapa_medicoes, anos_indicadores = _carregar_mapa_medicoes_recentes(
        db, codigos_ibge=codigos_consulta
    )

    return calcular_benchmark_faixa(
        municipios_faixa=municipios_faixa,
        medicoes_por_indicador=mapa_medicoes,
        codigo_base=codigo_base,
        pop_min=pop_min,
        pop_max=pop_max,
        ano_base=ano_base,
        municipio_base_info=municipio_base_info,
        anos_por_indicador=anos_indicadores,
    )


@app.get("/api/v1/benchmark/comparar", tags=["Benchmarking"])
def comparar_municipios(
    codigo_base: str = Query(
        default="4209102",
        pattern=r"^\d{7}$",
        description="Código IBGE do município base.",
    ),
    codigos_pares: list[str] | None = Query(
        default=None,
        description="Lista de códigos IBGE de 7 dígitos para comparar com o município base.",
    ),
    ano_base: int = Query(default=ANO_BASE_POPULACAO_PADRAO, ge=2015, le=2035),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Compara qualquer município do banco contra qualquer conjunto de outras cidades disponíveis."""
    mun_base = db.get(Municipio, codigo_base)
    if mun_base is None:
        raise HTTPException(status_code=404, detail="Município base não encontrado.")

    codigos_validados: list[str] = [codigo_base]
    if codigos_pares:
        for cod in codigos_pares:
            limpo = cod.strip()
            if len(limpo) == 7 and limpo.isdigit() and limpo not in codigos_validados:
                codigos_validados.append(limpo)
    else:
        todos = db.query(Municipio.codigo_ibge).all()
        for (cod,) in todos:
            if cod not in codigos_validados:
                codigos_validados.append(cod)

    registros = (
        db.query(Municipio, PopulacaoIbge)
        .outerjoin(
            PopulacaoIbge,
            (Municipio.codigo_ibge == PopulacaoIbge.codigo_ibge)
            & (PopulacaoIbge.ano_base == ano_base),
        )
        .filter(Municipio.codigo_ibge.in_(codigos_validados))
        .all()
    )
    mapa_medicoes, _ = _carregar_mapa_medicoes_recentes(db, codigos_ibge=codigos_validados)

    cidades_saida: list[dict[str, Any]] = []
    for mun, pop in registros:
        indicadores_cidade = {
            ind_cod: mapa_medicoes.get(ind_cod, {}).get(mun.codigo_ibge)
            for ind_cod in INDICADORES_PUBLICOS_META
        }
        cidades_saida.append(
            {
                "codigo_ibge": mun.codigo_ibge,
                "nome": mun.nome,
                "uf": mun.uf,
                "is_base": mun.codigo_ibge == codigo_base,
                "populacao_ibge": pop.populacao if pop else None,
                "ano_base_ibge": ano_base,
                "indicadores": indicadores_cidade,
            }
        )

    cidades_saida.sort(key=lambda c: (not c["is_base"], c["nome"]))
    return {
        "codigo_base": codigo_base,
        "ano_base_ibge": ano_base,
        "total_cidades": len(cidades_saida),
        "cidades": cidades_saida,
    }


@app.get("/api/v1/auditoria/onda1", tags=["Auditoria"])
def auditoria_onda1(
    ano_base: int = Query(default=ANO_BASE_POPULACAO_PADRAO, ge=2015, le=2035),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Auditoria transparente das 8 bases públicas no banco atual (carregadas, em coleta ou vazias)."""
    total_municipios = db.query(Municipio).count()
    populacoes = db.query(PopulacaoIbge).filter(PopulacaoIbge.ano_base == ano_base).all()
    todas_medicoes = remover_medicoes_fabricadas(db.query(MedicaoIndicador).all())
    jobs_ativos = (
        db.query(ExecucaoEtl)
        .filter(ExecucaoEtl.status.in_(["enfileirado", "em_execucao"]))
        .all()
    )

    coletores_em_execucao: set[str] = set()
    for job in jobs_ativos:
        for parte in (job.fontes or "").split(","):
            limpo = parte.strip()
            if limpo:
                coletores_em_execucao.add(limpo)

    bases_saida: list[dict[str, Any]] = []
    for base in BASES_PUBLICAS_ONDA1:
        em_coleta = base["coletor"] in coletores_em_execucao

        if base["tabela_populacao"]:
            registros_count = len(populacoes)
            municipios_distintos = len({p.codigo_ibge for p in populacoes if p.populacao > 0})
            anos_encontrados = sorted({p.ano_base for p in populacoes})
            datas = [p.atualizado_em for p in populacoes if p.atualizado_em is not None]
        else:
            ind_set = set(base["indicadores"])
            meds_base = [m for m in todas_medicoes if m.indicador_codigo in ind_set]
            registros_count = len(meds_base)
            municipios_distintos = len({m.codigo_ibge for m in meds_base})
            anos_encontrados = sorted({m.ano_referencia for m in meds_base})
            datas = [m.atualizado_em for m in meds_base if m.atualizado_em is not None]

        if em_coleta:
            status_base = "em_coleta"
        elif registros_count > 0:
            status_base = "carregada"
        else:
            status_base = "vazia"

        ultima_atualizacao = max(datas).isoformat() if datas else None
        confianca = classificar_confianca_amostral(municipios_distintos, total_municipios)

        bases_saida.append(
            {
                "id": base["id"],
                "nome": base["nome"],
                "orgao": base["orgao"],
                "torre": base["torre"],
                "coletor": base["coletor"],
                "status": status_base,
                "registros_banco": registros_count,
                "municipios_com_dado": municipios_distintos,
                "total_municipios_banco": total_municipios,
                "cobertura_pct": confianca["cobertura_pct"],
                "anos_competencia": anos_encontrados,
                "ultima_atualizacao": ultima_atualizacao,
                "confianca_amostral": confianca,
                "escopo_observacao": base["escopo_observacao"],
            }
        )

    return {
        "origem_auditoria": "banco_ao_vivo",
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "ano_base_ibge": ano_base,
        "total_municipios_banco": total_municipios,
        "resumo_bases": {
            "total": len(bases_saida),
            "carregadas": sum(1 for b in bases_saida if b["status"] == "carregada"),
            "em_coleta": sum(1 for b in bases_saida if b["status"] == "em_coleta"),
            "vazias": sum(1 for b in bases_saida if b["status"] == "vazia"),
        },
        "bases": bases_saida,
    }


@app.get("/api/v1/benchmark/serie-historica", tags=["Benchmarking"])
def benchmark_serie_historica(
    indicador_codigo: str = Query(
        default="RECEITA_ORCAMENTARIA_PER_CAPITA",
        max_length=80,
        description="Código do indicador público a acompanhar.",
    ),
    codigo_base: str = Query(default="4209102", pattern=r"^\d{7}$"),
    codigos_pares: list[str] | None = Query(default=None),
    pop_min: int = Query(default=500000, ge=0),
    pop_max: int = Query(default=1000000, ge=1),
    ano_inicio: int = Query(default=2019, ge=2015, le=2030),
    ano_fim: int = Query(default=2025, ge=2015, le=2030),
    ano_base: int = Query(default=ANO_BASE_POPULACAO_PADRAO, ge=2015, le=2035),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retorna série histórica anual (2019–2025) com média/mediana da faixa e amostra exata por ano."""
    if indicador_codigo not in INDICADORES_PUBLICOS_META:
        raise HTTPException(status_code=404, detail="Indicador público não encontrado.")
    if pop_min > pop_max or ano_inicio > ano_fim:
        raise HTTPException(status_code=422, detail="Parâmetros de faixa ou período inválidos.")

    registros_faixa = (
        db.query(Municipio, PopulacaoIbge)
        .join(PopulacaoIbge, Municipio.codigo_ibge == PopulacaoIbge.codigo_ibge)
        .filter(
            PopulacaoIbge.ano_base == ano_base,
            PopulacaoIbge.populacao >= pop_min,
            PopulacaoIbge.populacao <= pop_max,
        )
        .order_by(PopulacaoIbge.populacao.desc())
        .all()
    )
    municipios_faixa = [
        {
            "codigo_ibge": mun.codigo_ibge,
            "nome": mun.nome,
            "uf": mun.uf,
            "is_principal": mun.is_principal,
            "populacao_ibge": pop.populacao,
        }
        for mun, pop in registros_faixa
    ]

    pares_limpos = [
        cod.strip()
        for cod in (codigos_pares or [])
        if len(cod.strip()) == 7 and cod.strip().isdigit()
    ]
    codigos_consulta = list({m["codigo_ibge"] for m in municipios_faixa} | {codigo_base} | set(pares_limpos))

    linhas = (
        db.query(MedicaoIndicador)
        .filter(
            MedicaoIndicador.indicador_codigo == indicador_codigo,
            MedicaoIndicador.codigo_ibge.in_(codigos_consulta),
            MedicaoIndicador.ano_referencia >= ano_inicio,
            MedicaoIndicador.ano_referencia <= ano_fim,
        )
        .all()
    )

    medicoes_por_ano: dict[int, dict[str, float | None]] = {}
    for row in remover_medicoes_fabricadas(linhas):
        medicoes_por_ano.setdefault(row.ano_referencia, {})[row.codigo_ibge] = row.valor

    return calcular_serie_historica(
        municipios_faixa=municipios_faixa,
        medicoes_por_ano=medicoes_por_ano,
        indicador_codigo=indicador_codigo,
        codigo_base=codigo_base,
        codigos_pares=pares_limpos,
        ano_inicio=ano_inicio,
        ano_fim=ano_fim,
    )


@app.post(
    "/api/v1/etl/executar",
    response_model=ExecucaoEtlOut,
    status_code=202,
    tags=["ETL"],
    dependencies=[Depends(verificar_token_etl)],
)
def executar_etl(
    background_tasks: BackgroundTasks,
    payload: ExecutarEtlRequest | None = None,
    db: Session = Depends(get_db),
) -> ExecucaoEtl:
    """Agenda execução assíncrona dos coletores ETL (protegido por X-ETL-Token)."""
    req = payload or ExecutarEtlRequest()

    codigos_validados: list[str] | None = None
    if req.codigos_ibge is not None:
        codigos_validados = []
        for raw_cod in req.codigos_ibge:
            limpo = raw_cod.strip()
            if len(limpo) != 7 or not limpo.isdigit():
                raise HTTPException(
                    status_code=422,
                    detail=f"Código IBGE inválido na requisição: '{raw_cod}'. Informe códigos numéricos de 7 dígitos.",
                )
            if limpo not in codigos_validados:
                codigos_validados.append(limpo)
        if not codigos_validados:
            raise HTTPException(
                status_code=422,
                detail="Informe ao menos um código IBGE válido ou omita `codigos_ibge` para usar o escopo padrão.",
            )

    escopo_desc = (
        f"lista dinâmica ({len(codigos_validados)} códigos IBGE)"
        if codigos_validados is not None
        else req.escopo_ibge_siconfi
    )
    job_id = uuid.uuid4().hex
    execucao = ExecucaoEtl(
        job_id=job_id,
        fontes=",".join(req.fontes),
        status="enfileirado",
        mensagem=f"Execução ETL agendada em segundo plano (escopo IBGE/Siconfi: {escopo_desc}).",
        iniciado_em=datetime.now(timezone.utc),
    )
    db.add(execucao)
    db.commit()
    db.refresh(execucao)

    background_tasks.add_task(
        _executar_pipeline_background,
        job_id=job_id,
        fontes=list(req.fontes),
        ano_siconfi=req.ano_referencia_siconfi,
        ano_snis_inep=req.ano_referencia_snis_inep,
        ano_datasus_tcesc=req.ano_referencia_datasus_tcesc,
        ano_torre2=req.ano_referencia_torre2,
        escopo_ibge_siconfi=req.escopo_ibge_siconfi,
        codigos_ibge=codigos_validados,
        salvar_em_disco=req.salvar_em_disco,
    )
    return execucao


@app.get(
    "/api/v1/etl/status/{job_id}",
    response_model=ExecucaoEtlOut,
    tags=["ETL"],
)
def consultar_status_etl(
    job_id: str,
    db: Session = Depends(get_db),
) -> ExecucaoEtl:
    """Consulta o estado atual de uma execução ETL pelo seu `job_id`."""
    execucao = db.get(ExecucaoEtl, job_id)
    if execucao is None:
        raise HTTPException(status_code=404, detail="Execução ETL não encontrada.")
    return execucao


# --- Governança por Secretarias (Joinville 4209102 — Somente Leitura) ---


def _carregar_dados_governanca(
    db: Session,
    municipio_ibge: str = MUNICIPIO_IBGE_JOINVILLE,
    safra_referencia: str | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Carrega secretarias e vínculos de governança via ORM parametrizado (somente leitura)."""
    secretarias_rows = db.query(Secretaria).all()
    gov_query = db.query(IndicadorGovernanca).filter(
        IndicadorGovernanca.municipio_ibge == municipio_ibge
    )
    if safra_referencia:
        gov_query = gov_query.filter(
            IndicadorGovernanca.safra_referencia == safra_referencia.strip()
        )
    governancas_rows = gov_query.all()

    secretarias = [
        {
            "id": s.id,
            "sigla": s.sigla,
            "nome": s.nome,
            "tipo": s.tipo,
            "ativa": s.ativa,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in secretarias_rows
    ]
    governancas = [
        {
            "id": g.id,
            "indicador_codigo": g.indicador_codigo,
            "municipio_ibge": g.municipio_ibge,
            "safra_referencia": g.safra_referencia,
            "secretaria_responsavel_id": g.secretaria_responsavel_id,
            "secretarias_corresponsaveis": g.secretarias_corresponsaveis or [],
            "observacao_metodologica": g.observacao_metodologica,
            "updated_at": g.updated_at.isoformat() if g.updated_at else None,
        }
        for g in governancas_rows
    ]
    return secretarias, governancas


@app.get("/api/v1/governanca/secretarias", tags=["Governança"])
def listar_secretarias_governanca(
    municipio_ibge: str = Query(
        default=MUNICIPIO_IBGE_JOINVILLE,
        pattern=r"^\d{7}$",
        description="Código IBGE do município (padrão Joinville: 4209102).",
    ),
    safra_referencia: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional de safra de referência (ex.: 2024).",
    ),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    """Lista todas as secretarias ativas ordenadas por tipo (DIRETA, INDIRETA) e sigla com contagens."""
    secretarias, governancas = _carregar_dados_governanca(
        db,
        municipio_ibge=municipio_ibge,
        safra_referencia=safra_referencia,
    )
    return montar_lista_secretarias(secretarias, governancas)


@app.get("/api/v1/governanca/secretarias/{sigla}", tags=["Governança"])
def detalhar_secretaria_governanca(
    sigla: str,
    municipio_ibge: str = Query(
        default=MUNICIPIO_IBGE_JOINVILLE,
        pattern=r"^\d{7}$",
        description="Código IBGE do município (padrão Joinville: 4209102).",
    ),
    safra_referencia: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional de safra de referência (ex.: 2024).",
    ),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retorna os detalhes de uma secretaria (case-insensitive) e seus indicadores vinculados."""
    sigla_limpa = sigla.strip().upper()
    if not sigla_limpa or len(sigla_limpa) > 20 or not sigla_limpa.isalnum():
        raise HTTPException(
            status_code=404,
            detail=f"Secretaria '{sigla}' não encontrada no cadastro organizacional de Joinville.",
        )

    secretarias, governancas = _carregar_dados_governanca(
        db,
        municipio_ibge=municipio_ibge,
        safra_referencia=safra_referencia,
    )
    indices_rows = db.query(Indice).all()
    vinculos_idx_rows = db.query(IndiceIndicador).all()
    indices_por_indicador = mapear_indices_por_indicador(
        indices=[{"id": i.id, "codigo": i.codigo} for i in indices_rows],
        vinculos=[
            {"indice_id": v.indice_id, "indicador_codigo": v.indicador_codigo}
            for v in vinculos_idx_rows
        ],
    )
    detalhe = montar_detalhe_secretaria(
        sigla_solicitada=sigla_limpa,
        secretarias=secretarias,
        governancas=governancas,
        municipio_ibge=municipio_ibge,
        indices_por_indicador=indices_por_indicador,
    )
    if detalhe is None:
        raise HTTPException(
            status_code=404,
            detail=f"Secretaria '{sigla_limpa}' não encontrada no cadastro organizacional de Joinville.",
        )
    return detalhe


@app.get("/api/v1/governanca/prefeita-overview", tags=["Governança"])
def overview_governanca_prefeita(
    municipio_ibge: str = Query(
        default=MUNICIPIO_IBGE_JOINVILLE,
        pattern=r"^\d{7}$",
        description="Código IBGE do município (padrão Joinville: 4209102).",
    ),
    safra_referencia: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional de safra de referência (ex.: 2024).",
    ),
    pop_min: int = Query(
        default=500000,
        ge=0,
        description="Limite inferior da faixa populacional IBGE para Gap para o Alvo.",
    ),
    pop_max: int = Query(
        default=1000000,
        ge=1,
        description="Limite superior da faixa populacional IBGE para Gap para o Alvo.",
    ),
    ano_base: int = Query(
        default=ANO_BASE_POPULACAO_PADRAO,
        ge=2015,
        le=2035,
        description="Ano-base da população IBGE (Tabela 6579).",
    ),
    ler_metas: bool = Depends(pode_ler_metas),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retorna visão executiva consolidada da Prefeita com semáforo das 24 Pastas e Top 5 Cobranças."""
    if pop_min > pop_max:
        raise HTTPException(
            status_code=422,
            detail="O limite mínimo de população (pop_min) não pode ser maior que pop_max.",
        )

    secretarias, governancas = _carregar_dados_governanca(
        db,
        municipio_ibge=municipio_ibge,
        safra_referencia=safra_referencia,
    )
    okrs, key_results = _carregar_okrs_e_resultados(db, municipio_ibge)

    benchmark_faixa = _benchmark_da_faixa(db, municipio_ibge, pop_min, pop_max, ano_base)

    vinculos_rows = [
        v for v in db.query(VinculoOperacionalEstrategico).all() if not eh_vinculo_exemplo(v)
    ]
    vinculos = [
        {
            "id": v.id,
            "indicador_operacional": v.indicador_operacional,
            "origem": v.origem,
            "pasta_sigla": v.pasta_sigla,
            "status_esteira": v.status_esteira,
            "indicador_estrategico_codigo": v.indicador_estrategico_codigo,
            "nivel_impacto": v.nivel_impacto,
            "peso_impacto": v.peso_impacto,
        }
        for v in vinculos_rows
    ]
    matriz_impacto = montar_matriz_impacto(
        vinculos=vinculos,
        benchmark_faixa=benchmark_faixa,
        secretarias=secretarias,
    )

    visao = montar_prefeita_overview(
        secretarias=secretarias,
        governancas=governancas,
        municipio_ibge=municipio_ibge,
        safra_referencia=safra_referencia,
        okrs=okrs,
        key_results=key_results,
        benchmark_faixa=benchmark_faixa,
        matriz_impacto=matriz_impacto,
        usar_indicadores_com_fonte=municipio_ibge == MUNICIPIO_IBGE_JOINVILLE
        and (pop_min, pop_max) == (500_000, 1_000_000),
    )
    # As contagens seguem abertas; o texto das metas só vai para quem tem código.
    visao["metas_ocultas"] = not ler_metas
    if not ler_metas:
        for pasta in visao["semaforo_pastas"]:
            pasta["okrs"] = []
    return visao


@app.get("/api/v1/governanca/matriz-impacto", tags=["Governança"])
def obter_matriz_impacto_operacional(
    pasta_sigla: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional pela sigla da pasta (ex.: CAJ, SES, SITEC).",
    ),
    nivel_impacto: Literal["ALTO", "MEDIO", "BAIXO"] | None = Query(
        default=None,
        description="Filtro opcional pelo nível de impacto (ALTO, MEDIO, BAIXO).",
    ),
    status_esteira: Literal["Publicado", "QA", "Backlog", "Bloqueado"] | None = Query(
        default=None,
        description="Filtro opcional pelo status na esteira operacional.",
    ),
    pop_min: int = Query(
        default=500000,
        ge=0,
        description="Limite inferior da faixa populacional IBGE para cálculo do ranking.",
    ),
    pop_max: int = Query(
        default=1000000,
        ge=1,
        description="Limite superior da faixa populacional IBGE para cálculo do ranking.",
    ),
    ano_base: int = Query(
        default=ANO_BASE_POPULACAO_PADRAO,
        ge=2015,
        le=2035,
        description="Ano-base da população IBGE (Tabela 6579).",
    ),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Cruza alavancas operacionais (Joinville 360 / FEPESE) com o gap de Joinville no ranking."""
    if pop_min > pop_max:
        raise HTTPException(
            status_code=422,
            detail="O limite mínimo de população (pop_min) não pode ser maior que pop_max.",
        )

    nivel_normalizado: str | None = None
    if nivel_impacto:
        try:
            nivel_normalizado = normalizar_nivel_impacto(nivel_impacto)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

    benchmark_faixa = _benchmark_da_faixa(
        db, MUNICIPIO_IBGE_JOINVILLE, pop_min, pop_max, ano_base
    )

    vinculos_rows = [
        v for v in db.query(VinculoOperacionalEstrategico).all() if not eh_vinculo_exemplo(v)
    ]
    vinculos = [
        {
            "id": v.id,
            "indicador_operacional": v.indicador_operacional,
            "origem": v.origem,
            "pasta_sigla": v.pasta_sigla,
            "status_esteira": v.status_esteira,
            "indicador_estrategico_codigo": v.indicador_estrategico_codigo,
            "nivel_impacto": v.nivel_impacto,
            "peso_impacto": v.peso_impacto,
        }
        for v in vinculos_rows
    ]
    secretarias_rows = db.query(Secretaria).all()
    secretarias = [
        {"sigla": s.sigla, "nome": s.nome, "tipo": s.tipo}
        for s in secretarias_rows
    ]

    return montar_matriz_impacto(
        vinculos=vinculos,
        benchmark_faixa=benchmark_faixa,
        secretarias=secretarias,
        pasta_sigla=pasta_sigla,
        nivel_impacto=nivel_normalizado,
        status_esteira=status_esteira,
    )


# --- OKRs por Secretaria (Joinville 4209102 — Somente Leitura) ---


def _carregar_okrs_e_resultados(
    db: Session, municipio_ibge: str = MUNICIPIO_IBGE_JOINVILLE
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Carrega OKRs e Key Results via ORM parametrizado (somente leitura)."""
    da_cidade = Okr.cidade_ibge == municipio_ibge
    okrs_rows = db.query(Okr).options(selectinload(Okr.detalhe)).filter(da_cidade).all()
    krs_rows = db.query(OkrKeyResult).join(OkrKeyResult.okr).filter(da_cidade).all()

    okrs = [
        {
            "id": o.id,
            "titulo": o.titulo,
            "descricao": o.descricao,
            "secretaria_id": o.secretaria_id,
            "ciclo_referencia": o.ciclo_referencia,
            "status": o.status,
            "prazo": o.detalhe.conteudo.get("prazo") if o.detalhe else None,
            "congelada": bool(
                o.detalhe and dado_congelado(o.detalhe.conteudo.get("indicadorEstrategicoId"))
            ),
            "created_at": o.created_at.isoformat() if o.created_at else None,
            "updated_at": o.updated_at.isoformat() if o.updated_at else None,
        }
        for o in okrs_rows
    ]
    key_results = [
        {
            "id": kr.id,
            "okr_id": kr.okr_id,
            "titulo": kr.titulo,
            "indicador_codigo": kr.indicador_codigo,
            "meta_valor": kr.meta_valor,
            "valor_atual": kr.valor_atual,
            "unidade": kr.unidade,
            "safra_referencia": kr.safra_referencia,
            "created_at": kr.created_at.isoformat() if kr.created_at else None,
            "updated_at": kr.updated_at.isoformat() if kr.updated_at else None,
        }
        for kr in krs_rows
    ]
    return okrs, key_results


def _carregar_dados_okrs(
    db: Session,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Carrega secretarias, OKRs e Key Results via ORM parametrizado (somente leitura)."""
    secretarias_rows = db.query(Secretaria).all()
    secretarias = [
        {
            "id": s.id,
            "sigla": s.sigla,
            "nome": s.nome,
            "tipo": s.tipo,
            "ativa": s.ativa,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in secretarias_rows
    ]
    okrs, key_results = _carregar_okrs_e_resultados(db)
    return secretarias, okrs, key_results


@app.get("/api/v1/okrs", tags=["OKRs"], dependencies=[Depends(exigir_leitura_metas)])
def listar_okrs(
    sigla: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional pela sigla da secretaria (ex.: SITEC).",
    ),
    ciclo: str | None = Query(
        default=None,
        max_length=32,
        description="Filtro opcional pelo ciclo de referência (ex.: 2026 ou 2026-Q4).",
    ),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    """Lista OKRs cadastrados com seus key_results aninhados (retorna [] quando ainda não há metas)."""
    secretarias, okrs, key_results = _carregar_dados_okrs(db)
    return montar_lista_okrs(
        secretarias=secretarias,
        okrs=okrs,
        key_results=key_results,
        sigla=sigla,
        ciclo_referencia=ciclo,
    )


@app.get("/api/v1/okrs/matriz", tags=["OKRs"])
def matriz_okrs_por_secretaria(
    ciclo: str | None = Query(
        default=None,
        max_length=32,
        description="Filtro opcional pelo ciclo de referência (ex.: 2026 ou 2026-Q4).",
    ),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retorna matriz consolidada de OKRs por secretaria (DIRETA e INDIRETA) com transparência de lacunas."""
    secretarias, okrs, key_results = _carregar_dados_okrs(db)
    return montar_matriz_okrs(
        secretarias=secretarias,
        okrs=okrs,
        key_results=key_results,
        ciclo_referencia=ciclo,
    )


# --- Catálogo dos 7 Índices Oficiais e Mapa de Sobreposição (PR F — Somente Leitura) ---


@app.get("/api/v1/indices", tags=["Índices"])
def listar_indices_e_sobreposicao(
    indice_codigo: str | None = Query(
        default=None,
        max_length=24,
        description="Filtro opcional pelo código do índice (ex.: IPS, ISO37120, ISO37122, IGMA, CSC, REMF, IEGM).",
    ),
    torre: Literal["TORRE_1", "TORRE_2"] | None = Query(
        default=None,
        description="Filtro opcional por torre (TORRE_1 ou TORRE_2).",
    ),
    pasta_sigla: str | None = Query(
        default=None,
        max_length=20,
        description="Filtro opcional pela sigla da Pasta responsável ou corresponsável (ex.: SITEC, CAJ).",
    ),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Retorna os 7 índices oficiais, sobreposição e atribuição de Pastas (somente leitura)."""
    indices_rows = db.query(Indice).all()
    vinculos_rows = db.query(IndiceIndicador).all()
    secretarias, governancas = _carregar_dados_governanca(
        db,
        municipio_ibge=MUNICIPIO_IBGE_JOINVILLE,
    )

    indices = [
        {
            "id": i.id,
            "codigo": i.codigo,
            "nome": i.nome,
            "nome_completo": i.nome_completo,
            "escopo": i.escopo,
            "descricao": i.descricao,
            "created_at": i.created_at.isoformat() if i.created_at else None,
        }
        for i in indices_rows
    ]
    vinculos = [
        {
            "id": v.id,
            "indice_id": v.indice_id,
            "indicador_codigo": v.indicador_codigo,
            "indicador_nome": v.indicador_nome,
            "torre": v.torre,
            "eixo": v.eixo,
            "fonte_oficial": v.fonte_oficial,
            "peso": v.peso,
            "created_at": v.created_at.isoformat() if v.created_at else None,
        }
        for v in vinculos_rows
    ]

    return montar_resumo_indices_sobreposicao(
        indices=indices,
        vinculos=vinculos,
        indice_codigo=indice_codigo,
        torre=torre,
        pasta_sigla=pasta_sigla,
        governancas=governancas,
        secretarias=secretarias,
    )


# --- Planilhas Oficiais Incorporadas: IPS Brasil (2024–2026) & IEGM Brasil (2022–2025) ---


@app.get("/api/v1/planilhas-indices/ips/resumo", tags=["Planilhas Oficiais"])
def obter_resumo_ips_planilhas(
    ano: int | None = Query(
        default=None,
        ge=2020,
        le=2035,
        description="Edição do IPS Brasil (2024, 2025 ou 2026). Padrão: edição mais recente.",
    ),
    municipio: str = Query(
        default="Joinville",
        min_length=2,
        max_length=120,
        description="Nome do município em foco (padrão: Joinville).",
    ),
    uf: str = Query(
        default="SC",
        min_length=2,
        max_length=2,
        description="Sigla da UF do município em foco (padrão: SC).",
    ),
    comparar_com: str | None = Query(
        default=None,
        max_length=120,
        description="Município para comparação lado a lado no formato 'Cidade/UF' (ex.: 'Florianópolis/SC').",
    ),
) -> dict[str, Any]:
    """Retorna os resultados oficiais do IPS Brasil (2024–2026) a partir das planilhas incorporadas (somente leitura)."""
    try:
        return montar_resumo_ips(
            ano=ano,
            municipio=municipio,
            uf=uf.upper(),
            comparar_com=comparar_com,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/v1/planilhas-indices/ips/ranking", tags=["Planilhas Oficiais"])
def obter_ranking_ips_planilhas(
    ano: int | None = Query(
        default=None,
        ge=2020,
        le=2035,
        description="Edição do IPS Brasil (2024, 2025 ou 2026). Padrão: edição mais recente.",
    ),
    uf: str | None = Query(
        default=None,
        min_length=2,
        max_length=2,
        description="Filtro opcional por UF (ex.: SC, PR, SP).",
    ),
    pop_min: int | None = Query(
        default=None,
        ge=0,
        description="População mínima do recorte (ex.: 500000).",
    ),
    pop_max: int | None = Query(
        default=None,
        ge=1,
        description="População máxima do recorte (ex.: 1000000).",
    ),
    busca: str | None = Query(
        default=None,
        max_length=120,
        description="Busca textual por nome do município ou UF.",
    ),
    limit: int = Query(
        default=50,
        ge=1,
        le=300,
        description="Limite de municípios retornados no recorte.",
    ),
) -> dict[str, Any]:
    """Retorna o ranking oficial do IPS Brasil filtrado por UF, faixa populacional ou busca (somente leitura)."""
    try:
        return montar_ranking_ips(
            ano=ano,
            uf=uf.upper() if uf else None,
            pop_min=pop_min,
            pop_max=pop_max,
            busca=busca,
            limit=limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/v1/planilhas-indices/iegm/resumo", tags=["Planilhas Oficiais"])
def obter_resumo_iegm_planilhas(
    exercicio: int | None = Query(
        default=None,
        ge=2015,
        le=2035,
        description="Exercício do IEGM Brasil (2022, 2023, 2024 ou 2025). Padrão: mais recente.",
    ),
) -> dict[str, Any]:
    """Retorna os resultados oficiais do IEGM Brasil (2022–2025) agregados por UF/Tribunal de Contas (somente leitura)."""
    try:
        return montar_resumo_iegm(exercicio=exercicio)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/v1/planilhas-indices/csc", tags=["Planilhas Oficiais"])
def obter_resumo_csc_planilhas(
    uf: str | None = Query(
        default=None,
        min_length=2,
        max_length=2,
        description="Filtro opcional de UF para o Top 100 Geral CSC 2026 (ex.: SC, PR, SP).",
    ),
    regiao: str | None = Query(
        default=None,
        description="Filtro opcional de região para o Top 100 Geral CSC 2026 (Sul, Sudeste, Nordeste, Centro-Oeste, Norte).",
    ),
    eixo: str | None = Query(
        default=None,
        description="Filtro opcional de eixo temático para os 75 indicadores do CSC 2026.",
    ),
) -> dict[str, Any]:
    """Retorna os resultados oficiais do Ranking Connected Smart Cities 2024 e 2026 e os 75 indicadores mapeados às 24 Pastas de Joinville."""
    try:
        return montar_resumo_csc(uf=uf, regiao=regiao, eixo=eixo)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/v1/planilhas-indices/matriz-unificada", tags=["Planilhas Oficiais"])
def obter_matriz_unificada_planilhas(
    fonte: str | None = Query(
        default=None,
        description="Filtro opcional por fonte oficial normalizada (ex.: SINISA, DataSUS, Siconfi).",
    ),
    pasta: str | None = Query(
        default=None,
        description="Filtro opcional por sigla oficial da Pasta de Joinville (ex.: SITEC, SAMA, CAJ, SES).",
    ),
    min_indices: int | None = Query(
        default=None,
        ge=1,
        le=3,
        description="Quantidade mínima de índices cobertos pelo tema canônico (1, 2 ou 3).",
    ),
) -> dict[str, Any]:
    """Retorna a matriz unificada de deduplicação entre IPS Brasil 2026, IEGM Brasil e Ranking CSC 2026 por tema, fonte e Pasta."""
    try:
        return montar_matriz_unificada(
            fonte=fonte,
            pasta=pasta,
            min_indices=min_indices,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


class PrioridadeContextoItem(BaseModel):
    indicador: str = Field(..., min_length=1, max_length=240)
    pasta: str = Field(..., min_length=1, max_length=40)
    score_final: float | None = Field(default=None, ge=0, le=100)
    faixa: str = Field(..., min_length=1, max_length=40)
    pesos_aplicados: str = Field(..., min_length=1, max_length=60)
    posicao_oficial: str = Field(default="", max_length=200)


class OkrContextoItem(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=300)
    pasta: str = Field(..., min_length=1, max_length=40)
    status: str = Field(..., min_length=1, max_length=60)
    congress_id: str | None = Field(default=None, max_length=80)
    prazo: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    vencida: bool = False
    responsavel: str | None = Field(default=None, max_length=200)
    avanco_pct: float | None = Field(default=None, ge=0, le=100)
    resultados: list[str] = Field(default_factory=list, max_length=10)


class SemaforoContextoItem(BaseModel):
    pasta: str = Field(..., min_length=1, max_length=40)
    cor: str = Field(..., min_length=1, max_length=20)
    motivos: list[str] = Field(default_factory=list, max_length=10)


class ProximoPassoItem(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=400)
    texto: str = Field(default="", max_length=2000)


class PrioridadesDaTelaItem(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=300)
    situacao: str = Field(default="", max_length=3000)
    itens: list[str] = Field(default_factory=list, max_length=20)


class TrocaConversa(BaseModel):
    pergunta: str = Field(..., min_length=1, max_length=1000)
    resposta: str = Field(..., min_length=1, max_length=8000)


class ComparativoEixoItem(BaseModel):
    eixo: str = Field(..., min_length=1, max_length=140)
    valor_cidade: float | None = Field(default=None, ge=0, le=100)
    valor_referencia: float | None = Field(default=None, ge=0, le=100)
    referencia_label: str = Field(default="", max_length=120)


class ComparativoContextoPayload(BaseModel):
    cidade_referencia: str = Field(..., min_length=1, max_length=120)
    escopo_comparacao: str = Field(default="", max_length=160)
    eixos: list[ComparativoEixoItem] = Field(default_factory=list, max_length=12)


class AssistantChatRequest(BaseModel):
    cidade_ibge: str = Field(
        default=MUNICIPIO_IBGE_JOINVILLE,
        min_length=1,
        max_length=20,
        description="Código IBGE do município consultado (padrão Joinville: 4209102).",
    )
    pasta_sigla: str | None = Field(
        default=None,
        max_length=24,
        description="Sigla opcional da Pasta em foco (ex.: SEINFRA, SAMA, SES, SED, SITEC).",
    )
    pergunta: str = Field(
        ...,
        min_length=2,
        max_length=1000,
        description="Pergunta livre do gestor público.",
    )
    prioridades_contexto: list[PrioridadeContextoItem] | None = Field(
        default=None,
        max_length=10,
        description="Top indicadores pré-calculados pelo motor de Score de Prioridade IPA (0–100).",
    )
    okrs_contexto: list[OkrContextoItem] | None = Field(
        default=None,
        max_length=20,
        description="Lista resumida dos OKRs ativos e respectivo vínculo Congress (ou null).",
    )
    comparativo_contexto: ComparativoContextoPayload | None = Field(
        default=None,
        description="Resumo dos eixos comparativos da cidade de referência (preservando null).",
    )
    semaforo_contexto: list[SemaforoContextoItem] | None = Field(
        default=None,
        max_length=30,
        description="Cor e motivos de cada Pasta, como aparecem na tela.",
    )
    cobrancas_contexto: list[str] | None = Field(
        default=None,
        max_length=20,
        description="Cobranças da prefeita ainda não encerradas, uma por texto.",
    )
    proximo_passo: ProximoPassoItem | None = Field(
        default=None,
        description="Próximo passo mostrado na página da Pasta. Com ele, a nota de prioridade não é usada.",
    )
    prioridades_da_tela: PrioridadesDaTelaItem | None = Field(
        default=None,
        description="Lista de prioridades da Visão da Prefeita. Com ela, a nota de prioridade não é usada.",
    )
    historico: list[TrocaConversa] | None = Field(
        default=None,
        max_length=10,
        description="Trocas anteriores da conversa, da mais antiga para a mais nova.",
    )


class CitacaoItem(BaseModel):
    numero: int
    titulo: str
    fonte: str
    paginas: str
    url: str
    situacao: Literal["aguardando_revisao", "revisada"]


class AssistantChatResponse(BaseModel):
    resposta: str
    modo: Literal["LLM", "FALLBACK_DETERMINISTICO"]
    fontes_usadas: list[str]
    citacoes: list[CitacaoItem] = Field(
        default_factory=list,
        description="Fichas da biblioteca citadas na resposta; `numero` corresponde ao [n] do texto.",
    )
    diretriz: str | None = Field(
        default=None,
        description="Versão da diretriz de Arrecadação enviada à IA nesta resposta. Nulo quando não se aplica.",
    )


def _identificar_visitante(request: Request) -> str:
    """IP para o limite de uso. X-Forwarded-For é falsificável; o limite total cobre esse caso."""
    encaminhado = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return encaminhado or (request.client.host if request.client else "desconhecido")


def verificar_codigo_assistente(
    x_assistente_codigo: str | None = Header(default=None, alias="X-Assistente-Codigo"),
) -> None:
    """Exige o código do consultor; sem código configurado, só o SQLite local responde."""
    if not codigos_exigidos():
        return
    esperado = codigo_configurado("ASSISTENTE_CODIGO")
    if not esperado:
        if banco_local():
            return
        raise HTTPException(
            status_code=503,
            detail=(
                "Consultor desativado: defina ASSISTENTE_CODIGO no servidor, "
                f"com pelo menos {TAMANHO_MINIMO_CODIGO} caracteres."
            ),
        )
    if not codigo_confere(x_assistente_codigo, esperado):
        raise HTTPException(status_code=401, detail="Código do consultor inválido ou ausente.")


@app.post(
    "/api/v1/assistant/chat",
    response_model=AssistantChatResponse,
    tags=["Assistente"],
    dependencies=[Depends(verificar_codigo_assistente)],
)
def conversar_assistente(
    payload: AssistantChatRequest, request: Request, db: Session = Depends(get_db)
) -> dict[str, Any]:
    """Responde perguntas livres contextualizadas por cidade/Pasta com LLM ou fallback determinístico."""
    try:
        prioridades = (
            [item.model_dump() for item in payload.prioridades_contexto]
            if payload.prioridades_contexto
            else None
        )
        okrs = (
            [item.model_dump() for item in payload.okrs_contexto]
            if payload.okrs_contexto
            else None
        )
        comparativo = (
            payload.comparativo_contexto.model_dump()
            if payload.comparativo_contexto
            else None
        )
        return responder_pergunta_assistente(
            cidade_ibge=payload.cidade_ibge,
            pasta_sigla=payload.pasta_sigla,
            pergunta=payload.pergunta,
            prioridades_contexto=prioridades,
            okrs_contexto=okrs,
            comparativo_contexto=comparativo,
            semaforo_contexto=[item.model_dump() for item in payload.semaforo_contexto or []],
            cobrancas_contexto=payload.cobrancas_contexto,
            proximo_passo=payload.proximo_passo.model_dump() if payload.proximo_passo else None,
            prioridades_da_tela=payload.prioridades_da_tela.model_dump() if payload.prioridades_da_tela else None,
            historico=[item.model_dump() for item in payload.historico or []],
            investigacoes=(
                casos_para_ia(db, payload.cidade_ibge)
                if (payload.pasta_sigla or "SEFAZ").upper() == "SEFAZ"
                and trata_de_arrecadacao(payload.pergunta, (payload.pasta_sigla or "").upper())
                else None
            ),
            governanca_ti=(
                governanca_ti_para_ia(payload.cidade_ibge)
                if (payload.pasta_sigla or "").upper() in ("SITEC", "SAP", "SECOM")
                else None
            ),
            permitir_llm=lambda: limite_assistente.permitir(_identificar_visitante(request)),
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


class ColegiadoRequest(BaseModel):
    cidade_ibge: str = Field(default=MUNICIPIO_IBGE_JOINVILLE, min_length=1, max_length=20)
    pergunta: str = Field(..., min_length=2, max_length=1000)
    prioridades_da_tela: PrioridadesDaTelaItem | None = None
    semaforo_contexto: list[SemaforoContextoItem] = Field(default_factory=list, max_length=30)
    okrs_contexto: list[OkrContextoItem] = Field(default_factory=list, max_length=20)
    cobrancas_contexto: list[str] = Field(default_factory=list, max_length=20)
    historico: list[TrocaConversa] = Field(default_factory=list, max_length=10)


class ColegiadoPasta(BaseModel):
    sigla: str
    nome: str
    texto: str
    sugestao: bool = Field(description="Verdadeiro quando a frase é conclusão da IA, sem fonte citada.")


class ColegiadoFalta(BaseModel):
    texto: str
    pasta: str | None


class ColegiadoFonte(BaseModel):
    numero: int
    tipo: str
    titulo: str
    origem: str
    pasta: str | None
    url: str | None
    caso: str | None
    aguarda_revisao: bool


class ColegiadoResponse(BaseModel):
    modo: Literal["LLM", "SEM_IA"]
    resposta: str
    pastas: list[ColegiadoPasta]
    falta: list[ColegiadoFalta]
    fontes: list[ColegiadoFonte]
    diretriz: str | None


@app.post(
    "/api/v1/assistant/colegiado",
    response_model=ColegiadoResponse,
    tags=["Assistente"],
    dependencies=[Depends(verificar_codigo_assistente)],
)
def conversar_colegiado(
    payload: ColegiadoRequest, request: Request, db: Session = Depends(get_db)
) -> dict[str, Any]:
    """Responde sobre todas as Pastas e a Arrecadação juntas, com a fonte de cada afirmação."""
    try:
        return responder_colegiado(
            payload.pergunta,
            cidade_ibge=payload.cidade_ibge,
            investigacoes=casos_para_ia(db, payload.cidade_ibge),
            semaforo=[item.model_dump() for item in payload.semaforo_contexto],
            metas=[item.model_dump() for item in payload.okrs_contexto],
            cobrancas=payload.cobrancas_contexto,
            prioridades=payload.prioridades_da_tela.model_dump() if payload.prioridades_da_tela else None,
            historico=[item.model_dump() for item in payload.historico],
            permitir_llm=lambda: limite_assistente.permitir(_identificar_visitante(request)),
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc




