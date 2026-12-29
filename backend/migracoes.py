"""Ajustes em tabelas que já existem, porque `create_all` só cria as que faltam.

Roda ao iniciar o servidor, depois do `create_all`, e não faz nada quando o banco já está em dia.
Tudo acontece em uma transação: ou o banco muda por inteiro, ou fica como estava.
"""

from __future__ import annotations

from sqlalchemy import Table, inspect, text
from sqlalchemy.engine import Connection, Engine

from .models import (
    Cobranca,
    CobrancaIA,
    Implantacao,
    IndicadorOperacionalPasta,
    Okr,
    ResumoPrefeita,
)

COLUNA = "cidade_ibge"
TABELAS_COM_CIDADE: tuple[Table, ...] = tuple(
    modelo.__table__
    for modelo in (
        Okr,
        IndicadorOperacionalPasta,
        Cobranca,
        CobrancaIA,
        Implantacao,
        ResumoPrefeita,
    )
)


def _refazer_no_sqlite(conexao: Connection, tabela: Table) -> None:
    """O SQLite não troca a chave primária: cria a tabela nova, copia as linhas e apaga a antiga."""
    antiga = f"{tabela.name}_antiga"
    conexao.execute(text(f"ALTER TABLE {tabela.name} RENAME TO {antiga}"))
    tabela.create(conexao)
    colunas = ", ".join(c.name for c in tabela.columns if c.name != COLUNA)
    conexao.execute(text(f"INSERT INTO {tabela.name} ({colunas}) SELECT {colunas} FROM {antiga}"))
    conexao.execute(text(f"DROP TABLE {antiga}"))


def _registrar_cidade(conexao: Connection, tabela: Table) -> None:
    """Cria a coluna, com Joinville no que já estava gravado, e a inclui na chave se for o caso."""
    nome = tabela.name
    muda_chave = COLUNA in tabela.primary_key.columns
    if muda_chave and conexao.dialect.name == "sqlite":
        _refazer_no_sqlite(conexao, tabela)
        return
    padrao = tabela.columns[COLUNA].server_default.arg
    conexao.execute(
        text(f"ALTER TABLE {nome} ADD COLUMN {COLUNA} VARCHAR(7) NOT NULL DEFAULT '{padrao}'")
    )
    if muda_chave:
        atual = inspect(conexao).get_pk_constraint(nome)["name"]
        chave = ", ".join(tabela.primary_key.columns.keys())
        conexao.execute(
            text(f'ALTER TABLE {nome} DROP CONSTRAINT "{atual}", ADD PRIMARY KEY ({chave})')
        )


def aplicar_migracoes(engine: Engine) -> list[str]:
    """Devolve o nome das tabelas ajustadas."""
    with engine.begin() as conexao:
        nomes = [tabela.name for tabela in TABELAS_COM_CIDADE]
        if conexao.dialect.name == "postgresql":
            # Uma tabela presa por outra conexão faz a publicação falhar, e a versão anterior segue no ar.
            conexao.execute(text("SET LOCAL lock_timeout = '15s'"))
            # Dois servidores iniciando juntos: o segundo espera e já encontra o banco em dia.
            conexao.execute(text("SELECT pg_advisory_xact_lock(4209102)"))
            colunas = inspect(conexao).get_multi_columns(filter_names=nomes)
            existentes = {nome: itens for (_, nome), itens in colunas.items()}
        else:
            inspetor = inspect(conexao)
            existentes = {nome: inspetor.get_columns(nome) for nome in nomes}
        pendentes = [
            tabela
            for tabela in TABELAS_COM_CIDADE
            if COLUNA not in {coluna["name"] for coluna in existentes[tabela.name]}
        ]
        for tabela in pendentes:
            _registrar_cidade(conexao, tabela)
    return [tabela.name for tabela in pendentes]
