"""Parser oficial do Inep/MEC (IDEB Municipal — Anos Iniciais e Anos Finais).

Suporta exportações CSV/TSV oficiais do Inep (inclusive com linhas de cabeçalho
institucional antes da tabela, separadores `;`, `,` ou `\\t` e decimais com vírgula),
tanto no formato largo oficial (`VL_OBSERVADO_2019`, `VL_OBSERVADO_2021`,
`VL_OBSERVADO_2023`) quanto em formato consolidado com ambas as etapas.

Regras metodológicas estritas:
- Apenas edições bienais oficiais do IDEB (2019, 2021, 2023 por padrão).
- Nunca interpola anos pares (2020, 2022, 2024) nem fabrica valores ausentes.
- Células vazias, `-`, `ND` ou fora do intervalo `[0, 10]` permanecem `None`.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from pathlib import Path
from typing import Any, Iterable, Literal, TextIO

CICLOS_BIENAIS_IDEB_PADRAO: tuple[int, ...] = (2019, 2021, 2023)
FONTE_INEP_IDEB_PADRAO = "Inep / MEC (IDEB Rede Municipal)"

INDICADOR_IDEB_INICIAIS = "IDEB_ANOS_INICIAIS"
INDICADOR_IDEB_FINAIS = "IDEB_ANOS_FINAIS"

EtapaIdeb = Literal["auto", "anos_iniciais", "anos_finais"]

_VALORES_NULOS = {"", "-", "--", "---", "nd", "n/d", "na", "n/a", "null", "none", "*", "..."}

_RE_ANO_EM_COLUNA = re.compile(r"(20\d{2})")
_RE_COLUNA_INICIAIS = re.compile(
    r"(?:ideb.*iniciais|anos[_\s-]*iniciais|\bai\b|vl[_\s-]*observado[_\s-]*ai)",
    re.IGNORECASE,
)
_RE_COLUNA_FINAIS = re.compile(
    r"(?:ideb.*finais|anos[_\s-]*finais|\baf\b|vl[_\s-]*observado[_\s-]*af)",
    re.IGNORECASE,
)
_RE_COLUNA_OBSERVADO = re.compile(
    r"(?:vl[_\s-]*observado|ideb[_\s-]*observado|^ideb[_\s-]*20\d{2}$)",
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


def _normalizar_codigo_ibge(valor: Any) -> str | None:
    limpo = re.sub(r"\D+", "", str(valor or "").strip())
    if len(limpo) == 7:
        return limpo
    return None


def _parse_nota_ideb(valor: Any) -> float | None:
    """Converte nota IDEB aceitando vírgula ou ponto decimal; retorna `None` se ausente/inválida."""
    if valor is None or isinstance(valor, bool):
        return None
    bruto = str(valor).strip()
    if _normalizar_texto(bruto) in _VALORES_NULOS:
        return None
    normalizado = bruto.replace(",", ".")
    try:
        num = float(normalizado)
    except ValueError:
        return None
    if num != num or num < 0.0 or num > 10.0:
        return None
    return round(num, 2)


def _detectar_delimitador(amostra_linhas: list[str]) -> str:
    candidatos = ["\t", ";", ","]
    melhor = ","
    melhor_score = -1
    for sep in candidatos:
        contagens = [linha.count(sep) for linha in amostra_linhas if linha.strip()]
        if not contagens:
            continue
        score = max(contagens)
        if score > melhor_score:
            melhor_score = score
            melhor = sep
    return melhor


def _eh_linha_cabecalho(colunas: list[str]) -> bool:
    chaves = {_normalizar_chave_coluna(c) for c in colunas}
    aliases_ibge = {"co_municipio", "id_municipio", "codigo_ibge", "cod_ibge", "cod_municipio"}
    return bool(chaves & aliases_ibge)


def _encontrar_coluna(mapa_colunas: dict[str, int], candidatos: Iterable[str]) -> int | None:
    for cand in candidatos:
        if cand in mapa_colunas:
            return mapa_colunas[cand]
    return None


def _classificar_rede(valor_rede: str | None) -> tuple[bool, int]:
    """Classifica rede de ensino: retorna `(aceita, prioridade)`.

    Prioridade maior vence quando o mesmo município traz linhas de `Municipal` e `Pública`.
    """
    if valor_rede is None or not str(valor_rede).strip():
        return True, 2
    norm = _normalizar_texto(valor_rede)
    if "municipal" in norm:
        return True, 3
    if "publica" in norm:
        return True, 1
    return False, 0


def _detectar_etapa_texto(valor: str | None) -> Literal["anos_iniciais", "anos_finais"] | None:
    if not valor:
        return None
    norm = _normalizar_texto(valor)
    if "inicial" in norm or "iniciais" in norm or norm in {"ai", "1_5", "1o_ao_5o", "4a_serie"}:
        return "anos_iniciais"
    if "final" in norm or "finais" in norm or norm in {"af", "6_9", "6o_ao_9o", "8a_serie"}:
        return "anos_finais"
    return None


def _identificar_colunas_largas(
    cabecalho: list[str],
    etapa_arquivo: EtapaIdeb,
    ciclos_validos: set[int],
) -> list[tuple[int, Literal["anos_iniciais", "anos_finais"], int]]:
    """Mapeia colunas largas (ex.: `VL_OBSERVADO_2019`, `IDEB_ANOS_INICIAIS_2023`)."""
    mapeadas: list[tuple[int, Literal["anos_iniciais", "anos_finais"], int]] = []
    for idx, nome_bruto in enumerate(cabecalho):
        chave = _normalizar_chave_coluna(nome_bruto)
        match_ano = _RE_ANO_EM_COLUNA.search(chave)
        if not match_ano:
            continue
        ano = int(match_ano.group(1))
        # Regra bienal estrita: ignora anos pares (2020, 2022, 2024) ou fora da lista oficial.
        if ano not in ciclos_validos:
            continue
        # Ignora colunas de projeção/meta oficial (queremos apenas o IDEB observado).
        if "projecao" in chave or "meta" in chave:
            continue

        etapa_col: Literal["anos_iniciais", "anos_finais"] | None = None
        if _RE_COLUNA_INICIAIS.search(chave):
            etapa_col = "anos_iniciais"
        elif _RE_COLUNA_FINAIS.search(chave):
            etapa_col = "anos_finais"
        elif _RE_COLUNA_OBSERVADO.search(chave):
            if etapa_arquivo in ("anos_iniciais", "anos_finais"):
                etapa_col = etapa_arquivo
            else:
                etapa_col = "anos_iniciais"

        if etapa_col is not None:
            mapeadas.append((idx, etapa_col, ano))
    return mapeadas


def normalizar_para_medicoes_onda1(
    linhas_onda1: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Converte linhas no formato Onda 1 para registros normalizados de `medicoes_indicadores`.

    Ignora explicitamente valores `None` (nunca fabrica zeros para lacunas).
    """
    medicoes: list[dict[str, Any]] = []
    for row in linhas_onda1:
        cod = _normalizar_codigo_ibge(row.get("codigo_ibge"))
        ano = row.get("ano_referencia")
        if not cod or not isinstance(ano, int):
            continue
        fonte = str(row.get("fonte") or FONTE_INEP_IDEB_PADRAO)
        municipio = str(row.get("municipio") or f"Município {cod}")
        uf = str(row.get("uf") or "")[:2].upper()

        pares_col_ind = (
            ("ideb_anos_iniciais", INDICADOR_IDEB_INICIAIS),
            ("ideb_anos_finais", INDICADOR_IDEB_FINAIS),
        )
        for campo, ind_codigo in pares_col_ind:
            val = row.get(campo)
            if val is None:
                continue
            medicoes.append(
                {
                    "codigo_ibge": cod,
                    "municipio": municipio,
                    "uf": uf,
                    "indicador_codigo": ind_codigo,
                    "ano_referencia": ano,
                    "valor": float(val),
                    "fonte": fonte,
                    "status_workflow": "validado",
                }
            )
    return medicoes


