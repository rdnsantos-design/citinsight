"""Motor reutilizável de ingestão em lote (upsert em blocos direto no banco/Neon) + CLI.

Projetado para operar sem gravar arquivos intermediários em `dados_brutos/` (evitando
disco efêmero no Render) e para ingerir bases nacionais em lote (ex.: Inep/IDEB, e
futuramente SNIS, DataSUS e Anatel) com commits em blocos controlados (padrão: 200).

Uso via linha de comando (local ou GitHub Actions):
    python -m backend.services.etl.ingestao_lote \\
        --fonte inep_ideb \\
        --arquivo /caminho/ideb_municipios.csv \\
        --codigos-ibge faixa_500k_1m
"""

from __future__ import annotations

import argparse
import json
import logging
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable, Sequence

from .anatel_parser import CHUNK_SIZE_PADRAO, parse_anatel_arquivo
from .datasus_parser import parse_datasus_arquivo
from .ibge_localidades import sincronizar_localidades_ibge
from .inep_ideb_parser import EtapaIdeb, parse_inep_ideb_arquivo
from .snis_parser import parse_snis_arquivo

logger = logging.getLogger(__name__)

TAMANHO_LOTE_PADRAO = 200
FONTES_LOTE_SUPORTADAS = (
    "inep_ideb",
    "snis_esgoto",
    "datasus_ab",
    "anatel_scm",
    "anatel_smp",
    "ibge_localidades",
)


def _normalizar_codigo_ibge(codigo: Any) -> str | None:
    limpo = str(codigo or "").strip()
    if len(limpo) == 7 and limpo.isdigit():
        return limpo
    return None


def resolver_filtro_codigos_ibge(codigos_arg: str | None) -> list[str] | None:
    """Interpreta `--codigos-ibge` da CLI.

    - `None` ou vazio: sem filtro (processa todos os códigos IBGE encontrados no arquivo).
    - `faixa_500k_1m`: filtra exatamente para os 32 municípios brasileiros de 500k–1M hab.
    - Lista separada por vírgula (ex.: `4209102,4205407`): valida códigos de 7 dígitos.
    """
    if codigos_arg is None or not codigos_arg.strip():
        return None

    bruto = codigos_arg.strip()
    if bruto.lower() == "faixa_500k_1m":
        from ..benchmark import MUNICIPIOS_PUBLICOS_SEED

        return [
            m["codigo_ibge"]
            for m in MUNICIPIOS_PUBLICOS_SEED
            if 500_000 <= int(m["populacao_2024"]) <= 1_000_000
        ]

    codigos: list[str] = []
    for item in bruto.split(","):
        cod = _normalizar_codigo_ibge(item)
        if not cod:
            raise ValueError(
                f"Código IBGE inválido em --codigos-ibge: '{item.strip()}'. Use 7 dígitos numéricos."
            )
        if cod not in codigos:
            codigos.append(cod)
    return codigos


def _preparar_registros_unicos(
    registros: Iterable[dict[str, Any]],
) -> tuple[list[dict[str, Any]], int]:
    """Valida, descarta valores nulos e deduplica por `(codigo_ibge, indicador_codigo, ano_referencia)`."""
    por_chave: dict[tuple[str, str, int], dict[str, Any]] = {}
    ignorados_nulos = 0

    for item in registros:
        cod = _normalizar_codigo_ibge(item.get("codigo_ibge"))
        ind = str(item.get("indicador_codigo") or "").strip()
        ano_raw = item.get("ano_referencia")
        val_raw = item.get("valor")

        if not cod or not ind or ano_raw is None or val_raw is None:
            ignorados_nulos += 1
            continue

        try:
            ano = int(ano_raw)
            valor = float(val_raw)
        except (TypeError, ValueError):
            ignorados_nulos += 1
            continue

        if valor != valor:  # NaN
            ignorados_nulos += 1
            continue

        por_chave[(cod, ind, ano)] = {
            "codigo_ibge": cod,
            "municipio": str(item.get("municipio") or f"Município {cod}")[:120],
            "uf": str(item.get("uf") or "")[:2].upper(),
            "indicador_codigo": ind[:80],
            "ano_referencia": ano,
            "valor": valor,
            "fonte": str(item.get("fonte") or "Dados Abertos Públicos")[:160],
            "status_workflow": str(item.get("status_workflow") or "validado")[:40],
        }

    return list(por_chave.values()), ignorados_nulos


def _dividir_em_lotes(
    itens: list[dict[str, Any]],
    tamanho_lote: int,
) -> list[list[dict[str, Any]]]:
    passo = max(1, int(tamanho_lote))
    return [itens[i : i + passo] for i in range(0, len(itens), passo)]


