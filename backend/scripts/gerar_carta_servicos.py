"""Lê a Carta de Serviços pública da Prefeitura de Joinville e gera o catálogo do módulo Cidadão.

    python3 -m backend.scripts.gerar_carta_servicos <pasta com as páginas .html>

Sem a pasta, baixa as páginas do mapa do site. Cada ficha guarda só o que a página publica.
Escreve `frontend/src/data/cartaServicos.json`.
"""

from __future__ import annotations

import html
import json
import re
import sys
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "frontend/src/data/cartaServicos.json"
SITE = "https://www.joinville.sc.gov.br"
TEMAS = {
    "administracao-e-governo": "Administração e governo",
    "assistencia-e-habitacao": "Assistência e habitação",
    "cultura-turismo-e-lazer": "Cultura, turismo e lazer",
    "dinheiro-e-imposto": "Dinheiro e imposto",
    "educacao": "Educação",
    "empresa-e-negocio": "Empresa e negócio",
    "esportes": "Esportes",
    "imovel-e-construcao": "Imóvel e construção",
    "infraestrutura-e-zeladoria": "Infraestrutura e zeladoria",
    "meio-ambiente": "Meio ambiente",
    "saude": "Saúde",
    "transito-e-transporte": "Segurança e trânsito",
    "seguranca": "Segurança e trânsito",
}
SEM_TEMA = "Sem tema na Carta"
PASTAS = set(
    "CAJ CGM DETRANS GAP GVP IPREVILLE PGM SAMA SAP SAS SDE SECOM SECULT SED SEFAZ SEGOV SEHAB "
    "SEINFRA SEPROT SEPUR SES SESPORTE SGP SITEC".split()
)
# Unidades que a Carta cita sem a sigla da Pasta.
UNIDADES = {"Pronto Atendimento": "SES", "Básicas de Saúde": "SES", "Assistência Social": "SAS"}
# O hospital sai da Prefeitura e não entra no sistema.
HOSPITAL = re.compile(r"\bHMSJ\b|\bDEP\b")
TEMPO = re.compile(
    r"\\d+h\\d*|(\d|\bum\b|\buma\b|\bdois\b|\btrês\b)[^.]{0,30}?\b(dias?|horas?|h|hs|minutos?|semanas?|mês|meses|anos?)\b"
)
# No sistema se diz Pasta. A secretaria do Estado e a da escola ficam como estão.
SECRETARIA = re.compile(
    r"\bSecretaria(s?)(?: Municipal| Municipais)?\b(?! (?:de |do )?(?:Estado|Estadual)| escolar| da (?:escola|unidade))"
)
NA_HORA = re.compile(r"imediat|no ato|autom[aá]tic|automatizad|mesmo dia|tela|no momento d|na hora")


def texto(bloco: str) -> str:
    limpo = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", bloco))).strip()
    return SECRETARIA.sub(r"Pasta\1", limpo.replace(" .", "."))


def cortar(frase: str, limite: int) -> str:
    return frase if len(frase) <= limite else frase[:limite].rsplit(" ", 1)[0] + "…"


def baixar(url: str) -> str:
    pedido = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(pedido, timeout=40) as resposta:
        return resposta.read().decode("utf-8")


def paginas(pasta: str | None) -> dict[str, str]:
    if pasta:
        return {p.stem: p.read_text(encoding="utf-8") for p in sorted(Path(pasta).glob("*.html"))}
    mapa = baixar(f"{SITE}/servico-sitemap.xml")
    slugs = sorted(set(re.findall(rf"{SITE}/servicos/([^/\]<]+)/", mapa)))
    with ThreadPoolExecutor(4) as fila:
        return dict(zip(slugs, fila.map(lambda s: baixar(f"{SITE}/servicos/{s}/"), slugs)))


def situacao_do_prazo(prazo: str) -> str:
    """Leitura automática; a tela mostra sempre o texto da Carta."""
    minusculo = prazo.lower()
    if not prazo or minusculo.startswith("não informado") or "custo adicional" in minusculo:
        return "NAO_INFORMA"
    if TEMPO.search(minusculo) or NA_HORA.search(minusculo):
        return "INFORMA"
    return "VARIA"


