"""Compara com outras cidades os assuntos dos serviços do núcleo, em fontes públicas nacionais.

Uso: python3 -m backend.scripts.gerar_comparacao_servicos --munic-2023 Base_MUNIC_2023.xlsx \
    --munic-2024 Base_MUNIC_2024.xlsx --sinopse sinopse_2025.xlsx --censo-escolar microdados_2025.zip

DataSUS e Censo 2022 são lidos na internet. Os quatro arquivos vêm do IBGE e do Inep: os endereços
estão em docs/dados/dados-recentes.md. Cidade sem registro fica nula, nunca zero.
"""

import argparse
import csv
import html
import io
import json
import re
import urllib.request
import zipfile
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any
from urllib.parse import quote_from_bytes

import openpyxl

RAIZ = Path(__file__).resolve().parents[2]
CIDADES = RAIZ / "frontend/src/data/clp2026Comparativo.json"
SAIDA = RAIZ / "frontend/src/data/comparacaoServicos.json"
TABNET = "http://tabnet.datasus.gov.br"
IBGE = "https://servicodados.ibge.gov.br/api/v3/agregados"

Valores = dict[str, float | None]
JOINVILLE = "4209102"
RESIDENCIA = "Município_de_residência"
TODOS = "TODAS_AS_CATEGORIAS__"

SIA_LOCAL, SIA_RESIDENCIA = "sia/cnv/qabr.def", "sia/cnv/qbbr.def"
POPULACAO = "ibge/cnv/popsvs2024br.def"
VIOLENCIA = "sinannet/cnv/violebr.def"
ENTORNO = {"total": "200", "asfalto": "72246", "bueiro": "72250", "luz": "72254", "onibus": "72258"}


def _ler(url: str, corpo: bytes | None = None) -> bytes:
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(url, data=corpo, timeout=120) as resposta:
                return resposta.read()
        except OSError:
            if tentativa == 2:
                raise
    raise AssertionError


def opcoes(pagina: str) -> dict[str, dict[str, str]]:
    """Campos do formulário do TabNet: nome do campo, e em cada um o texto da opção e o código."""
    campos = re.finditer(
        r'<select[^>]*name="?([^"\s>]+)"?[^>]*>(.*?)</select>', pagina, re.S | re.I
    )
    return {
        c[1]: {
            html.unescape(texto).strip(): codigo
            for codigo, texto in re.findall(r'<option[^>]*value="?([^">]*)"?[^>]*>([^<]*)', c[2], re.I)
        }
        for c in campos
    }


def quantidades(resposta: str) -> dict[str, int]:
    """Linhas "420910 JOINVILLE";123 do TabNet, por código de seis números."""
    achadas = re.findall(r'^"?(\d{6}) [^;\n]*;\s*([\d.]+)\s*$', resposta, re.M)
    return {codigo: int(valor.replace(".", "")) for codigo, valor in achadas}


def tabnet(
    base: str, medida: str, arquivo: str, filtros: dict[str, Iterable[str]], linha: str = "Município"
) -> dict[str, int]:
    """Soma do TabNet por município. Em `filtros`, cada valor é o começo do texto da opção."""
    campos = opcoes(_ler(f"{TABNET}/cgi/tabcgi.exe?{base}").decode("latin1"))
    pedido = [("Linha", linha), ("Coluna", "--Não-Ativa--"), ("Incremento", medida), ("Arquivos", arquivo)]
    for campo, itens in campos.items():
        if not campo.startswith("S"):
            continue
        escolhas = [TODOS]
        if campo in filtros:
            # O texto "<1" (menor de um ano) chega vazio, e só casa com vazio.
            escolhas = [
                next(c for t, c in itens.items() if t == f or (f and t.startswith(f)))
                for f in filtros[campo]
            ]
        pedido += [(campo, e) for e in escolhas]
    pedido += [("formato", "prn"), ("mostre", "Mostra")]
    corpo = "&".join(
        f"{quote_from_bytes(k.encode('latin1'), safe='')}={quote_from_bytes(v.encode('latin1'), safe='')}"
        for k, v in pedido
    )
    lidas = quantidades(_ler(f"{TABNET}/cgi/tabcgi.exe?{base}", corpo.encode()).decode("latin1"))
    if not lidas:
        raise ValueError(f"O TabNet não devolveu nada para {base} {arquivo}")
    return lidas


