"""Lista os assuntos da implantação em que Joinville piorou e perdeu lugares entre as cidades do porte.

    python3 -m backend.scripts.gerar_quedas_prioridade

Grava docs/knowledge/implantacao/2027-quedas.json. É só aviso: não entra na nota.
"""

from __future__ import annotations

import json
from typing import Any

from backend.scripts.gerar_comparativos import SAIDA_CLP
from backend.services.indicadores_pasta import INDICADORES_DIR

PROPOSTAS_DIR = INDICADORES_DIR.parent / "implantacao"
SAIDA = PROPOSTAS_DIR / "2027-quedas.json"
RECENTES = SAIDA_CLP.parent / "dadosOficiaisRecentes.json"
JOINVILLE = "4209102"
# Perder um ou dois lugares pode ser só oscilação.
MINIMO_DE_LUGARES = 3
# Medidas mais novas que a do CLP, ou que ele não tem.
MEDIDAS_RECENTES = {
    "clp38": "Esgoto: população atendida pela rede de coleta",
    "clp39": "Esgoto tratado, em relação à água consumida",
    "igma-crianca-alfabetizada": "Crianças alfabetizadas ao fim do 2º ano",
}


def _queda(cidades: list[dict[str, Any]], item: dict[str, Any]) -> dict[str, Any] | None:
    """Os dois anos usam as mesmas cidades, para a troca de lugar não vir de quem entrou ou saiu."""
    if not item["anterior"]:
        return None
    sentido = 1 if item["polaridade"] == "maior_melhor" else -1
    pares = {
        c["ibge"]: (antes, agora)
        for c, antes, agora in zip(cidades, item["anterior"]["valores"], item["valores"])
        if c["mesmoPorte"] and antes is not None and agora is not None
    }
    if JOINVILLE not in pares:
        return None
    antes, agora = pares[JOINVILLE]
    lugares = [
        1 + sum(sentido * par[i] > sentido * pares[JOINVILLE][i] for par in pares.values())
        for i in (0, 1)
    ]
    if sentido * agora >= sentido * antes or lugares[1] - lugares[0] < MINIMO_DE_LUGARES:
        return None
    return {
        "medida": item["nome"],
        "unidade": item["unidade"],
        "de": round(antes, 1),
        "para": round(agora, 1),
        "anoAntes": item["anterior"]["ano"],
        "ano": item["ano"],
        "lugarAntes": lugares[0],
        "lugar": lugares[1],
        "totalCidades": len(pares),
        "fonte": item["fonte"],
    }


def gerar() -> list[dict[str, Any]]:
    clp = json.loads(SAIDA_CLP.read_text(encoding="utf-8"))
    recentes = json.loads(RECENTES.read_text(encoding="utf-8"))
    # O número do código clpNN é a ordem do indicador na planilha.
    quedas = {
        f"clp{n}": _queda(clp["cidades"], item) for n, item in enumerate(clp["indicadores"], 1)
    }
    por_nome = {item["nome"]: item for item in recentes["indicadores"]}
    for codigo, nome in MEDIDAS_RECENTES.items():
        quedas[codigo] = _queda(recentes["cidades"], por_nome[nome])
    assuntos = json.loads((PROPOSTAS_DIR / "2027-notas.json").read_text(encoding="utf-8"))["assuntos"]
    linhas = []
    for a in assuntos:
        queda = next((quedas[i] for i in a["indicadores"] if quedas.get(i)), None)
        if queda and a["municipal"]:
            linhas.append({"pasta": a["pasta"], "assunto": a["assunto"], **queda})
    return linhas


if __name__ == "__main__":
    linhas = gerar()
    SAIDA.write_text(json.dumps(linhas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(linhas)} assuntos com queda em {SAIDA.name}")