def parse_inep_ideb_stream(
    stream: TextIO,
    *,
    etapa: EtapaIdeb = "auto",
    codigos_ibge: Iterable[str] | None = None,
    ciclos_bienais: Iterable[int] = CICLOS_BIENAIS_IDEB_PADRAO,
    aceitar_rede_publica: bool = True,
    fonte: str = FONTE_INEP_IDEB_PADRAO,
) -> dict[str, Any]:
    """Faz o parse de um CSV/TSV oficial do Inep/IDEB a partir de um stream em memória ou arquivo.

    Retorna:
    - `linhas_onda1`: lista ordenada por `(codigo_ibge, ano_referencia)` contendo
      `ideb_anos_iniciais` e `ideb_anos_finais` (com `None` para ausências reais).
    - `medicoes`: lista normalizada pronta para `upsert_medicoes_em_lote` (somente notas válidas).
    - `resumo`: contadores de linhas lidas, municípios válidos, anos aceitos e lacunas preservadas.
    """
    ciclos_validos = {int(a) for a in ciclos_bienais if int(a) % 2 == 1}
    filtro_codigos: set[str] | None = None
    if codigos_ibge is not None:
        filtro_codigos = {
            cod for raw in codigos_ibge if (cod := _normalizar_codigo_ibge(raw)) is not None
        }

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
                "medicoes_validas": 0,
                "lacunas_preservadas": 0,
                "ciclos_bienais": sorted(ciclos_validos),
            },
        }

    delimitador = _detectar_delimitador(linhas_brutas[:20])
    leitor = csv.reader(io.StringIO(conteudo), delimiter=delimitador)

    cabecalho: list[str] | None = None
    for idx_linha, row in enumerate(leitor):
        if _eh_linha_cabecalho(row):
            cabecalho = row
            break
        if idx_linha >= 25:
            break

    if cabecalho is None:
        raise ValueError(
            "Cabeçalho oficial do Inep/IDEB não identificado (esperada coluna CO_MUNICIPIO ou codigo_ibge)."
        )

    mapa_col = {_normalizar_chave_coluna(col): i for i, col in enumerate(cabecalho)}

    idx_ibge = _encontrar_coluna(
        mapa_col,
        ("co_municipio", "id_municipio", "codigo_ibge", "cod_ibge", "cod_municipio"),
    )
    idx_nome = _encontrar_coluna(mapa_col, ("no_municipio", "municipio", "nome_municipio", "nome"))
    idx_uf = _encontrar_coluna(mapa_col, ("sg_uf", "uf", "sigla_uf"))
    idx_rede = _encontrar_coluna(mapa_col, ("rede", "dependencia_administrativa", "tp_dependencia"))
    idx_ano = _encontrar_coluna(mapa_col, ("ano_referencia", "ano", "nu_ano", "edicao"))
    idx_etapa = _encontrar_coluna(mapa_col, ("etapa", "etapa_ensino", "ciclo"))
    idx_ai_simples = _encontrar_coluna(mapa_col, ("ideb_anos_iniciais", "anos_iniciais"))
    idx_af_simples = _encontrar_coluna(mapa_col, ("ideb_anos_finais", "anos_finais"))
    idx_valor_simples = _encontrar_coluna(mapa_col, ("ideb", "vl_observado", "nota", "valor"))

    colunas_largas = _identificar_colunas_largas(cabecalho, etapa, ciclos_validos)

    # Estrutura acumulada: (codigo_ibge, ano) -> metadados + notas por etapa com prioridade de rede
    acumulado: dict[tuple[str, int], dict[str, Any]] = {}
    prioridades: dict[tuple[str, int, str], int] = {}
    linhas_lidas = 0

    def _registrar_valor(
        cod: str,
        ano: int,
        nome_mun: str,
        uf_mun: str,
        campo_etapa: Literal["ideb_anos_iniciais", "ideb_anos_finais"],
        valor: float | None,
        prio_rede: int,
    ) -> None:
        chave_par = (cod, ano)
        if chave_par not in acumulado:
            acumulado[chave_par] = {
                "codigo_ibge": cod,
                "municipio": nome_mun or f"Município {cod}",
                "uf": uf_mun[:2].upper(),
                "ano_referencia": ano,
                "ideb_anos_iniciais": None,
                "ideb_anos_finais": None,
                "fonte": fonte,
            }
        else:
            if nome_mun and acumulado[chave_par]["municipio"].startswith("Município "):
                acumulado[chave_par]["municipio"] = nome_mun
            if uf_mun and not acumulado[chave_par]["uf"]:
                acumulado[chave_par]["uf"] = uf_mun[:2].upper()

        chave_prio = (cod, ano, campo_etapa)
        prio_anterior = prioridades.get(chave_prio, -1)
        if valor is None:
            return
        if prio_rede >= prio_anterior:
            acumulado[chave_par][campo_etapa] = valor
            prioridades[chave_prio] = prio_rede

    for row in leitor:
        if not row or not any(cell.strip() for cell in row):
            continue
        linhas_lidas += 1

        if idx_ibge is None or idx_ibge >= len(row):
            continue
        cod = _normalizar_codigo_ibge(row[idx_ibge])
        if not cod:
            continue
        if filtro_codigos is not None and cod not in filtro_codigos:
            continue

        rede_val = row[idx_rede].strip() if (idx_rede is not None and idx_rede < len(row)) else None
        rede_aceita, prio_rede = _classificar_rede(rede_val)
        if not rede_aceita:
            continue
        if prio_rede == 1 and not aceitar_rede_publica:
            continue

        nome_mun = row[idx_nome].strip() if (idx_nome is not None and idx_nome < len(row)) else ""
        uf_mun = row[idx_uf].strip().upper() if (idx_uf is not None and idx_uf < len(row)) else ""

        if colunas_largas:
            for col_idx, etapa_col, ano_col in colunas_largas:
                if col_idx >= len(row):
                    continue
                nota = _parse_nota_ideb(row[col_idx])
                campo = (
                    "ideb_anos_iniciais" if etapa_col == "anos_iniciais" else "ideb_anos_finais"
                )
                _registrar_valor(cod, ano_col, nome_mun, uf_mun, campo, nota, prio_rede)
        elif idx_ano is not None and idx_ano < len(row):
            ano_str = re.sub(r"\D+", "", row[idx_ano].strip())
            if len(ano_str) != 4:
                continue
            ano_val = int(ano_str)
            if ano_val not in ciclos_validos:
                continue

            if idx_ai_simples is not None or idx_af_simples is not None:
                if idx_ai_simples is not None and idx_ai_simples < len(row):
                    _registrar_valor(
                        cod,
                        ano_val,
                        nome_mun,
                        uf_mun,
                        "ideb_anos_iniciais",
                        _parse_nota_ideb(row[idx_ai_simples]),
                        prio_rede,
                    )
                if idx_af_simples is not None and idx_af_simples < len(row):
                    _registrar_valor(
                        cod,
                        ano_val,
                        nome_mun,
                        uf_mun,
                        "ideb_anos_finais",
                        _parse_nota_ideb(row[idx_af_simples]),
                        prio_rede,
                    )
            elif idx_valor_simples is not None and idx_valor_simples < len(row):
                etapa_linha = (
                    _detectar_etapa_texto(row[idx_etapa])
                    if (idx_etapa is not None and idx_etapa < len(row))
                    else None
                )
                etapa_final = etapa_linha or (
                    etapa if etapa in ("anos_iniciais", "anos_finais") else "anos_iniciais"
                )
                campo = (
                    "ideb_anos_iniciais" if etapa_final == "anos_iniciais" else "ideb_anos_finais"
                )
                _registrar_valor(
                    cod,
                    ano_val,
                    nome_mun,
                    uf_mun,
                    campo,
                    _parse_nota_ideb(row[idx_valor_simples]),
                    prio_rede,
                )

    linhas_onda1 = [acumulado[k] for k in sorted(acumulado.keys())]
    medicoes = normalizar_para_medicoes_onda1(linhas_onda1)
    municipios_unicos = {r["codigo_ibge"] for r in linhas_onda1}
    lacunas = sum(
        (1 if r["ideb_anos_iniciais"] is None else 0) + (1 if r["ideb_anos_finais"] is None else 0)
        for r in linhas_onda1
    )

    return {
        "linhas_onda1": linhas_onda1,
        "medicoes": medicoes,
        "resumo": {
            "linhas_lidas": linhas_lidas,
            "municipios_encontrados": len(municipios_unicos),
            "registros_onda1": len(linhas_onda1),
            "medicoes_validas": len(medicoes),
            "lacunas_preservadas": lacunas,
            "ciclos_bienais": sorted(ciclos_validos),
        },
    }


