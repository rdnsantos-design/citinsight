"""Carga das jornadas dos 94 serviços em observação e da auditoria da Carta de Serviços.

    python3 -m backend.scripts.importar_jornadas <pasta da rodada 15>

Não cria serviço nem número: só acrescenta, a cada um dos 94, a etapa, o que se conta e com o que se liga.
A jornada é hipótese da pesquisa e tem código próprio, separado do código do serviço.
Os textos da tela são nossos e ficam em `backend/data/jornadas_textos.json`.

A carga sempre refaz os dois arquivos inteiros, então pode ser repetida sem somar nada.
Se a pesquisa mudar um grupo, confirmar um vínculo ou trouxer item sem texto nosso, ela para e não grava.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

from backend.scripts.importar_servicos_observados import (
    DADOS,
    GRUPOS,
    PROIBIDO,
    RAIZ,
    RESUMO,
    abrir,
    exigir,
    texto,
)

SAIDA = DADOS / "jornadasServicos.json"
AUDITORIA = RAIZ / "backend/data/auditoria_carta.json"
TEXTOS = RAIZ / "backend/data/jornadas_textos.json"
ARQUIVOS = {
    "resumo": "Resumo.json",
    "mapa": "Mapa_jornadas_94.json",
    "familias": "Familias_de_jornadas.json",
    "relacoes": "Relacoes_entre_etapas_e_modalidades.json",
    "canais": "Canais_referenciados_no_painel.json",
    "avisos": "Avisos_temporais_e_restricoes.json",
    "depara": "De_para_documental.json",
    "vazios": "Recuperacao_27_descricoes.json",
    "pares": "Revisao_semantica_22_pares.json",
    "catalogo": "Auditoria_catalogo_468.json",
}


def ler_pacote(pasta: Path) -> dict:
    faltam = [nome for nome in ARQUIVOS.values() if not (pasta / nome).exists()]
    exigir(not faltam, f"Faltam os arquivos: {', '.join(faltam)}")
    return {chave: abrir(pasta / nome) for chave, nome in ARQUIVOS.items()}


def conferir(pacote: dict, textos: dict, observados: list[dict]) -> None:
    mapa = pacote["mapa"]
    grupos = {m["service_code"]: GRUPOS[m["panel_group"]] for m in mapa}
    exigir(len({m["service_id"] for m in mapa}) == len(mapa) == 94, "O mapa precisa ter 94 serviços diferentes")
    exigir(grupos == {o["id"]: o["grupo"] for o in observados}, "Os 94 ou os grupos mudaram")
    exigir({m["service_id"] for m in mapa} == set(textos["etapas"]), "Etapa sem texto, ou texto sem serviço")
    exigir({m["role"] for m in mapa} <= set(textos["papeis"]), "Tipo de serviço sem texto")
    # A pesquisa não confirmou vínculo nenhum. Se um dia confirmar, a tela precisa dizer isso.
    vinculos = [*mapa, *pacote["relacoes"]]
    exigir(not any(v["operational_linkage_verified"] for v in vinculos), "Há vínculo confirmado: rever os textos")
    exigir(not any(f["aggregation_allowed"] for f in pacote["familias"]), "Há jornada que permite somar")
    exigir(not any(p["duplicate_service_confirmed"] for p in pacote["pares"]), "Há par confirmado como repetido")
    das_familias = Counter(s for f in pacote["familias"] for s in f["service_ids"])
    exigir(das_familias == Counter(m["service_id"] for m in mapa), "Cada serviço precisa estar em uma jornada só")
    com_varios = {f["journey_family_id"] for f in pacote["familias"] if len(f["service_ids"]) > 1}
    exigir(com_varios == set(textos["jornadas"]), "Jornada sem texto, ou texto sem jornada")
    relacoes = {f"{r['from_id']}>{r['to_id']}" for r in pacote["relacoes"]}
    exigir(relacoes == set(textos["relacoes"]) and len(relacoes) == len(pacote["relacoes"]), "Relação sem texto")


def montar(pacote: dict, textos: dict, carta: dict, observados: list[dict]) -> tuple[dict, dict]:
    conferir(pacote, textos, observados)
    catalogo = {f["id"] for f in carta["fichas"]}
    paginas = {a["service_id"]: a for a in pacote["catalogo"]}
    slug = {i: a["canonical_url"].rstrip("/").rsplit("/", 1)[-1] for i, a in paginas.items()}
    dos_94 = {o["id"] for o in observados}

    canais: dict[str, list] = {}
    for c in pacote["canais"]:
        canais.setdefault(c["service_id"], []).append(slug[c["channel_service_id"]])
    servicos = [
        {
            "id": m["service_code"],
            "jornada": m["journey_family_id"],
            "papel": m["role"],
            "etapa": textos["etapas"][m["service_id"]],
            "entrega": m["count_as_final_delivery"] is not False,
            "canais": sorted(canais.get(m["service_id"], [])),
        }
        for m in pacote["mapa"]
    ]

    def ponta(service_id: str) -> dict:
        nome = paginas[service_id]["service_name"]
        return {"id": slug[service_id], **({} if slug[service_id] in dos_94 else {"nome": nome})}

    relacoes = [
        {"de": ponta(r["from_id"]), "para": ponta(r["to_id"]), "texto": textos["relacoes"][f"{r['from_id']}>{r['to_id']}"]}
        for r in pacote["relacoes"]
    ]
    jornadas = [
        {"id": f["journey_family_id"], **textos["jornadas"][f["journey_family_id"]], "servicos": [slug[s] for s in f["service_ids"]]}
        for f in pacote["familias"]
        if f["journey_family_id"] in textos["jornadas"]
    ]
    antigas = [
        {
            "nome": paginas[d["from_id"]]["service_name"],
            "id": slug[d["from_id"]],
            "para": d["target_url"].rstrip("/").rsplit("/", 1)[-1],
            "mesmoServico": d["functional_equivalence_confirmed"],
            "aviso": d["effective_date_declared"],
        }
        for d in pacote["depara"]
    ]

    # Todo aviso da auditoria tem de estar explicado: ou aparece no catálogo, ou já passou, ou a página saiu dele.
    com_aviso = {a["service_id"] for a in pacote["avisos"]} | {
        i for i, a in paginas.items() if not a["status_documental"].startswith("CONTEUDO") and slug[i] in catalogo
    }
    exigir(com_aviso == {*textos["avisos"], *textos["avisosPassados"]}, "Aviso da Carta sem texto")
    exigir({slug[i] for i in textos["avisos"]} <= catalogo, "Aviso de página fora do catálogo")

    saida = {
        "versao": pacote["resumo"]["version"],
        "data": pacote["resumo"]["date"],
        "papeis": textos["papeis"],
        "servicos": servicos,
        "jornadas": jornadas,
        "relacoes": relacoes,
        "paginasAntigas": antigas,
        # Só para a página que não tem ficha no catálogo. As outras já têm descrição.
        "descricoes": {slug[i]: t for i, t in textos["descricoes"].items()},
        "avisos": {slug[i]: t for i, t in textos["avisos"].items()},
    }
    auditoria = {
        "versao": pacote["resumo"]["version"],
        "situacao": {slug[i]: a["status_documental"] for i, a in paginas.items() if not a["status_documental"].startswith("CONTEUDO")},
        "descricaoVazia": {slug[v["service_id"]]: v["diagnostic"] for v in pacote["vazios"]},
        "nomesParecidos": [
            {"a": slug[p["from_id"]], "b": slug[p["to_id"]], "leitura": p["semantic_review"], "repetido": False}
            for p in pacote["pares"]
        ],
    }
    achado = PROIBIDO.search(json.dumps([saida, auditoria], ensure_ascii=False))
    exigir(achado is None, f"Termo que não pode ir ao repositório público: {achado and achado[0]}")
    return saida, auditoria


def gravavel(dados: dict) -> str:
    simples = {c: v for c, v in dados.items() if isinstance(v, str)}
    linhas = ",\n".join(f"{json.dumps(c)}: {json.dumps(v)}" for c, v in simples.items())
    return "{" + linhas + ",\n" + texto({c: v for c, v in dados.items() if c not in simples})[1:]


def main() -> int:
    opcoes = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    opcoes.add_argument("pasta", type=Path)
    pacote = ler_pacote(opcoes.parse_args().pasta)
    saida, auditoria = montar(pacote, abrir(TEXTOS), abrir(DADOS / "cartaServicos.json"), abrir(RESUMO)["servicos"])
    SAIDA.write_text(gravavel(saida), encoding="utf-8")
    AUDITORIA.write_text(gravavel(auditoria), encoding="utf-8")
    print(f"{len(saida['servicos'])} serviços em {len(pacote['familias'])} jornadas da pesquisa;")
    print(f"{len(saida['jornadas'])} com mais de um serviço; {len(saida['relacoes'])} relações; {len(pacote['canais'])} citações de canal")
    return 0


if __name__ == "__main__":
    sys.exit(main())