def upsert_medicoes_em_lote(
    db: Any,
    registros: Iterable[dict[str, Any]],
    *,
    tamanho_lote: int = TAMANHO_LOTE_PADRAO,
    garantir_municipios: bool = True,
) -> dict[str, Any]:
    """Executa upsert idempotente em blocos via SQLAlchemy/ORM diretamente no banco.

    - Usa `tamanho_lote` (padrão 200) com 1 consulta de existência + 1 commit por bloco.
    - Nunca grava arquivos em `dados_brutos/`.
    - Garante unicidade na chave `(codigo_ibge, indicador_codigo, ano_referencia)`.
    """
    from ...models import MedicaoIndicador, Municipio

    validos, ignorados_nulos = _preparar_registros_unicos(registros)
    lotes = _dividir_em_lotes(validos, tamanho_lote)

    inseridos = 0
    atualizados = 0
    municipios_criados = 0

    for lote in lotes:
        agora = datetime.now(timezone.utc)
        codigos_lote = sorted({r["codigo_ibge"] for r in lote})

        if garantir_municipios and codigos_lote:
            existentes_mun = {
                row[0]
                for row in db.query(Municipio.codigo_ibge)
                .filter(Municipio.codigo_ibge.in_(codigos_lote))
                .all()
            }
            novos_mun: list[Municipio] = []
            criados_no_lote: set[str] = set()
            for r in lote:
                cod = r["codigo_ibge"]
                if cod not in existentes_mun and cod not in criados_no_lote:
                    novos_mun.append(
                        Municipio(
                            codigo_ibge=cod,
                            nome=r["municipio"],
                            uf=r["uf"],
                            is_principal=False,
                        )
                    )
                    criados_no_lote.add(cod)
            if novos_mun:
                db.add_all(novos_mun)
                db.flush()
                municipios_criados += len(novos_mun)

        indicadores_lote = sorted({r["indicador_codigo"] for r in lote})
        anos_lote = sorted({r["ano_referencia"] for r in lote})

        existentes_rows = (
            db.query(MedicaoIndicador)
            .filter(
                MedicaoIndicador.codigo_ibge.in_(codigos_lote),
                MedicaoIndicador.indicador_codigo.in_(indicadores_lote),
                MedicaoIndicador.ano_referencia.in_(anos_lote),
            )
            .all()
        )
        mapa_existentes = {
            (row.codigo_ibge, row.indicador_codigo, row.ano_referencia): row
            for row in existentes_rows
        }

        novas_medicoes: list[MedicaoIndicador] = []
        for r in lote:
            chave = (r["codigo_ibge"], r["indicador_codigo"], r["ano_referencia"])
            existente = mapa_existentes.get(chave)
            if existente is not None:
                existente.valor = r["valor"]
                existente.fonte = r["fonte"]
                existente.status_workflow = r["status_workflow"]
                existente.atualizado_em = agora
                atualizados += 1
            else:
                novas_medicoes.append(
                    MedicaoIndicador(
                        codigo_ibge=r["codigo_ibge"],
                        indicador_codigo=r["indicador_codigo"],
                        ano_referencia=r["ano_referencia"],
                        valor=r["valor"],
                        fonte=r["fonte"],
                        status_workflow=r["status_workflow"],
                        atualizado_em=agora,
                    )
                )
                inseridos += 1

        if novas_medicoes:
            db.add_all(novas_medicoes)
        db.commit()

    return {
        "lotes_processados": len(lotes),
        "tamanho_lote": max(1, int(tamanho_lote)),
        "total_validos": len(validos),
        "ignorados_nulos": ignorados_nulos,
        "inseridos": inseridos,
        "atualizados": atualizados,
        "municipios_criados": municipios_criados,
    }


