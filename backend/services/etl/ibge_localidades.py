"""Sincronizador do Catálogo Nacional de Municípios (API de Localidades do IBGE).

Prepara o CitInsight para suportar qualquer um dos 5.570 municípios brasileiros por
código IBGE oficial de 7 dígitos, oferecendo:
- Coleta da API oficial de Localidades do IBGE (`codigo_ibge`, `nome`, `uf`, `regiao`)
  com retry simples para falhas temporárias.
- Upsert idempotente em blocos direto no banco de dados (sem depender de disco efêmero
  no Render e sem inventar dados populacionais ou financeiros).
- Funções auxiliares de busca por nome (insensível a acentos/maiúsculas) ou código IBGE
  para consultas futuras sob demanda.
"""

from __future__ import annotations

import json
import logging
import re
import sqlite3
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable, Iterable, Sequence

try:
    import requests
except ImportError:  # pragma: no cover - fallback stdlib quando requests não está instalado
    requests = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)

IBGE_LOCALIDADES_MUNICIPIOS_URL = (
    "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome"
)
IBGE_LOCALIDADE_UNITARIA_URL = (
    "https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{codigo_ibge}"
)

CODIGO_IBGE_JOINVILLE = "4209102"
REQUEST_TIMEOUT_SECONDS = 30
TAMANHO_LOTE_MUNICIPIOS_PADRAO = 500
MAX_TENTATIVAS_PADRAO = 3
BACKOFF_BASE_SECONDS = 1.0
HTTP_RETRY_STATUS_CODES = {429, 500, 502, 503, 504}


class _HttpRetryableError(Exception):
    """Erro transitório de comunicação com a API de Localidades do IBGE."""


def _normalizar_texto_busca(texto: str) -> str:
    sem_acentos = "".join(
        ch for ch in unicodedata.normalize("NFKD", str(texto or "")) if not unicodedata.combining(ch)
    )
    return re.sub(r"\s+", " ", sem_acentos).strip().lower()


def _normalizar_codigo_ibge(valor: Any) -> str | None:
    digitos = re.sub(r"\D+", "", str(valor or "").strip())
    if len(digitos) == 7:
        return digitos
    return None


def _http_get_json(url: str, timeout: int = REQUEST_TIMEOUT_SECONDS) -> Any:
    if requests is not None:
        try:
            response = requests.get(url, timeout=timeout)
        except requests.RequestException as exc:
            raise _HttpRetryableError(str(exc)) from exc
        if response.status_code in HTTP_RETRY_STATUS_CODES:
            raise _HttpRetryableError(f"HTTP {response.status_code} em {url}")
        response.raise_for_status()
        return response.json()

    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            status = getattr(resp, "status", 200)
            if status in HTTP_RETRY_STATUS_CODES:
                raise _HttpRetryableError(f"HTTP {status} em {url}")
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in HTTP_RETRY_STATUS_CODES:
            raise _HttpRetryableError(f"HTTP {exc.code} em {url}") from exc
        raise
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise _HttpRetryableError(str(exc)) from exc


