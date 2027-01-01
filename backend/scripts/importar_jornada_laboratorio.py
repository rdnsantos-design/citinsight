"""Carga da jornada do exame de laboratório, do pedido ao resultado (rodada 18 da pesquisa).

    python3 -m backend.scripts.importar_jornada_laboratorio <pasta da rodada 18>

Detalha dois dos 94 serviços, sem mudar grupo, situação nem número deles. As medidas propostas não têm valor.
Os textos da tela são nossos, em `backend/data/jornada_laboratorio_textos.json`. As faltas de 2024 não vieram
na pesquisa: foram lidas por nós na mesma página da fonte das faltas de 2025.

A carga refaz o arquivo inteiro e pode ser repetida. Se a pesquisa trouxer valor em medida proposta, confirmar
uma etapa, mudar um número já guardado ou trouxer item sem texto nosso, ela para e não grava.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from backend.scripts.importar_jornadas import gravavel
from backend.scripts.importar_servicos_observados import DADOS, GRUPOS, PROIBIDO, RAIZ, RESUMO, abrir, exigir

SAIDA = DADOS / "jornadaLaboratorio.json"
TEXTOS = RAIZ / "backend/data/jornada_laboratorio_textos.json"
ARQUIVOS = {
    "resumo": "Resumo_v0_1.json",
    "etapas": "Etapas_jornada_laboratorio_v0_1.json",
    "medidas": "Medidas_jornada_laboratorio_v0_1.json",
    "perguntas": "Perguntas_validacao_SES_FEPESE_v0_1.json",
    "condicoes": "Criterios_aceite_v0_1.json",
}
SERVICOS = {
    "jlle_89732": "realizar-coleta-de-sangue-urina-ou-fezes-para-exame-laboratorial",
    "jlle_89761": "obter-resultado-de-exame-laboratorial-de-sangue-urina-ou-fezes",
}


def montar(
    pacote: dict, textos: dict, observados: list[dict], numeros: list[dict], esperados: dict[str, str] = SERVICOS
) -> dict:
    """Confere e monta uma jornada. Serve também à da abordagem social, que entra com os serviços dela."""
    etapas, medidas, perguntas = pacote["etapas"], pacote["medidas"], pacote["perguntas"]
    grupos = {o["id"]: o["grupo"] for o in observados}
    servicos = {s["service_id"]: s["group"] for s in pacote["resumo"]["services"]}
    exigir(set(servicos) == set(esperados), "Os serviços da jornada mudaram")
    exigir(all(grupos[esperados[i]] == GRUPOS[g] for i, g in servicos.items()), "O grupo de um serviço mudou")

    for nome, lista, chave in (
        ("Etapa", etapas, "stage_id"),
        ("Pergunta", perguntas, "question_id"),
        ("Condição", pacote["condicoes"], "gate_id"),
    ):
        ids = [item[chave] for item in lista]
        exigir(len(ids) == len(set(ids)), f"{nome} repetida")
        exigir(set(ids) == set(textos[f"{nome.lower()}s" if nome != "Condição" else "condicoes"]), f"{nome} sem texto")
    exigir(not any(e["operational_flow_confirmed"] for e in etapas), "Há etapa confirmada: rever os textos")
    exigir(not any(c["validated"] for c in pacote["condicoes"]), "Há condição cumprida: rever os textos")
    exigir(not any(p["sent"] or p["response"] for p in perguntas), "Há pergunta enviada ou respondida")

    propostas = {m["measure_id"]: m for m in medidas if m["state"].startswith("PROPOSTO")}
    publicadas = {m["observation_ids"][0]: m for m in medidas if m["measure_id"] not in propostas}
    exigir(set(propostas) == set(textos["medidas"]), "Medida sem texto")
    exigir(all(m["value"] is None and m["target"] is None for m in propostas.values()), "Medida proposta com valor")
    exigir(all(textos["medidas"][i]["etapa"] in m["stage_ids"] for i, m in propostas.items()), "Medida em outra etapa")
    guardados = {n["id"]: n["valor"] for n in numeros}
    exigir(all(float(m["value"]) == guardados.get(i) for i, m in publicadas.items()), "Número diferente do já guardado")

    # As faltas de 2025 continuam só no arquivo dos serviços observados: aqui vai o código, e não uma cópia.
    saida = {
        "versao": pacote["resumo"]["version"],
        "data": pacote["resumo"]["date"],
        "etapas": [
            {
                "id": e["stage_id"],
                **textos["etapas"][e["stage_id"]],
                "servico": next((esperados[s] for s in e["service_ids"]), None),
                "medidas": [m["nome"] for m in textos["medidas"].values() if m["etapa"] == e["stage_id"]],
            }
            for e in etapas
        ],
        **{chave: textos[chave] for chave in ("faltas", "achados") if chave in textos},
        "perguntas": [
            {
                "id": p["question_id"],
                "quem": p["target"].split("+"),
                "texto": textos["perguntas"][p["question_id"]],
                "primeira": p["question_id"] in textos["primeiras"],
            }
            for p in sorted(perguntas, key=lambda p: (textos["primeiras"] + [p["question_id"]]).index(p["question_id"]))
        ],
        "regras": textos["regras"],
        "condicoes": [textos["condicoes"][c["gate_id"]] for c in pacote["condicoes"]],
    }
    achado = PROIBIDO.search(re.sub(r"https?://[^\"]+", "", json.dumps(saida, ensure_ascii=False)))
    exigir(achado is None, f"Termo que não pode ir ao repositório público: {achado and achado[0]}")
    return saida


def carregar(pasta: Path, arquivos: dict[str, str]) -> dict:
    faltam = [nome for nome in arquivos.values() if not (pasta / nome).exists()]
    exigir(not faltam, f"Faltam os arquivos: {', '.join(faltam)}")
    return {chave: abrir(pasta / nome) for chave, nome in arquivos.items()}


def gravar(saida: dict, destino: Path) -> None:
    destino.write_text(gravavel(saida), encoding="utf-8")
    medidas = sum(len(e["medidas"]) for e in saida["etapas"])
    print(f"{len(saida['etapas'])} etapas, {medidas} medidas sem valor, {len(saida['perguntas'])} perguntas")


def main() -> int:
    opcoes = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    opcoes.add_argument("pasta", type=Path)
    pacote = carregar(opcoes.parse_args().pasta, ARQUIVOS)
    numeros = abrir(DADOS / "servicosObservadosDetalhe.json")["numeros"]
    gravar(montar(pacote, abrir(TEXTOS), abrir(RESUMO)["servicos"], numeros), SAIDA)
    return 0


if __name__ == "__main__":
    sys.exit(main())
