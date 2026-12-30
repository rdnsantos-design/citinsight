"""Soma os votos para prefeito de 2024 por bairro do local de votação.

Os dois arquivos são públicos, do TSE (dadosabertos.tse.jus.br), e grandes demais para o repositório.

Uso: python3 -m backend.scripts.gerar_apoio_base votacao_secao_2024_SC.zip eleitorado_local_votacao_2024.zip
"""

import csv
import io
import json
import sys
import zipfile
from collections import defaultdict
from collections.abc import Iterator
from pathlib import Path

SAIDA = Path(__file__).resolve().parents[2] / "frontend/src/data/apoioBase.json"
MUNICIPIO = "81795"  # Joinville, no código do TSE
TURNO = "1"  # Decidida no primeiro turno
CANDIDATO = "30"
BRANCO, NULO = "95", "96"

# O TSE escreve o bairro em maiúsculas e às vezes sem acento. O loteamento Parque Joinville fica no Aventureiro.
NOMES = {
    "IRIRIU": "Iririú",
    "JARDIM IRIRIU": "Jardim Iririú",
    "COMASA DO BOA VISTA": "Comasa",
    "PARQUE JOINVILLE - AVENTUREIRO": "Aventureiro",
}


def linhas(arquivo: Path, turnos: tuple[str, ...] = (TURNO,)) -> Iterator[dict[str, str]]:
    with zipfile.ZipFile(arquivo) as pacote:
        # O pacote de candidatos traz um arquivo por estado; os outros trazem um só.
        planilhas = [n for n in pacote.namelist() if n.endswith(".csv")]
        nome = next((n for n in planilhas if n.endswith("_SC.csv")), planilhas[0])
        with pacote.open(nome) as bruto:
            for linha in csv.DictReader(io.TextIOWrapper(bruto, "latin-1"), delimiter=";"):
                if linha["CD_MUNICIPIO"] == MUNICIPIO and linha["NR_TURNO"] in turnos:
                    yield linha


def nome_do_bairro(texto: str) -> str:
    texto = texto.strip()
    if texto in NOMES:
        return NOMES[texto]
    return " ".join(p.lower() if p in {"DO", "DA", "DE", "E"} else p.capitalize() for p in texto.split())


def gerar(votacao: Path, eleitorado: Path) -> dict:
    bairro_da_secao = {}
    locais = defaultdict(set)
    for x in linhas(eleitorado):
        bairro = nome_do_bairro(x["NM_BAIRRO"])
        bairro_da_secao[x["NR_ZONA"], x["NR_SECAO"]] = bairro
        locais[bairro].add((x["NR_ZONA"], x["NR_LOCAL_VOTACAO"]))

    votos = defaultdict(int)
    validos = defaultdict(int)
    for x in linhas(votacao):
        if x["DS_CARGO"].upper() != "PREFEITO" or x["NR_VOTAVEL"] in {BRANCO, NULO}:
            continue
        bairro = bairro_da_secao[x["NR_ZONA"], x["NR_SECAO"]]  # Seção sem bairro deve parar a conta.
        validos[bairro] += int(x["QT_VOTOS"])
        if x["NR_VOTAVEL"] == CANDIDATO:
            votos[bairro] += int(x["QT_VOTOS"])

    return {
        "ano": 2024,
        "bairros": [
            {"bairro": b, "locais": len(locais[b]), "votos": votos[b], "validos": validos[b]}
            for b in sorted(validos)
        ],
    }


if __name__ == "__main__":
    dados = gerar(Path(sys.argv[1]), Path(sys.argv[2]))
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
