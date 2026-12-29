"""Busca na fonte original indicadores que o IGMA traz sem ano e grava em dadosOficiaisRecentes.json.

    python3 -m backend.scripts.gerar_indicadores_igma_fonte --renaest arquivo.zip

O arquivo do Renaest passa de 500 MB e é baixado à mão, em
https://dados.transportes.gov.br/dataset/renaest . Sem ele, os acidentes já gravados são mantidos.
Troca só os indicadores com `indices: ["igma"]`; os outros ficam como estão. Dado ausente fica nulo.
"""

from __future__ import annotations

import argparse
import io
import json
import re
import time
import zipfile
from collections import Counter
from collections.abc import Callable, Iterable
from typing import Any
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

import openpyxl

from backend.scripts.gerar_comparativos import SAIDA_CLP

SAIDA = SAIDA_CLP.parent / "dadosOficiaisRecentes.json"
INEP = (
    "https://download.inep.gov.br/avaliacao_da_alfabetizacao/resultados/"
    "resultados_e_metas_municipios_2025_3.xlsx"
)
IBGE = "https://servicodados.ibge.gov.br/api/v3/agregados/6591/periodos/2022/variaveis/9598"
TABNET = "http://tabnet.datasus.gov.br/cgi/"
PAINEL = "PAINEL_ONCO/PAINEL_ONCOLOGIABR.def"
COBERTURA_APS = "https://relatorioaps-prd.saude.gov.br/cobertura/sb/v2"
# Último mês completo: outubro de 2026 estava zerado em quase todo o país na consulta de 28/12/2026.
MES_BUCAL, MES_BUCAL_ANTES = "202609", "202509"
ACIDENTES = "Acidentes de trânsito registrados"
COM_ARVORE = ("72279", "72280", "72281")

Valores = dict[str, float | None]


def _ler(url: str, dados: bytes | None = None) -> bytes:
    for tentativa in range(5):
        try:
            with urlopen(Request(url, dados), timeout=60) as resposta:
                return resposta.read()
        except OSError:
            if tentativa == 4:
                raise
            time.sleep(1 + tentativa)
    raise AssertionError("inalcançável")


def alfabetizacao(conteudo: bytes) -> dict[str, Valores]:
    """Percentual por ano da avaliação e cidade."""
    folha = openpyxl.load_workbook(io.BytesIO(conteudo), read_only=True, data_only=True).worksheets[0]
    linhas = folha.iter_rows(values_only=True)
    next(linhas)
    codigos = next(linhas)
    cidade = codigos.index("CO_MUNICIPIO")
    colunas = {
        ano: codigos.index(f"PC_ALUNO_ALFABETIZADO_{ano}") for ano in ("2023", "2024", "2025")
    }
    saida: dict[str, Valores] = {ano: {} for ano in colunas}
    for linha in linhas:
        for ano, coluna in colunas.items():
            valor = linha[coluna] if linha[cidade] else None
            if isinstance(valor, (int, float)):
                saida[ano][str(linha[cidade])] = valor
    return saida


def arborizacao(ibges: Iterable[str]) -> Valores:
    """Moradores em ruas com ao menos uma árvore, sobre todos os moradores pesquisados."""
    url = (
        f"{IBGE}?localidades=N6[{','.join(ibges)}]"
        f"&classificacao=2[6794]|58[95253]|14[200,{','.join(COM_ARVORE)}]"
    )
    moradores: dict[str, dict[str, float]] = {}
    for resultado in json.loads(_ler(quote(url, safe=":/?=&,[]")))[0]["resultados"]:
        categoria = next(
            iter(next(c for c in resultado["classificacoes"] if c["id"] == "14")["categoria"])
        )
        for serie in resultado["series"]:
            valor = serie["serie"]["2022"]
            if valor.isdigit():
                moradores.setdefault(serie["localidade"]["id"], {})[categoria] = int(valor)
    return {
        ibge: round(100 * sum(m[c] for c in COM_ARVORE) / m["200"], 2)
        if m.keys() >= {"200", *COM_ARVORE}
        else None
        for ibge, m in moradores.items()
    }


def ler_painel_cancer(html: str) -> dict[str, tuple[int, int, int, int]]:
    """Casos por cidade (código de 6 dígitos): até 30 dias, 31 a 60, mais de 60 e sem informação."""
    colunas = re.findall(r"addColumn\('\w+',\s*'([^']*)'", html)[1:]
    esperadas = ["Até 30 dias", "31 - 60 dias", "Mais de 60", "Sem informação de tratamento"]
    if [c.strip() for c in colunas[:4]] != esperadas:
        raise ValueError(f"Colunas inesperadas no Painel-Oncologia: {colunas}")
    casos = {}
    for codigo, resto in re.findall(r'\["(\d{6}) [^"]*"((?:\s*,\{v: [^}]*\})+)', html):
        numeros = [int(float(n)) for n in re.findall(r"v: ([\d.]+)", resto)]
        casos[codigo] = (numeros[0], numeros[1], numeros[2], numeros[3])
    return casos


