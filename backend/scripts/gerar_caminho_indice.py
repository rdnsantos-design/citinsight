"""Junta cada assunto dos índices às perguntas da FEPESE, para "Do índice à meta" e "Status do banco".

    python3 -m backend.scripts.gerar_caminho_indice

Lê backend/data/fepese_ligacoes.json, as nossas propostas de indicador (propostasDeIndicadores.json, em
frontend/src/data) e as prioridades do ano. Grava dois arquivos em frontend/src/data:
caminhoDoIndice.json (as duas telas) e coberturaFepese.json (a situação de cada indicador na página da Pasta).
Rodar de novo quando mudar uma ligação, uma nota ou um número: um teste confere se os arquivos estão em dia.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from backend.implantacao import id_sem_ficha, ler_complementos, listar_candidatas
from backend.services.indicadores_pasta import INDICADORES_DIR

CICLO = "2027"
DADOS = Path(__file__).resolve().parents[1] / "data"
LIGACOES = DADOS / "fepese_ligacoes.json"
NOTAS = INDICADORES_DIR.parent / "implantacao" / f"{CICLO}-notas.json"
TELAS = DADOS.parents[1] / "frontend" / "src" / "data"
SAIDA_CAMINHO = TELAS / "caminhoDoIndice.json"
SAIDA_COBERTURA = TELAS / "coberturaFepese.json"
PROPOSTAS = TELAS / "propostasDeIndicadores.json"

# Da melhor situação para a pior.
SITUACOES = ("PRONTO", "DEFINIDO", "MAPEADO")
SEM_OPERACIONAL = "SEM_OPERACIONAL"
RECENTES = TELAS / "dadosOficiaisRecentes.json"
JOINVILLE = "4209102"
# Assunto: o mesmo dado, mais novo, na base oficial. A nota da prioridade segue com o número do índice.
MAIS_NOVOS = {
    "% de resíduos sólidos urbanos reciclados": "Lixo reciclado ou compostado",
    "Abandono no Ensino Médio": "Abandono no ensino médio",
    "Despesas com infraestrutura de águas pluviais (% orçamento)": "Drenagem: parte da despesa do município",
}
# O SINISA mede quanto se gasta: o lugar não diz quem faz melhor.
GASTOS = {"Drenagem: parte da despesa do município": "cidades do mesmo porte, de quem gasta mais para quem gasta menos"}
# O mesmo assunto, que as notas só ligam ao IPS.
CSC_SEM_NOTA = {"csc-csc_hab_sem_teto": "População em situação de rua"}


def _lugar(valores: list[float], joinville: float, maior_melhor: bool) -> dict[str, int]:
    melhores = sum(v > joinville if maior_melhor else v < joinville for v in valores)
    return {"posicao": melhores + 1, "total": len(valores)}


def _recente(nome: str) -> dict[str, Any]:
    """Medida da base oficial, com o lugar entre as cidades do mesmo porte."""
    dados = json.loads(RECENTES.read_text(encoding="utf-8"))
    item = next(i for i in dados["indicadores"] if i["nome"] == nome)
    pares = list(zip(dados["cidades"], item["valores"], strict=True))
    valor = next(v for c, v in pares if c["ibge"] == JOINVILLE)
    porte = [v for c, v in pares if c["mesmoPorte"] and v is not None]
    medida = {"nome": nome, "valor": valor, "unidade": item["unidade"], "ano": item["ano"]}
    if nome in GASTOS:
        medida["grupo"] = GASTOS[nome]
    return medida | _lugar(porte, valor, item["polaridade"] == "maior_melhor")


def _ideb() -> dict[str, Any]:
    """Ideb da rede municipal, direto do Inep. O dos índices é de 2023."""
    oficiais = json.loads((DADOS / "medicoes_oficiais.json").read_text(encoding="utf-8"))["medicoes"]
    porte = {
        c["ibge"]
        for c in json.loads(RECENTES.read_text(encoding="utf-8"))["cidades"]
        if c["mesmoPorte"]
    }
    valores = {
        ibge: m["IDEB_ANOS_INICIAIS"]["2025"]
        for ibge, m in oficiais.items()
        if ibge in porte and m.get("IDEB_ANOS_INICIAIS", {}).get("2025") is not None
    }
    medida = {
        "nome": "anos iniciais, rede municipal",
        "valor": valores[JOINVILLE],
        "unidade": "nota de 0 a 10",
        "ano": "2025",
    }
    return medida | _lugar(list(valores.values()), valores[JOINVILLE], True)


def _iegm(dimensao: str) -> dict[str, Any]:
    """Nota de Joinville no Tribunal de Contas. Só 16 das 33 cidades do porte têm nota: o lugar é no estado."""
    nota = json.loads((DADOS / "iegm_municipal.json").read_text(encoding="utf-8"))["joinville"]["2024"][dimensao]
    return {
        "nome": None,
        "valor": nota["nota"],
        "unidade": "nota de 0 a 1",
        "ano": "2024",
        "posicao": nota["sc"]["posicao"],
        "total": nota["sc"]["total"],
        "grupo": "cidades de Santa Catarina",
    }


def _medida(candidata: dict[str, Any], nota: dict[str, Any]) -> dict[str, Any]:
    """Valor e lugar da mesma medida, com a mesma regra da lista de prioridades, ou o dado oficial mais novo."""
    assunto = nota["assunto"]
    if assunto in MAIS_NOVOS:
        return _recente(MAIS_NOVOS[assunto])
    if assunto == "Ideb do ensino fundamental":
        return _ideb()
    if nota["valor"] is None and nota["indicadores"][0].startswith("iegm-"):
        return _iegm(nota["indicadores"][0].removeprefix("iegm-"))
    indicador = candidata["indicador"]
    if indicador and indicador["comparacao"]:
        medida = {campo: indicador[campo] for campo in ("nome", "valor", "unidade", "ano")}
        return medida | {
            "posicao": indicador["comparacao"]["posicao"],
            "total": indicador["comparacao"]["total"],
        }
    valor = nota["valor"]
    return {
        "nome": nota["medidaMostrada"],
        "valor": None if valor is None else round(valor, 2) or valor,
        "unidade": nota["unidade"],
        "ano": re.sub(r"(\d{4}) \(edição\)", r"edição \1", nota["ano"] or "") or None,
        "posicao": nota["posicao"],
        "total": nota["totalCidades"],
    }


def _frase(texto: str) -> str:
    """O nome do indicador no meio da frase, sem mexer em sigla."""
    return texto[0].lower() + texto[1:]


def montar() -> tuple[dict[str, Any], dict[str, Any]]:
    ligacoes = json.loads(LIGACOES.read_text(encoding="utf-8"))
    perguntas = ligacoes["perguntas"]
    notas = {
        (n["pasta"], n["assunto"]): n
        for n in json.loads(NOTAS.read_text(encoding="utf-8"))["assuntos"]
    }
    csc = [
        item["id"]
        for item in json.loads((DADOS / "csc_matriz_data.json").read_text(encoding="utf-8"))["csc"][
            "indicadores_2026"
        ]
    ]
    candidatas = listar_candidatas(CICLO)
    fichas = {(c["pasta"], c["assunto"]): c["id"] for c in ler_complementos(CICLO) if c.get("assunto")}

    propostas = {
        (p["pasta"], p["assunto"]): p
        for p in json.loads(PROPOSTAS.read_text(encoding="utf-8"))["assuntos"]
    }

    assuntos, cobertura = [], {}
    for ligacao in ligacoes["assuntos"]:
        chave = (ligacao["pasta"], ligacao["assunto"])
        nota = notas[chave]
        candidata = candidatas[fichas.get(chave) or id_sem_ficha(*chave)]
        codigos = ligacao["mede"] + ligacao["move"]
        ordem = sorted(
            codigos,
            key=lambda c: (SITUACOES.index(perguntas[c]["situacao"]), c not in ligacao["mede"]),
        )
        situacao = perguntas[ordem[0]]["situacao"] if ordem else SEM_OPERACIONAL
        proposta = {} if ordem else propostas[chave]
        sugestao = proposta.get("indicador")
        assuntos.append(
            {
                "id": candidata["id"],
                "assunto": ligacao["assunto"],
                "pasta": ligacao["pasta"],
                "indices": ligacao["indices"],
                "municipal": nota["municipal"],
                "congelado": candidata["congelado"],
                "medida": _medida(candidata, nota),
                "situacao": situacao,
                "mede": [c for c in ordem if c in ligacao["mede"]],
                "perguntas": ordem,
                "medicao": candidata["medicao"],
                "sugestao": _frase(sugestao) if sugestao else None,
                "motivo": proposta.get("motivo"),
                "indicadorId": candidata["indicador"] and candidata["indicador"]["id"],
            }
        )
        for codigo in nota["indicadores"]:
            numero = re.fullmatch(r"csc(\d+)", codigo)
            if numero:
                codigo = f"csc-{csc[int(numero[1]) - 1]}"
            if ordem and codigo.startswith(("ips-", "csc-", "iegm-", "idgm-")):
                cobertura[codigo] = {"situacao": situacao, "perguntas": ordem}
    por_nome = {a["assunto"]: a for a in assuntos}
    for codigo, nome in CSC_SEM_NOTA.items():
        cobertura[codigo] = {
            "situacao": por_nome[nome]["situacao"],
            "perguntas": por_nome[nome]["perguntas"],
        }
    caminho = {"lidoEm": ligacoes["lidoEm"], "ciclo": CICLO, "perguntas": perguntas, "assuntos": assuntos}
    return caminho, dict(sorted(cobertura.items()))


def texto(dados: Any) -> str:
    return json.dumps(dados, ensure_ascii=False, indent=1) + "\n"


def main() -> None:
    caminho, cobertura = montar()
    SAIDA_CAMINHO.write_text(texto(caminho), encoding="utf-8")
    SAIDA_COBERTURA.write_text(texto(cobertura), encoding="utf-8")
    print(f"{len(caminho['assuntos'])} assuntos, {len(cobertura)} indicadores com pergunta na FEPESE")


if __name__ == "__main__":
    main()