def somar(partes: Iterable[dict[str, int]]) -> dict[str, int]:
    total: dict[str, int] = {}
    for parte in partes:
        for codigo, valor in parte.items():
            total[codigo] = total.get(codigo, 0) + valor
    return total


def taxa(parte: dict[str, int], todo: dict[str, int], por: float, ibges: list[str]) -> Valores:
    return {
        i: round(por * parte[i[:6]] / todo[i[:6]], 4) if parte.get(i[:6]) and todo.get(i[:6]) else None
        for i in ibges
    }


def datasus(ibges: list[str]) -> dict[str, Valores]:
    meses = [f"25{m:02d}.dbf" for m in range(1, 13)]
    proc = "SProcedimento"
    adultas = {"SSexo": ["Feminino"]}
    idade = "SFaixa_Etária_2"

    def idade_sia(de: int, ate: int) -> list[str]:
        return [f"{a} a {a + 4}" for a in range(de, ate, 5)]

    def cinco(de: int, ate: int) -> list[str]:
        return [f"De {faixa}" for faixa in idade_sia(de, ate)]

    contagens: dict[str, list[tuple[Any, ...]]] = {
        "urgencia": [
            (SIA_LOCAL, "Qtd.aprovada", f"qabr{m}", {proc: ["0301060029", "0301060061", "0301060096"]})
            for m in meses
        ],
        "especialista": [
            (SIA_LOCAL, "Qtd.aprovada", f"qabr{m}", {proc: ["0301010072"]}) for m in meses
        ],
        "laboratorio": [
            (SIA_LOCAL, "Qtd.aprovada", f"qabr{m}", {"SSubgrupo_proced.": ["0202"]}) for m in meses
        ],
        "preventivo": [
            (SIA_RESIDENCIA, "Qtd.aprovada", f"qbbr{m}",
             {proc: ["0203010019", "0203010060", "0203010086"], "SFaixa_etária": idade_sia(25, 65), **adultas})
            for m in meses
        ],
        "mamografia": [
            (SIA_RESIDENCIA, "Qtd.aprovada", f"qbbr{m}",
             {proc: ["0204030188"], "SFaixa_etária": idade_sia(50, 70), **adultas})
            for m in meses
        ],
        "caps": [
            ("cnes/cnv/estabbr.def", "Quantidade", "stbr2512.dbf",
             {"STipo_de_Estabelecimento": ["CENTRO DE ATENCAO PSICOSSOCIAL"]})
        ],
        "dengue": [
            ("sinannet/cnv/denguebbr.def", "Casos_Prováveis", "dengbr25.dbf", {}, RESIDENCIA)
        ],
        "violencia": [
            (VIOLENCIA, "Freqüência", "violebr25.dbf",
             {"SFaixa_Etária": ["", "1-4", "5-9", "10-14", "15-19"],
              "SLesão_Autoprov": ["Não", "Ignorado", "Em Branco"]}, RESIDENCIA)
        ],
        "pop": [(POPULACAO, "População_residente", "pop25.dbf", {})],
        "pop_25_64": [(POPULACAO, "População_residente", "pop25.dbf", {**adultas, idade: cinco(25, 65)})],
        "pop_50_69": [(POPULACAO, "População_residente", "pop25.dbf", {**adultas, idade: cinco(50, 70)})],
        "pop_0_19": [(POPULACAO, "População_residente", "pop25.dbf", {idade: cinco(0, 20)})],
    }
    pedidos = [(nome, p) for nome, lista in contagens.items() for p in lista]
    with ThreadPoolExecutor(4) as fila:
        lidos = list(fila.map(lambda x: (x[0], tabnet(*x[1])), pedidos))
    n = {nome: somar(v for k, v in lidos if k == nome) for nome in contagens}
    return {
        "urgencia": taxa(n["urgencia"], n["pop"], 100, ibges),
        "especialista": taxa(n["especialista"], n["pop"], 100, ibges),
        "laboratorio": taxa(n["laboratorio"], n["pop"], 100, ibges),
        # Um exame a cada três anos e uma mamografia a cada dois: o público de um ano é a parte.
        "preventivo": taxa(n["preventivo"], n["pop_25_64"], 3, ibges),
        "mamografia": taxa(n["mamografia"], n["pop_50_69"], 2, ibges),
        "caps": taxa(n["caps"], n["pop"], 100_000, ibges),
        "dengue": taxa(n["dengue"], n["pop"], 100_000, ibges),
        "violencia": taxa(n["violencia"], n["pop_0_19"], 10_000, ibges),
    }