def no_prazo(casos: tuple[int, int, int, int] | None) -> float | None:
    """Tratados em até 60 dias, entre os casos com data de tratamento registrada."""
    com_data = sum(casos[:3]) if casos else 0
    return round(100 * (casos[0] + casos[1]) / com_data, 1) if casos and com_data else None


def cancer(ano: str) -> dict[str, tuple[int, int, int, int]]:
    pagina = _ler(f"{TABNET}dhdat.exe?{PAINEL}").decode("latin1")
    campos = {
        nome: re.findall(r'<option value="([^"]*)"', opcoes)
        for nome, opcoes in re.findall(
            r'<SELECT[^>]*NAME="([^"]+)"[^>]*>(.*?)</SELECT>', pagina, re.S | re.I
        )
    }

    def opcao(campo: str, trecho: str) -> str:
        return next(o for o in campos[campo] if trecho in o)

    pedido = [
        ("Linha", opcao("Linha", "FATO.CO_MUNICIPIO_RESIDENCIA=")),
        ("Coluna", opcao("Coluna", "TEMPO_TRATAMENTO.CNV")),
        ("Incremento", campos["Incremento"][0]),
        ("PAno do diagnóstico", f"{ano}|{ano}|4"),
    ]
    for campo in campos:
        if campo[0] in "XS":
            # A lei dos 60 dias não vale para o câncer de pele não melanoma, que tem grupo próprio.
            lei = campo == "XDiagnóstico"
            valor = opcao(campo, "Lei no 12.732/12") if lei else "TODAS_AS_CATEGORIAS__"
            pedido.append((campo, valor))
    pedido += [("nomedef", PAINEL), ("formato", "prn"), ("mostre", "Mostra")]
    corpo = urlencode(pedido, encoding="latin1").encode()
    return ler_painel_cancer(_ler(f"{TABNET}webtabx.exe?{PAINEL}", corpo).decode("latin1"))


def saude_bucal(ibge: str) -> dict[str, float]:
    """Cobertura de saúde bucal na atenção primária, por mês (AAAAMM)."""
    consulta = urlencode(
        {
            "unidadeGeografica": "MUNICIPIO", "coRegiao": ibge[0], "coUf": ibge[:2],
            "coMunicipio": ibge[:6], "nuCompInicio": MES_BUCAL_ANTES, "nuCompFim": MES_BUCAL,
        }
    )
    linhas = json.loads(_ler(f"{COBERTURA_APS}?{consulta}"))
    return {linha["nuCompetencia"]: linha["pcCoberturaSbAps"] for linha in linhas}


def acidentes(linhas: Iterable[bytes], ibges: Iterable[str]) -> dict[str, Counter[str]]:
    """Acidentes registrados por ano e cidade no arquivo aberto do Renaest."""
    linhas = iter(linhas)
    cabecalho = next(linhas).decode("utf-8-sig").strip().split(";")
    ano, cidade = cabecalho.index("ano_acidente"), cabecalho.index("codigo_ibge")
    quantidade = cabecalho.index("qtde_acidente") - len(cabecalho)
    procuradas = {i.encode() for i in ibges}
    total: dict[str, Counter[str]] = {}
    for linha in linhas:
        campos = linha.rstrip().split(b";")
        if campos[cidade] in procuradas:
            por_cidade = total.setdefault(campos[ano].decode(), Counter())
            por_cidade[campos[cidade].decode()] += int(campos[quantidade] or 0)
    return total


def ler_renaest(caminho: str, ibges: list[str]) -> dict[str, Counter[str]]:
    with zipfile.ZipFile(caminho) as pacote:
        nome = next(n for n in pacote.namelist() if n.startswith("Acidentes_"))
        with pacote.open(nome) as arquivo:
            return acidentes(arquivo, ibges)


