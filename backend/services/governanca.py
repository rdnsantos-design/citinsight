"""Serviços de consulta somente leitura para governança por secretarias (Joinville 4209102)."""

from __future__ import annotations

from typing import Any

from .benchmark import INDICADORES_PUBLICOS_META
from .governanca_seed import PASTAS_RETIRADAS
from .indices import CATALOGO_INDICADORES_CANONICOS, ORDEM_INDICES_OFICIAIS

MUNICIPIO_IBGE_JOINVILLE = "4209102"

_META_CANONICOS_POR_CODIGO: dict[str, dict[str, Any]] = {
    str(item["indicador_codigo"]).strip(): {
        "nome": str(item["indicador_nome"]),
        "torre": "torre1" if str(item["torre"]).upper() == "TORRE_1" else "torre2",
        "fonte_padrao": str(item["fonte_oficial"]),
    }
    for item in CATALOGO_INDICADORES_CANONICOS
}


def _normalizar_corresponsaveis(bruto: Any) -> list[str]:
    """Normaliza a lista JSON de siglas corresponsáveis em maiúsculas, sem duplicatas nem Pastas retiradas."""
    if not isinstance(bruto, list):
        return []
    saida: list[str] = []
    vistos: set[str] = set()
    for item in bruto:
        sigla = str(item).strip().upper()
        if sigla and sigla not in vistos and sigla not in PASTAS_RETIRADAS:
            vistos.add(sigla)
            saida.append(sigla)
    return saida


def _serializar_vinculo(
    gov: dict[str, Any],
    sigla_por_id: dict[int, str],
    papel: str,
    indices_por_indicador: dict[str, list[str]] | None = None,
) -> dict[str, Any]:
    codigo = str(gov["indicador_codigo"])
    meta = INDICADORES_PUBLICOS_META.get(codigo) or _META_CANONICOS_POR_CODIGO.get(codigo, {})
    resp_id = int(gov["secretaria_responsavel_id"])
    indices_impactados = list((indices_por_indicador or {}).get(codigo, []))
    return {
        "id": int(gov["id"]),
        "indicador_codigo": codigo,
        "indicador_nome": str(meta.get("nome", codigo)),
        "torre": str(meta.get("torre", "torre1")),
        "fonte_padrao": str(meta.get("fonte_padrao", "Dados Públicos/Abertos")),
        "municipio_ibge": str(gov.get("municipio_ibge") or MUNICIPIO_IBGE_JOINVILLE),
        "safra_referencia": str(gov.get("safra_referencia") or "2024"),
        "secretaria_responsavel_id": resp_id,
        "secretaria_responsavel_sigla": sigla_por_id.get(resp_id, ""),
        "secretarias_corresponsaveis": _normalizar_corresponsaveis(
            gov.get("secretarias_corresponsaveis")
        ),
        "observacao_metodologica": gov.get("observacao_metodologica"),
        "updated_at": gov.get("updated_at"),
        "papel": papel,
        "indices_impactados": indices_impactados,
    }