def censo(tabela: int, variavel: int, filtro: str, ibges: list[str]) -> dict[str, dict[str, float]]:
    """Valores do Censo 2022 por categoria da última classificação do filtro."""
    dados = json.loads(_ler(
        f"{IBGE}/{tabela}/periodos/2022/variaveis/{variavel}?localidades=N6[{','.join(ibges)}]"
        f"&classificacao={filtro}"
    ))
    ultima = filtro.rsplit("|", 1)[-1].split("[")[0]
    return {
        next(iter(c["categoria"])): {
            s["localidade"]["id"]: float(s["serie"]["2022"])
            for s in r["series"] if s["serie"]["2022"].replace(".", "").isdigit()
        }
        for r in dados[0]["resultados"] for c in r["classificacoes"] if c["id"] == ultima
    }


def ruas(ibges: list[str]) -> dict[str, Valores]:
    """Parte dos moradores que vive em trecho de rua com cada estrutura."""
    lidos = censo(6591, 9598, f"2[6794]|58[95253]|14[{','.join(ENTORNO.values())}]", ibges)
    todos = lidos[ENTORNO["total"]]
    return {
        nome: {i: round(100 * lidos[c][i] / todos[i], 2) if i in lidos[c] and i in todos else None for i in ibges}
        for nome, c in ENTORNO.items() if nome != "total"
    }


def eja(sinopse: Path, ibges: list[str]) -> Valores:
    """Matrículas públicas de EJA no fundamental para cada mil adultos sem o fundamental."""
    aba = openpyxl.load_workbook(sinopse, read_only=True)["EJA 1.49"]
    # Colunas: 3 código, 4 total, 5 fundamental, 6 rede pública do fundamental.
    publicas = {str(r[3]).strip(): r[6] for r in aba.iter_rows(values_only=True) if r[3]}
    adultos = censo(10061, 2667, "58[95253]|2[6794]|86[95251]|1568[9493]", ibges)["9493"]
    return {
        i: round(1000 * float(publicas[i]) / adultos[i], 2) if publicas.get(i) and i in adultos else None
        for i in ibges
    }


def transporte(microdados: Path, ibges: list[str]) -> Valores:
    """Parte das matrículas da rede municipal em que o aluno usa transporte escolar público."""
    alunos, levados = dict.fromkeys(ibges, 0), dict.fromkeys(ibges, 0)
    with zipfile.ZipFile(microdados) as pacote:
        nomes = [n for n in pacote.namelist() if n.lower().endswith(".csv")]
        cabecas = {n: pacote.open(n).readline().decode("latin1") for n in nomes}
        nome = next(n for n in nomes if "QT_TRANSP_PUBLICO" in cabecas[n] and "QT_MAT_BAS" in cabecas[n])
        with pacote.open(nome) as bruto:
            for r in csv.DictReader(io.TextIOWrapper(bruto, "latin1"), delimiter=";"):
                cidade = r["CO_MUNICIPIO"]
                if cidade in alunos and r["TP_DEPENDENCIA"] == "3" and r["QT_TRANSP_PUBLICO"]:
                    alunos[cidade] += int(r["QT_MAT_BAS"] or 0)
                    levados[cidade] += int(r["QT_TRANSP_PUBLICO"])
    # Nenhum aluno em toda a rede é falta de preenchimento, e não prova que não haja transporte.
    return {i: round(100 * levados[i] / alunos[i], 2) if levados[i] and alunos[i] else None for i in ibges}


