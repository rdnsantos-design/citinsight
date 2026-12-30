"""Resultado das eleições em Joinville por bairro do local de votação, um arquivo por cargo e turno.

Os três arquivos são públicos, do TSE (dadosabertos.tse.jus.br), do mesmo ano, e não entram no repositório.
A conta para se os votos por seção não fecham com o total oficial de cada candidato.

Uso: python3 -m backend.scripts.gerar_eleicoes votacao_secao_2024_SC.zip \
    eleitorado_local_votacao_2024.zip votacao_candidato_munzona_2024.zip
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

from backend.scripts.gerar_apoio_base import BRANCO, NULO, linhas, nome_do_bairro

PASTA = Path(__file__).resolve().parents[2] / "frontend/src/data/eleicoes"
CARGOS = {
    "PREFEITO": "prefeito",
    "VEREADOR": "vereador",
    "GOVERNADOR": "governador",
    "SENADOR": "senador",
    "DEPUTADO FEDERAL": "deputado-federal",
    "DEPUTADO ESTADUAL": "deputado-estadual",
}
SITUACOES = {
    "ELEITO": "Eleito",
    "ELEITO POR QP": "Eleito",
    "ELEITO POR MÉDIA": "Eleito",
    "SUPLENTE": "Suplente",
    "NÃO ELEITO": "Não eleito",
    "2º TURNO": "2º turno",
}


def gerar(votacao: Path, eleitorado: Path, candidatos: Path) -> dict[str, dict]:
    bairro_da_secao = {
        (x["NR_TURNO"], x["NR_ZONA"], x["NR_SECAO"]): nome_do_bairro(x["NM_BAIRRO"])
        for x in linhas(eleitorado, turnos=("1", "2"))
    }
    bairros = sorted(set(bairro_da_secao.values()))
    coluna = {b: i for i, b in enumerate(bairros)}

    fichas: dict[tuple[str, str], dict[str, dict]] = defaultdict(dict)
    oficiais: dict[tuple[str, str, str], int] = defaultdict(int)
    siglas = {}
    ano = None
    for x in linhas(candidatos, turnos=("1", "2")):
        cargo = CARGOS.get(x["DS_CARGO"].upper())
        if not cargo:
            continue
        ano = int(x["ANO_ELEICAO"])
        siglas[x["NR_PARTIDO"]] = x["SG_PARTIDO"]
        destino = x["NM_TIPO_DESTINACAO_VOTOS"]
        valido = destino.upper().startswith("VÁLIDO")
        fichas[cargo, x["NR_TURNO"]][x["NR_CANDIDATO"]] = {
            "nome": x["NM_URNA_CANDIDATO"],
            "partido": x["SG_PARTIDO"],
            "situacao": SITUACOES.get(x["DS_SIT_TOT_TURNO"].upper()),
            "valido": valido,
            **({} if valido else {"aviso": f"votos: {destino.lower()}"}),
        }
        oficiais[cargo, x["NR_TURNO"], x["NR_CANDIDATO"]] += int(x["QT_VOTOS_NOMINAIS"])

    nome_na_secao = {}
    votos: dict = defaultdict(lambda: defaultdict(lambda: [0] * len(bairros)))
    for x in linhas(votacao, turnos=("1", "2")):
        cargo = CARGOS.get(x["DS_CARGO"].upper())
        if cargo:
            bairro = bairro_da_secao[x["NR_TURNO"], x["NR_ZONA"], x["NR_SECAO"]]
            nome_na_secao[cargo, x["NR_VOTAVEL"]] = x["NM_VOTAVEL"]
            votos[cargo, x["NR_TURNO"]][x["NR_VOTAVEL"]][coluna[bairro]] += int(x["QT_VOTOS"])

    saida = {}
    for (cargo, turno), por_numero in votos.items():
        lista = fichas[cargo, turno]
        divergentes = [
            n for n in lista if sum(por_numero.get(n, [0])) != oficiais[cargo, turno, n]
        ]
        if divergentes:
            raise SystemExit(f"{cargo}, turno {turno}: não fecha com o total oficial: {divergentes[:10]}")
        linhas_da_tela = []
        for numero, por_bairro in por_numero.items():
            if numero in {BRANCO, NULO}:
                continue
            if numero in lista:
                ficha = lista[numero]
            elif len(numero) == 2 and cargo not in {"prefeito", "governador"}:
                # Voto só no número do partido.
                ficha = {"nome": None, "partido": siglas.get(numero, numero), "situacao": None, "valido": True}
            else:
                # Recebeu votos na urna, mas o TSE não o lista no resultado: fica fora dos válidos, à vista.
                print(f"{cargo}, turno {turno}: {numero} fora do resultado, {sum(por_bairro)} votos")
                ficha = {
                    "nome": nome_na_secao[cargo, numero],
                    "partido": siglas.get(numero[:2], numero[:2]),
                    "situacao": None,
                    "valido": False,
                    "aviso": "fora do resultado do TSE",
                }
            linhas_da_tela.append({"numero": numero, **ficha, "votos": por_bairro})
        linhas_da_tela.sort(key=lambda c: (-sum(c["votos"]), c["numero"]))
        zeros = [0] * len(bairros)
        saida[f"{ano}-{cargo}" + ("-2-turno" if turno == "2" else "")] = {
            "ano": ano,
            "turno": int(turno),
            "bairros": bairros,
            "brancos": por_numero.get(BRANCO, zeros),
            "nulos": por_numero.get(NULO, zeros),
            "candidatos": linhas_da_tela,
        }
    return saida


def escrever(dados: dict) -> str:
    """Um candidato por linha: arquivo pequeno, e a diferença entre versões continua legível."""
    curto = lambda valor: json.dumps(valor, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    cabeca = [f'"{k}":{curto(v)}' for k, v in dados.items() if k != "candidatos"]
    corpo = ",\n".join(curto(c) for c in dados["candidatos"])
    return "{" + ",\n".join(cabeca) + ',\n"candidatos":[\n' + corpo + "\n]}\n"


if __name__ == "__main__":
    PASTA.mkdir(exist_ok=True)
    for nome, dados in gerar(*(Path(a) for a in sys.argv[1:4])).items():
        (PASTA / f"{nome}.json").write_text(escrever(dados), encoding="utf-8")
        print(nome, len(dados["candidatos"]), "linhas")
