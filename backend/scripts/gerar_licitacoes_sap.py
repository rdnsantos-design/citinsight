"""Resume os pregões eletrônicos de Joinville: quantos ficam sem vencedor e quantos dias demoram.

Uso (precisa do `pdftotext`):
    python3 -m backend.scripts.gerar_licitacoes_sap --cache /tmp/licitacoes

Fonte: https://www.joinville.sc.gov.br/editalpublico, a lista de editais da Prefeitura, com a página
e a homologação de cada um. Saída: `backend/data/licitacoes_sap.json`, só com totais por ano.
O ano é o do número do edital. Pregão sem vencedor é o que está como Deserta ou Fracassada; a conta
divide pelos que terminaram (esses mais os homologados). O tempo vai da primeira publicação à última
assinatura da homologação; onde o PDF não tem data de assinatura, o pregão fica fora da mediana.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import statistics
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path
from typing import Any

SITE = "https://www.joinville.sc.gov.br"
SAIDA = Path(__file__).resolve().parents[1] / "data" / "licitacoes_sap.json"
ANOS_SITUACAO = range(2018, 2027)
ANOS_TEMPO = range(2023, 2027)


def _baixar(caminho: str, destino: Path) -> Path:
    if not destino.exists():
        with urllib.request.urlopen(SITE + caminho, timeout=60) as resposta:
            destino.write_bytes(resposta.read())
    return destino


def _dia(texto: str) -> date:
    return datetime.strptime(texto, "%d/%m/%Y").date()


def ler_lista(pagina: str) -> list[dict[str, str]]:
    editais = []
    for bloco in pagina.split('<li class="editais-item">')[1:]:
        campos = dict(re.findall(r"<dt>(.*?)</dt>\s*<dd>(.*?)</dd>", html.unescape(bloco), re.S))
        numero = re.search(r"Edital: ([^<]+)<", html.unescape(bloco))
        endereco = re.search(r"/editalpublico/consulta/[^\"]+", bloco)
        if numero and endereco and campos.get("Modalidade") == "Pregão Eletrônico":
            editais.append(
                {"numero": numero[1].strip(), "situacao": campos["Situação"].strip(), "endereco": endereco[0]}
            )
    return editais


def dias_ate_homologar(edital: dict[str, str], cache: Path) -> int | None:
    codigo = re.search(r"cod_edital/(\d+)", edital["endereco"])[1]
    pagina = html.unescape(_baixar(edital["endereco"], cache / f"{codigo}.html").read_text("utf-8"))
    publicacoes = [_dia(d) for d in re.findall(r"Publicado em:\s*(\d\d/\d\d/\d{4})", pagina)]
    links = re.findall(r'<a[^>]+href="([^"]*anexo[^"]*)"[^>]*>(.*?)</a>', pagina, re.S)
    homologacoes = dict.fromkeys(endereco for endereco, nome in links if re.search("homologa", nome, re.I))
    assinadas = []
    for ordem, endereco in enumerate(homologacoes):
        pdf = _baixar(endereco, cache / f"{codigo}-{ordem}.pdf")
        texto = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True).stdout.decode("utf-8", "ignore")
        datas = [_dia(d) for d in re.findall(r"em\s+(\d\d/\d\d/\d{4}), às", texto)]
        if datas:
            assinadas.append(max(datas))
    return (min(assinadas) - min(publicacoes)).days if assinadas and publicacoes else None


def gerar(cache: Path) -> dict[str, Any]:
    cache.mkdir(parents=True, exist_ok=True)
    editais = ler_lista(_baixar("/editalpublico", cache / "lista.html").read_text("utf-8"))
    anos: dict[str, dict[str, Any]] = {}
    for ano in ANOS_SITUACAO:
        do_ano = [e for e in editais if e["numero"].endswith(f"/{ano}")]
        homologados = [e for e in do_ano if e["situacao"] == "Homologado"]
        sem_vencedor = sum(e["situacao"] in ("Deserta", "Fracassada") for e in do_ano)
        linha: dict[str, Any] = {
            "pregoes": len(do_ano),
            "homologados": len(homologados),
            "sem_vencedor": sem_vencedor,
            "sem_vencedor_pct": round(100 * sem_vencedor / (sem_vencedor + len(homologados)), 1),
            "tempo": None,
        }
        if ano in ANOS_TEMPO:
            with ThreadPoolExecutor(5) as fila:
                dias = [d for d in fila.map(lambda e: dias_ate_homologar(e, cache), homologados) if d is not None]
            linha["tempo"] = {
                "medidos": len(dias),
                "mediana_dias": statistics.median(dias),
                "acima_de_90_dias": sum(d > 90 for d in dias),
            }
        anos[str(ano)] = linha
    return {
        "fonte": "Prefeitura de Joinville, lista de editais de licitação",
        "url": f"{SITE}/editalpublico",
        "consultado_em": date.today().isoformat(),
        "anos": anos,
    }


if __name__ == "__main__":
    opcoes = argparse.ArgumentParser(description=__doc__)
    opcoes.add_argument("--cache", type=Path, required=True)
    dados = gerar(opcoes.parse_args().cache)
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
