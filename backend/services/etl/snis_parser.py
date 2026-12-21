"""Parser oficial do SNIS / SINISA (Cobertura de Esgoto Sanitário Municipal).

Lê exportações CSV/TSV oficiais do SNIS (ex.: coluna `IN056` / `IN015` / `IN024`) ou
SINISA (`IES0001` / `cobertura_esgoto_pct`), tratando:
- Cabeçalhos institucionais antes da tabela real e separadores `;`, `,` ou `\\t`.
- Conversão automática de código IBGE de **6 dígitos para 7 dígitos** (padrão oficial
  módulo 10 do IBGE + tabela de exceções históricas), mantendo códigos de 7 dígitos intactos.
- Preservação estrita de lacunas como `None` (zero estimativa ou preenchimento artificial).
- Normalização para o formato de linhas da Onda 1 do CitInsight (`COLETA_ESGOTO_PCT`).
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable, TextIO

INDICADOR_COLETA_ESGOTO = "COLETA_ESGOTO_PCT"
FONTE_SNIS_PADRAO = "SNIS / SINISA (Saneamento Municipal)"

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
    "nao se aplica",
}

# Exceções históricas oficiais do IBGE cujo 7º dígito diverge da regra padrão módulo 10.
_EXCECOES_DV_IBGE: dict[str, str] = {
    "220191": "2201919",  # Bom Princípio do Piauí (PI)
    "261153": "2611533",  # Quixaba (PE)
    "311783": "3117836",  # Cônego Marinho (MG)
    "315213": "3152131",  # Ponto Chique (MG)
    "430587": "4305871",  # Coronel Pilar (RS)
    "520393": "5203939",  # Buriti de Goiás (GO)
    "520396": "5203962",  # Buritinópolis (GO)
}

_PESOS_IBGE_DV = (1, 2, 1, 2, 1, 2)
_RE_ANO_4_DIGITOS = re.compile(r"(19\d{2}|20\d{2})")
_RE_COLUNA_ESGOTO_LARGA = re.compile(
    r"(?:in056|in015|in024|ies0001|cobertura_esgoto|coleta_esgoto|atendimento_esgoto|esgoto).*?(20\d{2})",
    re.IGNORECASE,
)


def _normalizar_texto(texto: str) -> str:
    sem_acentos = "".join(
        ch for ch in unicodedata.normalize("NFKD", str(texto)) if not unicodedata.combining(ch)
    )
    return re.sub(r"\s+", " ", sem_acentos).strip().lower()


def _normalizar_chave_coluna(coluna: str) -> str:
    limpa = _normalizar_texto(coluna.replace("\ufeff", ""))
    return re.sub(r"[^a-z0-9]+", "_", limpa).strip("_")


def calcular_dv_ibge(codigo_6_digitos: str) -> str:
    """Calcula o dígito verificador oficial do IBGE (módulo 10, pesos 1-2-1-2-1-2)."""
    if codigo_6_digitos in _EXCECOES_DV_IBGE:
        return _EXCECOES_DV_IBGE[codigo_6_digitos][-1]
    soma = 0
    for digito_ch, peso in zip(codigo_6_digitos, _PESOS_IBGE_DV):
        prod = int(digito_ch) * peso
        soma += (prod // 10) + (prod % 10)
    dv = (10 - (soma % 10)) % 10
    return str(dv)


def converter_ibge_6_para_7(valor: Any) -> tuple[str | None, bool]:
    """Normaliza código IBGE para 7 dígitos; retorna `(codigo_7, foi_convertido_de_6)`."""
    digitos = re.sub(r"\D+", "", str(valor or "").strip())
    if len(digitos) == 7:
        return digitos, False
    if len(digitos) == 6:
        if digitos in _EXCECOES_DV_IBGE:
            return _EXCECOES_DV_IBGE[digitos], True
        return f"{digitos}{calcular_dv_ibge(digitos)}", True
    return None, False


def _parse_percentual(valor: Any) -> float | None:
    """Converte percentual (vírgula ou ponto, com ou sem `%`); retorna `None` se ausente/inválido."""
    if valor is None or isinstance(valor, bool):
        return None
    bruto = str(valor).strip()
    if _normalizar_texto(bruto) in _VALORES_NULOS:
        return None
    limpo = bruto.replace("%", "").replace(" ", "")
    # Trata milhar brasileiro (ex.: "1.000,00") vs decimal padrão ("50,8" ou "50.8")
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


def _detectar_delimitador(amostra_linhas: list[str]) -> str:
    melhor = ","
    melhor_score = -1
    for sep in ("\t", ";", ","):
        contagens = [linha.count(sep) for linha in amostra_linhas if linha.strip()]
        if contagens and max(contagens) > melhor_score:
            melhor_score = max(contagens)
            melhor = sep
    return melhor


def _eh_linha_cabecalho_snis(colunas: list[str]) -> bool:
    chaves = {_normalizar_chave_coluna(c) for c in colunas}
    aliases_ibge = {
        "codigo_ibge",
        "co_municipio",
        "codigo_do_municipio",
        "codigo_municipio",
        "cod_municipio",
        "cod_ibge",
        "id_municipio",
        "ibge",
    }
    return bool(chaves & aliases_ibge)


def _encontrar_coluna(mapa_colunas: dict[str, int], candidatos: Iterable[str]) -> int | None:
    for cand in candidatos:
        if cand in mapa_colunas:
            return mapa_colunas[cand]
    return None


def _encontrar_coluna_esgoto(cabecalho: list[str]) -> int | None:
    """Localiza a coluna de cobertura de esgoto sanitário por prioridade oficial SNIS/SINISA."""
    chaves = [_normalizar_chave_coluna(c) for c in cabecalho]
    mapa = {k: i for i, k in enumerate(chaves)}

    exatas = (
        "cobertura_esgoto_pct",
        "coleta_esgoto_pct",
        "atendimento_esgoto_pct",
        "in056",
        "in056_ae",
        "in056_indice_de_atendimento_total_de_esgoto_referido_aos_municipios_atendidos_com_agua",
        "ies0001",
        "ind_es001",
        "in024",
        "in024_ae",
        "in015",
        "in015_ae",
        "indice_atendimento_esgoto",
        "esgoto_pct",
    )
    idx_exata = _encontrar_coluna(mapa, exatas)
    if idx_exata is not None:
        return idx_exata

    for idx, chave in enumerate(chaves):
        if any(chave.startswith(prefix) for prefix in ("in056_", "in024_", "in015_", "ies0001_")):
            if not _RE_ANO_4_DIGITOS.search(chave):
                return idx
        if "esgoto" in chave and any(
            termo in chave for termo in ("cobertura", "atendimento", "coleta", "indice", "pct", "perc")
        ):
            if not _RE_ANO_4_DIGITOS.search(chave):
                return idx
    return None


def _identificar_colunas_largas_esgoto(cabecalho: list[str]) -> list[tuple[int, int]]:
    """Detecta colunas largas por ano (ex.: `IN056_2022`, `COBERTURA_ESGOTO_2023`)."""
    encontradas: list[tuple[int, int]] = []
    for idx, nome in enumerate(cabecalho):
        chave = _normalizar_chave_coluna(nome)
        m = _RE_COLUNA_ESGOTO_LARGA.search(chave)
        if m:
            encontradas.append((idx, int(m.group(1))))
    return encontradas


def normalizar_snis_para_medicoes_onda1(
    linhas_onda1: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Converte linhas SNIS Onda 1 para registros normalizados de `medicoes_indicadores`.

    Ignora registros com `cobertura_esgoto_pct is None` (nunca fabrica zeros).
    """
    medicoes: list[dict[str, Any]] = []
    for row in linhas_onda1:
        val = row.get("cobertura_esgoto_pct")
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
                "indicador_codigo": INDICADOR_COLETA_ESGOTO,
                "ano_referencia": ano,
                "valor": float(val),
                "fonte": str(row.get("fonte") or FONTE_SNIS_PADRAO),
                "status_workflow": "validado",
            }
        )
    return medicoes


