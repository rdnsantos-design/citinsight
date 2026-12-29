"""Modelos ORM SQLAlchemy do CitInsight — Hub de Indicadores Municipais."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utc_now() -> datetime:
    """Retorna timestamp atual em UTC."""
    return datetime.now(timezone.utc)


def coluna_cidade(**extra: Any) -> Mapped[str]:
    """Prefeitura dona do registro, sempre informada pelo código.

    O padrão no banco mantém a versão anterior do servidor funcionando, se for preciso voltar a ela.
    """
    return mapped_column(String(7), nullable=False, server_default="4209102", **extra)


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


class Secretaria(Base):
    """Cadastro organizacional das secretarias e entidades de Joinville (Direta e Indireta)."""

    __tablename__ = "secretarias"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sigla: Mapped[str] = mapped_column(String(20), nullable=False, unique=True, index=True)
    nome: Mapped[str] = mapped_column(String(160), nullable=False)
    tipo: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    ativa: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    governancas: Mapped[list["IndicadorGovernanca"]] = relationship(
        back_populates="secretaria_responsavel",
    )
    okrs: Mapped[list["Okr"]] = relationship(
        back_populates="secretaria",
    )

    __table_args__ = (
        CheckConstraint("tipo IN ('DIRETA', 'INDIRETA')", name="ck_secretarias_tipo"),
    )


class IndicadorGovernanca(Base):
    """Atribuição de governança por indicador (1 responsável principal + 0..N corresponsáveis)."""

    __tablename__ = "indicador_governanca"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    indicador_codigo: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    municipio_ibge: Mapped[str] = mapped_column(
        String(7),
        nullable=False,
        default="4209102",
        index=True,
    )
    safra_referencia: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="2024",
        index=True,
    )
    secretaria_responsavel_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("secretarias.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    secretarias_corresponsaveis: Mapped[list[str]] = mapped_column(
        JSON,
        nullable=False,
        default=list,
    )
    observacao_metodologica: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    secretaria_responsavel: Mapped["Secretaria"] = relationship(back_populates="governancas")

    __table_args__ = (
        Index(
            "ix_indicador_governanca_chave_unica",
            "indicador_codigo",
            "municipio_ibge",
            "safra_referencia",
            unique=True,
        ),
    )


class Okr(Base):
    """Objetivos estratégicos (OKRs) vinculados às secretarias de Joinville."""

    __tablename__ = "okrs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cidade_ibge: Mapped[str] = coluna_cidade()
    titulo: Mapped[str] = mapped_column(String(200), nullable=False)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    secretaria_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("secretarias.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    ciclo_referencia: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="PLANEJADO",
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    secretaria: Mapped["Secretaria"] = relationship(back_populates="okrs")
    key_results: Mapped[list["OkrKeyResult"]] = relationship(
        back_populates="okr",
        cascade="all, delete-orphan",
    )
    detalhe: Mapped["OkrDetalhe | None"] = relationship(
        back_populates="okr",
        cascade="all, delete-orphan",
        uselist=False,
    )
    historico: Mapped[list["OkrHistorico"]] = relationship(
        back_populates="okr",
        cascade="all, delete-orphan",
        order_by="OkrHistorico.id",
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('PLANEJADO', 'EM_ANDAMENTO', 'CONCLUIDO')",
            name="ck_okrs_status",
        ),
    )


class OkrKeyResult(Base):
    """Resultados-chave (Key Results) de um OKR, com vínculo opcional a indicadores públicos."""

    __tablename__ = "okr_key_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    okr_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("okrs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    titulo: Mapped[str] = mapped_column(String(200), nullable=False)
    indicador_codigo: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
        index=True,
    )
    meta_valor: Mapped[float | None] = mapped_column(Float, nullable=True)
    valor_atual: Mapped[float | None] = mapped_column(Float, nullable=True)
    unidade: Mapped[str | None] = mapped_column(String(32), nullable=True)
    safra_referencia: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    okr: Mapped["Okr"] = relationship(back_populates="key_results")


class OkrDetalhe(Base):
    """Campos da meta usados pelas telas e sem coluna em `okrs`, mais a versão para edição concorrente."""

    __tablename__ = "okr_detalhes"

    okr_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("okrs.id", ondelete="CASCADE"),
        primary_key=True,
    )
    chave: Mapped[str] = mapped_column(String(80), nullable=False, unique=True, index=True)
    versao: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    conteudo: Mapped[dict] = mapped_column(JSON, nullable=False)

    okr: Mapped["Okr"] = relationship(back_populates="detalhe")


class OkrHistorico(Base):
    """Evolução de uma meta: um registro a cada mudança de status ou de medição."""

    __tablename__ = "okr_historico"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    okr_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("okrs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    registrado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    krs: Mapped[list[dict]] = mapped_column(JSON, nullable=False)

    okr: Mapped["Okr"] = relationship(back_populates="historico")


class IndicadorOperacionalPasta(Base):
    """Indicador que a equipe da Pasta escolheu acompanhar para mover um indicador estratégico."""

    __tablename__ = "indicadores_operacionais_pasta"

    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    cidade_ibge: Mapped[str] = coluna_cidade()
    pasta_sigla: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    conteudo: Mapped[dict] = mapped_column(JSON, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class Cobranca(Base):
    """Cobrança da prefeita a uma Pasta. A conversa fica nas mensagens."""

    __tablename__ = "cobrancas"

    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    cidade_ibge: Mapped[str] = coluna_cidade()
    pasta_sigla: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    assunto: Mapped[str] = mapped_column(String(300), nullable=False)
    # Sem chave estrangeira: a cobrança continua legível se a meta for excluída.
    meta_chave: Mapped[str | None] = mapped_column(String(80), nullable=True)
    responder_ate: Mapped[str | None] = mapped_column(String(10), nullable=True)
    criada_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    encerrada_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    mensagens: Mapped[list["CobrancaMensagem"]] = relationship(
        cascade="all, delete-orphan", order_by="CobrancaMensagem.id"
    )


class CobrancaMensagem(Base):
    """Fala da prefeita ou da Pasta em uma cobrança."""

    __tablename__ = "cobranca_mensagens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chave: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    cobranca_chave: Mapped[str] = mapped_column(
        String(80), ForeignKey("cobrancas.chave", ondelete="CASCADE"), nullable=False, index=True
    )
    autor: Mapped[str] = mapped_column(String(10), nullable=False)
    texto: Mapped[str] = mapped_column(Text, nullable=False)
    criada_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class AchadoArrecadacao(Base):
    """O que a equipe descobriu sobre um caso de Arrecadação. Só se acrescenta; nada é alterado."""

    __tablename__ = "arrecadacao_achados"

    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    # Achado de uma cidade nunca serve a outra (CP-02).
    cidade_ibge: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    # O caso vive em `data/investigacoes_arrecadacao.json`.
    caso_id: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    conclusao: Mapped[str] = mapped_column(String(20), nullable=False)
    texto: Mapped[str] = mapped_column(Text, nullable=False)
    fonte: Mapped[str] = mapped_column(String(500), nullable=False)
    conferido_por: Mapped[str | None] = mapped_column(String(200), nullable=True)
    mecanismo: Mapped[str | None] = mapped_column(Text, nullable=True)
    proximo_passo: Mapped[str | None] = mapped_column(Text, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class Implantacao(Base):
    """Prioridades do ano e regras de cobrança que a prefeita valida uma vez por ciclo."""

    __tablename__ = "implantacoes"

    cidade_ibge: Mapped[str] = coluna_cidade(primary_key=True)
    ciclo: Mapped[str] = mapped_column(String(4), primary_key=True)
    versao: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    conteudo: Mapped[dict] = mapped_column(JSON, nullable=False)
    ativada_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CobrancaIA(Base):
    """Acompanhamento automático de uma cobrança: o que a IA enviou, conferiu ou deixou à espera da prefeita."""

    __tablename__ = "cobrancas_ia"

    # A mesma chave de `cobrancas`, que só passa a existir quando a primeira mensagem é enviada.
    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    cidade_ibge: Mapped[str] = coluna_cidade()
    ciclo: Mapped[str] = mapped_column(String(4), nullable=False, index=True)
    prioridade_id: Mapped[str] = mapped_column(String(80), nullable=False)
    conteudo: Mapped[dict] = mapped_column(JSON, nullable=False)


class ResumoPrefeita(Base):
    """Resumo entregue à prefeita em uma data. Não muda depois de gerado."""

    __tablename__ = "resumos_prefeita"

    cidade_ibge: Mapped[str] = coluna_cidade(primary_key=True)
    ciclo: Mapped[str] = mapped_column(String(4), primary_key=True)
    data: Mapped[str] = mapped_column(String(10), primary_key=True)
    conteudo: Mapped[dict] = mapped_column(JSON, nullable=False)


class VinculoOperacionalEstrategico(Base):
    """Vínculo entre indicadores operacionais (ex.: Joinville 360 / FEPESE) e estratégicos do CitInsight."""

    __tablename__ = "vinculo_operacional_estrategico"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    indicador_operacional: Mapped[str] = mapped_column(String(180), nullable=False)
    origem: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
        default="FEPESE / Joinville 360",
    )
    pasta_sigla: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    status_esteira: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    indicador_estrategico_codigo: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
        index=True,
    )
    nivel_impacto: Mapped[str] = mapped_column(String(12), nullable=False, index=True)
    peso_impacto: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    __table_args__ = (
        CheckConstraint(
            "status_esteira IN ('Publicado', 'QA', 'Backlog', 'Bloqueado')",
            name="ck_vinculo_op_est_status_esteira",
        ),
        CheckConstraint(
            "nivel_impacto IN ('ALTO', 'MEDIO', 'BAIXO')",
            name="ck_vinculo_op_est_nivel_impacto",
        ),
        CheckConstraint(
            "peso_impacto IN (1, 2, 3)",
            name="ck_vinculo_op_est_peso_impacto",
        ),
        Index(
            "ix_vinculo_op_est_unico",
            "indicador_operacional",
            "pasta_sigla",
            "indicador_estrategico_codigo",
            unique=True,
        ),
    )


class Indice(Base):
    """Catálogo dos 7 índices oficiais monitorados pelo CitInsight (Globais, Nacionais e Estaduais)."""

    __tablename__ = "indices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    codigo: Mapped[str] = mapped_column(String(24), nullable=False, unique=True, index=True)
    nome: Mapped[str] = mapped_column(String(120), nullable=False)
    nome_completo: Mapped[str] = mapped_column(String(220), nullable=False)
    escopo: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    descricao: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    indicadores: Mapped[list["IndiceIndicador"]] = relationship(
        back_populates="indice",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint(
            "escopo IN ('GLOBAL', 'NACIONAL', 'ESTADUAL')",
            name="ck_indices_escopo",
        ),
    )


class IndiceIndicador(Base):
    """Vínculo entre um índice oficial e cada indicador canônico que o compõe."""

    __tablename__ = "indice_indicador"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    indice_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("indices.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    indicador_codigo: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    indicador_nome: Mapped[str] = mapped_column(String(180), nullable=False)
    torre: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    eixo: Mapped[str] = mapped_column(String(80), nullable=False)
    fonte_oficial: Mapped[str] = mapped_column(String(160), nullable=False)
    peso: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )

    indice: Mapped["Indice"] = relationship(back_populates="indicadores")

    __table_args__ = (
        CheckConstraint(
            "torre IN ('TORRE_1', 'TORRE_2')",
            name="ck_indice_indicador_torre",
        ),
        Index(
            "ix_indice_indicador_unico",
            "indice_id",
            "indicador_codigo",
            unique=True,
        ),
    )




class ArrecadacaoLote(Base):
    """Coleta oficial do módulo de Arrecadação. As consultas usam só o lote `publicado`."""

    __tablename__ = "arrecadacao_lotes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    conjunto: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    fonte: Mapped[str] = mapped_column(String(200), nullable=False)
    url: Mapped[str] = mapped_column(String(300), nullable=False)
    coletado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    metodo_versao: Mapped[str] = mapped_column(String(20), nullable=False)
    situacao: Mapped[str] = mapped_column(String(20), nullable=False, default="carregado")

    __table_args__ = (
        Index("ix_arrecadacao_lote_unico", "conjunto", "sha256", unique=True),
        CheckConstraint(
            "situacao IN ('carregado', 'publicado', 'substituido')",
            name="ck_arrecadacao_lote_situacao",
        ),
    )


class ReceitaTributaria(Base):
    """Receita de um tributo, por cidade e período. Sem conta na fonte, os valores ficam nulos."""

    __tablename__ = "receitas_tributarias"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lote_id: Mapped[int] = mapped_column(ForeignKey("arrecadacao_lotes.id"), nullable=False)
    codigo_ibge: Mapped[str] = mapped_column(
        String(7), ForeignKey("municipios.codigo_ibge", ondelete="CASCADE"), nullable=False
    )
    # Texto para caber o ano (2025) e, no futuro, o mês (2025-12).
    periodo: Mapped[str] = mapped_column(String(7), nullable=False)
    tributo: Mapped[str] = mapped_column(String(30), nullable=False)
    origem: Mapped[str] = mapped_column(String(20), nullable=False, default="total")
    conta_codigo: Mapped[str] = mapped_column(String(20), nullable=False)
    valor_bruto: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    deducao_fundeb: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    outras_deducoes: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    valor_liquido: Mapped[Decimal | None] = mapped_column(Numeric(18, 2), nullable=True)
    situacao_dado: Mapped[str] = mapped_column(String(30), nullable=False)

    __table_args__ = (
        Index(
            "ix_receita_tributaria_unica",
            "lote_id",
            "codigo_ibge",
            "periodo",
            "tributo",
            "origem",
            unique=True,
        ),
        CheckConstraint(
            "situacao_dado IN ('informado', 'nao_informado_na_dca', 'nao_coletado')",
            name="ck_receita_tributaria_situacao",
        ),
    )


class ArrecadacaoPopulacao(Base):
    """População de cada ano para a receita por habitante.

    Fica fora de `populacao_ibge`, porque a carga do Siconfi lê de lá a população mais recente:
    um ano novo mudaria os valores por habitante de 2023.
    """

    __tablename__ = "arrecadacao_populacao"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lote_id: Mapped[int] = mapped_column(ForeignKey("arrecadacao_lotes.id"), nullable=False)
    codigo_ibge: Mapped[str] = mapped_column(
        String(7), ForeignKey("municipios.codigo_ibge", ondelete="CASCADE"), nullable=False
    )
    ano: Mapped[int] = mapped_column(Integer, nullable=False)
    populacao: Mapped[int] = mapped_column(Integer, nullable=False)

    __table_args__ = (
        Index("ix_arrecadacao_populacao_unica", "lote_id", "codigo_ibge", "ano", unique=True),
    )


class IndicePreco(Base):
    """Número-índice mensal de preços, para mostrar valores reais."""

    __tablename__ = "indices_precos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lote_id: Mapped[int] = mapped_column(ForeignKey("arrecadacao_lotes.id"), nullable=False)
    indice: Mapped[str] = mapped_column(String(20), nullable=False)
    periodo: Mapped[str] = mapped_column(String(7), nullable=False)
    numero_indice: Mapped[float] = mapped_column(Float, nullable=False)

    __table_args__ = (
        Index("ix_indice_preco_unico", "lote_id", "indice", "periodo", unique=True),
    )