def montar(
    cidades: list[dict[str, Any]], renaest: dict[str, Counter[str]] | None
) -> list[dict[str, Any]]:
    ibges = [c["ibge"] for c in cidades]

    def lista(valor: Callable[[str], float | None]) -> list[float | None]:
        return [valor(ibge) for ibge in ibges]

    def indicador(**campos: Any) -> dict[str, Any]:
        padrao = {
            "indices": ["igma"], "polaridade": "maior_melhor", "unidade": "%",
            "correcoes": {}, "anterior": None, "semEvolucao": None,
        }
        return {**padrao, **campos, "pilar": campos["dimensao"]}

    alfa = alfabetizacao(_ler(INEP))
    casos, casos_antes = cancer("2025"), cancer("2024")
    arvores = arborizacao(ibges)
    joinville = casos["420910"]
    sem_data = round(100 * joinville[3] / sum(joinville))
    bucal = {ibge: saude_bucal(ibge) for ibge in ibges}
    novos = [
        indicador(
            nome="Crianças alfabetizadas ao fim do 2º ano",
            descricao="Percentual das crianças da rede municipal que alcançaram o nível de "
            "alfabetização na avaliação aplicada pelos estados.",
            dimensao="Educação", pasta="SED", ano="2025",
            fonte="Indicador Criança Alfabetizada (Inep)",
            aviso="A meta de Joinville para 2025 era 70% e a de 2030 é 80%. Cada estado aplica a "
            "própria prova, ajustada à mesma escala.",
            valores=lista(alfa["2025"].get),
            anterior={"ano": "2024", "valores": lista(alfa["2024"].get)},
            semEvolucao="Em Joinville, 72% das crianças fizeram a prova em 2024 e 91% em 2025: parte da "
            "queda pode vir daí.",
        ),
        indicador(
            nome="Câncer: início do tratamento em até 60 dias",
            descricao="Percentual dos casos com data de tratamento registrada no SUS em que ele "
            "começou em até 60 dias do diagnóstico, pelo lugar de residência. Não inclui câncer de "
            "pele não melanoma.",
            dimensao="Saúde", pasta="SES", ano="2025",
            fonte="Painel-Oncologia (DataSUS)",
            aviso=f"Em Joinville, {sem_data}% dos casos de 2025 não têm data de tratamento e ficam "
            "fora da conta. Essa parte muda muito entre cidades e anos: use a posição com cautela.",
            valores=lista(lambda i: no_prazo(casos.get(i[:6]))),
            semEvolucao="A parte dos casos sem data de tratamento mudou muito de um ano para o "
            "outro: em Joinville, "
            f"{round(100 * casos_antes['420910'][3] / sum(casos_antes['420910']))}% em 2024 e "
            f"{sem_data}% em 2025.",
        ),
        indicador(
            nome="Moradores em ruas com árvores",
            descricao="Percentual dos moradores que vivem em trecho de rua com pelo menos uma "
            "árvore, nas áreas urbanas pesquisadas pelo IBGE.",
            dimensao="Meio ambiente", pasta="SAMA", ano="2022",
            fonte="Censo 2022 (IBGE, tabela 6591)",
            aviso="O Censo é feito a cada dez anos: plantios depois de 2022 não aparecem.",
            valores=lista(arvores.get),
        ),
        indicador(
            nome="Saúde bucal: cobertura na atenção primária",
            descricao="Percentual da população que as equipes de saúde bucal da atenção primária "
            "conseguem atender, pelo cálculo do Ministério da Saúde. Mede capacidade, não quantas "
            "pessoas foram atendidas.",
            dimensao="Saúde", pasta="SES", ano="setembro de 2026",
            fonte="Relatórios da APS (Ministério da Saúde)",
            aviso="Só contam as equipes que o ministério reconhece. Osasco e Juiz de Fora aparecem "
            "com zero no próprio relatório, o que não prova que não haja dentistas na rede.",
            valores=lista(lambda i: bucal[i].get(MES_BUCAL)),
            anterior={
                "ano": "setembro de 2025",
                "valores": lista(lambda i: bucal[i].get(MES_BUCAL_ANTES)),
            },
        ),
    ]
    if renaest is None:
        return novos

    populacao = {c["ibge"]: c["populacao"] for c in cidades}

    def por_100_mil(ano: str) -> Callable[[str], float | None]:
        # Cidade sem nenhum registro no ano não enviou dado: fica nula, não zero.
        return lambda i: round(1e5 * renaest[ano][i] / populacao[i], 1) if renaest[ano][i] else None

    antes = f"{por_100_mil('2024')('4209102'):,.0f}".replace(",", ".")
    novos.append(
        indicador(
            nome=ACIDENTES,
            descricao="Acidentes de 2025 enviados ao registro nacional para cada 100 mil "
            "habitantes, com a população de 2025. Inclui acidentes sem vítima quando o estado os "
            "envia.",
            dimensao="Mobilidade", pasta="DETRANS", ano="2025", polaridade="menor_melhor",
            unidade="por 100 mil hab.", fonte="Renaest (Ministério dos Transportes)",
            aviso="Não compara cidades: cada estado registra de um jeito, e quem registra mais "
            "parece pior. Para comparar, use as mortes no trânsito.",
            valores=lista(por_100_mil("2025")), naoComparavel=True,
            semEvolucao=f"Em 2024, Joinville teve {antes}, com a mesma população no cálculo. A "
            "alta em 2025 também aparece em Florianópolis, Blumenau e Jaraguá do Sul, o que pode "
            "indicar mudança no registro em Santa Catarina.",
        )
    )
    return novos


def main() -> None:
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument("--renaest", help="arquivo zip baixado do Ministério dos Transportes")
    caminho = argumentos.parse_args().renaest
    documento = json.loads(SAIDA.read_text("utf-8"))
    cidades = documento["cidades"]
    renaest = ler_renaest(caminho, [c["ibge"] for c in cidades]) if caminho else None
    novos = montar(cidades, renaest)
    if renaest is None:
        novos += [i for i in documento["indicadores"] if i["nome"] == ACIDENTES]
    outros = [i for i in documento["indicadores"] if "igma" not in i["indices"]]
    documento["indicadores"] = outros + novos
    documento["indice"] = "dados oficiais de 2022 a 2026"
    SAIDA.write_text(json.dumps(documento, ensure_ascii=False, separators=(",", ":")), "utf-8")
    for i in novos:
        print(i["nome"], i["valores"])


if __name__ == "__main__":
    main()
