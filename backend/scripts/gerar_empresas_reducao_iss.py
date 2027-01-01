"""Gera `empresas_reducao_iss.json`: empresas ativas nos setores em que Joinville reduziu o ISS.

    pip install duckdb
    python3 -m backend.scripts.gerar_empresas_reducao_iss PASTA

`PASTA` tem os arquivos `Estabelecimentos0.zip` a `9`, `Simples.zip` e `Municipios.zip` de um mês do
cadastro aberto de CNPJ (`PAGINA`, pasta Dados/Cadastros/CNPJ, cerca de 5,5 GB). Precisa também dos
programas `unzip`, `grep` e `awk`. Só saem totais por cidade: nenhum CNPJ, nome ou endereço é gravado.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import subprocess
import tempfile
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any

import duckdb
import requests

from backend.services.arrecadacao_aliquotas import CAMINHO_MUDANCAS
from backend.services.arrecadacao_angulos import CAMINHO_EMPRESAS
from backend.services.arrecadacao_complementos import ler
from backend.services.cidades_arrecadacao import codigos_do_modulo

PAGINA = "https://arquivos.receitafederal.gov.br/index.php/s/gn672Ad4CF8N6TK"
LOCALIDADES = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado"
JOINVILLE = "4209102"
# Sempre 30 de novembro: a opção pelo Simples muda em janeiro, e o cadastro mais novo vai até aí.
ANOS = range(2017, 2027)


def _chave(nome: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().upper()
    return " ".join(sem_acento.replace("'", " ").replace("-", " ").split())


def _codigos_da_receita(pasta: Path) -> dict[tuple[str, str], str]:
    """`{(UF, código da Receita): código do IBGE}`. O nome se repete entre estados: a UF desempata."""
    with zipfile.ZipFile(pasta / "Municipios.zip") as z:
        texto = io.TextIOWrapper(z.open(z.namelist()[0]), encoding="latin1")
        por_nome: dict[str, list[str]] = {}
        for codigo, nome in csv.reader(texto, delimiter=";"):
            por_nome.setdefault(_chave(nome), []).append(codigo)
    resposta = requests.get(LOCALIDADES, timeout=60)
    resposta.raise_for_status()
    nomes = {str(m["municipio-id"]): (m["UF-sigla"], m["municipio-nome"]) for m in resposta.json()}
    return {
        (nomes[c][0], codigo): c
        for c in codigos_do_modulo()
        for codigo in por_nome[_chave(nomes[c][1])]
    }


def _filtrar(pasta: Path, temporaria: Path, numero: int, padroes: Path) -> Path:
    """Só as linhas das cidades do módulo e só situação, datas e atividade."""
    saida = temporaria / f"estabelecimentos{numero}.csv"
    comando = (
        'unzip -p "$1" | grep -a -F -f "$2" | '
        "awk -F'\";\"' '{gsub(/\"/,\"\",$1); print $1\";\"$6\";\"$7\";\"$11\";\"$12\";\"$20\";\"$21}' > \"$3\""
    )
    subprocess.run(
        ["bash", "-o", "pipefail", "-c", comando, "-", pasta / f"Estabelecimentos{numero}.zip", padroes, saida],
        check=True,
        env={"LC_ALL": "C", "PATH": "/usr/local/bin:/usr/bin:/bin"},
    )
    return saida


def _data(coluna: str) -> str:
    return f"try_strptime({coluna}, '%Y%m%d')::date"


def contar(pasta: Path) -> dict[str, dict[str, dict[str, list[int]]]]:
    """`{cidade: {setor: {ano: [fora do Simples, Simples, MEI]}}}`, com `todas` para a cidade inteira."""
    setores = {m["id"]: m["atividades"] for m in ler(CAMINHO_MUDANCAS)[JOINVILLE]["mudancas"]}
    cidades = _codigos_da_receita(pasta)
    with tempfile.TemporaryDirectory(dir=pasta) as nome:
        temporaria = Path(nome)
        padroes = temporaria / "padroes.txt"
        padroes.write_text("\n".join(f'"{uf}";"{m}";' for uf, m in cidades), encoding="ascii")
        with ThreadPoolExecutor(3) as executor:
            arquivos = list(
                executor.map(lambda n: _filtrar(pasta, temporaria, n, padroes), range(10))
            )
        with zipfile.ZipFile(pasta / "Simples.zip") as z:
            simples = z.extract(z.namelist()[0], temporaria)
        banco = duckdb.connect(str(temporaria / "cnpj.db"))
        banco.execute("create table municipio(uf varchar, receita varchar, ibge varchar)")
        banco.executemany(
            "insert into municipio values (?, ?, ?)", [(uf, m, c) for (uf, m), c in cidades.items()]
        )
        banco.execute("create table setor(atividade varchar, setor varchar)")
        banco.executemany(
            "insert into setor values (?, ?)", [(a, s) for s, v in setores.items() for a in v]
        )
        banco.execute("create table quando as select unnest(?::date[]) dia", [[f"{a}-11-30" for a in ANOS]])
        opcoes = "delim=';', header=false, auto_detect=false"
        banco.execute(
            f"""create table opcao as
            select base, {_data("s_de")} s_de, {_data("s_ate")} s_ate, {_data("m_de")} m_de, {_data("m_ate")} m_ate
            from read_csv(?, {opcoes}, quote='"', columns={{'base': 'varchar', 's': 'varchar',
            's_de': 'varchar', 's_ate': 'varchar', 'm': 'varchar', 'm_de': 'varchar', 'm_ate': 'varchar'}})""",
            [str(simples)],
        )
        # Situação 02 é ativa e 01 é nula. Nas outras, a empresa contava até a data em que mudou.
        linhas = banco.execute(
            f"""with e as (
              select m.ibge, s.setor, e.situacao, {_data("e.mudou")} mudou, {_data("e.abriu")} abriu,
                     o.s_de, o.s_ate, o.m_de, o.m_ate
              from read_csv(?, {opcoes}, quote='', columns={{'base': 'varchar', 'situacao': 'varchar',
                   'mudou': 'varchar', 'abriu': 'varchar', 'atividade': 'varchar', 'uf': 'varchar',
                   'municipio': 'varchar'}}) e
              join municipio m on m.uf = e.uf and m.receita = e.municipio
              left join setor s using (atividade)
              left join opcao o using (base)
              where e.situacao <> '01'
            )
            select ibge, setor, year(dia),
              case when m_de <= dia and (m_ate is null or m_ate >= dia) then 2
                   when s_de <= dia and (s_ate is null or s_ate >= dia) then 1 else 0 end regime,
              count(*)
            from e, quando where abriu <= dia and (situacao = '02' or mudou > dia)
            group by all""",
            [[str(a) for a in arquivos]],
        ).fetchall()
        banco.close()

    saida: dict[str, dict[str, dict[str, list[int]]]] = {
        c: {s: {str(a): [0, 0, 0] for a in ANOS} for s in (*setores, "todas")}
        for c in sorted(codigos_do_modulo())
    }
    for cidade, setor, ano, regime, quantidade in linhas:
        for nome_setor in ("todas", *([setor] if setor else [])):
            saida[cidade][nome_setor][str(ano)][regime] += quantidade
    return saida


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pasta", type=Path)
    cidades = contar(parser.parse_args().pasta)
    cabecalho: dict[str, Any] = {
        "coletado_em": date.today().isoformat(),
        "dia": "11-30",
        "colunas": ["fora_do_simples", "simples", "mei"],
        "fontes": {
            "CNPJ": {
                "fonte": "Receita Federal, cadastro aberto de CNPJ e do Simples (dezembro de 2026)",
                "url": PAGINA,
            }
        },
    }
    linhas = ",\n".join(
        f'  "{c}": {{\n' + ",\n".join(f'   "{s}": {json.dumps(v)}' for s, v in setores.items()) + "\n  }"
        for c, setores in cidades.items()
    )
    inicio = json.dumps(cabecalho, ensure_ascii=False, indent=1).removesuffix("\n}")
    texto = f'{inicio},\n "cidades": {{\n{linhas}\n }}\n}}\n'
    json.loads(texto)
    CAMINHO_EMPRESAS.write_text(texto, encoding="utf-8")
    print(f"{len(cidades)} cidades gravadas em {CAMINHO_EMPRESAS}")


if __name__ == "__main__":
    main()
