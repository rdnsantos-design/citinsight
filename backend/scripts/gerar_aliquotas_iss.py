"""Gera `backend/data/aliquotas_iss.json` a partir do cadastro nacional da NFS-e.

    python3 -m backend.scripts.gerar_aliquotas_iss

Para uma edição nova, trocar `URL` e `DATA` pelo arquivo publicado em `PAGINA`.
"""

from __future__ import annotations

import io
import json
import zipfile
from datetime import date

import requests

from backend.services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_SERVICOS,
    extrair_vigentes,
)
from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED

PAGINA = "https://www.gov.br/nfse/pt-br/biblioteca/aliquotas"
URL = f"{PAGINA}/aliquotas-municipios-20260903-extr1.zip/@@download/file"
DATA = "2026-09-03"


def main() -> None:
    resposta = requests.get(URL, timeout=120)
    resposta.raise_for_status()
    codigos = {m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED}
    cidades: dict[str, dict[str, list[float]]] = {}
    with zipfile.ZipFile(io.BytesIO(resposta.content)) as pacote:
        for nome in sorted(pacote.namelist()):
            if nome.endswith(".csv"):
                with pacote.open(nome) as arquivo:
                    texto = io.TextIOWrapper(arquivo, encoding="utf-8-sig")
                    cidades.update(extrair_vigentes(texto, codigos, DATA))

    servicos = json.loads(CAMINHO_SERVICOS.read_text(encoding="utf-8"))
    if novos := {s for c in cidades.values() for s in c} - servicos.keys():
        raise SystemExit(f"Serviços sem nome em {CAMINHO_SERVICOS.name}: {sorted(novos)}")

    fonte = {"fonte": "Cadastro nacional da NFS-e, alíquotas informadas pelas cidades", "url": PAGINA}
    cabecalho = {
        "coletado_em": date.today().isoformat(),
        "data_do_cadastro": DATA,
        "fontes": {"nfse": fonte},
    }
    linhas = ",\n".join(f'  "{c}": {json.dumps(v)}' for c, v in sorted(cidades.items()))
    inicio = json.dumps(cabecalho, ensure_ascii=False, indent=1).removesuffix("\n}")
    CAMINHO_ALIQUOTAS.write_text(f'{inicio},\n "cidades": {{\n{linhas}\n }}\n}}\n', encoding="utf-8")
    print(f"{len(cidades)} de {len(codigos)} cidades gravadas em {CAMINHO_ALIQUOTAS}")


if __name__ == "__main__":
    main()