def coletar_localidades_ibge_api(
    *,
    codigo_ibge: str | None = None,
    timeout: int = REQUEST_TIMEOUT_SECONDS,
    max_tentativas: int = MAX_TENTATIVAS_PADRAO,
    backoff_base: float = BACKOFF_BASE_SECONDS,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> list[dict[str, Any]]:
    """Consulta a API oficial de Localidades do IBGE (todos os municípios ou 1 código IBGE)."""
    if codigo_ibge is not None:
        cod_limpo = _normalizar_codigo_ibge(codigo_ibge)
        if not cod_limpo:
            raise ValueError(f"Código IBGE inválido: '{codigo_ibge}'. Use 7 dígitos numéricos.")
        url = IBGE_LOCALIDADE_UNITARIA_URL.format(codigo_ibge=cod_limpo)
    else:
        url = IBGE_LOCALIDADES_MUNICIPIOS_URL

    tentativas = max(1, int(max_tentativas))
    ultima_exc: Exception | None = None
    payload: Any = None
    for tentativa in range(1, tentativas + 1):
        try:
            payload = _http_get_json(url, timeout=timeout)
            break
        except _HttpRetryableError as exc:
            ultima_exc = exc
            if tentativa < tentativas:
                espera = backoff_base * (2 ** (tentativa - 1))
                logger.warning(
                    "Falha temporária na API IBGE Localidades (tentativa %d/%d): %s",
                    tentativa,
                    tentativas,
                    exc,
                )
                if espera > 0:
                    sleep_fn(espera)
    else:
        if ultima_exc is not None:
            raise ultima_exc

    if isinstance(payload, dict) and payload.get("id"):
        return [payload]
    if isinstance(payload, list):
        return payload
    return []


def _extrair_uf_e_regiao(item: dict[str, Any]) -> tuple[str, str]:
    """Extrai `(uf, regiao)` suportando tanto `microrregiao` quanto `regiao-imediata` da API IBGE."""
    uf_obj: dict[str, Any] | None = None

    micro = item.get("microrregiao")
    if isinstance(micro, dict):
        meso = micro.get("mesorregiao")
        if isinstance(meso, dict) and isinstance(meso.get("UF"), dict):
            uf_obj = meso["UF"]

    if uf_obj is None:
        reg_imediata = item.get("regiao-imediata")
        if isinstance(reg_imediata, dict):
            reg_inter = reg_imediata.get("regiao-intermediaria")
            if isinstance(reg_inter, dict) and isinstance(reg_inter.get("UF"), dict):
                uf_obj = reg_inter["UF"]

    if uf_obj is None:
        return "", ""

    uf_sigla = str(uf_obj.get("sigla") or "").strip().upper()[:2]
    reg_obj = uf_obj.get("regiao")
    regiao_nome = str(reg_obj.get("nome") or "").strip() if isinstance(reg_obj, dict) else ""
    return uf_sigla, regiao_nome


def parse_localidades_ibge_payload(
    payload: Iterable[dict[str, Any]],
    *,
    codigos_ibge: Iterable[str] | None = None,
    uf_filtro: str | None = None,
) -> list[dict[str, Any]]:
    """Normaliza o JSON oficial da API de Localidades do IBGE.

    Retorna registros ordenados por `(uf, nome)` com:
    `codigo_ibge`, `nome`, `uf`, `regiao`, `is_principal`.
    """
    filtro_codigos: set[str] | None = None
    if codigos_ibge is not None:
        filtro_codigos = {
            cod for raw in codigos_ibge if (cod := _normalizar_codigo_ibge(raw)) is not None
        }
    uf_alvo = uf_filtro.strip().upper()[:2] if uf_filtro and uf_filtro.strip() else None

    por_codigo: dict[str, dict[str, Any]] = {}
    for item in payload:
        if not isinstance(item, dict):
            continue
        cod = _normalizar_codigo_ibge(item.get("id") or item.get("codigo_ibge"))
        nome = str(item.get("nome") or "").strip()
        if not cod or not nome:
            continue
        if filtro_codigos is not None and cod not in filtro_codigos:
            continue

        uf_sigla, regiao_nome = _extrair_uf_e_regiao(item)
        if not uf_sigla and item.get("uf"):
            uf_sigla = str(item["uf"]).strip().upper()[:2]
        if not regiao_nome and item.get("regiao"):
            regiao_nome = str(item["regiao"]).strip()

        if not uf_sigla:
            continue
        if uf_alvo is not None and uf_sigla != uf_alvo:
            continue

        por_codigo[cod] = {
            "codigo_ibge": cod,
            "nome": nome[:120],
            "uf": uf_sigla,
            "regiao": regiao_nome,
            "is_principal": cod == CODIGO_IBGE_JOINVILLE,
        }

    return sorted(
        por_codigo.values(),
        key=lambda m: (m["uf"], _normalizar_texto_busca(m["nome"]), m["codigo_ibge"]),
    )


def _dividir_em_lotes(
    itens: list[dict[str, Any]],
    tamanho_lote: int,
) -> list[list[dict[str, Any]]]:
    passo = max(1, int(tamanho_lote))
    return [itens[i : i + passo] for i in range(0, len(itens), passo)]


def upsert_municipios_em_lote(
    db: Any,
    municipios: Iterable[dict[str, Any]],
    *,
    tamanho_lote: int = TAMANHO_LOTE_MUNICIPIOS_PADRAO,
) -> dict[str, Any]:
    """Executa upsert idempotente em blocos na tabela `municipios` via SQLAlchemy/ORM.

    - Atualiza apenas metadados oficiais (`nome`, `uf`), preservando `is_principal=True`
      quando já marcado no banco e sem tocar em medições ou populações.
    """
    from ...models import Municipio

    lista = list(municipios)
    lotes = _dividir_em_lotes(lista, tamanho_lote)
    inseridos = 0
    atualizados = 0

    for lote in lotes:
        codigos_lote = [m["codigo_ibge"] for m in lote]
        existentes = {
            row.codigo_ibge: row
            for row in db.query(Municipio)
            .filter(Municipio.codigo_ibge.in_(codigos_lote))
            .all()
        }
        novos: list[Municipio] = []
        for m in lote:
            cod = m["codigo_ibge"]
            existente = existentes.get(cod)
            if existente is not None:
                existente.nome = m["nome"]
                existente.uf = m["uf"]
                if m.get("is_principal"):
                    existente.is_principal = True
                atualizados += 1
            else:
                novos.append(
                    Municipio(
                        codigo_ibge=cod,
                        nome=m["nome"],
                        uf=m["uf"],
                        is_principal=bool(m.get("is_principal", False)),
                    )
                )
                inseridos += 1

        if novos:
            db.add_all(novos)
        db.commit()

    return {
        "lotes_processados": len(lotes),
        "tamanho_lote": max(1, int(tamanho_lote)),
        "total_processados": len(lista),
        "inseridos": inseridos,
        "atualizados": atualizados,
    }


def upsert_municipios_em_lote_sqlite(
    conn: sqlite3.Connection,
    municipios: Iterable[dict[str, Any]],
    *,
    tamanho_lote: int = TAMANHO_LOTE_MUNICIPIOS_PADRAO,
) -> dict[str, Any]:
    """Versão stdlib `sqlite3` parametrizada do upsert em blocos de `municipios` (para testes)."""
    lista = list(municipios)
    lotes = _dividir_em_lotes(lista, tamanho_lote)
    inseridos = 0
    atualizados = 0
    cur = conn.cursor()

    for lote in lotes:
        for m in lote:
            cod = m["codigo_ibge"]
            cur.execute("SELECT is_principal FROM municipios WHERE codigo_ibge = ?", (cod,))
            row = cur.fetchone()
            if row is not None:
                principal = 1 if (row[0] or m.get("is_principal")) else 0
                cur.execute(
                    "UPDATE municipios SET nome = ?, uf = ?, is_principal = ? WHERE codigo_ibge = ?",
                    (m["nome"], m["uf"], principal, cod),
                )
                atualizados += 1
            else:
                cur.execute(
                    "INSERT INTO municipios (codigo_ibge, nome, uf, is_principal) VALUES (?, ?, ?, ?)",
                    (cod, m["nome"], m["uf"], 1 if m.get("is_principal") else 0),
                )
                inseridos += 1
        conn.commit()

    return {
        "lotes_processados": len(lotes),
        "tamanho_lote": max(1, int(tamanho_lote)),
        "total_processados": len(lista),
        "inseridos": inseridos,
        "atualizados": atualizados,
    }


def buscar_municipios_localidades(
    catalogo: Iterable[dict[str, Any]],
    termo: str,
    *,
    uf: str | None = None,
    limite: int = 20,
) -> list[dict[str, Any]]:
    """Busca municípios por código IBGE (7 dígitos) ou nome (insensível a acentos/maiúsculas)."""
    termo_limpo = str(termo or "").strip()
    uf_alvo = uf.strip().upper()[:2] if uf and uf.strip() else None
    max_itens = max(1, int(limite))

    if not termo_limpo:
        filtrados = [
            m for m in catalogo if uf_alvo is None or str(m.get("uf") or "").upper() == uf_alvo
        ]
        return filtrados[:max_itens]

    digitos = re.sub(r"\D+", "", termo_limpo)
    termo_norm = _normalizar_texto_busca(termo_limpo)

    resultados: list[tuple[int, str, dict[str, Any]]] = []
    for m in catalogo:
        uf_item = str(m.get("uf") or "").upper()
        if uf_alvo is not None and uf_item != uf_alvo:
            continue

        cod = str(m.get("codigo_ibge") or "")
        nome_norm = _normalizar_texto_busca(str(m.get("nome") or ""))

        if digitos and cod == digitos:
            prioridade = 0
        elif digitos and cod.startswith(digitos):
            prioridade = 1
        elif nome_norm == termo_norm:
            prioridade = 0
        elif nome_norm.startswith(termo_norm):
            prioridade = 2
        elif termo_norm in nome_norm:
            prioridade = 3
        else:
            continue

        resultados.append((prioridade, nome_norm, m))

    resultados.sort(key=lambda item: (item[0], item[1], item[2].get("codigo_ibge", "")))
    return [item[2] for item in resultados[:max_itens]]


def buscar_municipios_no_banco(
    db: Any,
    termo: str,
    *,
    uf: str | None = None,
    limite: int = 20,
) -> list[dict[str, Any]]:
    """Busca municípios já sincronizados no banco por código IBGE ou nome."""
    from ...models import Municipio

    query = db.query(Municipio)
    if uf and uf.strip():
        query = query.filter(Municipio.uf == uf.strip().upper()[:2])

    cod_exato = _normalizar_codigo_ibge(termo)
    if cod_exato:
        row = query.filter(Municipio.codigo_ibge == cod_exato).first()
        if row is None:
            return []
        return [
            {
                "codigo_ibge": row.codigo_ibge,
                "nome": row.nome,
                "uf": row.uf,
                "is_principal": bool(row.is_principal),
            }
        ]

    linhas = [
        {
            "codigo_ibge": r.codigo_ibge,
            "nome": r.nome,
            "uf": r.uf,
            "is_principal": bool(r.is_principal),
        }
        for r in query.all()
    ]
    return buscar_municipios_localidades(linhas, termo, uf=uf, limite=limite)


def sincronizar_localidades_ibge(
    *,
    db: Any | None = None,
    payload: Sequence[dict[str, Any]] | None = None,
    arquivo_json: str | Path | None = None,
    codigos_ibge: Sequence[str] | None = None,
    uf_filtro: str | None = None,
    tamanho_lote: int = TAMANHO_LOTE_MUNICIPIOS_PADRAO,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Sincroniza o catálogo nacional do IBGE (via API ou arquivo JSON local) direto no banco."""
    if payload is not None:
        bruto: Sequence[dict[str, Any]] = payload
        origem = "payload_em_memoria"
    elif arquivo_json is not None:
        path = Path(arquivo_json)
        lido = json.loads(path.read_text(encoding="utf-8-sig"))
        bruto = lido if isinstance(lido, list) else ([lido] if isinstance(lido, dict) else [])
        origem = f"arquivo_json:{path.name}"
    else:
        bruto = coletar_localidades_ibge_api()
        origem = "api_ibge_localidades"

    municipios = parse_localidades_ibge_payload(
        bruto,
        codigos_ibge=codigos_ibge,
        uf_filtro=uf_filtro,
    )
    ufs_distintas = sorted({m["uf"] for m in municipios if m["uf"]})
    regioes_distintas = sorted({m["regiao"] for m in municipios if m.get("regiao")})

    resumo_parse = {
        "origem": origem,
        "municipios_validos": len(municipios),
        "ufs_cobertas": len(ufs_distintas),
        "regioes": regioes_distintas,
    }

    if dry_run:
        return {
            "fonte": "ibge_localidades",
            "dry_run": True,
            "resumo_parse": resumo_parse,
            "persistencia": None,
        }

    sessao_propria = False
    sessao = db
    if sessao is None:
        from ...database import SessionLocal, init_db

        init_db()
        sessao = SessionLocal()
        sessao_propria = True

    try:
        persistencia = upsert_municipios_em_lote(
            sessao,
            municipios,
            tamanho_lote=tamanho_lote,
        )
    finally:
        if sessao_propria and sessao is not None:
            sessao.close()

    return {
        "fonte": "ibge_localidades",
        "dry_run": False,
        "resumo_parse": resumo_parse,
        "persistencia": persistencia,
    }
