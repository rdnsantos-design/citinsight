"""Gera `aliquotas_iss.json` e `aliquotas_iss_regioes.json` a partir do cadastro nacional da NFS-e.

    python3 -m backend.scripts.gerar_aliquotas_iss

O governo troca o arquivo sem mudar o endereço: o nome segue com a data de setembro de 2026. Por isso a
data do cadastro é a que está dentro do pacote, e a impressão digital (SHA-256) fica gravada. Se o
endereço mudar, trocar `URL` pelo que está em `PAGINA`.
"""

from __future__ import annotations

import hashlib
import io
import json
import zipfile
from collections import Counter
from datetime import date

import requests

from backend.arrecadacao_aliquotas import MINIMO_DE_SERVICOS, repete, uma_aliquota
from backend.services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_REGIOES,
    CAMINHO_SERVICOS,
    extrair_vigentes,
)
from backend.services.cidades_arrecadacao import codigos_do_modulo

PAGINA = "https://www.gov.br/nfse/pt-br/biblioteca/aliquotas"
URL = f"{PAGINA}/aliquotas-municipios-20260903-extr1.zip/@@download/file"
GERAL = "aliquotas-issqn-geral.csv"
# Início do código do IBGE das cidades de cada região.
REGIOES = {"BR": ("Brasil", ""), "SC": ("Santa Catarina", "42")}

Aliquotas = dict[str, list[float]]


def _contar(cidades: list[Aliquotas], servicos: dict[str, str]) -> dict[str, dict[str, int]]:
    """`{serviço: {alíquota: quantas cidades}}`."""
    contagem = {}
    for servico in servicos:
        valores = [uma_aliquota(c.get(servico)) for c in cidades]
        contagem[servico] = {
            str(a): n for a, n in sorted(Counter(v for v in valores if v is not None).items())
        }
    return contagem


def _gravar_regioes(cabecalho: dict, cidades: dict[str, Aliquotas], nomes: dict[str, str]) -> None:
    completas = {c: v for c, v in cidades.items() if len(v) >= MINIMO_DE_SERVICOS}
    blocos = []
    for sigla, (nome, prefixo) in REGIOES.items():
        todas = [v for c, v in completas.items() if c.startswith(prefixo)]
        conjuntos = {"todas": todas, "sem_repetidas": [v for v in todas if not repete(v)]}
        partes = [f'"nome": {json.dumps(nome, ensure_ascii=False)}']
        for id_, lista in conjuntos.items():
            linhas = ",\n".join(
                f'    "{s}": {json.dumps(v)}' for s, v in _contar(lista, nomes).items()
            )
            partes.append(
                f'"{id_}": {{"cidades": {len(lista)}, "servicos": {{\n{linhas}\n   }}}}'
            )
            print(sigla, id_, len(lista))
        blocos.append(f'  "{sigla}": {{' + ",\n   ".join(partes) + "}")
    inicio = json.dumps(cabecalho, ensure_ascii=False, indent=1).removesuffix("\n}")
    texto = f"{inicio},\n" + ' "regioes": {\n' + ",\n".join(blocos) + "\n }\n}\n"
    json.loads(texto)
    CAMINHO_REGIOES.write_text(texto, encoding="utf-8")


def main() -> None:
    resposta = requests.get(URL, timeout=300)
    resposta.raise_for_status()
    codigos = set(codigos_do_modulo())
    todas: dict[str, Aliquotas] = {}
    with zipfile.ZipFile(io.BytesIO(resposta.content)) as pacote:
        data = date(*pacote.getinfo(GERAL).date_time[:3]).isoformat()
        for nome in sorted(pacote.namelist()):
            if nome.startswith("por-uf/") and nome.endswith(".csv"):
                with pacote.open(nome) as arquivo:
                    texto = io.TextIOWrapper(arquivo, encoding="utf-8-sig")
                    todas.update(extrair_vigentes(texto, None, data))
    cidades = {c: v for c, v in todas.items() if c in codigos}

    servicos = json.loads(CAMINHO_SERVICOS.read_text(encoding="utf-8"))
    if novos := {s for c in cidades.values() for s in c} - servicos.keys():
        raise SystemExit(f"Serviços sem nome em {CAMINHO_SERVICOS.name}: {sorted(novos)}")

    fonte = {"fonte": "Cadastro nacional da NFS-e, alíquotas informadas pelas cidades", "url": PAGINA}
    cabecalho = {
        "coletado_em": date.today().isoformat(),
        "data_do_cadastro": data,
        "arquivo": {
            "bytes": len(resposta.content),
            "sha256": hashlib.sha256(resposta.content).hexdigest(),
        },
        "fontes": {"nfse": fonte},
    }
    linhas = ",\n".join(f'  "{c}": {json.dumps(v)}' for c, v in sorted(cidades.items()))
    inicio = json.dumps(cabecalho, ensure_ascii=False, indent=1).removesuffix("\n}")
    CAMINHO_ALIQUOTAS.write_text(f'{inicio},\n "cidades": {{\n{linhas}\n }}\n}}\n', encoding="utf-8")
    _gravar_regioes(cabecalho, todas, servicos)
    print(f"{len(cidades)} de {len(codigos)} cidades gravadas em {CAMINHO_ALIQUOTAS}")


if __name__ == "__main__":
    main()
