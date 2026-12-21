"""Parser oficial do DataSUS / e-Gestor AB (Cobertura da Atenção Básica Municipal).

Lê exportações CSV/TSV oficiais do e-Gestor AB / SISAB (Ministério da Saúde), tratando:
- Cabeçalhos institucionais antes da tabela real e separadores `;`, `,` ou `\\t`.
- Conversão automática de código IBGE de **6 dígitos para 7 dígitos** (padrão oficial
  usado pelo DataSUS/e-Gestor AB), preservando códigos já em 7 dígitos.
- Competências mensais (`202412`, `12/2024`, `dez/2024`, `2024-12`) ou anuais (`2024`),
  consolidando automaticamente pela competência mais recente de cada ano (ex.: dezembro)
  sem interpolar nem fabricar valores.
- Preservação estrita de lacunas como `None` e normalização para o padrão Onda 1
  (`COBERTURA_ATENCAO_BASICA_PCT`).
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable, TextIO

from .snis_parser import converter_ibge_6_para_7

INDICADOR_ATENCAO_BASICA = "COBERTURA_ATENCAO_BASICA_PCT"
FONTE_DATASUS_AB_PADRAO = "DataSUS / e-Gestor AB (Atenção Básica)"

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
    "sem informacao",
    "nao informado",
}

_MESES_PT: dict[str, int] = {
    "jan": 1,
    "fev": 2,
    "mar": 3,
    "abr": 4,
    "mai": 5,
    "jun": 6,
    "jul": 7,
    "ago": 8,
    "set": 9,
    "out": 10,
    "nov": 11,
    "dez": 12,
}

_RE_COMP_YYYYMM = re.compile(r"^(20\d{2})[-/]?([01]\d)$")
_RE_COMP_MMYYYY = re.compile(r"^([01]?\d)[-/](20\d{2})$")
_RE_COMP_MES_PT = re.compile(r"^([a-z]{3})[a-z]*[-/\s]+(20\d{2})$")
_RE_ANO_4 = re.compile(r"^(20\d{2})$")


def _normalizar_texto(texto: str) -> str:
    sem_acentos = "".join(
        ch for ch in unicodedata.normalize("NFKD", str(texto)) if not unicodedata.combining(ch)
    )
    return re.sub(r"\s+", " ", sem_acentos).strip().lower()


def _normalizar_chave_coluna(coluna: str) -> str:
    limpa = _normalizar_texto(coluna.replace("\ufeff", ""))
    return re.sub(r"[^a-z0-9]+", "_", limpa).strip("_")


def _parse_percentual_ab(valor: Any) -> float | None:
    """Converte percentual de cobertura AB (`76,1%`, `76.1`); retorna `None` se ausente/inválido."""
    if valor is None or isinstance(valor, bool):
        return None
    bruto = str(valor).strip()
    if _normalizar_texto(bruto) in _VALORES_NULOS:
        return None
    limpo = bruto.replace("%", "").replace(" ", "")
    if "," in limpo and "." in limpo:
        limpo = limpo.replace(".", "").replace(",", ".")
    elif "," in limpo:
        limpo = limpo.replace(",", ".")
    try:
        num = float(limpo)
    except ValueError:
        return None
    if num != num or num < 0.0 or num > 100.0:
        return None
    return round(num, 2)


def _parse_competencia(valor: Any) -> tuple[int | None, int]:
    """Interpreta competência do e-Gestor AB retornando `(ano, mes_ordenacao)`.

    Exemplos aceitos: `202412`, `2024-12`, `12/2024`, `DEZ/2024`, `2024`.
    Quando apenas o ano é informado, usa `mes_ordenacao = 0` para priorizar competências
    mensais explícitas (ex.: dezembro) caso coexistam no mesmo arquivo.
    """
    norm = _normalizar_texto(valor or "")
    if not norm:
        return None, 0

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

    m3 = _RE_COMP_MES_PT.match(norm)
    if m3:
        mes_abrev = m3.group(1)
        if mes_abrev in _MESES_PT:
            return int(m3.group(2)), _MESES_PT[mes_abrev]

    m4 = _RE_ANO_4.match(norm)
    if m4:
        return int(m4.group(1)), 0

    return None, 0


def _detectar_delimitador(amostra_linhas: list[str]) -> str:
    melhor = ","
    melhor_score = -1
    for sep in ("\t", ";", ","):
        contagens = [linha.count(sep) for linha in amostra_linhas if linha.strip()]
        if contagens and max(contagens) > melhor_score:
            melhor_score = max(contagens)
            melhor = sep
    return melhor


def _eh_linha_cabecalho_datasus(colunas: list[str]) -> bool:
    chaves = {_normalizar_chave_coluna(c) for c in colunas}
    aliases_ibge = {
        "ibge",
        "co_municipio",
        "co_municipio_ibge",
        "codigo_ibge",
        "cod_ibge",
        "cod_municipio",
        "id_municipio",
    }
    return bool(chaves & aliases_ibge)


def _encontrar_coluna(mapa_colunas: dict[str, int], candidatos: Iterable[str]) -> int | None:
    for cand in candidatos:
        if cand in mapa_colunas:
            return mapa_colunas[cand]
    return None


def _encontrar_coluna_cobertura_ab(cabecalho: list[str]) -> int | None:
    """Localiza a coluna de cobertura de Atenção Básica / APS no layout e-Gestor AB."""
    chaves = [_normalizar_chave_coluna(c) for c in cabecalho]
    mapa = {k: i for i, k in enumerate(chaves)}

    exatas = (
        "cobertura_atencao_basica_pct",
        "cobertura_atencao_basica",
        "cobertura_ab_pct",
        "cobertura_ab",
        "cobertura_aps_pct",
        "cobertura_aps",
        "pc_cobertura_ab",
        "pc_cobertura_aps",
        "perc_cobertura_ab",
        "tx_cobertura_ab",
        "cobertura_estimada_ab",
        "cobertura_estimada_aps",
    )
    idx_exata = _encontrar_coluna(mapa, exatas)
    if idx_exata is not None:
        return idx_exata

    for idx, chave in enumerate(chaves):
        if "cobertura" in chave and any(
            termo in chave for termo in ("atencao_basica", "atencao_primaria", "_ab", "_aps", "ab_")
        ):
            return idx
        if chave.startswith("cobertura_estimada"):
            return idx
    return None


def normalizar_datasus_para_medicoes_onda1(
    linhas_onda1: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Converte linhas DataSUS/e-Gestor AB Onda 1 para registros de `medicoes_indicadores`.

    Ignora registros com `cobertura_atencao_basica_pct is None` (nunca fabrica zeros).
    """
    medicoes: list[dict[str, Any]] = []
    for row in linhas_onda1:
        val = row.get("cobertura_atencao_basica_pct")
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
                "indicador_codigo": INDICADOR_ATENCAO_BASICA,
                "ano_referencia": ano,
                "valor": float(val),
                "fonte": str(row.get("fonte") or FONTE_DATASUS_AB_PADRAO),
                "status_workflow": "validado",
            }
        )
    return medicoes


