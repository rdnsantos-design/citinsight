"""Refaz as notas de prioridade da implantação com o CLP e o SINISA mais novos do repositório.

    python3 -m backend.scripts.atualizar_notas_prioridade

Atualiza docs/knowledge/implantacao/2027-notas.json: nota = 40% distância das outras cidades, 35%
importância para o cidadão e 25% autonomia da Prefeitura. O nível de autonomia de cada assunto vem de
2027-autonomia.json. O peso nos índices fica guardado, só como informação. `medidas` só existe nos assuntos que
usam o CLP ou o SINISA; dentro dela, o que vem do IPS e do CSC fica como está. Os pesos internos do CLP 2026 foram conferidos em 29/12/2026: iguais aos de 2025.
Depois de rodar, refazer os avisos com `gerar_quedas_prioridade`.
"""

from __future__ import annotations

import json
from typing import Any

from backend.scripts.gerar_comparativos import SAIDA_CLP
from backend.scripts.gerar_quedas_prioridade import JOINVILLE, PROPOSTAS_DIR, RECENTES

NOTAS = PROPOSTAS_DIR / "2027-notas.json"
AUTONOMIA = PROPOSTAS_DIR / "2027-autonomia.json"
EDICAO_CLP = "CLP 2026"
# Medida do índice -> a mesma medida no SINISA, um ano mais nova.
SINISA = {
    "Cobertura da coleta de esgoto": "Esgoto: população atendida pela rede de coleta",
    "% da população atendida por coleta e afastamento de esgoto": "Esgoto: população atendida pela rede de coleta",
    "Cobertura do tratamento de esgoto": "Esgoto tratado, em relação à água consumida",
}


def _medir(cidades: list[dict[str, Any]], item: dict[str, Any]) -> dict[str, Any]:
    """Valor e lugar de Joinville entre as cidades do porte. Empate fica com o melhor lugar."""
    sentido = 1 if item["polaridade"] == "maior_melhor" else -1
    valores = {
        c["ibge"]: v for c, v in zip(cidades, item["valores"]) if c["mesmoPorte"] and v is not None
    }
    nosso = valores[JOINVILLE]
    return {
        "valor": round(nosso, 2) if item["unidade"] == "%" else nosso,
        "unidade": item["unidade"],
        "ano": item["ano"],
        "posicao": 1 + sum(sentido * v > sentido * nosso for v in valores.values()),
        "totalCidades": len(valores),
    }


def _distancia(medida: dict[str, Any]) -> float:
    return (medida["posicao"] - 1) / (medida["totalCidades"] - 1) * 100


def _nota(assunto: dict[str, Any], distancia: float | None, pesos: dict[str, int]) -> float | None:
    """Sem uma das partes, não há nota."""
    partes = {**{k: assunto[k] for k in pesos}, "distancia": distancia}
    if None in partes.values():
        return None
    return round(sum(pesos[k] * v for k, v in partes.items()) / sum(pesos.values()), 1)


def atualizar(dados: dict[str, Any]) -> dict[str, Any]:
    clp = json.loads(SAIDA_CLP.read_text(encoding="utf-8"))
    recentes = json.loads(RECENTES.read_text(encoding="utf-8"))
    do_clp = {i["nome"]: i for i in clp["indicadores"]}
    do_sinisa = {i["nome"]: i for i in recentes["indicadores"]}
    pesos, pontos = dados["pesos"], dados["pontosPorAutonomia"]
    niveis = {
        (a["pasta"], a["assunto"]): a["nivel"]
        for a in json.loads(AUTONOMIA.read_text(encoding="utf-8"))["assuntos"]
    }
    for a in dados["assuntos"]:
        a["autonomia"] = pontos[niveis[a["pasta"], a["assunto"]]]
        medidas = a.get("medidas")
        if not medidas:
            a["nota"] = _nota(a, a["distancia"], pesos)
            continue
        for m in medidas:
            if m["nome"] in SINISA:
                item = do_sinisa[SINISA[m["nome"]]]
                m |= {**_medir(recentes["cidades"], item), "fonte": item["fonte"]}
                if m["indice"].startswith("CLP"):
                    m["indice"] = EDICAO_CLP
            elif m["indice"].startswith("CLP"):
                item = do_clp[m["nome"]]
                m |= {
                    **_medir(clp["cidades"], item),
                    "indice": EDICAO_CLP,
                    "fonte": f"{EDICAO_CLP} / {item['fonte']}",
                }
        distancia = sum(map(_distancia, medidas)) / len(medidas)
        a["distancia"] = round(distancia, 1)
        a["nota"] = _nota(a, distancia, pesos)
        # A tela mostra a medida em que Joinville está pior; no empate, a que já aparecia.
        pior = max(medidas, key=lambda m: (_distancia(m), m["nome"] == a["medidaMostrada"]))
        a["medidaMostrada"] = pior["nome"]
        a |= {c: pior[c] for c in ("valor", "unidade", "ano", "posicao", "totalCidades", "fonte")}
    na_ordem = [a["nota"] for a in dados["assuntos"] if a["nota"] is not None and a["municipal"]]
    for a in dados["assuntos"]:
        tem_lugar = a["nota"] is not None and a["municipal"]
        a["posicaoGeral"] = 1 + sum(n > a["nota"] for n in na_ordem) if tem_lugar else None
    return dados


if __name__ == "__main__":
    resultado = atualizar(json.loads(NOTAS.read_text(encoding="utf-8")))
    NOTAS.write_text(json.dumps(resultado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for a in sorted(resultado["assuntos"], key=lambda a: a["posicaoGeral"] or 999)[:12]:
        print(a["posicaoGeral"], a["pasta"], a["assunto"], a["nota"])