def munic(arquivo: Path, quesitos: list[str], ibges: list[str]) -> dict[str, dict[str, bool | None]]:
    """Respostas Sim e Não das Prefeituras ao IBGE. Outra resposta, ou nenhuma, fica nula."""
    achados: dict[str, dict[str, bool | None]] = {}
    for aba in openpyxl.load_workbook(arquivo, read_only=True).worksheets[1:]:
        linhas = aba.iter_rows(values_only=True)
        titulos = [str(t).strip().upper() for t in next(linhas)]
        colunas = {q: titulos.index(q.upper()) for q in quesitos if q.upper() in titulos}
        if not colunas:
            continue
        codigo = next(k for k, t in enumerate(titulos) if t.startswith("COD") and "MUN" in t)
        por_cidade = {str(r[codigo])[:7]: r for r in linhas}
        for q, k in colunas.items():
            achados[q] = {
                i: {"Sim": True, "Não": False}.get(str(por_cidade[i][k]).strip()) if i in por_cidade else None
                for i in ibges
            }
    return achados


SIA = "Produção Ambulatorial do SUS (DataSUS)"
CENSO = "Censo 2022 (IBGE, tabela 6591)"
CENSO_AVISO = "O Censo é de 2022: obras feitas depois não aparecem. Só entram as áreas urbanas pesquisadas."
VOLUME = (
    "Mais atendimentos não quer dizer serviço melhor. Conta o que as unidades da cidade fizeram, "
    "inclusive as do estado e para moradores de fora."
)

# id, nome, descrição, unidade, fonte, ano, aviso, e o que muda do padrão
MEDIDAS: list[tuple[str, str, str, str, str, str, str, dict[str, Any]]] = [
    ("urgencia", "Atendimentos de urgência pelo SUS",
     "Atendimentos médicos de urgência em pronto atendimento e em unidades especializadas.",
     "para cada 100 moradores", SIA, "2025", VOLUME, {"semJuizo": True}),
    ("especialista", "Consultas com especialista pelo SUS",
     "Consultas médicas na atenção especializada.",
     "para cada 100 moradores", SIA, "2025", VOLUME + " Não mostra a fila.", {"semJuizo": True}),
    ("laboratorio", "Exames de laboratório pelo SUS",
     "Exames de laboratório clínico feitos.",
     "para cada 100 moradores", SIA, "2025", VOLUME, {"semJuizo": True}),
    ("preventivo", "Exames preventivos em mulheres de 25 a 64 anos",
     "Exames feitos pelo SUS no ano divididos por um terço das mulheres dessa idade, porque o exame "
     "vale por três anos. O valor 1 seria todas em dia.",
     "razão", SIA, "2025",
     "A Prefeitura publica 27,9% em dia, contando os exames de três anos. As duas contas não batem, e "
     "ainda não sabemos por quê. Quem faz o exame na rede particular não entra aqui.", {}),
    ("mamografia", "Mamografias de rastreamento em mulheres de 50 a 69 anos",
     "Mamografias feitas pelo SUS no ano divididas por metade das mulheres dessa idade, porque o exame "
     "se repete a cada dois anos.",
     "razão", SIA, "2025",
     "A Prefeitura publica 0,52 para 2025, muito acima do que está na base nacional. Enquanto a Pasta "
     "não explicar a diferença, não damos posição.", {"naoComparavel": True}),
    ("caps", "Centros de Atenção Psicossocial (CAPS)",
     "Unidades cadastradas, de todos os tipos: adultos, crianças e álcool e drogas.",
     "para cada 100 mil moradores", "Cadastro de Estabelecimentos de Saúde (DataSUS)", "dezembro de 2025",
     "Conta unidades, e não vagas nem espera. O cadastro não separa os tipos de CAPS.", {}),
    ("violencia", "Violência contra crianças e adolescentes notificada pela saúde",
     "Notificações de violência contra moradores de até 19 anos, sem as autoprovocadas.",
     "para cada 10 mil moradores de até 19 anos", "Sinan (DataSUS)", "2025",
     "Número alto pode ser mais violência ou uma rede que registra melhor. Não conta as denúncias ao "
     "Conselho Tutelar nem ao Disque 100. Dado de 2025 ainda pode mudar.", {"semJuizo": True}),
    ("dengue", "Casos prováveis de dengue",
     "Casos prováveis em moradores da cidade.",
     "para cada 100 mil moradores", "Sinan (DataSUS)", "2025",
     "Mostra a doença, e não a rapidez da vistoria. Muda muito de um ano para o outro.",
     {"polaridade": "menor_melhor"}),
    ("eja", "Matrículas na EJA, ensino fundamental, rede pública",
     "Matrículas nas escolas municipais e estaduais para cada mil adultos que não terminaram o "
     "fundamental.",
     "para cada mil adultos sem o fundamental", "Censo Escolar 2025 (Inep) e Censo 2022 (IBGE)", "2025",
     "O número de adultos sem o fundamental é de 2022.", {}),
    ("transporte", "Alunos da rede municipal que usam transporte escolar público",
     "Parte das matrículas das escolas municipais com transporte escolar oferecido pelo poder público.",
     "%", "Censo Escolar 2025 (Inep)", "2025",
     "Depende da distância até a escola e da área rural de cada cidade: mais alunos levados não quer "
     "dizer serviço melhor.", {"semJuizo": True}),
    ("onibus", "Moradores em rua com ponto de ônibus ou van",
     "Parte dos moradores que tem um ponto no próprio trecho de rua.",
     "%", CENSO, "2022", CENSO_AVISO + " Não mede linhas, horários nem atraso.", {}),
    ("bueiro", "Moradores em rua com boca de lobo",
     "Parte dos moradores que tem bueiro ou boca de lobo no próprio trecho de rua.",
     "%", CENSO, "2022", CENSO_AVISO + " Mostra se existe, e não se está limpa.", {}),
    ("luz", "Moradores em rua com iluminação pública",
     "Parte dos moradores que tem iluminação pública no próprio trecho de rua.",
     "%", CENSO, "2022", CENSO_AVISO + " Mostra se existe, e não se a lâmpada acende.", {}),
    ("asfalto", "Moradores em rua pavimentada",
     "Parte dos moradores que vive em trecho de rua com pavimento.",
     "%", CENSO, "2022", CENSO_AVISO + " Não mostra o estado do pavimento.", {}),
]