def _ordenar_secretarias(secretarias: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ordem_tipo = {"DIRETA": 0, "INDIRETA": 1}
    return sorted(
        secretarias,
        key=lambda s: (ordem_tipo.get(str(s["tipo"]).upper(), 9), str(s["sigla"]).upper()),
    )


def montar_lista_secretarias(
    secretarias: list[dict[str, Any]],
    governancas: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Lista todas as secretarias ativas ordenadas por tipo (DIRETA, INDIRETA) e sigla com contagens."""
    ativas = _ordenar_secretarias([s for s in secretarias if bool(s.get("ativa", True))])

    resp_por_id: dict[int, int] = {}
    corresp_por_sigla: dict[str, int] = {}

    for gov in governancas:
        resp_id = int(gov["secretaria_responsavel_id"])
        resp_por_id[resp_id] = resp_por_id.get(resp_id, 0) + 1
        for sigla in _normalizar_corresponsaveis(gov.get("secretarias_corresponsaveis")):
            corresp_por_sigla[sigla] = corresp_por_sigla.get(sigla, 0) + 1

    resultado: list[dict[str, Any]] = []
    for sec in ativas:
        sec_id = int(sec["id"])
        sigla = str(sec["sigla"]).strip().upper()
        qtd_resp = resp_por_id.get(sec_id, 0)
        qtd_corresp = corresp_por_sigla.get(sigla, 0)
        resultado.append(
            {
                "id": sec_id,
                "sigla": sigla,
                "nome": str(sec["nome"]),
                "tipo": str(sec["tipo"]).upper(),
                "ativa": bool(sec.get("ativa", True)),
                "created_at": sec.get("created_at"),
                "total_indicadores_responsavel": qtd_resp,
                "total_indicadores_corresponsavel": qtd_corresp,
                "total_indicadores_vinculados": qtd_resp + qtd_corresp,
            }
        )
    return resultado


def montar_detalhe_secretaria(
    sigla_solicitada: str,
    secretarias: list[dict[str, Any]],
    governancas: list[dict[str, Any]],
    municipio_ibge: str = MUNICIPIO_IBGE_JOINVILLE,
    *,
    indices_por_indicador: dict[str, list[str]] | None = None,
) -> dict[str, Any] | None:
    """Retorna os detalhes de uma secretaria (case-insensitive) e seus indicadores vinculados."""
    sigla_alvo = sigla_solicitada.strip().upper()
    if not sigla_alvo:
        return None

    sigla_por_id = {int(s["id"]): str(s["sigla"]).strip().upper() for s in secretarias}
    alvo = next(
        (s for s in secretarias if str(s["sigla"]).strip().upper() == sigla_alvo),
        None,
    )
    if alvo is None or not bool(alvo.get("ativa", True)):
        return None

    alvo_id = int(alvo["id"])
    ind_responsavel: list[dict[str, Any]] = []
    ind_corresponsavel: list[dict[str, Any]] = []

    for gov in sorted(
        governancas,
        key=lambda g: (str(g.get("safra_referencia", "")), str(g.get("indicador_codigo", ""))),
    ):
        resp_id = int(gov["secretaria_responsavel_id"])
        corresponsaveis = _normalizar_corresponsaveis(gov.get("secretarias_corresponsaveis"))
        if resp_id == alvo_id:
            ind_responsavel.append(
                _serializar_vinculo(gov, sigla_por_id, "responsavel_principal", indices_por_indicador)
            )
        elif sigla_alvo in corresponsaveis:
            ind_corresponsavel.append(
                _serializar_vinculo(gov, sigla_por_id, "corresponsavel", indices_por_indicador)
            )

    todos_ind = ind_responsavel + ind_corresponsavel
    indices_unicos_set = {
        cod_idx
        for item in todos_ind
        for cod_idx in item.get("indices_impactados", [])
    }
    indices_pasta_ordenados = sorted(
        indices_unicos_set,
        key=lambda c: (ORDEM_INDICES_OFICIAIS.index(c) if c in ORDEM_INDICES_OFICIAIS else 99, c),
    )

    return {
        "secretaria": {
            "id": alvo_id,
            "sigla": sigla_alvo,
            "nome": str(alvo["nome"]),
            "tipo": str(alvo["tipo"]).upper(),
            "ativa": bool(alvo.get("ativa", True)),
            "created_at": alvo.get("created_at"),
        },
        "municipio_ibge": municipio_ibge,
        "totais": {
            "responsavel_principal": len(ind_responsavel),
            "corresponsavel": len(ind_corresponsavel),
            "total_vinculados": len(todos_ind),
        },
        "indices_impactados": indices_pasta_ordenados,
        "indicadores_responsavel": ind_responsavel,
        "indicadores_corresponsavel": ind_corresponsavel,
        "indicadores": todos_ind,
    }


def montar_prefeita_overview(
    secretarias: list[dict[str, Any]],
    governancas: list[dict[str, Any]],
    municipio_ibge: str = MUNICIPIO_IBGE_JOINVILLE,
    safra_referencia: str | None = None,
    *,
    okrs: list[dict[str, Any]] | None = None,
    key_results: list[dict[str, Any]] | None = None,
    benchmark_faixa: dict[str, Any] | None = None,
    matriz_impacto: dict[str, Any] | None = None,
    usar_indicadores_com_fonte: bool = False,
) -> dict[str, Any]:
    """Consolida visão executiva da Prefeitura de Joinville destacando lacunas, semáforo e Top 5."""
    from .visao_prefeita import montar_painel_visao_prefeita

    lista = montar_lista_secretarias(secretarias, governancas)
    diretas = [s for s in lista if s["tipo"] == "DIRETA"]
    indiretas = [s for s in lista if s["tipo"] == "INDIRETA"]

    com_vinculo = [s for s in lista if s["total_indicadores_vinculados"] > 0]
    sem_vinculo = [
        {
            "id": s["id"],
            "sigla": s["sigla"],
            "nome": s["nome"],
            "tipo": s["tipo"],
        }
        for s in lista
        if s["total_indicadores_vinculados"] == 0
    ]

    indicadores_mapeados = sorted({str(g["indicador_codigo"]) for g in governancas})
    catalogo_codigos = sorted(INDICADORES_PUBLICOS_META.keys())
    indicadores_sem_governanca = [
        cod for cod in catalogo_codigos if cod not in set(indicadores_mapeados)
    ]

    total_catalogo = len(catalogo_codigos)
    mapeados_do_catalogo = sum(1 for cod in catalogo_codigos if cod in set(indicadores_mapeados))
    cobertura_indicadores_pct = (
        round((mapeados_do_catalogo / total_catalogo) * 100.0, 1) if total_catalogo > 0 else 0.0
    )
    cobertura_secretarias_pct = (
        round((len(com_vinculo) / len(lista)) * 100.0, 1) if lista else 0.0
    )

    painel_executivo = montar_painel_visao_prefeita(
        secretarias=secretarias,
        governancas=governancas,
        okrs=okrs,
        key_results=key_results,
        benchmark_faixa=benchmark_faixa,
        matriz_impacto=matriz_impacto,
        usar_indicadores_com_fonte=usar_indicadores_com_fonte,
    )

    return {
        "municipio_ibge": municipio_ibge,
        "municipio_nome": "Joinville",
        "uf": "SC",
        "unidade_referencia_ti": "SITEC",
        "safra_referencia": safra_referencia,
        "totais_secretarias": {
            "total_ativas": len(lista),
            "direta": len(diretas),
            "indireta": len(indiretas),
            "com_indicadores_vinculados": len(com_vinculo),
            "sem_indicadores_vinculados": len(sem_vinculo),
        },
        "totais_indicadores": {
            "total_catalogo_publico": total_catalogo,
            "total_mapeados_governanca": len(indicadores_mapeados),
            "total_registros_governanca": len(governancas),
            "total_sem_governanca": len(indicadores_sem_governanca),
        },
        "cobertura": {
            "secretarias_com_indicadores_pct": cobertura_secretarias_pct,
            "indicadores_publicos_mapeados_pct": cobertura_indicadores_pct,
        },
        "resumo_por_tipo": {
            "DIRETA": {
                "total": len(diretas),
                "com_indicadores": sum(1 for s in diretas if s["total_indicadores_vinculados"] > 0),
                "sem_indicadores": sum(1 for s in diretas if s["total_indicadores_vinculados"] == 0),
            },
            "INDIRETA": {
                "total": len(indiretas),
                "com_indicadores": sum(
                    1 for s in indiretas if s["total_indicadores_vinculados"] > 0
                ),
                "sem_indicadores": sum(
                    1 for s in indiretas if s["total_indicadores_vinculados"] == 0
                ),
            },
        },
        "secretarias_sem_indicadores": sem_vinculo,
        "indicadores_sem_governanca": indicadores_sem_governanca,
        **painel_executivo,
    }
