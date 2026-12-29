"""Gera `backend/data/praticas_declaradas.json`: o que cada prefeitura respondeu aos Tribunais de Contas.

    python3 -m backend.scripts.gerar_praticas_declaradas <pasta com 5B e 5C>

Entrada: os recortes do questionário do IEGM de 2024 (i-Fiscal e i-GovTI) feitos na pesquisa ISS05B
(cidades de fora de São Paulo, arquivos do IRB) e ISS05C (São Paulo, arquivo do TCE-SP). Os arquivos
originais trazem dado pessoal e texto livre: não entram no repositório. Aqui só ficam cidade, pergunta
e resposta de uma lista fechada.

Duas perguntas só se somam quando o texto é o mesmo e as opções de resposta também. Caso contrário, as
cidades de São Paulo ficam em `pergunta_parecida`, separadas.
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from typing import Any

SAIDA = Path(__file__).resolve().parents[1] / "data" / "praticas_declaradas.json"
ANO = 2024
DIMENSOES = {"i-Fiscal": "fiscal", "i-GovTI": "ti"}
# Chave do questionário: nome curto usado na tela.
NOMES = {
    "M04Q00300": "Estrutura própria para cuidar dos tributos",
    "M04Q00352": "Lei que define a estrutura da administração tributária",
    "M04Q00350": "Funções separadas entre quem lança, arrecada e fiscaliza",
    "M04Q00351": "Sistema que respeita essa separação de funções",
    "M04Q00400": "Medidas para aumentar a arrecadação",
    "M04Q10200": "Revisão do cadastro de imóveis",
    "M04Q10202": "Cadastro atualizado depois da revisão",
    "M04Q00510": "Revisão periódica do valor dos imóveis prevista em lei",
    "M04Q00550": "Atualização da base do IPTU",
    "M04Q10401": "Lei do ISS adaptada à regra nacional de 2016",
    "M04Q01000": "Rotina para achar empresa que parou de emitir nota ou teve queda forte",
    "M04Q01010": "Consulta da autenticidade da nota de serviço",
    "M04Q02252": "Regra que obriga cartórios a informar vendas de imóveis",
    "M04Q02253": "Penalidade para cartório que não informa",
    "M04Q02420": "Regras para conceder renúncia de receita",
    "M04Q02440": "Publicação dos benefícios fiscais concedidos",
    "M04Q02500": "Regra da dívida ativa",
    "M04Q02800": "Dívidas prescritas no ano",
    "M04Q02830": "Prescrição considerada na previsão de perdas",
    "M04Q02900": "Receita divulgada em tempo real",
    "M07Q03300": "Área que cuida de tecnologia",
    "M07Q00300": "Equipe própria de tecnologia",
    "M07Q00400": "Atribuições da equipe de tecnologia definidas formalmente",
    "M07Q00500": "Capacitação para a equipe de tecnologia",
    "M07Q00100": "Plano diretor de tecnologia em vigor",
    "M07Q03400": "Política de segurança da informação formal",
    "M07Q00200": "Termo de responsabilidade no uso dos sistemas",
    "M07Q03442": "Gestão de risco pela norma ISO 27000",
    "M07Q03410": "Gestão de risco pela norma ISO 31000",
    "M07Q03420": "Plano para manter os sistemas em caso de falha",
    "M07Q03430": "Política de cópia de segurança",
    "M07Q03440": "Inventário de equipamentos e sistemas",
    "M07Q00630": "Relatórios para baixar em formato aberto",
    "M07Q02320": "Acompanhamento do pedido de informação pelo cidadão",
    "M07Q03500": "Sistema para gerir processos",
    "M07Q03531": "Ligação entre o sistema da dívida ativa e o da contabilidade",
    "M07Q03600": "Serviços pela internet",
    "M07Q03900": "Lei de proteção de dados regulamentada na cidade",
    "M07Q03920": "Contratos revisados pela lei de proteção de dados",
    "M07Q04100": "Encarregado de dados pessoais nomeado",
    "M07Q01000": "Equipe de tecnologia participa das compras da área",
    "M07Q01020": "Análise antes de comprar ou fazer software",
}


def _ler(caminho: Path) -> list[dict[str, str]]:
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        return list(csv.DictReader(arquivo))


def _limpa(resposta: str) -> str:
    return "Não possui" if resposta == "NÃO POSSUI PDTI" else resposta.strip()


def _uma_pergunta(
    irb: list[dict[str, str]], sp: list[dict[str, str]], estado: dict[str, str] | None
) -> dict[str, Any]:
    chave = irb[0]["chave"]
    respostas = {r["ibge"]: _limpa(r["resposta"]) for r in irb if r["status"] == "VALIDO"}
    de_sp = {r["ibge"]: _limpa(r["resposta"]) for r in sp if r["status"] == "VALIDO"}
    texto = next((r["questao"] for r in irb if r["questao"]), "") or next(
        (r["texto_irb"] for r in sp), ""
    )
    mesma = all(r["comparabilidade"] == "TEXTO_IDENTICO" for r in sp) and set(de_sp.values()) <= set(
        respostas.values()
    )
    pergunta: dict[str, Any] = {
        "codigo": chave,
        "dimensao": DIMENSOES[irb[0]["dimensao"]],
        "nome": NOMES[chave],
        "pergunta": texto.strip() or None,
        "respostas": dict(sorted({**respostas, **(de_sp if mesma else {})}.items())),
        "pergunta_parecida": None
        if mesma or not de_sp
        else {"pergunta": sp[0]["texto_tcesp"].strip(), "respostas": dict(sorted(de_sp.items()))},
        "estado": None,
    }
    if estado and int(estado["n_validos"]):
        contagem = json.loads(estado["distribuicao"])
        pergunta["estado"] = {
            "uf": "SC",
            "sem_a_cidade": "4209102",
            "n": int(estado["n_validos"]),
            "N": int(estado["N"]),
            "contagem": {_limpa(k): v for k, v in contagem.items()},
        }
    return pergunta


def gerar(pasta: Path) -> dict[str, Any]:
    irb = [r for r in _ler(pasta / "5B/respostas_33_curadas.csv") if r["ano"] == str(ANO)]
    sp = _ler(pasta / "5C/respostas_sp_coorte_2024.csv")
    estado = {r["chave"]: r for r in _ler(pasta / "5C/benchmark_sc_2024.csv")}
    return {
        "ano": ANO,
        "coletado_em": "2026-12-28",
        "aviso": "É o que cada prefeitura declarou sobre 2024. Não é auditoria nem retrato de hoje, e "
        "responder sim não prova que a prática funciona.",
        "fontes": {
            "irb": {
                "fonte": "Questionário do IEGM 2024, respostas por cidade (Instituto Rui Barbosa e Tribunais de Contas)",
                "url": "https://iegm.irbcontas.org.br/index.php?r=site%2Fdados-abertos&exercicio=2024",
            },
            "tcesp": {
                "fonte": "Questionário do IEGM 2024, cidades de São Paulo (Tribunal de Contas do Estado)",
                "url": "https://painel.tce.sp.gov.br/arquivos/iegm/Base_2024.zip",
            },
        },
        "perguntas": [
            _uma_pergunta(
                [r for r in irb if r["chave"] == chave],
                [r for r in sp if r["chave_irb"] == chave],
                estado.get(chave),
            )
            for chave in NOMES
        ],
    }


if __name__ == "__main__":
    SAIDA.write_text(
        json.dumps(gerar(Path(sys.argv[1])), ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(SAIDA)
