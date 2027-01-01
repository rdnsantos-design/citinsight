"""Carga das cinco oportunidades do módulo Cidadão e das duas entregas propostas (rodada 24 da pesquisa).

    python3 -m backend.scripts.importar_oportunidades <pasta da rodada 24>

Aponta para oito dos 94 serviços, sem mudar grupo, situação nem número deles. Guarda duas ordens separadas: a de
impacto, que é julgamento da pesquisa, e a de execução. Nenhuma medida proposta tem valor ou meta.

Os textos da tela e os `achados` são nossos, em `backend/data/oportunidades_textos.json`. Os achados foram lidos
nas fontes citadas ali e não vieram na pesquisa. A carga refaz o arquivo inteiro e para se a pesquisa trouxer
valor, meta ou entrega já começada, se mudar a ordem ou se trouxer item sem texto nosso.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from backend.scripts.importar_jornada_laboratorio import carregar
from backend.scripts.importar_jornadas import gravavel
from backend.scripts.importar_servicos_observados import DADOS, PROIBIDO, RAIZ, RESUMO, abrir, exigir

SAIDA = DADOS / "oportunidadesCidadao.json"
TEXTOS = RAIZ / "backend/data/oportunidades_textos.json"
ARQUIVOS = {
    "resumo": "Resumo_e_conferencia_R24_v0_1.json",
    "oportunidades": "Matriz_cinco_oportunidades_R24_v0_1.json",
    "entregas": "Especificacao_duas_entregas_R24_v0_1.json",
    "medidas": "Mensuracao_duas_entregas_R24_v0_1.json",
}
SERVICOS = {
    "jlle_83864": "obter-consulta-medica-na-atencao-basica",
    "jlle_89732": "realizar-coleta-de-sangue-urina-ou-fezes-para-exame-laboratorial",
    "jlle_89761": "obter-resultado-de-exame-laboratorial-de-sangue-urina-ou-fezes",
    "jlle_70550": "efetuar-matricula-na-educacao-infantil-de-0-a-3-anos",
    "jlle_2468": "registrar-pedido-de-informacao",
    "jlle_2437": "registrar-manifestacao-a-ouvidoria",
    "jlle_86697": "requerer-alvara-sanitario",
    "jlle_145415": "realizar-inscricao-em-cursos-da-casa-da-cultura",
}


def montar(pacote: dict, textos: dict, observados: list[dict], numeros: list[dict]) -> dict:
    resumo, medidas = pacote["resumo"], pacote["medidas"]
    oportunidades = sorted(pacote["oportunidades"], key=lambda o: o["impact_order_proposed"])
    ids = [o["opportunity_id"] for o in oportunidades]
    exigir(len(ids) == len(set(ids)) and set(ids) == set(textos["oportunidades"]), "Oportunidade sem texto")
    ordem = [o["impact_order_proposed"] for o in oportunidades]
    exigir(ordem == list(range(1, len(ids) + 1)) and ids == list(textos["oportunidades"]), "A ordem de impacto mudou")
    exigir(
        resumo["catalog_size_preserved"] == len(observados)
        and resumo["core_preserved"] == sum(o["grupo"] == "NUCLEO" for o in observados),
        "A seleção de serviços mudou",
    )
    citados = [s for o in oportunidades for s in o["service_ids"] + o["related_stage_ids"]]
    exigir(sorted(citados) == sorted(SERVICOS), "Os serviços das oportunidades mudaram")
    exigir({SERVICOS[s] for s in citados} <= {o["id"] for o in observados}, "Serviço fora dos 94")

    entregas = pacote["entregas"]
    exigir([e["delivery_id"] for e in entregas] == list(textos["entregas"]), "Entrega sem texto")
    exigir({e["opportunity_id"] for e in entregas} <= set(ids), "Entrega sem oportunidade")
    exigir(
        not resumo["implementation_started"]
        and not resumo["requests_sent"]
        and all(o["implementation_status"] == "NAO_INICIADA" for o in oportunidades)
        and all("NAO_IMPLEMENTADA" in e["status"] for e in entregas),
        "Há entrega começada ou pedido enviado: rever os textos",
    )
    exigir(resumo["observed_impact"] is None and resumo["savings"] is None, "Há impacto ou economia declarados")
    exigir([m["measure_id"] for m in medidas] == list(textos["medidas"]), "Medida sem texto")
    exigir(all(m["current_value"] is None and m["target"] is None for m in medidas), "Medida proposta com valor")

    # Número já guardado entra pelo código, sem cópia.
    conhecidos = {n["id"] for n in numeros} | {a["id"] for a in textos["achados"]}
    exigir(all(n in conhecidos for o in textos["oportunidades"].values() for n in o["numeros"]), "Número desconhecido")
    exigir(
        all(a["fonte"] in textos["fontes"] for a in [*textos["achados"], textos["prazo"]]),
        "Achado sem fonte",
    )

    saida = {
        "versao": resumo["version"],
        "data": resumo["date"],
        "oportunidades": [
            {
                "id": o["opportunity_id"],
                **textos["oportunidades"][o["opportunity_id"]],
                "servicos": [SERVICOS[s] for s in o["service_ids"]],
                "ligados": [SERVICOS[s] for s in o["related_stage_ids"]],
            }
            for o in oportunidades
        ],
        "entregas": [
            {
                "id": e["delivery_id"],
                "oportunidade": e["opportunity_id"],
                **textos["entregas"][e["delivery_id"]],
                "medidas": [textos["medidas"][m["measure_id"]] for m in medidas if m["delivery_id"] == e["delivery_id"]],
            }
            for e in entregas
        ],
        **{chave: textos[chave] for chave in ("achados", "fontes", "prazo", "regras")},
    }
    achado = PROIBIDO.search(re.sub(r"https?://[^\"]+", "", json.dumps(saida, ensure_ascii=False)))
    exigir(achado is None, f"Termo que não pode ir ao repositório público: {achado and achado[0]}")
    return saida


def main() -> int:
    opcoes = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    opcoes.add_argument("pasta", type=Path)
    pacote = carregar(opcoes.parse_args().pasta, ARQUIVOS)
    numeros = abrir(DADOS / "servicosObservadosDetalhe.json")["numeros"]
    saida = montar(pacote, abrir(TEXTOS), abrir(RESUMO)["servicos"], numeros)
    SAIDA.write_text(gravavel(saida), encoding="utf-8")
    print(f"{len(saida['oportunidades'])} oportunidades, {len(saida['entregas'])} entregas, nenhuma medida com valor")
    return 0


if __name__ == "__main__":
    sys.exit(main())