def upsert_medicoes_em_lote_sqlite(
    conn: sqlite3.Connection,
    registros: Iterable[dict[str, Any]],
    *,
    tamanho_lote: int = TAMANHO_LOTE_PADRAO,
    garantir_municipios: bool = True,
) -> dict[str, Any]:
    """Versão stdlib `sqlite3` parametrizada do upsert em blocos (para testes sem SQLAlchemy)."""
    validos, ignorados_nulos = _preparar_registros_unicos(registros)
    lotes = _dividir_em_lotes(validos, tamanho_lote)

    inseridos = 0
    atualizados = 0
    municipios_criados = 0
    cur = conn.cursor()

    for lote in lotes:
        agora_iso = datetime.now(timezone.utc).isoformat()
        if garantir_municipios:
            vistos_mun: set[str] = set()
            for r in lote:
                cod = r["codigo_ibge"]
                if cod in vistos_mun:
                    continue
                vistos_mun.add(cod)
                cur.execute("SELECT 1 FROM municipios WHERE codigo_ibge = ?", (cod,))
                if cur.fetchone() is None:
                    cur.execute(
                        "INSERT INTO municipios (codigo_ibge, nome, uf, is_principal) VALUES (?, ?, ?, ?)",
                        (cod, r["municipio"], r["uf"], 0),
                    )
                    municipios_criados += 1

        for r in lote:
            cur.execute(
                """
                SELECT id FROM medicoes_indicadores
                WHERE codigo_ibge = ? AND indicador_codigo = ? AND ano_referencia = ?
                """,
                (r["codigo_ibge"], r["indicador_codigo"], r["ano_referencia"]),
            )
            row = cur.fetchone()
            if row is not None:
                cur.execute(
                    """
                    UPDATE medicoes_indicadores
                    SET valor = ?, fonte = ?, status_workflow = ?, atualizado_em = ?
                    WHERE id = ?
                    """,
                    (r["valor"], r["fonte"], r["status_workflow"], agora_iso, row[0]),
                )
                atualizados += 1
            else:
                cur.execute(
                    """
                    INSERT INTO medicoes_indicadores (
                        codigo_ibge, indicador_codigo, ano_referencia,
                        valor, fonte, status_workflow, atualizado_em
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["codigo_ibge"],
                        r["indicador_codigo"],
                        r["ano_referencia"],
                        r["valor"],
                        r["fonte"],
                        r["status_workflow"],
                        agora_iso,
                    ),
                )
                inseridos += 1

        conn.commit()

    return {
        "lotes_processados": len(lotes),
        "tamanho_lote": max(1, int(tamanho_lote)),
        "total_validos": len(validos),
        "ignorados_nulos": ignorados_nulos,
        "inseridos": inseridos,
        "atualizados": atualizados,
        "municipios_criados": municipios_criados,
    }


def _carregar_populacoes_do_banco(db: Any | None) -> dict[str, int]:
    """Lê populações IBGE oficiais já persistidas no banco (ano-base mais recente por cidade)."""
    if db is None:
        return {}
    try:
        from ...models import PopulacaoIbge

        linhas = db.query(PopulacaoIbge).order_by(PopulacaoIbge.ano_base.asc()).all()
        return {
            row.codigo_ibge: int(row.populacao)
            for row in linhas
            if row.populacao is not None and int(row.populacao) > 0
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("Não foi possível carregar populações IBGE do banco: %s", exc)
        return {}


def executar_ingestao_lote(
    *,
    fonte: str,
    arquivo: str | Path | None = None,
    arquivo_finais: str | Path | None = None,
    etapa: EtapaIdeb = "auto",
    codigos_ibge: Sequence[str] | None = None,
    uf_filtro: str | None = None,
    ano_referencia: int | None = None,
    populacoes_por_ibge: dict[str, int] | None = None,
    chunk_size: int = CHUNK_SIZE_PADRAO,
    tamanho_lote: int = TAMANHO_LOTE_PADRAO,
    dry_run: bool = False,
    db: Any | None = None,
) -> dict[str, Any]:
    """Orquestra leitura da fonte (arquivo em lote ou API IBGE Localidades) e upsert em blocos."""
    fonte_norm = fonte.strip().lower()
    if fonte_norm not in FONTES_LOTE_SUPORTADAS:
        raise ValueError(
            f"Fonte '{fonte}' não suportada na ingestão em lote. Opções: {', '.join(FONTES_LOTE_SUPORTADAS)}."
        )

    if fonte_norm == "ibge_localidades":
        return sincronizar_localidades_ibge(
            db=db,
            arquivo_json=arquivo,
            codigos_ibge=codigos_ibge,
            uf_filtro=uf_filtro,
            tamanho_lote=tamanho_lote,
            dry_run=dry_run,
        )

    if arquivo is None or not str(arquivo).strip():
        raise ValueError(f"O argumento --arquivo é obrigatório para a fonte '{fonte_norm}'.")

    sessao_propria = False
    sessao = db
    if sessao is None and (not dry_run or (fonte_norm in ("anatel_scm", "anatel_smp") and populacoes_por_ibge is None)):
        from ...database import SessionLocal, init_db

        init_db()
        sessao = SessionLocal()
        sessao_propria = True

    try:
        if fonte_norm == "inep_ideb":
            parsed = parse_inep_ideb_arquivo(
                arquivo,
                caminho_arquivo_finais=arquivo_finais,
                etapa=etapa,
                codigos_ibge=codigos_ibge,
            )
        elif fonte_norm == "snis_esgoto":
            parsed = parse_snis_arquivo(
                arquivo,
                codigos_ibge=codigos_ibge,
                ano_referencia_padrao=ano_referencia,
            )
        elif fonte_norm == "datasus_ab":
            parsed = parse_datasus_arquivo(
                arquivo,
                codigos_ibge=codigos_ibge,
                ano_referencia_padrao=ano_referencia,
            )
        elif fonte_norm in ("anatel_scm", "anatel_smp"):
            pops = (
                populacoes_por_ibge
                if populacoes_por_ibge is not None
                else _carregar_populacoes_do_banco(sessao)
            )
            parsed = parse_anatel_arquivo(
                arquivo,
                servico="scm" if fonte_norm == "anatel_scm" else "smp",
                populacoes_por_ibge=pops,
                codigos_ibge=codigos_ibge,
                ano_referencia_padrao=ano_referencia,
                chunk_size=chunk_size,
            )
        else:  # pragma: no cover
            raise ValueError(f"Fonte não suportada: {fonte_norm}")

        medicoes = parsed["medicoes"]

        if dry_run:
            return {
                "fonte": fonte_norm,
                "dry_run": True,
                "resumo_parse": parsed["resumo"],
                "persistencia": None,
            }

        resultado_db = upsert_medicoes_em_lote(
            sessao,
            medicoes,
            tamanho_lote=tamanho_lote,
        )
    finally:
        if sessao_propria and sessao is not None:
            sessao.close()

    return {
        "fonte": fonte_norm,
        "dry_run": False,
        "resumo_parse": parsed["resumo"],
        "persistencia": resultado_db,
    }


def construir_parser_cli() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m backend.services.etl.ingestao_lote",
        description="Motor de ingestão em lote (upsert em blocos direto no banco) do CitInsight.",
    )
    parser.add_argument(
        "--fonte",
        required=True,
        choices=FONTES_LOTE_SUPORTADAS,
        help="Fonte oficial a ingerir (inep_ideb, snis_esgoto, datasus_ab, anatel_scm, anatel_smp, ibge_localidades).",
    )
    parser.add_argument(
        "--arquivo",
        default=None,
        help="Caminho do arquivo CSV/TSV oficial (obrigatório para fontes em arquivo; opcional JSON para ibge_localidades).",
    )
    parser.add_argument(
        "--arquivo-finais",
        default=None,
        help="Caminho opcional de segundo CSV/TSV (ex.: Anos Finais do Inep quando exportados separados).",
    )
    parser.add_argument(
        "--etapa",
        default="auto",
        choices=("auto", "anos_iniciais", "anos_finais"),
        help="Etapa do IDEB quando o arquivo oficial traz uma única etapa sem coluna explícita.",
    )
    parser.add_argument(
        "--ano-referencia",
        type=int,
        default=None,
        help="Ano de referência opcional para arquivos SNIS/DataSUS/Anatel sem coluna de ano/competência.",
    )
    parser.add_argument(
        "--uf",
        default=None,
        help="Filtro opcional de UF (ex.: SC, MG) para sincronização de ibge_localidades.",
    )
    parser.add_argument(
        "--codigos-ibge",
        default=None,
        help="Opcional: lista separada por vírgula (ex.: 4209102,4205407) ou 'faixa_500k_1m'. Quando omitido, processa todos os municípios.",
    )
    parser.add_argument(
        "--chunk-size",
        type=int,
        default=CHUNK_SIZE_PADRAO,
        help=f"Linhas por chunk no modo streaming Anatel (padrão: {CHUNK_SIZE_PADRAO}).",
    )
    parser.add_argument(
        "--tamanho-lote",
        type=int,
        default=TAMANHO_LOTE_PADRAO,
        help=f"Quantidade de registros por bloco de commit (padrão: {TAMANHO_LOTE_PADRAO}).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Apenas valida e contabiliza os registros sem gravar no banco.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO)
    parser = construir_parser_cli()
    args = parser.parse_args(argv)
    codigos = resolver_filtro_codigos_ibge(args.codigos_ibge)
    resultado = executar_ingestao_lote(
        fonte=args.fonte,
        arquivo=args.arquivo,
        arquivo_finais=args.arquivo_finais,
        etapa=args.etapa,
        codigos_ibge=codigos,
        uf_filtro=args.uf,
        ano_referencia=args.ano_referencia,
        chunk_size=args.chunk_size,
        tamanho_lote=args.tamanho_lote,
        dry_run=args.dry_run,
    )
    print(json.dumps(resultado, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
