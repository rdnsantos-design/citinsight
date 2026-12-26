"""Coletor Dinâmico Onda 1 (IBGE + Siconfi) para o CitInsight — Hub de Indicadores Municipais.

Coleta:
- População estimada na API de Agregados do IBGE (Tabela 6579, Variável 9324), em lotes.
- Declaração de Contas Anuais (DCA) na API do Siconfi (Anexos I-C, I-D e I-E — Subfunção 126 TI),
  com paginação (`offset`), pausa entre chamadas e retry para falhas temporárias.

Projetado para operar sem dependência de lista fixa (aceita qualquer lista de códigos IBGE,
os municípios cadastrados no banco ou toda a faixa nacional de 500 mil – 1 milhão hab.) e sem
depender de disco efêmero em produção (Render), retornando os registros estruturados para
persistência direta no banco de dados.
"""

from __future__ import annotations

import csv
import inspect
import json
import logging
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

try:
    import requests
except ImportError:  # pragma: no cover - fallback stdlib quando requests não está instalado
    requests = None  # type: ignore[assignment]

from ..benchmark import ANO_BASE_POPULACAO_PADRAO

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DADOS_BRUTOS_DIR = PROJECT_ROOT / "dados_brutos"

BRONZE_PATH = DADOS_BRUTOS_DIR / "camada_bronze_ibge_siconfi.json"
SILVER_ONDA1_PATH = DADOS_BRUTOS_DIR / "camada_silver_indicadores_onda1.csv"

IBGE_API_BASE = "https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos"
SICONFI_DCA_URL = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca"

REQUEST_TIMEOUT_SECONDS = 25
IBGE_BATCH_SIZE = 50
SICONFI_PAUSE_SECONDS = 0.35
SICONFI_MAX_RETRIES = 3
SICONFI_BACKOFF_BASE_SECONDS = 1.0
SICONFI_MAX_PAGINAS = 20
HTTP_RETRY_STATUS_CODES = {429, 500, 502, 503, 504}