def mesclar_resultados_inep(
    *resultados: dict[str, Any],
    fonte: str = FONTE_INEP_IDEB_PADRAO,
) -> dict[str, Any]:
    """Mescla resultados de dois arquivos separados (ex.: Anos Iniciais + Anos Finais)."""
    combinado: dict[tuple[str, int], dict[str, Any]] = {}
    total_lidas = 0
    ciclos_set: set[int] = set()

    for res in resultados:
        total_lidas += int(res.get("resumo", {}).get("linhas_lidas", 0))
        for ano in res.get("resumo", {}).get("ciclos_bienais", []):
            ciclos_set.add(int(ano))
        for row in res.get("linhas_onda1", []):
            chave = (str(row["codigo_ibge"]), int(row["ano_referencia"]))
            atual = combinado.get(chave)
            if atual is None:
                combinado[chave] = {
                    "codigo_ibge": chave[0],
                    "municipio": row.get("municipio") or f"Município {chave[0]}",
                    "uf": str(row.get("uf") or "")[:2].upper(),
                    "ano_referencia": chave[1],
                    "ideb_anos_iniciais": row.get("ideb_anos_iniciais"),
                    "ideb_anos_finais": row.get("ideb_anos_finais"),
                    "fonte": row.get("fonte") or fonte,
                }
            else:
                if row.get("ideb_anos_iniciais") is not None:
                    atual["ideb_anos_iniciais"] = row["ideb_anos_iniciais"]
                if row.get("ideb_anos_finais") is not None:
                    atual["ideb_anos_finais"] = row["ideb_anos_finais"]
                if row.get("municipio") and atual["municipio"].startswith("Município "):
                    atual["municipio"] = row["municipio"]
                if row.get("uf") and not atual["uf"]:
                    atual["uf"] = str(row["uf"])[:2].upper()

    linhas_onda1 = [combinado[k] for k in sorted(combinado.keys())]
    medicoes = normalizar_para_medicoes_onda1(linhas_onda1)
    municipios_unicos = {r["codigo_ibge"] for r in linhas_onda1}
    lacunas = sum(
        (1 if r["ideb_anos_iniciais"] is None else 0) + (1 if r["ideb_anos_finais"] is None else 0)
        for r in linhas_onda1
    )
    return {
        "linhas_onda1": linhas_onda1,
        "medicoes": medicoes,
        "resumo": {
            "linhas_lidas": total_lidas,
            "municipios_encontrados": len(municipios_unicos),
            "registros_onda1": len(linhas_onda1),
            "medicoes_validas": len(medicoes),
            "lacunas_preservadas": lacunas,
            "ciclos_bienais": sorted(ciclos_set or CICLOS_BIENAIS_IDEB_PADRAO),
        },
    }


