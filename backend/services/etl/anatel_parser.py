"""Parser e agregador em streaming da Anatel (SCM — Fixa e SMP — Móvel).

Projetado para processar arquivos nacionais grandes da Anatel (dezenas ou centenas
de MB, com milhões de linhas quebradas por operadora, tecnologia e município) em
**leitura linha a linha / chunks pequenos**, mantendo em memória apenas os totais
agregados por `(codigo_ibge, ano, mes)` — zero risco de estouro de RAM no Render.

Regras metodológicas estritas:
- Soma todos os acessos do município dentro de cada competência `(ano, mes)`.
- Para cada `(codigo_ibge, ano)`, seleciona a competência mais recente do ano
  (ex.: dezembro = mês 12).
- Calcula `ANATEL_SCM_POR_100_HAB` / `ANATEL_SMP_POR_100_HAB` somente quando há
  população IBGE oficial positiva fornecida no mapa de populações; caso contrário,
  preserva `None` (zero estimativa e zero preenchimento artificial).
"""

from __future__ import annotations

import csv
import itertools
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable, Literal, Mapping, TextIO

from .snis_parser import converter_ibge_6_para_7

INDICADOR_ANATEL_SCM = "ANATEL_SCM_POR_100_HAB"
INDICADOR_ANATEL_SMP = "ANATEL_SMP_POR_100_HAB"

FONTE_ANATEL_SCM_PADRAO = "Anatel (SCM — Banda Larga Fixa) + IBGE"
FONTE_ANATEL_SMP_PADRAO = "Anatel (SMP — Banda Larga Móvel) + IBGE"

ServicoAnatel = Literal["scm", "smp"]

CHUNK_SIZE_PADRAO = 5_000

_VALORES_NULOS = {
    "",
    "-",
    "--",
    "---",
    "nd",
    "n/d",
    "na",
    "n/a",
    "null",
    "none",
    "*",
    "...",
}

_RE_COMP_YYYYMM = re.compile(r"^(20\d{2})[-/]?([01]\d)$")
_RE_COMP_MMYYYY = re.compile(r"^([01]?\d)[-/](20\d{2})$")
_RE_ANO_4 = re.compile(r"^(20\d{2})$")


def _normalizar_texto(texto: str) -> str:
    sem_acentos = "".join(
        ch for ch in unicodedata.normalize("NFKD", str(texto)) if not unicodedata.combining(ch)
    )
    return re.sub(r"\s+", " ", sem_acentos).strip().lower()


def _normalizar_chave_coluna(coluna: str) -> str:
    limpa = _normalizar_texto(coluna.replace("\ufeff", ""))
    return re.sub(r"[^a-z0-9]+", "_", limpa).strip("_")


def _parse_acessos(valor: Any) -> float | None:
    """Converte quantidade de acessos (>= 0); retorna `None` se ausente ou inválida."""
    if valor is None or isinstance(valor, bool):
        return None
    bruto = str(valor).strip()
    if _normalizar_texto(bruto) in _VALORES_NULOS:
        return None

    limpo = bruto.replace(" ", "")
    # Trata milhar brasileiro (ex.: "12.450" ou "12.450,00") vs decimal padrão ("12450.5")
    if "," in limpo and "." in limpo:
        limpo = limpo.replace(".", "").replace(",", ".")
    elif "," in limpo:
        limpo = limpo.replace(",", ".")
    elif limpo.count(".") >= 2:
        limpo = limpo.replace(".", "")
    elif "." in limpo:
        partes = limpo.split(".")
        if len(partes) == 2 and len(partes[1]) == 3 and partes[0].isdigit() and partes[1].isdigit():
            # Ex.: "12.450" (separador de milhar sem decimais)
            limpo = partes[0] + partes[1]

    try:
        num = float(limpo)
    except ValueError:
        return None
    if num != num or num < 0.0:
        return None
    return num