def parse_snis_stream(
    stream: TextIO,
    *,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    fonte: str = FONTE_SNIS_PADRAO,
) -> dict[str, Any]:
    """Faz o parse de CSV/TSV oficial do SNIS/SINISA a partir de stream em memória ou arquivo."""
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
        if _eh_linha_cabecalho_snis(row):
            cabecalho = row
            break
        if idx_linha >= 25:
            break

    if cabecalho is None:
        raise ValueError(
            "Cabeçalho oficial do SNIS/SINISA não identificado (esperada coluna de código IBGE)."
        )

    mapa_col = {_normalizar_chave_coluna(col): i for i, col in enumerate(cabecalho)}

    idx_ibge = _encontrar_coluna(
        mapa_col,
        (
            "codigo_ibge",
            "co_municipio",
            "codigo_do_municipio",
            "codigo_municipio",
            "cod_municipio",
            "cod_ibge",
            "id_municipio",
            "ibge",
        ),
    )
    idx_nome = _encontrar_coluna(mapa_col, ("municipio", "no_municipio", "nome_municipio", "nome"))
    idx_uf = _encontrar_coluna(mapa_col, ("estado", "sg_uf", "uf", "sigla_uf"))
    idx_ano = _encontrar_coluna(
        mapa_col,
        ("ano_de_referencia", "ano_referencia", "ano", "nu_ano", "exercicio"),
    )
    idx_esgoto = _encontrar_coluna_esgoto(cabecalho)
    colunas_largas = _identificar_colunas_largas_esgoto(cabecalho)

    if idx_esgoto is None and not colunas_largas:
        raise ValueError(
            "Coluna de cobertura de esgoto sanitário não identificada no arquivo SNIS/SINISA."
        )

    acumulado: dict[tuple[str, int], dict[str, Any]] = {}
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

        nome_mun = row[idx_nome].strip() if (idx_nome is not None and idx_nome < len(row)) else ""
        uf_mun = row[idx_uf].strip().upper() if (idx_uf is not None and idx_uf < len(row)) else ""

        if colunas_largas:
            for col_idx, ano_col in colunas_largas:
                if col_idx >= len(row):
                    continue
                val_pct = _parse_percentual(row[col_idx])
                chave = (cod7, ano_col)
                if chave not in acumulado or val_pct is not None:
                    acumulado[chave] = {
                        "codigo_ibge": cod7,
                        "municipio": nome_mun or f"Município {cod7}",
                        "uf": uf_mun[:2],
                        "ano_referencia": ano_col,
                        "cobertura_esgoto_pct": val_pct,
                        "fonte": fonte,
                    }
        else:
            ano_val: int | None = None
            if idx_ano is not None and idx_ano < len(row):
                match_ano = _RE_ANO_4_DIGITOS.search(row[idx_ano].strip())
                if match_ano:
                    ano_val = int(match_ano.group(1))
            if ano_val is None:
                ano_val = ano_referencia_padrao
            if ano_val is None:
                continue

            val_pct = (
                _parse_percentual(row[idx_esgoto])
                if (idx_esgoto is not None and idx_esgoto < len(row))
                else None
            )
            chave = (cod7, ano_val)
            if chave not in acumulado or val_pct is not None:
                acumulado[chave] = {
                    "codigo_ibge": cod7,
                    "municipio": nome_mun or f"Município {cod7}",
                    "uf": uf_mun[:2],
                    "ano_referencia": ano_val,
                    "cobertura_esgoto_pct": val_pct,
                    "fonte": fonte,
                }

    linhas_onda1 = [acumulado[k] for k in sorted(acumulado.keys())]
    medicoes = normalizar_snis_para_medicoes_onda1(linhas_onda1)
    municipios_unicos = {r["codigo_ibge"] for r in linhas_onda1}
    lacunas = sum(1 for r in linhas_onda1 if r["cobertura_esgoto_pct"] is None)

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


def parse_snis_arquivo(
    caminho_arquivo: str | Path,
    *,
    codigos_ibge: Iterable[str] | None = None,
    ano_referencia_padrao: int | None = None,
    fonte: str = FONTE_SNIS_PADRAO,
) -> dict[str, Any]:
    """Lê um arquivo CSV/TSV oficial do SNIS/SINISA e normaliza para o padrão Onda 1."""
    path = Path(caminho_arquivo)
    with path.open("r", encoding="utf-8-sig", errors="replace") as fh:
        return parse_snis_stream(
            fh,
            codigos_ibge=codigos_ibge,
            ano_referencia_padrao=ano_referencia_padrao,
            fonte=fonte,
        )
