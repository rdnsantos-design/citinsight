"""Cidade a que pertencem as metas, as cobranças e a implantação."""

from __future__ import annotations

from fastapi import HTTPException, Query

from .services.governanca import MUNICIPIO_IBGE_JOINVILLE

# As Pastas e as prioridades do ano só existem para estas cidades. Uma cidade nova entra aqui depois
# de ter as próprias Pastas; antes disso, as metas dela apontariam para as Pastas de Joinville.
CIDADES_COM_GESTAO = {MUNICIPIO_IBGE_JOINVILLE}


def cidade_da_gestao(
    cidade_ibge: str = Query(
        default=MUNICIPIO_IBGE_JOINVILLE,
        pattern=r"^\d{7}$",
        description="Código IBGE da prefeitura (padrão: Joinville).",
    ),
) -> str:
    # Com o login por pessoa, a cidade deve vir de quem entrou, e não do endereço.
    if cidade_ibge not in CIDADES_COM_GESTAO:
        raise HTTPException(status_code=404, detail="Esta cidade ainda não usa o módulo de Gestão.")
    return cidade_ibge
