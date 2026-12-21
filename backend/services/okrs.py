"""Serviços somente leitura para consulta de OKRs e matriz por secretaria (Joinville 4209102)."""

from __future__ import annotations

from typing import Any

from .benchmark import INDICADORES_PUBLICOS_META
from .governanca import MUNICIPIO_IBGE_JOINVILLE

STATUS_OKR_VALIDOS = ("PLANEJADO", "EM_ANDAMENTO", "CONCLUIDO")


def _ordenar_secretarias(secretarias: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ordem_tipo = {"DIRETA": 0, "INDIRETA": 1}
    return sorted(
        secretarias,
        key=lambda s: (ordem_tipo.get(str(s["tipo"]).upper(), 9), str(s["sigla"]).upper()),
    )


def _serializar_key_result(kr: dict[str, Any]) -> dict[str, Any]:
    indicador_codigo = kr.get("indicador_codigo")
    meta_ind = INDICADORES_PUBLICOS_META.get(str(indicador_codigo), {}) if indicador_codigo else {}

    meta_valor = kr.get("meta_valor")
    valor_atual = kr.get("valor_atual")
    progresso_pct: float | None = None
    if (
        meta_valor is not None
        and valor_atual is not None
        and float(meta_valor) > 0
    ):
        progresso_pct = round((float(valor_atual) / float(meta_valor)) * 100.0, 1)

    return {
        "id": int(kr["id"]),
        "okr_id": int(kr["okr_id"]),
        "titulo": str(kr["titulo"]),
        "indicador_codigo": str(indicador_codigo) if indicador_codigo else None,
        "indicador_nome": str(meta_ind["nome"]) if meta_ind else None,
        "meta_valor": float(meta_valor) if meta_valor is not None else None,
        "valor_atual": float(valor_atual) if valor_atual is not None else None,
        "unidade": str(kr["unidade"]) if kr.get("unidade") else None,
        "safra_referencia": str(kr["safra_referencia"]) if kr.get("safra_referencia") else None,
        "progresso_pct": progresso_pct,
        "created_at": kr.get("created_at"),
        "updated_at": kr.get("updated_at"),
    }


def montar_lista_okrs(
    secretarias: list[dict[str, Any]],
    okrs: list[dict[str, Any]],
    key_results: list[dict[str, Any]],
    sigla: str | None = None,
    ciclo_referencia: str | None = None,
) -> list[dict[str, Any]]:
    """Lista OKRs com seus Key Results aninhados e filtros opcionais por sigla e ciclo."""
    sec_por_id = {int(s["id"]): s for s in secretarias}
    sigla_filtro = sigla.strip().upper() if sigla and sigla.strip() else None
    ciclo_filtro = ciclo_referencia.strip() if ciclo_referencia and ciclo_referencia.strip() else None

    krs_por_okr: dict[int, list[dict[str, Any]]] = {}
    for kr in sorted(key_results, key=lambda item: int(item["id"])):
        krs_por_okr.setdefault(int(kr["okr_id"]), []).append(_serializar_key_result(kr))

    resultado: list[dict[str, Any]] = []
    for okr in sorted(
        okrs,
        key=lambda item: (str(item.get("ciclo_referencia", "")), int(item["id"])),
    ):
        sec = sec_por_id.get(int(okr["secretaria_id"]))
        sec_sigla = str(sec["sigla"]).strip().upper() if sec else ""

        if sigla_filtro and sec_sigla != sigla_filtro:
            continue
        if ciclo_filtro and str(okr.get("ciclo_referencia", "")).strip() != ciclo_filtro:
            continue

        okr_id = int(okr["id"])
        krs_item = krs_por_okr.get(okr_id, [])
        resultado.append(
            {
                "id": okr_id,
                "titulo": str(okr["titulo"]),
                "descricao": okr.get("descricao"),
                "secretaria_id": int(okr["secretaria_id"]),
                "secretaria_sigla": sec_sigla,
                "secretaria_nome": str(sec["nome"]) if sec else "",
                "secretaria_tipo": str(sec["tipo"]).upper() if sec else "",
                "ciclo_referencia": str(okr["ciclo_referencia"]),
                "status": str(okr["status"]).upper(),
                "total_key_results": len(krs_item),
                "key_results": krs_item,
                "created_at": okr.get("created_at"),
                "updated_at": okr.get("updated_at"),
            }
        )

    return resultado


def montar_matriz_okrs(
    secretarias: list[dict[str, Any]],
    okrs: list[dict[str, Any]],
    key_results: list[dict[str, Any]],
    ciclo_referencia: str | None = None,
) -> dict[str, Any]:
    """Consolida matriz de OKRs e KRs por secretaria (DIRETA e INDIRETA) destacando lacunas."""
    ativas = _ordenar_secretarias([s for s in secretarias if bool(s.get("ativa", True))])
    ciclo_filtro = ciclo_referencia.strip() if ciclo_referencia and ciclo_referencia.strip() else None

    okrs_filtrados = [
        o
        for o in okrs
        if not ciclo_filtro or str(o.get("ciclo_referencia", "")).strip() == ciclo_filtro
    ]
    ids_okrs_filtrados = {int(o["id"]) for o in okrs_filtrados}
    krs_filtrados = [kr for kr in key_results if int(kr["okr_id"]) in ids_okrs_filtrados]

    krs_count_por_okr: dict[int, int] = {}
    for kr in krs_filtrados:
        okr_id = int(kr["okr_id"])
        krs_count_por_okr[okr_id] = krs_count_por_okr.get(okr_id, 0) + 1

    okrs_por_sec: dict[int, list[dict[str, Any]]] = {}
    for okr in okrs_filtrados:
        okrs_por_sec.setdefault(int(okr["secretaria_id"]), []).append(okr)

    linhas_secretarias: list[dict[str, Any]] = []
    sem_okrs: list[dict[str, Any]] = []

    for sec in ativas:
        sec_id = int(sec["id"])
        sigla = str(sec["sigla"]).strip().upper()
        tipo = str(sec["tipo"]).upper()
        okrs_sec = okrs_por_sec.get(sec_id, [])
        total_okrs = len(okrs_sec)
        total_krs = sum(krs_count_por_okr.get(int(o["id"]), 0) for o in okrs_sec)

        por_status = {st: 0 for st in STATUS_OKR_VALIDOS}
        for o in okrs_sec:
            st = str(o.get("status", "")).upper()
            if st in por_status:
                por_status[st] += 1

        linha = {
            "id": sec_id,
            "sigla": sigla,
            "nome": str(sec["nome"]),
            "tipo": tipo,
            "total_okrs": total_okrs,
            "total_key_results": total_krs,
            "okrs_por_status": por_status,
            "possui_okrs": total_okrs > 0,
        }
        linhas_secretarias.append(linha)

        if total_okrs == 0:
            sem_okrs.append(
                {
                    "id": sec_id,
                    "sigla": sigla,
                    "nome": str(sec["nome"]),
                    "tipo": tipo,
                }
            )

    diretas = [s for s in linhas_secretarias if s["tipo"] == "DIRETA"]
    indiretas = [s for s in linhas_secretarias if s["tipo"] == "INDIRETA"]
    com_okrs_count = sum(1 for s in linhas_secretarias if s["possui_okrs"])
    cobertura_pct = (
        round((com_okrs_count / len(linhas_secretarias)) * 100.0, 1)
        if linhas_secretarias
        else 0.0
    )

    return {
        "municipio_ibge": MUNICIPIO_IBGE_JOINVILLE,
        "municipio_nome": "Joinville",
        "uf": "SC",
        "ciclo_referencia": ciclo_filtro,
        "totais": {
            "total_secretarias_ativas": len(linhas_secretarias),
            "direta": len(diretas),
            "indireta": len(indiretas),
            "secretarias_com_okrs": com_okrs_count,
            "secretarias_sem_okrs": len(sem_okrs),
            "total_okrs": len(okrs_filtrados),
            "total_key_results": len(krs_filtrados),
            "cobertura_secretarias_pct": cobertura_pct,
        },
        "resumo_por_tipo": {
            "DIRETA": {
                "total": len(diretas),
                "com_okrs": sum(1 for s in diretas if s["possui_okrs"]),
                "sem_okrs": sum(1 for s in diretas if not s["possui_okrs"]),
                "total_okrs": sum(s["total_okrs"] for s in diretas),
                "total_key_results": sum(s["total_key_results"] for s in diretas),
            },
            "INDIRETA": {
                "total": len(indiretas),
                "com_okrs": sum(1 for s in indiretas if s["possui_okrs"]),
                "sem_okrs": sum(1 for s in indiretas if not s["possui_okrs"]),
                "total_okrs": sum(s["total_okrs"] for s in indiretas),
                "total_key_results": sum(s["total_key_results"] for s in indiretas),
            },
        },
        "secretarias": linhas_secretarias,
        "secretarias_sem_okrs": sem_okrs,
    }