COLUNAS_SILVER_ONDA1: list[str] = [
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

# Mantido por compatibilidade com coletores legados (SNIS/Inep, DataSUS/TCE-SC e Anatel/RedeSIM).
MUNICIPIOS_BENCHMARK: list[dict[str, Any]] = [
    {"codigo_ibge": "4209102", "nome": "Joinville", "uf": "SC", "is_principal": True},
    {"codigo_ibge": "4205407", "nome": "Florianópolis", "uf": "SC", "is_principal": False},
    {"codigo_ibge": "4202404", "nome": "Blumenau", "uf": "SC", "is_principal": False},
    {"codigo_ibge": "4113700", "nome": "Londrina", "uf": "PR", "is_principal": False},
    {"codigo_ibge": "4305108", "nome": "Caxias do Sul", "uf": "RS", "is_principal": False},
]

# Referência auxiliar mantida apenas por compatibilidade com coletores legados.
POPULACAO_FALLBACK: dict[str, int] = {
    "4209102": 654888,  # Joinville
    "4205407": 576361,  # Florianópolis
    "4202404": 380597,  # Blumenau
    "4113700": 577318,  # Londrina
    "4305108": 464215,  # Caxias do Sul
}

_RE_RECEITA_REALIZADA = re.compile(r"receitas brutas realizadas|realizadas", re.IGNORECASE)
_RE_RECEITA_DEDUCAO = re.compile(r"dedu[cç]", re.IGNORECASE)
_RE_RECEITA_SEM_INTRA = re.compile(r"^receitas \(exceto intra", re.IGNORECASE)

_RE_DESPESA_EMPENHADA = re.compile(r"despesas empenhadas|empenhadas", re.IGNORECASE)
_RE_DESPESA_TOTAL = re.compile(r"total das despesas|despesas \(exceto intra", re.IGNORECASE)
_RE_DESPESA_CC = re.compile(r"^despesas correntes$|^despesas de capital$", re.IGNORECASE)
_RE_INVESTIMENTOS = re.compile(r"investimentos", re.IGNORECASE)

_RE_SUBFUNCAO_126_CONTA = re.compile(r"\b126\b|tecnologia da informa", re.IGNORECASE)
_RE_SUBFUNCAO_126_COD = re.compile(r"(?:^|\.)126(?:\.|$)")


class _HttpRetryableError(Exception):
    """Erro transitório de API externa elegível para retry."""


def deve_salvar_em_disco_padrao() -> bool:
    """Define se o coletor deve gravar arquivos em `dados_brutos/` por padrão.

    - Se `ETL_SALVAR_DISCO` estiver configurada, respeita o valor explícito.
    - Caso contrário, desativa gravação em disco em ambientes de produção/Render
      (evitando uso desnecessário de disco efêmero).
    """
    flag = os.getenv("ETL_SALVAR_DISCO", "").strip().lower()
    if flag in {"1", "true", "sim", "yes"}:
        return True
    if flag in {"0", "false", "nao", "não", "no"}:
        return False

    em_producao = bool(
        os.getenv("RENDER")
        or os.getenv("RENDER_SERVICE_ID")
        or os.getenv("ENV", "").strip().lower() in {"prod", "production"}
    )
    return not em_producao


def _normalizar_codigo_ibge(codigo: str) -> str | None:
    limpo = str(codigo).strip()
    if len(limpo) == 7 and limpo.isdigit():
        return limpo
    return None


def _carregar_catalogo_seed() -> dict[str, dict[str, Any]]:
    from ..benchmark import MUNICIPIOS_PUBLICOS_SEED

    return {
        m["codigo_ibge"]: {
            "codigo_ibge": m["codigo_ibge"],
            "nome": m["nome"],
            "uf": m["uf"],
            "is_principal": bool(m.get("is_principal", False)),
            "populacao_2024": int(m["populacao_2024"]) if m.get("populacao_2024") else None,
        }
        for m in MUNICIPIOS_PUBLICOS_SEED
    }


def _carregar_municipios_do_banco(db: Any | None) -> list[dict[str, Any]]:
    """Lê os municípios cadastrados no banco via ORM, quando uma sessão é fornecida."""
    if db is None:
        return []
    try:
        from ...models import Municipio, PopulacaoIbge

        linhas_mun = db.query(Municipio).order_by(Municipio.codigo_ibge.asc()).all()
        if not linhas_mun:
            return []

        pop_por_cod: dict[str, int] = {}
        try:
            linhas_pop = (
                db.query(PopulacaoIbge)
                .order_by(PopulacaoIbge.ano_base.asc())
                .all()
            )
            for p in linhas_pop:
                if p.populacao and p.populacao > 0:
                    pop_por_cod[p.codigo_ibge] = int(p.populacao)
        except Exception:  # noqa: BLE001
            pop_por_cod = {}

        return [
            {
                "codigo_ibge": m.codigo_ibge,
                "nome": m.nome,
                "uf": m.uf,
                "is_principal": bool(m.is_principal),
                "populacao_referencia_db": pop_por_cod.get(m.codigo_ibge),
            }
            for m in linhas_mun
        ]
    except Exception as exc:  # noqa: BLE001
        logger.warning("Não foi possível ler municípios do banco para o ETL: %s", exc)
        return []


def resolver_municipios_alvo(
    codigos_ibge: list[str] | None = None,
    db: Any | None = None,
    escopo_padrao: str = "faixa_500k_1m",
) -> list[dict[str, Any]]:
    """Resolve dinamicamente a lista de municípios para coleta IBGE + Siconfi.

    Prioridade:
    1. `codigos_ibge` explícitos (qualquer lista de códigos IBGE válidos de 7 dígitos).
    2. Municípios cadastrados no banco (quando `db` é fornecido e possui registros).
    3. Escopo `faixa_500k_1m` (32 municípios brasileiros de 500 mil – 1 milhão hab.).
    """
    catalogo_seed = _carregar_catalogo_seed()
    municipios_db = _carregar_municipios_do_banco(db)
    catalogo_db = {m["codigo_ibge"]: m for m in municipios_db}

    if codigos_ibge is not None:
        alvos: list[dict[str, Any]] = []
        vistos: set[str] = set()
        for raw_cod in codigos_ibge:
            cod = _normalizar_codigo_ibge(raw_cod)
            if not cod or cod in vistos:
                continue
            vistos.add(cod)
            info_db = catalogo_db.get(cod)
            info_seed = catalogo_seed.get(cod)
            alvos.append(
                {
                    "codigo_ibge": cod,
                    "nome": (
                        (info_db or {}).get("nome")
                        or (info_seed or {}).get("nome")
                        or f"Município {cod}"
                    ),
                    "uf": (info_db or {}).get("uf") or (info_seed or {}).get("uf") or "",
                    "is_principal": bool(
                        (info_db or {}).get("is_principal")
                        or (info_seed or {}).get("is_principal", False)
                    ),
                }
            )
        return alvos

    if municipios_db:
        if escopo_padrao == "faixa_500k_1m":
            na_faixa_db = [
                m
                for m in municipios_db
                if m.get("populacao_referencia_db") is not None
                and 500_000 <= int(m["populacao_referencia_db"]) <= 1_000_000
            ]
            if na_faixa_db:
                return na_faixa_db
        return municipios_db

    # Fallback sem sessão de banco: usa a faixa nacional 500k–1M (32 cidades).
    return [
        {
            "codigo_ibge": m["codigo_ibge"],
            "nome": m["nome"],
            "uf": m["uf"],
            "is_principal": m["is_principal"],
        }
        for m in catalogo_seed.values()
        if m.get("populacao_2024") is not None
        and 500_000 <= int(m["populacao_2024"]) <= 1_000_000
    ]


def _http_get_json(
    url: str,
    params: dict[str, Any],
    timeout: int = REQUEST_TIMEOUT_SECONDS,
) -> Any:
    """Realiza GET HTTP retornando JSON via `requests` (ou `urllib` como fallback stdlib)."""
    if requests is not None:
        try:
            response = requests.get(url, params=params, timeout=timeout)
        except requests.RequestException as exc:
            raise _HttpRetryableError(str(exc)) from exc

        if response.status_code in HTTP_RETRY_STATUS_CODES:
            raise _HttpRetryableError(f"HTTP {response.status_code} em {url}")
        response.raise_for_status()
        return response.json()

    query_string = urllib.parse.urlencode(params)
    full_url = f"{url}?{query_string}" if query_string else url
    req = urllib.request.Request(full_url, headers={"Accept": "application/json"})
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


def _executar_com_retry(
    fn: Callable[[], Any],
    *,
    max_tentativas: int = SICONFI_MAX_RETRIES,
    backoff_base: float = SICONFI_BACKOFF_BASE_SECONDS,
    sleep_fn: Callable[[float], None] = time.sleep,
    contexto: str = "",
) -> Any:
    """Executa uma chamada externa com retry exponencial simples para falhas transitórias."""
    tentativas = max(1, int(max_tentativas))
    ultima_exc: Exception | None = None
    for tentativa in range(1, tentativas + 1):
        try:
            return fn()
        except _HttpRetryableError as exc:
            ultima_exc = exc
            if tentativa < tentativas:
                espera = backoff_base * (2 ** (tentativa - 1))
                logger.warning(
                    "Falha temporária em %s (tentativa %d/%d): %s — aguardando %.2fs",
                    contexto or "API externa",
                    tentativa,
                    tentativas,
                    exc,
                    espera,
                )
                if espera > 0:
                    sleep_fn(espera)
        except Exception:
            raise

    if ultima_exc is not None:
        raise ultima_exc
    return None


def _extrair_populacao_payload_ibge(raw_payload: Any) -> dict[str, int]:
    """Extrai `{codigo_ibge: populacao}` da estrutura JSON da API SIDRA/IBGE (Tab. 6579)."""
    populacao_por_municipio: dict[str, int] = {}
    if not isinstance(raw_payload, list) or not raw_payload:
        return populacao_por_municipio
    try:
        resultados = raw_payload[0].get("resultados", [])
        series = resultados[0].get("series", []) if resultados else []
        for item in series:
            cod = str(item.get("localidade", {}).get("id", "")).strip()
            serie_valores = item.get("serie", {})
            if cod and isinstance(serie_valores, dict) and serie_valores:
                ultimo_ano = sorted(serie_valores.keys())[-1]
                valor_str = str(serie_valores[ultimo_ano]).strip()
                if valor_str.isdigit() and int(valor_str) > 0:
                    populacao_por_municipio[cod] = int(valor_str)
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        logger.warning("Erro ao interpretar resposta da API do IBGE: %s", exc)
    return populacao_por_municipio


def coletar_populacao_ibge(
    codigos_ibge: list[str],
    ano_referencia: int = 2024,
    *,
    batch_size: int = IBGE_BATCH_SIZE,
    max_tentativas: int = SICONFI_MAX_RETRIES,
    backoff_base: float = SICONFI_BACKOFF_BASE_SECONDS,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> tuple[dict[str, int], dict[str, Any]]:
    """Consulta população estimada na API do IBGE (Tabela 6579) em lotes dinâmicos.

    Não inventa população quando o município não retorna dados na API oficial.
    """
    codigos_limpos = [
        cod for raw in codigos_ibge if (cod := _normalizar_codigo_ibge(raw)) is not None
    ]
    populacao_por_municipio: dict[str, int] = {}
    payloads_brutos: list[Any] = []
    periodo_efetivo = str(ano_referencia)

    tamanho_lote = max(1, int(batch_size))
    for i in range(0, len(codigos_limpos), tamanho_lote):
        lote = codigos_limpos[i : i + tamanho_lote]
        localidades = ",".join(lote)
        # O IBGE não estimou todos os anos (2023, por exemplo). Nesse caso vale a estimativa do
        # ano-base, e não a mais recente, para todas as cidades usarem o mesmo denominador.
        periodos_tentativa = list(
            dict.fromkeys([str(ano_referencia), str(ANO_BASE_POPULACAO_PADRAO), "-1"])
        )
        payload_lote: Any = None

        for periodo in periodos_tentativa:
            url = f"{IBGE_API_BASE}/{periodo}/variaveis/9324"
            params = {"localidades": f"N6[{localidades}]"}
            try:
                data = _executar_com_retry(
                    lambda u=url, p=params: _http_get_json(u, p, timeout=REQUEST_TIMEOUT_SECONDS),
                    max_tentativas=max_tentativas,
                    backoff_base=backoff_base,
                    sleep_fn=sleep_fn,
                    contexto=f"IBGE Tab. 6579 (período={periodo}, lote={len(lote)})",
                )
                if isinstance(data, list) and data:
                    payload_lote = data
                    periodo_efetivo = periodo
                    break
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "Falha ao consultar API IBGE tabela 6579 (período=%s): %s",
                    periodo,
                    exc,
                )

        if payload_lote is not None:
            payloads_brutos.append(payload_lote)
            populacao_por_municipio.update(_extrair_populacao_payload_ibge(payload_lote))

    bronze_ibge = {
        "fonte": "IBGE_SIDRA_6579",
        "periodo_requisitado": periodo_efetivo,
        "coletado_em": datetime.now(timezone.utc).isoformat(),
        "total_codigos_requisitados": len(codigos_limpos),
        "populacao_extraida": populacao_por_municipio,
        "payload_bruto": payloads_brutos,
    }
    return populacao_por_municipio, bronze_ibge


def coletar_siconfi_dca(
    codigo_ibge: str,
    ano_exercicio: int,
    anexo: str,
    *,
    pausa_segundos: float = SICONFI_PAUSE_SECONDS,
    max_tentativas: int = SICONFI_MAX_RETRIES,
    backoff_base: float = SICONFI_BACKOFF_BASE_SECONDS,
    max_paginas: int = SICONFI_MAX_PAGINAS,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> list[dict[str, Any]]:
    """Consulta um anexo da DCA na API do Siconfi com paginação (`offset`), pausa e retry."""
    todos_itens: list[dict[str, Any]] = []
    offset = 0

    for pagina in range(max(1, int(max_paginas))):
        params: dict[str, Any] = {
            "an_exercicio": ano_exercicio,
            "no_anexo": anexo,
            "id_ente": codigo_ibge,
        }
        if offset > 0:
            params["offset"] = offset

        try:
            payload = _executar_com_retry(
                lambda p=params: _http_get_json(
                    SICONFI_DCA_URL,
                    p,
                    timeout=REQUEST_TIMEOUT_SECONDS,
                ),
                max_tentativas=max_tentativas,
                backoff_base=backoff_base,
                sleep_fn=sleep_fn,
                contexto=f"Siconfi DCA (ente={codigo_ibge}, ano={ano_exercicio}, anexo={anexo}, offset={offset})",
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "Falha definitiva ao consultar Siconfi DCA (ente=%s, ano=%s, anexo=%s, offset=%d): %s",
                codigo_ibge,
                ano_exercicio,
                anexo,
                offset,
                exc,
            )
            break

        if not isinstance(payload, dict):
            break

        items = payload.get("items", [])
        if not isinstance(items, list) or not items:
            break

        todos_itens.extend(items)

        has_more = bool(payload.get("hasMore", False))
        if not has_more:
            break

        count_pagina = int(payload.get("count") or len(items))
        if count_pagina <= 0:
            break
        offset += count_pagina

        if pausa_segundos > 0 and pagina + 1 < max_paginas:
            sleep_fn(pausa_segundos)

    if pausa_segundos > 0:
        sleep_fn(pausa_segundos)

    return todos_itens


def _para_float(valor: Any) -> float | None:
    if valor is None or isinstance(valor, bool):
        return None
    try:
        num = float(valor)
        if num != num:  # NaN
            return None
        return num
    except (TypeError, ValueError):
        return None


def _extrair_metrica_anexo_ic(items: list[dict[str, Any]]) -> float | None:
    """Extrai a receita líquida (Anexo I-C); retorna `None` se ausente.

    Parte das receitas realizadas sem as intra-orçamentárias (repasses entre órgãos do próprio
    município, contados duas vezes no total) e subtrai FUNDEB e demais deduções. Sem essa linha,
    não usa o total bruto no lugar: os dois valores não são comparáveis entre cidades.
    """
    bruta: float | None = None
    deducoes = 0.0
    for row in items:
        valor = _para_float(row.get("valor"))
        if valor is None or not _RE_RECEITA_SEM_INTRA.search(str(row.get("conta") or "").strip()):
            continue
        coluna = str(row.get("coluna") or "").strip()
        if _RE_RECEITA_DEDUCAO.search(coluna):
            deducoes += abs(valor)
        elif _RE_RECEITA_REALIZADA.search(coluna):
            bruta = valor
    return None if bruta is None else bruta - deducoes


def _extrair_metrica_anexo_id(items: list[dict[str, Any]]) -> tuple[float | None, float | None]:
    """Extrai Despesa Total Empenhada e Investimentos (Anexo I-D); retorna `None` se ausente."""
    if not items:
        return None, None

    totais: list[float] = []
    correntes_capital: list[float] = []
    todas_empenhadas: list[float] = []
    investimentos_vals: list[float] = []

    for row in items:
        valor = _para_float(row.get("valor"))
        if valor is None:
            continue
        coluna = str(row.get("coluna") or "").strip()
        conta = str(row.get("conta") or "").strip()

        if not _RE_DESPESA_EMPENHADA.search(coluna):
            continue

        todas_empenhadas.append(valor)
        if _RE_DESPESA_TOTAL.search(conta):
            totais.append(valor)
        elif _RE_DESPESA_CC.search(conta):
            correntes_capital.append(valor)

        if _RE_INVESTIMENTOS.search(conta):
            investimentos_vals.append(valor)

    if totais:
        despesa_total: float | None = float(max(totais))
    elif correntes_capital:
        despesa_total = float(sum(correntes_capital))
    elif todas_empenhadas:
        despesa_total = float(max(todas_empenhadas))
    else:
        despesa_total = None

    investimentos: float | None = float(max(investimentos_vals)) if investimentos_vals else None
    return despesa_total, investimentos


def _extrair_subfuncao_126_anexo_ie(items: list[dict[str, Any]]) -> float | None:
    """Extrai despesa empenhada na Subfunção 126 — Tecnologia da Informação (Anexo I-E).

    Retorna `None` (nunca inventa zero) quando o Anexo I-E está ausente ou não possui
    lançamentos classificados na Subfunção 126.
    """
    if not items:
        return None

    valores_126: list[float] = []
    for row in items:
        valor = _para_float(row.get("valor"))
        if valor is None:
            continue
        coluna = str(row.get("coluna") or "").strip()
        conta = str(row.get("conta") or "").strip()
        cod_conta = str(row.get("cod_conta") or "").strip()

        if not _RE_DESPESA_EMPENHADA.search(coluna):
            continue

        if _RE_SUBFUNCAO_126_CONTA.search(conta) or _RE_SUBFUNCAO_126_COD.search(cod_conta):
            valores_126.append(valor)

    if not valores_126:
        return None
    return float(sum(valores_126))


def _gravar_silver_csv(caminho: Path, linhas: list[dict[str, Any]]) -> None:
    """Grava camada Silver em CSV padronizado usando apenas biblioteca padrão."""
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with caminho.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=COLUNAS_SILVER_ONDA1)
        writer.writeheader()
        for linha in linhas:
            writer.writerow({col: linha.get(col) for col in COLUNAS_SILVER_ONDA1})


def executar_coleta_ibge_siconfi(
    ano_referencia: int = 2023,
    incluir_faixa_500k_1m: bool = True,
    *,
    codigos_ibge: list[str] | None = None,
    db: Any | None = None,
    salvar_em_disco: bool | None = None,
    salvar_bronze: bool | None = None,
    pausa_siconfi_segundos: float = SICONFI_PAUSE_SECONDS,
    max_tentativas: int = SICONFI_MAX_RETRIES,
    backoff_base: float = SICONFI_BACKOFF_BASE_SECONDS,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> dict[str, Any]:
    """Executa coleta dinâmica IBGE + Siconfi (Anexos I-C, I-D e I-E / Subfunção 126).

    - `codigos_ibge`: lista dinâmica de códigos IBGE (7 dígitos). Quando omitida, usa
      os municípios cadastrados no banco (`db`) ou o escopo `faixa_500k_1m` (32 cidades).
    - `salvar_em_disco`: quando `False` (padrão no Render/produção), não toca em
      `dados_brutos/` e devolve os registros estruturados em `resultado["linhas"]` para
      persistência direta no banco de dados.
    - Nunca fabrica valores numéricos para lacunas de população ou anexos Siconfi.
    """
    escopo_padrao = "faixa_500k_1m" if incluir_faixa_500k_1m else "todos_banco"
    municipios_alvo = resolver_municipios_alvo(
        codigos_ibge=codigos_ibge,
        db=db,
        escopo_padrao=escopo_padrao,
    )

    persistir_disco = (
        deve_salvar_em_disco_padrao() if salvar_em_disco is None else bool(salvar_em_disco)
    )
    persistir_bronze = persistir_disco if salvar_bronze is None else bool(salvar_bronze)

    codigos = [m["codigo_ibge"] for m in municipios_alvo]

    pop_kwargs: dict[str, Any] = {"ano_referencia": ano_referencia}
    pop_params = inspect.signature(coletar_populacao_ibge).parameters
    if "max_tentativas" in pop_params:
        pop_kwargs["max_tentativas"] = max_tentativas
    if "backoff_base" in pop_params:
        pop_kwargs["backoff_base"] = backoff_base
    if "sleep_fn" in pop_params:
        pop_kwargs["sleep_fn"] = sleep_fn

    populacoes, bronze_ibge = coletar_populacao_ibge(codigos, **pop_kwargs)

    siconfi_extra_kwargs: dict[str, Any] = {}
    siconfi_params = inspect.signature(coletar_siconfi_dca).parameters
    if "pausa_segundos" in siconfi_params:
        siconfi_extra_kwargs["pausa_segundos"] = pausa_siconfi_segundos
    if "max_tentativas" in siconfi_params:
        siconfi_extra_kwargs["max_tentativas"] = max_tentativas
    if "backoff_base" in siconfi_params:
        siconfi_extra_kwargs["backoff_base"] = backoff_base
    if "sleep_fn" in siconfi_params:
        siconfi_extra_kwargs["sleep_fn"] = sleep_fn

    bronze_siconfi: dict[str, Any] = {}
    linhas_silver: list[dict[str, Any]] = []
    cobertura_subfuncao_126 = 0

    for municipio in municipios_alvo:
        cod = municipio["codigo_ibge"]
        nome = municipio["nome"]
        uf = municipio["uf"]
        pop = populacoes.get(cod)

        anexo_ic = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-C", **siconfi_extra_kwargs)
        anexo_id = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-D", **siconfi_extra_kwargs)
        anexo_ie = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-E", **siconfi_extra_kwargs)

        if persistir_bronze:
            bronze_siconfi[cod] = {
                "municipio": nome,
                "uf": uf,
                "ano_referencia": ano_referencia,
                "anexo_ic_count": len(anexo_ic),
                "anexo_id_count": len(anexo_id),
                "anexo_ie_count": len(anexo_ie),
                "anexo_ic": anexo_ic,
                "anexo_id": anexo_id,
                "anexo_ie": anexo_ie,
            }

        receita_total = _extrair_metrica_anexo_ic(anexo_ic)
        despesa_total, investimentos = _extrair_metrica_anexo_id(anexo_id)
        despesa_ti_126 = _extrair_subfuncao_126_anexo_ie(anexo_ie)

        if despesa_ti_126 is not None:
            cobertura_subfuncao_126 += 1

        pop_valida = pop is not None and pop > 0
        receita_per_capita = (
            round(receita_total / pop, 2) if (pop_valida and receita_total is not None) else None
        )
        despesa_per_capita = (
            round(despesa_total / pop, 2) if (pop_valida and despesa_total is not None) else None
        )
        investimento_per_capita = (
            round(investimentos / pop, 2) if (pop_valida and investimentos is not None) else None
        )
        despesa_ti_per_capita = (
            round(despesa_ti_126 / pop, 2) if (pop_valida and despesa_ti_126 is not None) else None
        )
        pct_ti_126 = (
            round((despesa_ti_126 / despesa_total) * 100.0, 4)
            if (despesa_ti_126 is not None and despesa_total is not None and despesa_total > 0)
            else None
        )

        linhas_silver.append(
            {
                "codigo_ibge": cod,
                "municipio": nome,
                "uf": uf,
                "ano_referencia": ano_referencia,
                "populacao_estimada": pop,
                "receita_orcamentaria_total": (
                    round(receita_total, 2) if receita_total is not None else None
                ),
                "despesa_empenhada_total": (
                    round(despesa_total, 2) if despesa_total is not None else None
                ),
                "investimentos_empenhados": (
                    round(investimentos, 2) if investimentos is not None else None
                ),
                "despesa_subfuncao_126_ti": (
                    round(despesa_ti_126, 2) if despesa_ti_126 is not None else None
                ),
                "receita_per_capita": receita_per_capita,
                "despesa_per_capita": despesa_per_capita,
                "investimento_per_capita": investimento_per_capita,
                "despesa_ti_per_capita": despesa_ti_per_capita,
                "pct_despesa_subfuncao_126_ti": pct_ti_126,
                "fonte": "IBGE (Tab. 6579) + Siconfi (DCA I-C/I-D/I-E)",
            }
        )

    bronze_path_out: str | None = None
    silver_path_out: str | None = None

    if persistir_bronze:
        DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)
        bronze_doc = {
            "gerado_em": datetime.now(timezone.utc).isoformat(),
            "ano_referencia": ano_referencia,
            "ibge": bronze_ibge,
            "siconfi": bronze_siconfi,
        }
        BRONZE_PATH.write_text(
            json.dumps(bronze_doc, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        bronze_path_out = str(BRONZE_PATH)

    if persistir_disco:
        DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)
        _gravar_silver_csv(SILVER_ONDA1_PATH, linhas_silver)
        silver_path_out = str(SILVER_ONDA1_PATH)

    logger.info(
        "Coleta Onda 1 concluída: %d municípios coletados (Subfunção 126 em %d; disco=%s)",
        len(linhas_silver),
        cobertura_subfuncao_126,
        persistir_disco,
    )
    return {
        "bronze_path": bronze_path_out,
        "silver_path": silver_path_out,
        "salvou_em_disco": persistir_disco,
        "salvou_bronze": persistir_bronze,
        "registros": len(linhas_silver),
        "cobertura_subfuncao_126": cobertura_subfuncao_126,
        "codigos_coletados": codigos,
        "ano_referencia": ano_referencia,
        "linhas": linhas_silver,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resultado = executar_coleta_ibge_siconfi()
    resumo_cli = {k: v for k, v in resultado.items() if k != "linhas"}
    print(json.dumps(resumo_cli, ensure_ascii=False, indent=2))