def _parse_ano_mes(
    ano_raw: str | None,
    mes_raw: str | None,
    comp_raw: str | None,
    ano_padrao: int | None,
) -> tuple[int | None, int]:
    """Extrai `(ano, mes)` de colunas separadas (`Ano`, `Mês`) ou `Competência`."""
    if ano_raw:
        dig_ano = re.sub(r"\D+", "", ano_raw.strip())
        if len(dig_ano) == 4:
            ano_val = int(dig_ano)
            mes_val = 0
            if mes_raw:
                dig_mes = re.sub(r"\D+", "", mes_raw.strip())
                if dig_mes.isdigit() and 1 <= int(dig_mes) <= 12:
                    mes_val = int(dig_mes)
            return ano_val, mes_val

    if comp_raw:
        norm = _normalizar_texto(comp_raw)
        m1 = _RE_COMP_YYYYMM.match(norm)
        if m1:
            ano, mes = int(m1.group(1)), int(m1.group(2))
            if 1 <= mes <= 12:
                return ano, mes
        m2 = _RE_COMP_MMYYYY.match(norm)
        if m2:
            mes, ano = int(m2.group(1)), int(m2.group(2))
            if 1 <= mes <= 12:
                return ano, mes
        m3 = _RE_ANO_4.match(norm)
        if m3:
            return int(m3.group(1)), 0

    if ano_padrao is not None:
        return int(ano_padrao), 0
    return None, 0


def _detectar_delimitador_linha(linha: str) -> str:
    melhor = ";"
    melhor_score = -1
    for sep in ("\t", ";", ","):
        score = linha.count(sep)
        if score > melhor_score:
            melhor_score = score
            melhor = sep
    return melhor


def _eh_cabecalho_anatel(colunas: list[str]) -> bool:
    chaves = {_normalizar_chave_coluna(c) for c in colunas}
    aliases_ibge = {
        "codigo_ibge_municipio",
        "codigo_ibge",
        "cod_ibge",
        "co_municipio",
        "id_municipio",
        "ibge",
    }
    return bool(chaves & aliases_ibge)


def _encontrar_coluna(mapa_colunas: dict[str, int], candidatos: Iterable[str]) -> int | None:
    for cand in candidatos:
        if cand in mapa_colunas:
            return mapa_colunas[cand]
    return None


def _resolver_metadados_servico(servico: ServicoAnatel) -> tuple[str, str, str]:
    if servico == "scm":
        return (
            INDICADOR_ANATEL_SCM,
            "banda_larga_fixa_scm_por_100_hab",
            FONTE_ANATEL_SCM_PADRAO,
        )
    if servico == "smp":
        return (
            INDICADOR_ANATEL_SMP,
            "banda_larga_movel_smp_por_100_hab",
            FONTE_ANATEL_SMP_PADRAO,
        )
    raise ValueError(f"Serviço Anatel inválido: '{servico}'. Use 'scm' ou 'smp'.")


def _encontrar_coluna_acessos(mapa_col: dict[str, int], servico: ServicoAnatel) -> int | None:
    especificas = (
        ("acessos_scm", "acessos_scm_fixa", "acessos_fixa")
        if servico == "scm"
        else ("acessos_smp", "acessos_smp_movel", "acessos_movel")
    )
    genericas = ("acessos", "quantidade_de_acessos", "qtd_acessos", "qt_acessos", "total_acessos")
    return _encontrar_coluna(mapa_col, (*especificas, *genericas))


def normalizar_anatel_para_medicoes_onda1(
    linhas_onda1: list[dict[str, Any]],
    *,
    servico: ServicoAnatel,
) -> list[dict[str, Any]]:
    """Converte linhas agregadas da Anatel em medições prontas para `upsert_medicoes_em_lote`.

    Ignora registros sem taxa por 100 hab (`None`) — nunca fabrica zeros quando falta população.
    """
    indicador_cod, campo_taxa, fonte_padrao = _resolver_metadados_servico(servico)
    medicoes: list[dict[str, Any]] = []
    for row in linhas_onda1:
        val = row.get(campo_taxa)
        if val is None:
            continue
        cod, _ = converter_ibge_6_para_7(row.get("codigo_ibge"))
        ano = row.get("ano_referencia")
        if not cod or not isinstance(ano, int):
            continue
        medicoes.append(
            {
                "codigo_ibge": cod,
                "municipio": str(row.get("municipio") or f"Município {cod}"),
                "uf": str(row.get("uf") or "")[:2].upper(),
                "indicador_codigo": indicador_cod,
                "ano_referencia": ano,
                "valor": float(val),
                "fonte": str(row.get("fonte") or fonte_padrao),
                "status_workflow": "validado",
            }
        )
    return medicoes


def _iter_linhas_com_prefixo(primeiras: list[str], stream: TextIO) -> Iterable[str]:
    for linha in primeiras:
        yield linha
    for linha in stream:
        yield linha