def parse_datasus_stream(
    stream: TextIO,
    *,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    fonte: str = FONTE_DATASUS_AB_PADRAO,
) -> dict[str, Any]:
    """Faz o parse de CSV/TSV oficial do e-Gestor AB / DataSUS a partir de stream em memória."""
    filtro_codigos: set[str] | None = None
    if codigos_ibge is not None:
        filtro_codigos = set()
        for raw in codigos_ibge:
            cod7, _ = converter_ibge_6_para_7(raw)
            if cod7:
                filtro_codigos.add(cod7)

    conteudo = stream.read()
    if conteudo.startswith("\ufeff"):
        conteudo = conteudo.lstrip("\ufeff")

    linhas_brutas = conteudo.splitlines()
    if not linhas_brutas:
        return {
            "linhas_onda1": [],
            "medicoes": [],
            "resumo": {
                "linhas_lidas": 0,
                "municipios_encontrados": 0,
                "registros_onda1": 0,
                "medicoes_validas": 0,
                "lacunas_preservadas": 0,
                "convertidos_ibge_6_para_7": 0,
            },
        }

    delimitador = _detectar_delimitador(linhas_brutas[:20])
    leitor = csv.reader(io.StringIO(conteudo), delimiter=delimitador)

    cabecalho: list[str] | None = None
    for idx_linha, row in enumerate(leitor):
        if _eh_linha_cabecalho_datasus(row):
            cabecalho = row
            break
        if idx_linha >= 25:
            break

    if cabecalho is None:
        raise ValueError(
            "Cabeçalho oficial do e-Gestor AB / DataSUS não identificado (esperada coluna IBGE)."
        )

    mapa_col = {_normalizar_chave_coluna(col): i for i, col in enumerate(cabecalho)}

    idx_ibge = _encontrar_coluna(
        mapa_col,
        (
            "ibge",
            "co_municipio",
            "co_municipio_ibge",
            "codigo_ibge",
            "cod_ibge",
            "cod_municipio",
            "id_municipio",
        ),
    )
    idx_nome = _encontrar_coluna(mapa_col, ("municipio", "no_municipio", "nome_municipio", "nome"))
    idx_uf = _encontrar_coluna(mapa_col, ("uf", "sg_uf", "estado", "sigla_uf"))
    idx_comp = _encontrar_coluna(
        mapa_col,
        ("competencia", "nu_comp", "comp", "mes_ano", "ano_mes", "ano_referencia", "ano"),
    )
    idx_ab = _encontrar_coluna_cobertura_ab(cabecalho)

    if idx_ab is None:
        raise ValueError(
            "Coluna de cobertura da Atenção Básica não identificada no arquivo e-Gestor AB / DataSUS."
        )

    # (codigo_ibge, ano) -> (mes_ordenacao, linha_onda1)
    acumulado: dict[tuple[str, int], tuple[int, dict[str, Any]]] = {}
    linhas_lidas = 0
    convertidos_6_para_7 = 0

    for row in leitor:
        if not row or not any(cell.strip() for cell in row):
            continue
        linhas_lidas += 1

        if idx_ibge is None or idx_ibge >= len(row):
            continue
        cod7, convertido = converter_ibge_6_para_7(row[idx_ibge])
        if not cod7:
            continue
        if filtro_codigos is not None and cod7 not in filtro_codigos:
            continue
        if convertido:
            convertidos_6_para_7 += 1

        comp_bruta = row[idx_comp].strip() if (idx_comp is not None and idx_comp < len(row)) else ""
        ano_val, mes_ord = _parse_competencia(comp_bruta)
        if ano_val is None:
            ano_val = ano_referencia_padrao
            mes_ord = 0
        if ano_val is None:
            continue

        nome_mun = row[idx_nome].strip() if (idx_nome is not None and idx_nome < len(row)) else ""
        uf_mun = row[idx_uf].strip().upper() if (idx_uf is not None and idx_uf < len(row)) else ""
        val_ab = _parse_percentual_ab(row[idx_ab]) if idx_ab < len(row) else None

        chave = (cod7, ano_val)
        anterior = acumulado.get(chave)
        nova_linha = {
            "codigo_ibge": cod7,
            "municipio": nome_mun or f"Município {cod7}",
            "uf": uf_mun[:2],
            "ano_referencia": ano_val,
            "competencia_referencia": comp_bruta or str(ano_val),
            "cobertura_atencao_basica_pct": val_ab,
            "fonte": fonte,
        }

        if anterior is None:
            acumulado[chave] = (mes_ord, nova_linha)
        else:
            mes_ant, linha_ant = anterior
            # Mantém a competência mais recente do ano (ex.: dez/2024 vence jan/2024);
            # em caso de empate, valor não-nulo prevalece sobre nulo.
            if mes_ord > mes_ant or (
                mes_ord == mes_ant
                and val_ab is not None
                and linha_ant["cobertura_atencao_basica_pct"] is None
            ):
                acumulado[chave] = (mes_ord, nova_linha)

    linhas_onda1 = [acumulado[k][1] for k in sorted(acumulado.keys())]
    medicoes = normalizar_datasus_para_medicoes_onda1(linhas_onda1)
    municipios_unicos = {r["codigo_ibge"] for r in linhas_onda1}
    lacunas = sum(1 for r in linhas_onda1 if r["cobertura_atencao_basica_pct"] is None)

    return {
        "linhas_onda1": linhas_onda1,
        "medicoes": medicoes,
        "resumo": {
            "linhas_lidas": linhas_lidas,
            "municipios_encontrados": len(municipios_unicos),
            "registros_onda1": len(linhas_onda1),
            "medicoes_validas": len(medicoes),
            "lacunas_preservadas": lacunas,
            "convertidos_ibge_6_para_7": convertidos_6_para_7,
        },
    }


def parse_datasus_arquivo(
    caminho_arquivo: str | Path,
    *,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    fonte: str = FONTE_DATASUS_AB_PADRAO,
) -> dict[str, Any]:
    """Lê um arquivo CSV/TSV oficial do e-Gestor AB / DataSUS e normaliza para Onda 1."""
    path = Path(caminho_arquivo)
    with path.open("r", encoding="utf-8-sig", errors="replace") as fh:
        return parse_datasus_stream(
            fh,
            codigos_ibge=codigos_ibge,
            ano_referencia_padrao=ano_referencia_padrao,
            fonte=fonte,
        )