def ler(slug: str, pagina: str) -> dict | None:
    artigo = pagina[pagina.find("<article") : pagina.find("</article>")]
    secoes = {}
    for parte in re.split(r"(?=<h2)", artigo)[1:]:
        titulo, corpo = re.match(r"<h2[^>]*>(.*?)</h2>(.*)", parte, re.S).groups()
        secoes[texto(titulo).lower()] = corpo
    abertura = texto(artigo.split("<h2")[0])
    if "quanto tempo leva?" not in secoes or "descontinuad" in abertura:
        return None
    unidades = texto(secoes.get("sobre estas informações", "")).split("Atos regulamentadores")[0]
    if HOSPITAL.search(unidades):
        return None
    siglas = [s for s in re.findall(r"[–-] ?([A-Z]{2,9})\b", unidades) if s in PASTAS]
    siglas += [p for trecho, p in UNIDADES.items() if trecho in unidades]
    prazo = texto(secoes["quanto tempo leva?"])
    data = re.search(r"atualiza[^:]*:\s*(\d\d)/(\d\d)/(\d{4})", abertura)
    classes = re.search(r'class="row post-\d+ ([^"]*)"', pagina)
    descricao = texto(secoes.get("o que é?", ""))
    descricao = re.sub(r"^Este conteúdo orienta sobre como (como )?", "", descricao)
    frase = re.split(r"(?<=[a-zà-ú)”])\. ?(?=[A-ZÀ-Ú]|$)", descricao)[0]
    atualizada = f"{data[3]}-{data[2]}-{data[1]}" if data else None
    return {
        "id": slug,
        "nome": texto(re.search(r"<h1[^>]*>(.*?)</h1>", pagina[pagina.find("<main") :], re.S)[1]),
        "descricao": cortar(frase[:1].upper() + frase[1:], 220),
        "assuntos": re.findall(r"tag-assunto-([\w-]+)", classes[1]) if classes else [],
        "pastas": list(dict.fromkeys(siglas)),
        "prazo": cortar(prazo, 260) or None,
        "situacaoPrazo": situacao_do_prazo(prazo),
        # Data futura é erro de digitação da página.
        "atualizada": atualizada if atualizada and atualizada <= date.today().isoformat() else None,
    }


def por_temas(fichas: list[dict]) -> None:
    """Ficha sem tema herda o tema quando todas as outras com o mesmo assunto têm um só."""
    pais = defaultdict(set)
    for ficha in fichas:
        temas = {TEMAS[a] for a in ficha["assuntos"] if a in TEMAS}
        for assunto in ficha["assuntos"]:
            pais[assunto] |= temas
    for ficha in fichas:
        assuntos = ficha.pop("assuntos")
        temas = {TEMAS[a] for a in assuntos if a in TEMAS}
        if not temas:
            temas = {t for a in assuntos if len(pais[a]) == 1 for t in pais[a]}
        ficha["temas"] = sorted(temas) or [SEM_TEMA]


def main() -> None:
    lidas = paginas(sys.argv[1] if len(sys.argv) > 1 else None)
    fichas = [f for f in (ler(s, p) for s, p in lidas.items()) if f]
    por_temas(fichas)
    # A Carta repete a mesma ficha em mais de um endereço. O nome é o mesmo; fica o endereço que o repete.
    unicas: dict[str, dict] = {}
    for ficha in sorted(fichas, key=lambda f: -len(set(f["id"].split("-")) & set(f["nome"].lower().split()))):
        unicas.setdefault(ficha["nome"].lower(), ficha)
    saida = {
        "lidoEm": date.today().isoformat(),
        "fonte": f"{SITE}/servicos/",
        "paginasLidas": len(lidas),
        "fichas": sorted(unicas.values(), key=lambda f: f["nome"]),
    }
    linhas = ",\n".join("  " + json.dumps(f, ensure_ascii=False) for f in saida["fichas"])
    cabeca = json.dumps({k: v for k, v in saida.items() if k != "fichas"}, ensure_ascii=False)[:-1]
    SAIDA.write_text(f'{cabeca}, "fichas": [\n{linhas}\n]}}\n', encoding="utf-8")
    print(len(lidas), "páginas;", len(fichas), "fichas;", len(unicas), "sem repetição")


if __name__ == "__main__":
    main()