def parse_anatel_stream(
    stream: TextIO,
    *,
    servico: ServicoAnatel,
    populacoes_por_ibge: Mapping[str, int] | None = None,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    chunk_size: int = CHUNK_SIZE_PADRAO,
    fonte: str | None = None,
) -> dict[str, Any]:
    """Lê CSV/TSV oficial da Anatel (SCM ou SMP) em streaming/chunks e agrega por município/ano.

    - Nunca chama `stream.read()`: processa em blocos de `chunk_size` linhas.
    - Mantém em memória apenas os acumuladores por `(codigo_ibge, ano, mes)`.
    - Consolida cada `(codigo_ibge, ano)` pela competência mais recente (ex.: dezembro).
    - Calcula acessos por 100 habitantes somente quando há população IBGE válida.
    """
    _ind_cod, campo_taxa, fonte_padrao = _resolver_metadados_servico(servico)
    fonte_efetiva = fonte or fonte_padrao
    tamanho_chunk = max(1, int(chunk_size))

    filtro_codigos: set[str] | None = None
    if codigos_ibge is not None:
        filtro_codigos = set()
        for raw in codigos_ibge:
            cod7, _ = converter_ibge_6_para_7(raw)
            if cod7:
                filtro_codigos.add(cod7)

    # Lê apenas as primeiras linhas (até 25) para detectar delimitador e cabeçalho, sem carregar o resto.
    cabecalho: list[str] | None = None
    delimitador = ";"
    linhas_lidas_pre: list[str] = []
    for _ in range(25):
        linha = stream.readline()
        if not linha:
            break
        if not linhas_lidas_pre and linha.startswith("\ufeff"):
            linha = linha.lstrip("\ufeff")
        if not linha.strip():
            continue
        sep_cand = _detectar_delimitador_linha(linha)
        parsed_row = next(csv.reader([linha], delimiter=sep_cand), [])
        if _eh_cabecalho_anatel(parsed_row):
            cabecalho = parsed_row
            delimitador = sep_cand
            break
        linhas_lidas_pre.append(linha)

    if cabecalho is None:
        if not linhas_lidas_pre:
            return {
                "linhas_onda1": [],
                "medicoes": [],
                "resumo": {
                    "servico": servico,
                    "linhas_processadas": 0,
                    "chunks_processados": 0,
                    "municipios_encontrados": 0,
                    "registros_onda1": 0,
                    "medicoes_validas": 0,
                    "lacunas_sem_populacao": 0,
                },
            }
        raise ValueError(
            "Cabeçalho oficial da Anatel não identificado (esperada coluna Código IBGE Município)."
        )

    mapa_col = {_normalizar_chave_coluna(col): i for i, col in enumerate(cabecalho)}

    idx_ibge = _encontrar_coluna(
        mapa_col,
        (
            "codigo_ibge_municipio",
            "codigo_ibge",
            "cod_ibge",
            "co_municipio",
            "id_municipio",
            "ibge",
        ),
    )
    idx_nome = _encontrar_coluna(mapa_col, ("municipio", "no_municipio", "nome_municipio", "nome"))
    idx_uf = _encontrar_coluna(mapa_col, ("uf", "sg_uf", "estado", "sigla_uf"))
    idx_ano = _encontrar_coluna(mapa_col, ("ano", "ano_referencia", "nu_ano"))
    idx_mes = _encontrar_coluna(mapa_col, ("mes", "nu_mes"))
    idx_comp = _encontrar_coluna(mapa_col, ("competencia", "ano_mes", "mes_ano", "data"))
    idx_acessos = _encontrar_coluna_acessos(mapa_col, servico)

    if idx_ibge is None or idx_acessos is None:
        raise ValueError(
            "Colunas obrigatórias da Anatel ausentes (esperados código IBGE e quantidade de acessos)."
        )

    # Acumuladores compactos: (cod7, ano, mes) -> soma de acessos
    somas_por_competencia: dict[tuple[str, int, int], float] = {}
    metadados_mun: dict[str, tuple[str, str]] = {}

    leitor = csv.reader(stream, delimiter=delimitador)
    linhas_processadas = 0
    chunks_processados = 0

    while True:
        bloco = list(itertools.islice(leitor, tamanho_chunk))
        if not bloco:
            break
        chunks_processados += 1

        for row in bloco:
            if not row or not any(cell.strip() for cell in row):
                continue
            linhas_processadas += 1

            if idx_ibge >= len(row) or idx_acessos >= len(row):
                continue
            cod7, _ = converter_ibge_6_para_7(row[idx_ibge])
            if not cod7:
                continue
            if filtro_codigos is not None and cod7 not in filtro_codigos:
                continue

            ano_raw = row[idx_ano] if (idx_ano is not None and idx_ano < len(row)) else None
            mes_raw = row[idx_mes] if (idx_mes is not None and idx_mes < len(row)) else None
            comp_raw = row[idx_comp] if (idx_comp is not None and idx_comp < len(row)) else None
            ano_val, mes_val = _parse_ano_mes(ano_raw, mes_raw, comp_raw, ano_referencia_padrao)
            if ano_val is None:
                continue

            acessos_val = _parse_acessos(row[idx_acessos])
            if acessos_val is None:
                continue

            chave_comp = (cod7, ano_val, mes_val)
            somas_por_competencia[chave_comp] = somas_por_competencia.get(chave_comp, 0.0) + acessos_val

            if cod7 not in metadados_mun:
                nome_mun = row[idx_nome].strip() if (idx_nome is not None and idx_nome < len(row)) else ""
                uf_mun = row[idx_uf].strip().upper()[:2] if (idx_uf is not None and idx_uf < len(row)) else ""
                metadados_mun[cod7] = (nome_mun or f"Município {cod7}", uf_mun)

    # Para cada (codigo_ibge, ano), seleciona exclusivamente a competência mais recente (ex.: mês 12)
    melhor_mes_por_mun_ano: dict[tuple[str, int], tuple[int, float]] = {}
    for (cod7, ano_val, mes_val), total_acessos in somas_por_competencia.items():
        chave_ma = (cod7, ano_val)
        anterior = melhor_mes_por_mun_ano.get(chave_ma)
        if anterior is None or mes_val > anterior[0]:
            melhor_mes_por_mun_ano[chave_ma] = (mes_val, total_acessos)

    linhas_onda1: list[dict[str, Any]] = []
    lacunas_sem_populacao = 0

    for (cod7, ano_val) in sorted(melhor_mes_por_mun_ano.keys()):
        mes_ref, total_acessos = melhor_mes_por_mun_ano[(cod7, ano_val)]
        nome_mun, uf_mun = metadados_mun.get(cod7, (f"Município {cod7}", ""))

        pop_val: int | None = None
        if populacoes_por_ibge is not None:
            raw_pop = populacoes_por_ibge.get(cod7)
            if raw_pop is not None and int(raw_pop) > 0:
                pop_val = int(raw_pop)

        if pop_val is not None:
            taxa_100_hab: float | None = round((total_acessos / pop_val) * 100.0, 2)
        else:
            taxa_100_hab = None
            lacunas_sem_populacao += 1

        comp_str = f"{ano_val}-{mes_ref:02d}" if mes_ref > 0 else str(ano_val)
        linhas_onda1.append(
            {
                "codigo_ibge": cod7,
                "municipio": nome_mun,
                "uf": uf_mun,
                "ano_referencia": ano_val,
                "competencia_referencia": comp_str,
                "populacao_referencia": pop_val,
                "acessos_totais": round(total_acessos, 2),
                campo_taxa: taxa_100_hab,
                "fonte": fonte_efetiva,
            }
        )

    medicoes = normalizar_anatel_para_medicoes_onda1(linhas_onda1, servico=servico)
    municipios_unicos = {r["codigo_ibge"] for r in linhas_onda1}

    return {
        "linhas_onda1": linhas_onda1,
        "medicoes": medicoes,
        "resumo": {
            "servico": servico,
            "linhas_processadas": linhas_processadas,
            "chunks_processados": chunks_processados,
            "municipios_encontrados": len(municipios_unicos),
            "registros_onda1": len(linhas_onda1),
            "medicoes_validas": len(medicoes),
            "lacunas_sem_populacao": lacunas_sem_populacao,
        },
    }


def parse_anatel_arquivo(
    caminho_arquivo: str | Path,
    *,
    servico: ServicoAnatel,
    populacoes_por_ibge: Mapping[str, int] | None = None,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    chunk_size: int = CHUNK_SIZE_PADRAO,
    fonte: str | None = None,
) -> dict[str, Any]:
    """Abre um arquivo CSV/TSV oficial da Anatel e o processa em streaming/chunks."""
    path = Path(caminho_arquivo)
    with path.open("r", encoding="utf-8-sig", errors="replace") as fh:
        return parse_anatel_stream(
            fh,
            servico=servico,
            populacoes_por_ibge=populacoes_por_ibge,
            codigos_ibge=codigos_ibge,
            ano_referencia_padrao=ano_referencia_padrao,
            chunk_size=chunk_size,
            fonte=fonte,
        )