def parse_inep_ideb_arquivo(
    caminho_arquivo: str | Path,
    *,
    caminho_arquivo_finais: str | Path | None = None,
    etapa: EtapaIdeb = "auto",
    codigos_ibge: Iterable[str] | None = None,
    ciclos_bienais: Iterable[int] = CICLOS_BIENAIS_IDEB_PADRAO,
    aceitar_rede_publica: bool = True,
    fonte: str = FONTE_INEP_IDEB_PADRAO,
) -> dict[str, Any]:
    """Lê um ou dois arquivos CSV/TSV oficiais do Inep/IDEB (ex.: Anos Iniciais e Finais)."""
    path_principal = Path(caminho_arquivo)
    etapa_principal: EtapaIdeb = (
        "anos_iniciais" if (caminho_arquivo_finais is not None and etapa == "auto") else etapa
    )
    with path_principal.open("r", encoding="utf-8-sig", errors="replace") as fh:
        res_principal = parse_inep_ideb_stream(
            fh,
            etapa=etapa_principal,
            codigos_ibge=codigos_ibge,
            ciclos_bienais=ciclos_bienais,
            aceitar_rede_publica=aceitar_rede_publica,
            fonte=fonte,
        )

    if caminho_arquivo_finais is None:
        return res_principal

    path_finais = Path(caminho_arquivo_finais)
    with path_finais.open("r", encoding="utf-8-sig", errors="replace") as fh_finais:
        res_finais = parse_inep_ideb_stream(
            fh_finais,
            etapa="anos_finais",
            codigos_ibge=codigos_ibge,
            ciclos_bienais=ciclos_bienais,
            aceitar_rede_publica=aceitar_rede_publica,
            fonte=fonte,
        )

    return mesclar_resultados_inep(res_principal, res_finais, fonte=fonte)
