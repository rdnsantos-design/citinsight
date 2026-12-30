"""Carga dos 94 serviços em observação no módulo Cidadão.

    python3 -m backend.scripts.importar_servicos_observados <pasta do pacote>

A pasta é a da pesquisa, com `08_rodada13_matriz63` e `09_rodada14_pareto94`, ou uma com os arquivos soltos.
O catálogo continua sendo `cartaServicos.json`: aqui só entram o grupo, os números e o que falta em cada serviço.
Os textos da tela são nossos e ficam em `backend/data/servicos_observados_textos.json`.

A carga pode ser repetida. Número com a mesma chave e a mesma revisão, mas com conteúdo diferente, é conflito:
fica o que já estava, a lista aparece na saída e o comando termina com erro.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DADOS = RAIZ / "frontend/src/data"
RESUMO = DADOS / "servicosObservados.json"
DETALHE = DADOS / "servicosObservadosDetalhe.json"
TEXTOS = RAIZ / "backend/data/servicos_observados_textos.json"
GRUPOS = {"NUCLEO47": "NUCLEO", "AMPLIACAO16": "APROFUNDADO", "AMPLIACAO31_PARETO": "SELECIONADO"}
ESPERADO = {"NUCLEO": 47, "APROFUNDADO": 16, "SELECIONADO": 31}
# O repositório é público. Nome de sistema interno não entra; nem número que identifique pessoa.
PROIBIDO = re.compile(
    r"olostech|detrannet|sinan|gmas|branet|\bdoms\b|\bvox\b|\bevn\b|\be-?p[úu]blica\b|\btmi\b|planilha"
    r"|sistema próprio de gest|\bsecretarias?\b|\d{3}\.\d{3}\.\d{3}-\d{2}|[\w.]+@[\w.]+\.\w+",
    re.I,
)


class PacoteInvalido(Exception):
    pass


def exigir(condicao: bool, motivo: str) -> None:
    if not condicao:
        raise PacoteInvalido(motivo)


def ler_pacote(pasta: Path) -> dict:
    def abrir(nome: str):
        achados = sorted(pasta.rglob(nome))
        exigir(bool(achados), f"Falta o arquivo {nome}")
        exigir(len({a.read_bytes() for a in achados}) == 1, f"Há duas versões de {nome}")
        return json.loads(achados[0].read_text(encoding="utf-8"))

    return {
        "matriz": abrir("Matriz_94_Pareto.json"),
        "selecao": abrir("Selecao_31_justificada.json"),
        "indicadores": abrir("Indicadores_catalogo.json"),
        "observacoes": abrir("Observacoes_catalogo.json"),
        "fontes": abrir("Fontes_catalogo.json"),
        "perguntas": abrir("Perguntas_FEPESE_vinculadas.json"),
    }


def conferir(pacote: dict) -> None:
    matriz, observacoes = pacote["matriz"], pacote["observacoes"]
    ids = {m["service_id"] for m in matriz}
    exigir(len(ids) == len(matriz) == 94, "A lista precisa ter 94 serviços diferentes")
    for grupo, total in ESPERADO.items():
        achados = sum(GRUPOS[m["group"]] == grupo for m in matriz)
        exigir(achados == total, f"{grupo}: esperados {total}, achados {achados}")
    selecionados = {m["service_id"] for m in matriz if GRUPOS[m["group"]] == "SELECIONADO"}
    exigir({s["service_id"] for s in pacote["selecao"]} == selecionados, "Os 31 selecionados não batem")
    indicadores = {i["indicator_id"] for i in pacote["indicadores"]}
    exigir(len(indicadores) == len(pacote["indicadores"]), "Indicador repetido")
    chaves = [o["observation_id"] for o in observacoes]
    exigir(len(set(chaves)) == len(chaves), "Número repetido na carga")
    for o in observacoes:
        chave = o["observation_id"]
        exigir(o["indicator_id"] in indicadores, f"{chave}: indicador desconhecido")
        exigir(set(o["service_ids"]) <= ids, f"{chave}: serviço desconhecido")
        if o["value"] is None:
            exigir(bool(o["original_record"].get("null_reason")), f"{chave}: vazio sem motivo")
        else:
            exigir(re.fullmatch(r"-?\d+(\.\d+)?", str(o["value"])) is not None, f"{chave}: valor não é número")


def impressao(o: dict) -> str:
    """Resumo do que a fonte disse. Texto nosso não entra: corrigir uma frase não é mudar o dado."""
    campos = [o[c] for c in ("indicator_id", "value", "unit", "period", "source_id", "source_locator")]
    campos.append(sorted(o["service_ids"]))
    return hashlib.sha256(json.dumps(campos, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def quando(o: dict, textos: dict) -> str | None:
    for chave in (o["observation_id"], o["indicator_id"]):
        if chave in textos["quando"]:
            return textos["quando"][chave]
    periodo = o["period"]
    if periodo.get("end") == "2025-05-28":
        return "maio de 2025"
    if (periodo.get("end") or "").endswith("-06-30"):
        return f"janeiro a junho de {periodo['year']}"
    return str(periodo["year"]) if periodo.get("year") else None


def pagina(o: dict, textos: dict) -> str | None:
    if o["indicator_id"] in textos["pagina"]:
        return f"página {textos['pagina'][o['indicator_id']]}"
    if achado := re.match(r"(?:Quadro\d+;)?PDF ?(\d+)", o["source_locator"]):
        return f"página {achado[1]}"
    if achado := re.search(r"(\d\.\d+)!", o["source_locator"]):
        return f"tabela {achado[1]}"
    return None


def numero(o: dict, textos: dict, slugs: dict) -> dict:
    fala = textos["observacoes"].get(o["observation_id"]) or textos["indicadores"][o["indicator_id"]]
    valor = float(o["value"])
    return {
        "id": o["observation_id"],
        "servicos": sorted(slugs[s] for s in o["service_ids"]),
        "titulo": fala["titulo"],
        "valor": int(valor) if valor.is_integer() else round(valor, 4),
        "unidade": fala["unidade"],
        "quando": quando(o, textos),
        "ano": o["period"]["year"],
        "tipo": fala["tipo"],
        "mede": fala["mede"],
        "cuidado": fala["cuidado"],
        "fonte": o["source_id"],
        "pagina": pagina(o, textos),
        "conferido": not {o["indicator_id"], o["observation_id"]} & set(textos["naoConferidas"]),
        "revisao": o["original_record"].get("revision") or 1,
        "impressao": impressao(o),
        "anteriores": [],
    }


def juntar(antigos: list[dict], novos: list[dict]) -> tuple[list[dict], list[dict]]:
    """Mesma revisão e outro conteúdo: fica o antigo. Revisão maior: entra a nova, e a antiga vai para o histórico."""
    guardados = {n["id"]: n for n in antigos}
    conflitos = []
    for novo in novos:
        antigo = guardados.get(novo["id"])
        if antigo is None:
            guardados[novo["id"]] = novo
        elif novo["impressao"] == antigo["impressao"]:
            guardados[novo["id"]] = {**novo, "revisao": antigo["revisao"], "anteriores": antigo["anteriores"]}
        elif novo["revisao"] > antigo["revisao"]:
            passado = {c: antigo[c] for c in ("revisao", "valor", "quando", "fonte", "impressao")}
            guardados[novo["id"]] = {**novo, "anteriores": [*antigo["anteriores"], passado]}
        else:
            conflitos.append(
                {
                    "id": novo["id"],
                    "revisao": novo["revisao"],
                    "guardado": antigo["valor"],
                    "recebido": novo["valor"],
                }
            )
    return sorted(guardados.values(), key=lambda n: n["id"]), conflitos


def so_letras(texto: str) -> str:
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", texto.lower()))


def ler_ligacoes() -> dict:
    """As ligações do catálogo e, em `fepese`, todas as perguntas que o sistema já conhece."""
    return {
        **abrir(DADOS / "ligacoesCarta.json"),
        "fepese": abrir(DADOS / "caminhoDoIndice.json")["perguntas"],
    }


def montar(pacote: dict, textos: dict, carta: dict, ligacoes: dict, antes: dict | None = None) -> tuple:
    conferir(pacote)
    catalogo = {f["id"]: f for f in carta["fichas"]}
    slugs = {m["service_id"]: m["service_code"] for m in pacote["matriz"]}
    com_valor = [o for o in pacote["observacoes"] if o["value"] is not None]
    prefixos = {s["prefixo"] for s in textos["series"].values()}
    do_mes = [o for o in com_valor if any(re.fullmatch(p + r"\d\d", o["observation_id"]) for p in prefixos)]
    novos = [numero(o, textos, slugs) for o in com_valor if o not in do_mes]
    numeros, conflitos = juntar((antes or {}).get("numeros", []), novos)

    series = []
    for indicador, serie in textos["series"].items():
        meses = sorted((o for o in do_mes if o["indicator_id"] == indicador), key=lambda o: o["observation_id"])
        exigir(len(meses) == 12, f"{indicador}: a série precisa de 12 meses")
        series.append(
            {
                "servico": slugs[meses[0]["service_ids"][0]],
                "titulo": serie["titulo"],
                "unidade": serie["unidade"],
                "fonte": serie["fonte"],
                "valores": [int(o["value"]) for o in meses],
            }
        )

    ja_ligadas = {
        ligacao["ficha"]: {so_letras(ligacoes["perguntas"][p]["texto"]) for p in ligacao["perguntas"]}
        for ligacao in ligacoes["ligacoes"]
    }
    por_texto = {so_letras(p["texto"]): {"codigo": c, **p} for c, p in ligacoes["fepese"].items()}
    perguntas: dict[str, list] = {}
    for p in pacote["perguntas"]:
        # A lista da pesquisa junta "definido" com "só mapeado": vale a situação que o sistema já guarda.
        slug, frase = slugs[p["service_id"]], re.sub(r" \([^)]*\)$", "", p["text"].strip())
        vistas = ja_ligadas.setdefault(slug, set())
        if so_letras(frase) not in vistas:
            vistas.add(so_letras(frase))
            nossa = por_texto.get(so_letras(frase))
            perguntas.setdefault(slug, []).append(
                {c: nossa[c] for c in ("codigo", "texto", "situacao")}
                if nossa
                else {"texto": frase, "situacao": "PRONTO" if p["status_declared"] == "p" else None}
            )

    resumo, detalhe = [], {}
    for m in pacote["matriz"]:
        sid, slug = m["service_id"], m["service_code"]
        grupo = GRUPOS[m["group"]]
        do_servico = [n for n in numeros if slug in n["servicos"]]
        resumo.append(
            {
                "id": slug,
                "grupo": grupo,
                "leitura": {
                    "ANALISE_DELIMITADA": "PARTE",
                    "CONCILIACAO": "CONFERIR",
                    "COMPLEMENTO": "FALTA",
                }.get(m["readiness_code"], "SO_SELECIONADO"),
                "numeros": len(do_servico),
                "fepese": m.get("fepese_reuse_category") or "NAO_VERIFICADO",
                # Só o que fala do próprio serviço responde a uma pergunta; reclamação e rede inteira não.
                "responde": sorted({n["mede"] for n in do_servico if n["mede"]}),
                **({} if slug in catalogo else {"nome": m["service_name"], "pasta": m["pasta_proposed"]}),
            }
        )
        if grupo == "SELECIONADO":
            detalhe[slug] = textos["selecionados"][sid]
        else:
            detalhe[slug] = {
                **textos["servicos"][sid],
                "medidas": textos["medidas"][sid],
                "perguntas": perguntas.get(slug, []),
            }

    usadas = {n["fonte"] for n in numeros}
    fontes = {}
    for f in pacote["fontes"]:
        if f["source_id"] in usadas:
            endereco = textos["enderecoDaFonte"].get(f["source_id"], f["url"])
            fontes[f["source_id"]] = {"nome": textos["fontes"][f["source_id"]], "url": endereco}
    exigir(set(fontes) == usadas, f"Número sem fonte: {sorted(usadas - set(fontes))}")

    saida = {"fontes": dict(sorted(fontes.items())), "numeros": numeros, "series": series, "servicos": detalhe}
    # O endereço da fonte é público e fica como é.
    achado = PROIBIDO.search(re.sub(r"https?://[^\"]+", "", json.dumps([resumo, saida], ensure_ascii=False)))
    exigir(achado is None, f"Termo que não pode ir ao repositório público: {achado and achado[0]}")
    return {"servicos": resumo}, saida, conflitos


def texto(dados: dict) -> str:
    """Um item por linha, para o histórico do repositório mostrar o que mudou."""
    partes = []
    for chave, valor in dados.items():
        if isinstance(valor, list):
            corpo = ",\n".join("  " + json.dumps(v, ensure_ascii=False) for v in valor)
            partes.append(f'"{chave}": [\n{corpo}\n]')
        else:
            corpo = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in valor.items())
            partes.append(f'"{chave}": {{\n{corpo}\n}}')
    return "{" + ",\n".join(partes) + "}\n"


def abrir(caminho: Path) -> dict | None:
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else None


def main() -> int:
    opcoes = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    opcoes.add_argument("pasta", type=Path)
    pasta = opcoes.parse_args().pasta
    pacote = ler_pacote(pasta)
    resumo, detalhe, conflitos = montar(
        pacote, abrir(TEXTOS), abrir(DADOS / "cartaServicos.json"), ler_ligacoes(), abrir(DETALHE)
    )
    RESUMO.write_text(texto(resumo), encoding="utf-8")
    DETALHE.write_text(texto(detalhe), encoding="utf-8")
    vazios = sum(o["value"] is None for o in pacote["observacoes"])
    print(len(resumo["servicos"]), "serviços;", len(detalhe["numeros"]), "números;", len(detalhe["series"]), "séries;")
    print(len(pacote["observacoes"]), "registros lidos,", vazios, "sem valor, que continuam vazios")
    for c in conflitos:
        print(f"CONFLITO {c['id']}, revisão {c['revisao']}: guardado {c['guardado']}, recebido {c['recebido']}")
    return 1 if conflitos else 0


if __name__ == "__main__":
    sys.exit(main())