MUNIC_AVISO = "Resposta da própria Prefeitura ao IBGE."
# id, quesito, edição, frase que completa "têm" ou "oferecem"
OFERTAS = [
    ("cadastro-habitacional", "MHAB182", 2024, "têm cadastro informatizado de famílias para moradia"),
    ("beneficio-vulnerabilidade", "MASS2714", 2023,
     "dão benefício eventual a famílias em vulnerabilidade, além de morte, nascimento e calamidade"),
    ("violencia-sexual", "MPPM24a2", 2023, "têm serviço de saúde especializado em violência sexual"),
    ("matricula-internet", "MTIC12b9", 2024, "fazem matrícula escolar pela internet"),
    ("alvara-internet", "MTIC12b7", 2024, "emitem alvará pela internet"),
    ("certidao-internet", "MTIC12b6", 2024, "emitem certidão negativa de débito pela internet"),
    ("guia-internet", "MTIC12b11", 2024, "emitem guia de pagamento de tributos pela internet"),
]


def gerar(a: argparse.Namespace) -> dict[str, Any]:
    base = json.loads(CIDADES.read_text(encoding="utf-8"))["cidades"]
    ibges = [c["ibge"] for c in base]
    lidos = {
        **datasus(ibges), **ruas(ibges), "eja": eja(a.sinopse, ibges),
        "transporte": transporte(a.censo_escolar, ibges),
    }
    respostas = {
        2023: munic(a.munic_2023, [q for _, q, ano, _ in OFERTAS if ano == 2023], ibges),
        2024: munic(a.munic_2024, [q for _, q, ano, _ in OFERTAS if ano == 2024], ibges),
    }
    return {
        "medidas": [
            {
                "id": id_, "nome": nome, "descricao": descricao, "unidade": unidade, "fonte": fonte,
                "ano": ano, "aviso": aviso, "polaridade": "maior_melhor", **extra,
                "valores": [lidos[id_][i] for i in ibges],
            }
            for id_, nome, descricao, unidade, fonte, ano, aviso, extra in MEDIDAS
        ],
        "ofertas": [
            {
                "id": id_, "frase": frase, "fonte": f"Munic {ano} (IBGE)", "ano": str(ano),
                "aviso": MUNIC_AVISO, "valores": [respostas[ano][quesito][i] for i in ibges],
            }
            for id_, quesito, ano, frase in OFERTAS
        ],
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for nome in ("--munic-2023", "--munic-2024", "--sinopse", "--censo-escolar"):
        p.add_argument(nome, type=Path, required=True)
    dados = gerar(p.parse_args())
    SAIDA.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
