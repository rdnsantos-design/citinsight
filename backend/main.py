"""API FastAPI do CitInsight — Hub de Indicadores Municipais (Joinville)."""

from __future__ import annotations

import logging
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

import pandas as pd
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from .database import SessionLocal, get_db, init_db
from .models import ExecucaoEtl, MedicaoIndicador, Municipio
from .services.etl.anatel_redesim import (
    SILVER_TORRE2_PATH,
    executar_coleta_anatel_redesim,
)
from .services.etl.ibge_siconfi import (
    MUNICIPIOS_BENCHMARK,
    SILVER_ONDA1_PATH,
    executar_coleta_ibge_siconfi,
)
from .services.etl.datasus_tcesc import (
    SILVER_DATASUS_TCESC_PATH,
    executar_coleta_datasus_tcesc,
)
from .services.etl.snis_inep import (
    SILVER_SNIS_INEP_PATH,
    executar_coleta_snis_inep,
)

logger = logging.getLogger(__name__)


# --- Schemas Pydantic ---


class MunicipioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    codigo_ibge: str
    nome: str
    uf: str
    is_principal: bool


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
    ano_referencia_siconfi: int = Field(default=2023, ge=2018, le=2030)
    ano_referencia_snis_inep: int = Field(default=2023, ge=2018, le=2030)
    ano_referencia_datasus_tcesc: int = Field(default=2024, ge=2018, le=2030)
    ano_referencia_torre2: int = Field(default=2024, ge=2018, le=2030)


class ExecucaoEtlOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_id: str
    fontes: str
    status: str
    mensagem: str | None
    iniciado_em: datetime
    finalizado_em: datetime | None


# --- Seed e Persistência ---


def seed_municipios(db: Session) -> None:
    """Insere os 5 municípios padrão de benchmarking caso ainda não existam."""
    for item in MUNICIPIOS_BENCHMARK:
        existente = db.get(Municipio, item["codigo_ibge"])
        if existente is None:
            db.add(Municipio(**item))
    db.commit()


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


def _persistir_silver_onda1(db: Session) -> int:
    """Lê o CSV silver Onda 1 e persiste indicadores no banco relacional."""
    if not SILVER_ONDA1_PATH.exists():
        return 0

    df = pd.read_csv(SILVER_ONDA1_PATH, dtype={"codigo_ibge": str})
    colunas_metricas = [
        ("populacao_estimada", "POPULACAO_ESTIMADA"),
        ("receita_per_capita", "RECEITA_ORCAMENTARIA_PER_CAPITA"),
        ("despesa_per_capita", "DESPESA_EMPENHADA_PER_CAPITA"),
        ("investimento_per_capita", "INVESTIMENTO_PER_CAPITA"),
        ("despesa_ti_per_capita", "DESPESA_TI_SUBFUNCAO_126_PER_CAPITA"),
        ("pct_despesa_subfuncao_126_ti", "PCT_DESPESA_TI_SUBFUNCAO_126"),
    ]

    gravados = 0
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        ano = int(row["ano_referencia"])
        fonte = str(row.get("fonte", "IBGE + Siconfi"))
        for col_csv, indicador_cod in colunas_metricas:
            val = pd.to_numeric(row.get(col_csv), errors="coerce")
            if pd.notna(val):
                _upsert_medicao(db, cod, indicador_cod, ano, float(val), fonte)
                gravados += 1

    db.commit()
    return gravados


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
            res_onda1 = executar_coleta_ibge_siconfi(ano_referencia=ano_siconfi)
            qtd = _persistir_silver_onda1(db)
            total_medicoes += qtd
            detalhes.append(f"IBGE/Siconfi ({res_onda1['registros']} municípios, {qtd} medições)")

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
        db.close()


# --- Aplicação FastAPI ---


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Inicializa schema do banco e garante o seed dos municípios no startup."""
    init_db()
    db = SessionLocal()
    try:
        seed_municipios(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="CitInsight — Hub de Indicadores Municipais (Joinville)",
    description=(
        "API de gestão estratégica, benchmarking nacional/global e OKRs para a "
        "Prefeitura de Joinville (Torre 1: Serviços Urbanos; Torre 2: Tecnologia/Conectividade)."
    ),
    version="0.1.0",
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


@app.get("/", tags=["Health"])
def health_check() -> dict[str, str]:
    """Verifica disponibilidade da API CitInsight."""
    return {
        "status": "ok",
        "servico": "CitInsight API — Hub de Indicadores Municipais (Joinville)",
        "versao": "0.1.0",
    }


@app.get("/api/v1/municipios", response_model=list[MunicipioOut], tags=["Municípios"])
def listar_municipios(db: Session = Depends(get_db)) -> list[Municipio]:
    """Retorna os municípios monitorados (Joinville e pares de benchmarking)."""
    return (
        db.query(Municipio)
        .order_by(Municipio.is_principal.desc(), Municipio.nome.asc())
        .all()
    )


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
    """Lista medições de indicadores com filtros opcionais."""
    query = db.query(MedicaoIndicador)
    if codigo_ibge:
        query = query.filter(MedicaoIndicador.codigo_ibge == codigo_ibge)
    if indicador_codigo:
        query = query.filter(MedicaoIndicador.indicador_codigo == indicador_codigo)
    if ano_referencia is not None:
        query = query.filter(MedicaoIndicador.ano_referencia == ano_referencia)

    return (
        query.order_by(
            MedicaoIndicador.ano_referencia.desc(),
            MedicaoIndicador.codigo_ibge.asc(),
            MedicaoIndicador.indicador_codigo.asc(),
        ).all()
    )


@app.post(
    "/api/v1/etl/executar",
    response_model=ExecucaoEtlOut,
    status_code=202,
    tags=["ETL"],
)
def executar_etl(
    background_tasks: BackgroundTasks,
    payload: ExecutarEtlRequest | None = None,
    db: Session = Depends(get_db),
) -> ExecucaoEtl:
    """Agenda execução assíncrona dos coletores ETL e persistência dos CSVs no banco."""
    req = payload or ExecutarEtlRequest()
    job_id = uuid.uuid4().hex
    execucao = ExecucaoEtl(
        job_id=job_id,
        fontes=",".join(req.fontes),
        status="enfileirado",
        mensagem="Execução ETL agendada em segundo plano.",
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
