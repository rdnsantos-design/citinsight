"""Modelos ORM SQLAlchemy do CitInsight — Hub de Indicadores Municipais."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utc_now() -> datetime:
    """Retorna timestamp atual em UTC."""
    return datetime.now(timezone.utc)


class Municipio(Base):
    """Cadastro de municípios públicos monitorados e cidades de benchmarking."""

    __tablename__ = "municipios"

    codigo_ibge: Mapped[str] = mapped_column(String(7), primary_key=True, index=True)
    nome: Mapped[str] = mapped_column(String(120), nullable=False)
    uf: Mapped[str] = mapped_column(String(2), nullable=False)
    is_principal: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    medicoes: Mapped[list["MedicaoIndicador"]] = relationship(
        back_populates="municipio",
        cascade="all, delete-orphan",
    )
    populacoes: Mapped[list["PopulacaoIbge"]] = relationship(
        back_populates="municipio",
        cascade="all, delete-orphan",
    )


class PopulacaoIbge(Base):
    """Tabela de população oficial do IBGE (Tabela 6579) com ano-base explícito."""

    __tablename__ = "populacao_ibge"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    codigo_ibge: Mapped[str] = mapped_column(
        String(7),
        ForeignKey("municipios.codigo_ibge", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    ano_base: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    populacao: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    fonte: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
        default="IBGE (Tabela 6579 — Estimativa Populacional)",
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    municipio: Mapped["Municipio"] = relationship(back_populates="populacoes")

    __table_args__ = (
        Index(
            "ix_populacao_ibge_unica",
            "codigo_ibge",
            "ano_base",
            unique=True,
        ),
    )


class MedicaoIndicador(Base):
    """Medições consolidadas de indicadores públicos municipais (Torre 1 e Torre 2)."""

    __tablename__ = "medicoes_indicadores"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    codigo_ibge: Mapped[str] = mapped_column(
        String(7),
        ForeignKey("municipios.codigo_ibge", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    indicador_codigo: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    ano_referencia: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    valor: Mapped[float] = mapped_column(Float, nullable=False)
    fonte: Mapped[str] = mapped_column(String(160), nullable=False)
    status_workflow: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        default="validado",
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    municipio: Mapped["Municipio"] = relationship(back_populates="medicoes")

    __table_args__ = (
        Index(
            "ix_medicao_unica_chave",
            "codigo_ibge",
            "indicador_codigo",
            "ano_referencia",
            unique=True,
        ),
    )


class ExecucaoEtl(Base):
    """Registro de auditoria e acompanhamento de execuções do pipeline ETL."""

    __tablename__ = "execucoes_etl"

    job_id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    fontes: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pendente")
    mensagem: Mapped[str | None] = mapped_column(Text, nullable=True)
    iniciado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    finalizado_em: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
