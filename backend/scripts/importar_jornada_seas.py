"""Carga da jornada da abordagem social, do chamado ao atendimento na rede (rodada 19 da pesquisa).

    python3 -m backend.scripts.importar_jornada_seas <pasta da rodada 19>

Segue as regras da jornada do laboratório: refaz o arquivo inteiro e para se a pesquisa trouxer valor em medida
proposta, confirmar etapa ou mudar número guardado. Detalha um dos 94 serviços, sem mudar grupo, situação nem número.

Os números de 2024 (`achados`) não vieram na pesquisa: nós os lemos nas fontes citadas em
`backend/data/jornada_seas_textos.json`. Ficam só nesta página e não entram na contagem dos números observados.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from backend.scripts.importar_jornada_laboratorio import carregar, gravar, montar
from backend.scripts.importar_servicos_observados import DADOS, RAIZ, RESUMO, abrir

SAIDA = DADOS / "jornadaSeas.json"
TEXTOS = RAIZ / "backend/data/jornada_seas_textos.json"
ARQUIVOS = {
    "resumo": "Resumo_v0_1.json",
    "etapas": "Etapas_jornada_SEAS_v0_1.json",
    "medidas": "Medidas_jornada_SEAS_v0_1.json",
    "perguntas": "Perguntas_validacao_SAS_FEPESE_v0_1.json",
    "condicoes": "Criterios_aceite_v0_1.json",
}
SERVICOS = {"jlle_162515": "acionar-servico-especializado-em-abordagem-social-seas"}


def adaptar(pacote: dict) -> dict:
    """Esta rodada escreve um serviço por jornada; a do laboratório, uma lista."""
    resumo = pacote["resumo"]
    servico = {"service_id": resumo["service_id"], "group": resumo["group_preserved"]}
    return {
        **pacote,
        "resumo": {**resumo, "services": [servico]},
        "etapas": [{**e, "service_ids": [e["service_id"]]} for e in pacote["etapas"]],
    }


def main() -> int:
    opcoes = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    opcoes.add_argument("pasta", type=Path)
    pacote = adaptar(carregar(opcoes.parse_args().pasta, ARQUIVOS))
    numeros = abrir(DADOS / "servicosObservadosDetalhe.json")["numeros"]
    gravar(montar(pacote, abrir(TEXTOS), abrir(RESUMO)["servicos"], numeros, SERVICOS), SAIDA)
    return 0


if __name__ == "__main__":
    sys.exit(main())
