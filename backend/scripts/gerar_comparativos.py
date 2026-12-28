"""Gera a comparação por indicador (CLP 2026 e CSC 2026) entre cidades do porte de Joinville.

Uso:
    python3 -m backend.scripts.gerar_comparativos

CLP: planilhas oficiais da 7ª edição em `public/assets/aistudio/` e, para a evolução,
`backend/data/clp_2025_cidades.json` (extraído da planilha oficial da 6ª edição).
CSC: `backend/data/csc_2026_cidades.json`, copiado da plataforma oficial do ranking.
A situação de rua vem do IPS Brasil 2026 (Cadastro Único de 2025), e não do CSC, que usa 2021.
Nenhum valor é estimado: dado ausente vira `null`.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
PLANILHAS = REPO_ROOT / "public" / "assets" / "aistudio"
DETALHAMENTO = PLANILHAS / "CLP_2026_-_Indicadores_-_Detalhamento.csv"
PLANILHA_IPS = PLANILHAS / "IPS_Brasil_2026_-_Tabela_de_Dados_Brasil_c77d938f.csv"
PILARES = PLANILHAS / "CLP_2026_-_Pilares_dimensoes_-_Detalhamento.csv"
GLOSSARIO = PLANILHAS / "CLP_2026_-_Glossario_de_indicadores.csv"
DADOS_BACKEND = REPO_ROOT / "backend" / "data"
SAIDA_CLP = REPO_ROOT / "frontend" / "src" / "data" / "clp2026Comparativo.json"
SAIDA_CSC = REPO_ROOT / "frontend" / "src" / "data" / "csc2026Comparativo.json"

POP_MIN, POP_MAX = 500_000, 1_000_000

# Cidades fora da faixa de porte que o site já usa como referência no IPS.
REFERENCIAS_EXTRAS = {
    "4106902": "Curitiba",
    "3509502": "Campinas",
    "4202404": "Blumenau",
    "4208906": "Jaraguá do Sul",
    "4115200": "Maringá",
    "4305108": "Caxias do Sul",
}

# Pasta sugerida para cada indicador; ainda não validada pelas Pastas.
PASTAS: dict[str, tuple[str, ...]] = {
    "CAJ": (
        "Cobertura do abastecimento de água", "Perdas na distribuição de água",
        "Perdas no faturamento de água", "Cobertura da coleta de esgoto",
        "Cobertura do tratamento de esgoto",
    ),
    "CGM": ("Transparência municipal",),
    "DETRANS": (
        "Mortalidade nos transportes", "Morbidade hospitalar por acidentes nos transportes",
    ),
    "SAMA": (
        "Cobertura da coleta de resíduos domésticos", "Destinação do lixo",
        "Emissões de gases de efeito estufa", "Cobertura de floresta natural",
        "Desmatamento ilegal", "Velocidade do desmatamento ilegal", "Áreas recuperadas",
    ),
    "SAP": ("Custo da função administrativa",),
    "SAS": ("População vulnerável",),
    "SDE": (
        "Tempo para abertura de empresas", "Formalidade no mercado de trabalho",
        "Crescimento dos empregos formais", "Empregos no setor criativo", "Crédito per capita",
        "PIB per capita", "Crescimento do PIB per capita", "Complexidade econômica",
        "Renda média do trabalho formal", "Crescimento da renda média do trabalho formal",
        "Taxa bruta de matrícula - Ensino técnico e profissionalizante",
        "Taxa bruta de matrícula - Ensino superior",
        "Qualificação dos trabalhadores em emprego formal",
    ),
    "SED": (
        "Taxa de atendimento - Educação infantil",
        "Taxa líquida de matrícula - Ensino fundamental",
        "Taxa líquida de matrícula - Ensino médio",
        "Alunos em tempo integral - Educação infantil",
        "Alunos em tempo integral - Ensino fundamental",
        "Alunos em tempo integral - Ensino médio",
        "IDEB - Ensino fundamental anos iniciais", "IDEB - Ensino fundamental anos finais",
        "IDEB - Ensino médio", "ENEM",
    ),
    "SEFAZ": (
        "Dependência fiscal", "Taxa de investimento", "Despesa com pessoal", "Endividamento",
        "Qualidade da informação contábil e fiscal",
    ),
    "SEGOV": ("Custo da função legislativa",),
    "SEPROT": (
        "Mortes violentas intencionais", "Mortes por causas indeterminadas",
        "Mortalidade de jovens por razões de segurança",
    ),
    "SES": (
        "Cobertura da atenção primária", "Cobertura de saúde suplementar", "Cobertura vacinal",
        "Atendimento pré-natal", "Mortalidade materna", "Desnutrição na infância",
        "Obesidade na infância", "Mortalidade na infância", "Mortalidade por causas evitáveis",
    ),
    "SGP": ("Qualificação do servidor",),
    "SITEC": (
        "Recursos para pesquisa e desenvolvimento científico", "Acessos de telefonia móvel",
        "Acessos de telefonia móvel - 4G", "Acessos de banda larga",
        "Acessos de banda larga - Fibra ótica", "Acessos de banda larga - Alta velocidade",
    ),
}
PASTA_POR_INDICADOR = {nome: pasta for pasta, nomes in PASTAS.items() for nome in nomes}

# (indicador, IBGE) -> valor da edição de 2025 corrigido depois pela própria fonte.
CORRECOES_DA_EDICAO_ANTERIOR: dict[tuple[str, str], float] = {
    ("Cobertura do tratamento de esgoto", "4209102"): 34.41,
}

# O glossário da 7ª edição avisa que estes indicadores mudaram de método ou de fonte.
METODO_MUDOU_EM_2026 = {"Transparência municipal", "ENEM", "Áreas recuperadas"}

AVISOS = {
    "Cobertura do tratamento de esgoto": (
        "O CLP 2025 publicou 0% para Joinville. O SINISA corrigiu esse dado de 2023 para 34,41% "
        "(indicador IES2003, 14/05/2025), e a evolução usa o número corrigido."
    ),
}

UNIDADES = {
    "Porcentagem": "%",
    "Horas": "horas",
    "Nota normalizada de 0 a 10": "nota de 0 a 10",
    "Pontuação de 0 a 1000": "pontos",
    "Taxa de mortalidade por grupo de 100 mil": "por 100 mil",
    "Taxa de mortalidade por 100 mil habitantes": "por 100 mil hab.",
    "Taxa de mortalidade por grupo de 1 mil": "por mil nascidos",
    "Taxa de internações por 10 mil habitantes": "por 10 mil hab.",
    "Toneladas por mil reais": "t por R$ mil",
    "HA/dia/alerta": "ha/dia por alerta",
    "Reais per capita": "R$ por hab.",
    "Reais por trabalhador formal": "R$",
    "Nota normalizada pela normal padrão": "índice",
    "Acessos por 100 habitantes": "por 100 hab.",
}


def _ler(caminho: Path) -> list[list[str]]:
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        return list(csv.reader(arquivo))


def _numero(bruto: str) -> float | None:
    """Converte a célula; marcadores como ".n" significam dado ausente."""
    try:
        return float(bruto)
    except ValueError:
        return None


def _colunas(cabecalho: list[str]) -> dict[str, int]:
    return {nome.strip(): i for i, nome in enumerate(cabecalho) if i > 20 and nome.strip()}


def _municipios(linhas: list[list[str]]) -> dict[str, list[str]]:
    return {linha[2]: linha for linha in linhas if len(linha) > 2 and linha[2].isdigit()}


def _glossario() -> list[dict[str, str]]:
    itens: list[dict[str, str]] = []
    dimensao = pilar = ""
    for linha in _ler(GLOSSARIO)[2:]:
        if len(linha) < 10 or not linha[3].strip():
            continue
        dimensao = linha[1].strip() or dimensao
        pilar = linha[2].strip() or pilar
        itens.append(
            {
                "nome": linha[3].strip(),
                "descricao": " ".join(linha[4].split()),
                "polaridade": {"Positiva": "maior_melhor", "Negativa": "menor_melhor"}[linha[5].strip()],
                "unidade_oficial": linha[6].strip(),
                "fonte": linha[8].strip(),
                "ano": linha[9].strip()[:4],
                "pilar": pilar,
                "dimensao": dimensao.capitalize(),
            }
        )
    return itens


def _arredondar(valor: float | None) -> float | None:
    return None if valor is None else float(f"{valor:.7g}")


def _anos_da_edicao_anterior() -> dict[str, str]:
    """Ano do dado usado na 6ª edição, conforme o glossário da 7ª."""
    return {linha[3].strip(): linha[19].strip()[:4] for linha in _ler(GLOSSARIO)[2:] if len(linha) > 19}


def gerar_clp() -> dict[str, Any]:
    detalhamento = _ler(DETALHAMENTO)
    colunas = _colunas(detalhamento[1])
    linhas = _municipios(detalhamento)
    pilares = _ler(PILARES)
    col_geral = _colunas(pilares[1])["Ranking Geral"]
    gerais = _municipios(pilares)

    porte = [ibge for ibge, l in linhas.items() if POP_MIN <= float(l[17]) <= POP_MAX]
    selecionadas = porte + [ibge for ibge in REFERENCIAS_EXTRAS if ibge in linhas and ibge not in porte]

    cidades = []
    for ibge in selecionadas:
        linha = linhas[ibge]
        cidades.append(
            {
                "ibge": ibge,
                "nome": linha[1].strip(),
                "uf": linha[0].strip(),
                "populacao": int(float(linha[17])),
                "mesmoPorte": ibge in porte,
                "notaGeral": _numero(gerais[ibge][col_geral]),
                "colocacaoGeral": int(gerais[ibge][col_geral + 1]),
            }
        )

    edicao_anterior = json.loads((DADOS_BACKEND / "clp_2025_cidades.json").read_text("utf-8"))
    anos_anteriores = _anos_da_edicao_anterior()

    indicadores = []
    for item in _glossario():
        nome = item["nome"]
        percentual = item["unidade_oficial"] == "Porcentagem"
        valores: list[float | None] = []
        for ibge in selecionadas:
            valor = _numero(linhas[ibge][colunas[nome]])
            if valor is not None and percentual:
                valor *= 100
            valores.append(_arredondar(valor))

        anterior = None
        sem_evolucao = None
        if nome in METODO_MUDOU_EM_2026:
            sem_evolucao = "O método ou a fonte mudou de 2025 para 2026, então as duas edições não se comparam."
        elif anos_anteriores[nome] == item["ano"]:
            sem_evolucao = f"A edição de 2025 já usava o mesmo dado de {item['ano']}."
        else:
            por_ibge = dict(zip(edicao_anterior["cidades"], edicao_anterior["indicadores"][nome]))
            fator = 100 if percentual else 1
            valores_anteriores = {
                ibge: None if por_ibge[ibge] is None else por_ibge[ibge] * fator
                for ibge in selecionadas
            }
            for (indicador, ibge), corrigido in CORRECOES_DA_EDICAO_ANTERIOR.items():
                if indicador == nome:
                    valores_anteriores[ibge] = corrigido
            anterior = {
                "ano": anos_anteriores[nome],
                "valores": [_arredondar(valores_anteriores[ibge]) for ibge in selecionadas],
            }
        indicadores.append(
            {
                "nome": nome,
                "descricao": item["descricao"],
                "dimensao": item["dimensao"],
                "pilar": item["pilar"],
                "pasta": PASTA_POR_INDICADOR[nome],
                "polaridade": item["polaridade"],
                "unidade": UNIDADES[item["unidade_oficial"]],
                "fonte": item["fonte"],
                "ano": item["ano"],
                "aviso": AVISOS.get(nome),
                "correcoes": {},
                "valores": valores,
                "anterior": anterior,
                "semEvolucao": sem_evolucao,
            }
        )

    return {
        "indice": "CLP 2026",
        "fonte": "Centro de Liderança Pública (CLP), Ranking de Competitividade dos Municípios, 7ª edição (2026)",
        "cidades": cidades,
        "indicadores": indicadores,
        "omitidos": None,
    }


# Números dos indicadores no relatório do CSC 2026 em que menos é melhor, conforme o valor de
# referência de cada ficha técnica.
CSC_MENOR_MELHOR = {
    1, 2, 12, 17, 23, 26, 27, 34, 38, 39, 41, 45, 51, 52, 56, 57, 63, 65, 69, 72, 74, 75,
}

CSC_UNIDADES = {
    3: "US$ por hab.",
    7: "nota de 0 a 100",
    23: "GJ por ano",
    67: "ha por 100 mil hab.",
}

_SENTIDO_DO_RELATORIO = (
    "A plataforma do CSC trata o valor maior como melhor; aqui vale o relatório, que tem zero "
    "como referência."
)
CSC_AVISOS = {
    3: "O valor da plataforma está em dólares; o relatório descreve o indicador em reais.",
    7: "Conversão do CSC: A+ = 100, A = 90, B+ = 80, B = 70, C = 40 e D = 10. Sem nota = sem dado.",
    11: "Pode passar de 100%: o total de matrículas é maior que a população em idade escolar.",
    13: "Pode passar de 100%: o total de matrículas é maior que a população em idade escolar.",
    23: _SENTIDO_DO_RELATORIO,
    27: _SENTIDO_DO_RELATORIO,
    47: "Estimativa do CSC com a média nacional de geração de plástico; por isso pode passar de 100%.",
    52: "Perda negativa informada por uma cidade foi tratada como sem dado.",
    56: _SENTIDO_DO_RELATORIO
    + " Em conferência: a nota técnica da Casa Civil de 2023 traz 2.555 pessoas em áreas de risco"
    " mapeadas em Joinville, 0,41% da população. Não sabemos por que o CSC mostra 15,71%.",
}

# A plataforma grava esta porcentagem como fração (0,63 = 63%): só assim a nota do eixo
# "População" de Joinville (57,37) pode ser atingida.
CSC_FRACAO = {54}

# Valores passam de 400% "do orçamento": a unidade publicada não corresponde ao número.
CSC_UNIDADE_INCONSISTENTE = {29}

# O CSC 2026 ainda usa a população de rua de 2021; Rodrigo decidiu em 28/12/2026 usar o dado de 2025.
CSC_SITUACAO_DE_RUA = 26


def _situacao_de_rua_2025(cidades: list[dict[str, Any]]) -> dict[str, Any]:
    """Campos do indicador com o Cadastro Único de 2025, da planilha oficial do IPS Brasil 2026."""
    with PLANILHA_IPS.open(encoding="utf-8-sig", newline="") as arquivo:
        por_cidade = {
            (linha["Município"], linha["UF"]): _numero(linha["Famílias em Situação de Rua"])
            for linha in csv.DictReader(arquivo)
        }
    return {
        "nome": "Famílias em situação de rua no Cadastro Único",
        "descricao": "Famílias em situação de rua a cada 10 mil famílias do Cadastro Único.",
        "unidade": "a cada 10 mil famílias",
        "fonte": "Cadastro Único, no IPS Brasil 2026",
        "ano": "2025",
        "aviso": (
            "O CSC 2026 publica outro número, de 2021 (107,29 pessoas por 100 mil habitantes em "
            "Joinville), e a nota do ranking continua usando esse. Aqui a comparação usa o de 2025."
        ),
        "valores": [_arredondar(por_cidade[(c["nome"], c["uf"])]) for c in cidades],
    }


def _valor_csc(numero: int, valor: float | None) -> float | None:
    if valor is None:
        return None
    if numero == 7 and valor == 0:  # "n.d." ou "n.e.": a nota não existe
        return None
    if numero == 52 and valor < 0:
        return None
    return _arredondar(valor * 100 if numero in CSC_FRACAO else valor)


def gerar_csc(cidades_clp: list[dict[str, Any]]) -> dict[str, Any]:
    bruto = json.loads((DADOS_BACKEND / "csc_2026_cidades.json").read_text("utf-8"))
    catalogo = {
        item["numero"]: item
        for item in json.loads((DADOS_BACKEND / "csc_matriz_data.json").read_text("utf-8"))["csc"][
            "indicadores_2026"
        ]
    }
    por_ibge = {cidade["ibge"]: cidade for cidade in cidades_clp}
    cidades = [
        {
            **por_ibge[cidade["ibge"]],
            "notaGeral": _arredondar(cidade["nota"]),
            "colocacaoGeral": cidade["posicao"],
        }
        for cidade in bruto["cidades"]
    ]

    indicadores = []
    for item in bruto["indicadores"]:
        numero = item["numero"]
        if numero in CSC_UNIDADE_INCONSISTENTE:
            continue
        ficha = catalogo[numero]
        unidade = "%" if ficha["unidade"].startswith("%") else ficha["unidade"].removesuffix("/mês")
        indicadores.append(
            {
                "nome": ficha["nome"],
                "descricao": f"{item['nome_plataforma'].strip()}.",
                "dimensao": ficha["eixo"],
                "pilar": ficha["eixo"],
                "pasta": ficha["pastaPrincipal"],
                "polaridade": "menor_melhor" if numero in CSC_MENOR_MELHOR else "maior_melhor",
                "unidade": CSC_UNIDADES.get(numero, unidade),
                "fonte": ficha["fonteOficial"],
                "ano": ficha["periodo"],
                "aviso": CSC_AVISOS.get(numero),
                "correcoes": {},
                "valores": [_valor_csc(numero, valor) for valor in item["valores"]],
                "anterior": None,
                "semEvolucao": None,
            }
        )
        if numero == CSC_SITUACAO_DE_RUA:
            indicadores[-1] |= _situacao_de_rua_2025(cidades)

    return {
        "indice": "CSC 2026",
        "fonte": "Ranking Connected Smart Cities 2026, plataforma MySmartCity, consultada em 25/12/2026",
        "cidades": cidades,
        "indicadores": indicadores,
        "omitidos": (
            "Três dos 75 indicadores ficaram de fora: carregadores de carros elétricos e startups, "
            "que vêm de bases privadas, e despesas com águas pluviais, cuja unidade publicada não "
            "corresponde aos valores."
        ),
    }


def main() -> None:
    clp = gerar_clp()
    for caminho, dados in ((SAIDA_CLP, clp), (SAIDA_CSC, gerar_csc(clp["cidades"]))):
        caminho.write_text(
            json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
        )
        print(f"{caminho.name}: {len(dados['cidades'])} cidades, {len(dados['indicadores'])} indicadores")


if __name__ == "__main__":
    main()
