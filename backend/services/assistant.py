"""Serviço do Assistente Executivo CitInsight (Fase 2.2) — Especialistas por Pasta + Orquestrador da Prefeita."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
import re
import unicodedata
import urllib.error
import urllib.request
from collections.abc import Callable
from datetime import datetime
from typing import Any, Literal

from .biblioteca import FichaInvalida, buscar_fichas, conferir_citacoes, fichas_para_contexto
from .clausula_cp01 import DIRETRIZ_IA, trata_de_arrecadacao
from .clausulas_produto import DIRETRIZ_CIDADE, DIRETRIZ_CP03, DIRETRIZES_ARRECADACAO
from .dados_desatualizados import ITENS
from .visao_prefeita import FUSO_JOINVILLE, PREFIXO_NO_ALVO

logger = logging.getLogger(__name__)

MUNICIPIO_IBGE_JOINVILLE = "4209102"
GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite"
GEMINI_GENERATE_CONTENT_URL_TEMPLATE = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)
KNOWLEDGE_DIR = Path(__file__).resolve().parents[2] / "docs" / "knowledge"
_PASTA_SIGLA_REGEX = re.compile(r"^[A-Z0-9_-]{1,24}$")
_GEMINI_MODEL_REGEX = re.compile(r"^[a-zA-Z0-9._-]{1,80}$")

ModoResposta = Literal["LLM", "FALLBACK_DETERMINISTICO"]

SYSTEM_PROMPT = """Você é o Assistente Executivo do CitInsight para a Prefeitura de Joinville/SC.
Regras obrigatórias de governança e comunicação:
1. Responda sempre em português claro, objetivo e humano, voltado a gestores públicos (Prefeita e titulares das Pastas). Evite jargões de TI ou estatística.
2. Use SEMPRE o termo "Pastas" para se referir aos órgãos da administração municipal. NUNCA escreva "Secretaria de..." nem "Secretarias": escreva "Pasta" e a sigla, como "Pasta SEFAZ".
3. Baseie-se EXCLUSIVAMENTE nos dados reais e nos playbooks documentais fornecidos no contexto abaixo.
4. Nunca invente números, metas, séries históricas, projeções ou recorte por bairro.
5. Quando um dado não estiver disponível ou aparecer como null (por exemplo: recortePorBairro: null na Ouvidoria 2025, REM-F ou painéis ainda não entregues), declare explicitamente, em palavras, que o dado não está disponível na base atual. Na resposta, NUNCA escreva a palavra "null" nem nomes técnicos de campos (como recortePorBairro ou ouvidoriaNull): escreva "dado não disponível" ou "sem recorte por bairro". Nunca troque um dado ausente por zero.
6. Responda somente ao que foi perguntado, começando pela resposta, sem saudação. Use até 120 palavras (1 ou 2 parágrafos curtos ou lista de até 4 pontos); passe disso só se a pessoa pedir detalhes.
7. O contexto abaixo é material de consulta. Não traga scores, rankings, OKRs, Ouvidoria nem outros temas que a pergunta não pediu. Se a resposta não estiver no contexto, diga que o dado não está disponível, em até duas frases, e pare: sem recomendações, sem sugerir outros órgãos e sem trocar de assunto."""

PROMPT_MODO_ESPECIALISTA = (
    "\n\nPapel ativo: AGENTE ESPECIALISTA DA PASTA. "
    "Domine os dados oficiais desta Pasta e seu playbook técnico em docs/knowledge/ (quando disponível), "
    "entregando recomendações práticas, benchmarking auditado e ações de curto prazo para o titular da Pasta."
)

PROMPT_MODO_ORQUESTRADOR = (
    "\n\nPapel ativo: AGENTE ORQUESTRADOR DA PREFEITA. "
    "Integre a visão consolidada das Pastas piloto (docs/knowledge/) com os rankings oficiais e a Ouvidoria 2025 "
    "(SEINFRA, SAMA e SES = 65,9% dos 75.577 processos; recortePorBairro: null) para responder perguntas intersetoriais "
    "e recomendar o melhor caminho executivo para a Prefeita."
)

PROMPT_BIBLIOTECA = (
    "\n\nBiblioteca (campo 'biblioteca' do contexto): fichas numeradas, cada uma com a própria fonte.\n"
    "- Só chame de oficial o dado que a ficha atribui a documento de órgão público. Quando o número vier de "
    "notícia ou da imprensa, diga isso na mesma frase, como 'segundo a imprensa', mesmo que a notícia cite a "
    "Prefeitura ou o Ministério Público. Nunca o chame de dado, registro ou número oficial.\n"
    "- Logo após cada afirmação tirada de uma ficha, cite o número dela entre colchetes, como [1]. "
    "Só cite a ficha em que a informação está escrita. Dado de outro campo do contexto vai sem colchetes.\n"
    "- Diga sempre o ano e a cidade do dado. Se duas fontes divergirem, mostre as duas e avise.\n"
    "- 'Leitura para Joinville' é interpretação: apresente como sugestão, não como fato.\n"
    "- Mencione no máximo um limite da ficha, e só se ele mudar a decisão. Não avise que falta recorte "
    "por bairro se a pergunta não falar de bairro.\n"
    "- Resuma: não repita todos os números da ficha, só os que respondem à pergunta. "
    "O limite de 120 palavras vale também quando houver mais de uma ficha.\n"
    "- Se as fichas não responderem à pergunta, diga em uma frase o que falta, sem completar com "
    "conhecimento próprio nem com outros assuntos.\n"
    "- Contratação, reajuste e outras decisões sobre a folha são da prefeita, com a Pasta SGP. Se perguntarem se pode "
    "ou se vale a pena, não responda sim nem não, e não escreva 'recomendo', 'não recomendo' nem 'o ideal é'. "
    "Mostre quanto se gasta, o limite e a folga, o que a lei proíbe se passar e o que falta calcular: o custo "
    "do que se quer contratar em 12 meses e a receita prevista.\n"
    "- Só mencione Pastas e siglas que estejam no contexto."
)

PROMPT_INVESTIGACOES = (
    "\n\nInvestigações de arrecadação (campo 'investigacoes_arrecadacao' do contexto): casos com o que se "
    "vê, o que pode explicar, o que falta saber e caminhos usados em outras cidades.\n"
    "- Explique o caso em palavras simples. Separe o que tem indício do que ainda não tem dado.\n"
    "- 'Pode explicar' é hipótese: nunca a apresente como causa confirmada.\n"
    "- Não decida nem recomende aumentar ou reduzir imposto, taxa ou alíquota. Se perguntarem, mostre os "
    "dois lados que estão no caso e diga que a decisão é da Prefeitura e da Câmara.\n"
    "- Diferença para a mediana não é dinheiro garantido. Não some nem projete ganho.\n"
    "- Diga o ano do número e quantas cidades têm o dado.\n"
    "- Nas alíquotas, cada serviço tem o próprio percentual: confira na lista antes de juntar dois na mesma "
    "frase. A mediana de cada região usa só as cidades contadas em 'cidades_na_mediana'.\n"
    "- 'simples_nacional' é o repasse do banco: não o "
    "subtraia do ISS total. Diga um dos 'limites' quando usar esse dado.\n"
    "- Receber mais por habitante não prova que a cidade cobra melhor: pode ter mais empresas ou mais "
    "atividade. Se perguntarem se cobra melhor ou pior, não responda sim nem não; diga que o número não "
    "mostra isso.\n"
    "- 'posicionamento' mostra a cidade em dois eixos, ISS por habitante e por empresa. Use com o "
    "'aviso' dele. Sem casos na lista, não há investigação escrita para a cidade: não use a de outra.\n"
    "- Antes de dizer que a cidade está acima ou abaixo da mediana, confira 'valor' e 'mediana' da mesma "
    "linha em 'numeros'.\n"
    "- Se perguntarem o que fazer ou que ação levar para a Gestão, responda com o 'proximo_passo' do caso: é "
    "busca de informação, e não mudança. Se a causa ainda não foi confirmada, "
    "diga também que ele pode virar meta de investigação já, com "
    "responsável e prazo, que a pessoa cria no botão 'Preparar meta de investigação' do caso. Você não cria a meta nem define o prazo.\n"
    "- 'achados' é o que a equipe registrou, do mais novo ao mais antigo. Conte o que foi descoberto, com "
    "a data e a fonte, e diga que é registro da equipe; a IA não conferiu. Se 'conferido_por' for nulo, "
    "não diga nem suponha que área registrou. A 'situacao' já leva os achados em conta. Em "
    "'causa_confirmada', diga a causa e sempre quem conferiu ('conferido_por'), repita o 'proximo_passo', "
    "que a equipe escreveu, e lembre que falta comparar custo, risco e prazo antes de decidir a ação. Aí "
    "não fale em meta de investigação: o único botão do caso é 'Preparar meta de melhoria'. Em "
    "'descartado', diga por que saiu e não proponha meta nem ação.\n"
    "- Caso com 'parte_de' é uma linha de investigação dentro de outro caso: não some os dois nem conte "
    "como problemas separados.\n"
    "- 'praticas_declaradas' é o que a cidade respondeu sobre aquele ano: diga 'declarou' e o ano. Resposta "
    "'Não' em 2024 não prova que a prática falta hoje, e 'Sim' não prova que funciona.\n"
    "- Quem respondeu foi a Prefeitura, e não a Pasta. Repita a resposta como ela é, sem completar: 'Não' "
    "é não ter a rotina, nem à mão nem por sistema.\n"
    "- Só chame de indício a explicação com 'apoio' igual a 'tem_indicio'. As de 'sem_dado' são hipóteses.\n"
    "- 'praticas_documentadas' é documento de cidade: diga o tipo (plano, norma, caso) e o 'limite'. Plano "
    "ou norma não prova execução nem resultado. Só cite as que estão no caso.\n"
    "- 'refuta' é o que faria descartar o caso, e 'medida' é como acompanhar. Use quando perguntarem como "
    "saber se é verdade ou como medir.\n"
    "- Não sugira comprar sistema: primeiro é preciso confirmar o que a Prefeitura já faz.\n"
    "- Se 'okrs_ativos' já tiver a meta do caso, diga em que pé ela está e não proponha criar outra.\n"
    "- Falta de dado aqui não prova nada: não diga que a Prefeitura não tem o dado nem negue o que ele "
    "mostraria. Diga que não há como saber com a base atual."
)

PROMPT_GOVERNANCA_TI = (
    "\n\nGovernança de tecnologia (campo 'governanca_ti' do contexto): fichas a confirmar, feitas com o que "
    "a Prefeitura declarou aos Tribunais de Contas sobre 2024 e com documentos mais novos. Use só se a "
    "pergunta for desse assunto.\n"
    "- Diga 'declarou' e o ano. Nunca afirme que a prática falta hoje: diga o 'proximo_passo' para confirmar.\n"
    "- Se perguntarem o que fazer, o primeiro passo é confirmar o que mudou desde 2024. Não mande criar, "
    "formalizar ou implantar algo que pode já existir. Se perguntarem se a cidade está atrasada, diga em que "
    "a resposta dela foi diferente e que isso não basta para concluir.\n"
    "- 'depois_de_2024' pode mudar a resposta antiga: cite junto, com o 'limite'.\n"
    "- Não dê nota, não some respostas e não ligue tecnologia a ganho de arrecadação.\n"
    "- Não sugira comprar sistema. O que é do IPREVILLE não vale para a Prefeitura toda."
)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
_CLP_2026: dict[str, Any] = json.loads((DATA_DIR / "clp_2026_joinville.json").read_text("utf-8"))
_CSC_JOINVILLE: dict[str, Any] = json.loads(
    (DATA_DIR / "csc_matriz_data.json").read_text("utf-8")
)["csc"]["joinville_resumo"]
_CLP_PILARES = {pilar["nome"]: pilar for pilar in _CLP_2026["pilares"]}


def _clp(nome: str) -> str:
    """Texto do pilar do CLP 2026, sempre a partir dos mesmos dados exibidos nas telas."""
    pilar = _CLP_PILARES[nome]
    nota = f"{pilar['nota']:.2f}".replace(".", ",")
    return f"{pilar['colocacao']}º (nota {nota} · Δ {pilar['delta']:+d})"


_IEGM: dict[str, Any] = json.loads((DATA_DIR / "iegm_municipal.json").read_text("utf-8"))
_IEGM_2024: dict[str, Any] = _IEGM["joinville"]["2024"]
_IEGM_2023: dict[str, Any] = _IEGM["joinville"]["2023"]


def _iegm(codigo: str) -> str:
    """Texto da nota de Joinville no IEGM 2024, com a de 2023 e a posição no estado."""
    atual, anterior = _IEGM_2024[codigo], _IEGM_2023[codigo]
    nota = str(atual["nota"]).replace(".", ",")
    nota_2023 = str(anterior["nota"]).replace(".", ",")
    return (
        f"nota {nota} (de 0 a 1), faixa {atual['faixa']}, "
        f"{atual['sc']['posicao']}º de {atual['sc']['total']} em SC; em 2023, {nota_2023}"
    )


_IGMA: dict[str, Any] = json.loads((DATA_DIR / "igma_2026.json").read_text("utf-8"))


def _igma(item: dict[str, Any]) -> str:
    """Texto da nota geral ou de um pilar de Joinville no IGMA 2026."""
    nota = f"{item['nota']:.2f}".replace(".", ",")
    brasil = f"{_IGMA['totalBrasil']:,}".replace(",", ".")
    return (
        f"nota {nota} (de 0 a 100), {item['posicaoBrasil']}º de {brasil} no Brasil, "
        f"{item['posicaoSc']}º de {_IGMA['totalSc']} em SC e {item['posicaoFaixa']['posicao']}º de "
        f"{item['posicaoFaixa']['total']} entre as cidades de 500 mil a 1 milhão de habitantes"
    )


def indicadores_igma_para_contexto() -> dict[str, Any]:
    """Os 98 indicadores do IGMA, enviados à IA só quando a pergunta cita o índice."""
    return {
        "aviso": (
            "Valores de Joinville no IGMA. A plataforma não informa o ano. "
            "Se o CitInsight tiver um dado mais novo, use o dele. Item sem valor não tem dado."
        ),
        "itens": [
            {
                "indicador": i["nome"],
                "pilar": i["pilar"],
                "valor": i["valor"],
                "unidade": i["unidade"],
                "posicao_no_brasil": i["posicaoBrasil"],
                "melhor_quando": i["melhorQuando"],
                "pasta": i["pasta"],
                "fora_do_controle_da_prefeitura": i["competencia"] == "EXTERNA",
                "fonte": i["fonteOriginal"],
                "no_citinsight": i["noCitInsight"],
            }
            for i in _IGMA["indicadores"]
        ],
    }


CONTEXTO_JOINVILLE: dict[str, Any] = {
    "cidade_nome": "Joinville",
    "uf": "SC",
    "codigo_ibge": MUNICIPIO_IBGE_JOINVILLE,
    "populacao_ibge": 664541,
    "rankings_ativos": {
        "ips_2026": {
            "posicao_br": 35,
            "posicao_sc": 2,
            "posicao_porte": 2,
            "nota": 69.93,
            "total_indicadores": 57,
        },
        "csc_2026": {
            "posicao_top100": _CSC_JOINVILLE["posicao2026"],
            "nota_2026": _CSC_JOINVILLE["nota2026"],
            "posicao_2024": _CSC_JOINVILLE["posicao2024"],
            "nota_2024": _CSC_JOINVILLE["nota2024"],
            "delta_posicao": f"{_CSC_JOINVILLE['deltaPosicao2024_2026']:+d}",
            "total_indicadores": 75,
        },
        "clp_2026": {
            "posicao_geral": _CLP_2026["geral"]["colocacao"],
            "nota_geral": _CLP_2026["geral"]["nota"],
            "delta_geral": _CLP_2026["geral"]["delta"],
            "pilares_abaixo_100": [
                {
                    "pilar": pilar["nome"],
                    "colocacao": pilar["colocacao"],
                    "nota": pilar["nota"],
                    "delta": f"{pilar['delta']:+d}",
                    "pasta": pilar["pasta"],
                }
                for pilar in sorted(_CLP_2026["pilares"], key=lambda p: -p["colocacao"])
                if pilar["colocacao"] > 100
            ],
        },
        "idgm_2024": {
            "posicao_br": 22,
            "nota": 0.681,
            "posicao_entre_33_cidades_de_500_mil_a_1_milhao": 9,
            "destaques": ["2º BR em Saúde", "1º no IDEB Anos Finais (EF II) entre as 100 maiores cidades, empatada com Teresina (PI)"],
        },
        "iegm_2024": {
            "o_que_mede": "qualidade da gestão, pelo questionário respondido ao TCE-SC; não mede resultado para o cidadão",
            "joinville_2024": _iegm("IEGM"),
            "posicao_entre_cidades_de_500_mil_a_1_milhao_com_dado": (
                f"{_IEGM_2024['IEGM']['porte']['posicao']}º de {_IEGM_2024['IEGM']['porte']['total']}"
            ),
            "areas_joinville_2024": {c: _iegm(c) for c in _IEGM_2024 if c != "IEGM"},
            "media_de_sc_2024": 0.47,
            "dado_de_2025": None,
        },
        "igma_2026": {
            "o_que_mede": "gestão e resultados da cidade em 6 pilares, com dados públicos reunidos pelo Instituto Aquila",
            "nota_geral": _igma(_IGMA["geral"]),
            "pilares": {p["nome"]: _igma(p) for p in _IGMA["pilares"]},
        },
    },
    "rankings_pendentes": {
        "remf": None,
    },
    "fepese_joinville_360": {
        "total_pastas": 25,
        "pastas_fora_escopo_inicial": 16,
        "perguntas_prontas": 22,
        "perguntas_backlog": 146,
        "total_perguntas": 168,
    },
    "ouvidoria_2025": {
        "total_processos": 75577,
        "respondidos": 71958,
        "respondidos_pct": 95.21,
        "em_aberto": 3619,
        "data_corte": "20/01",
        "reclamacoes": 31113,
        "denuncias": 12495,
        "elogios": 1332,
        "recorte_por_bairro": None,
        "concentracao_top3_pastas": {
            "pastas": ["SEINFRA", "SAMA", "SES"],
            "total": 49791,
            "percentual": 65.9,
        },
    },
}

CONTEXTO_PASTAS: dict[str, dict[str, Any]] = {
    "SEINFRA": {
        "nome": "Infraestrutura Urbana",
        "ouvidoria_2025": "21.871 processos (28,94% — 1º lugar da Prefeitura); principais reclamações: Troca de lâmpada (7.803), Manutenção em asfalto (2.991), Boca de lobo (2.413), Patrolamento/saibramento (1.768) e Erosão (902); 93 elogios (6,98%); recorte por bairro: null.",
        "fepese": "0 perguntas diretas (sem painel de acompanhamento).",
        "desempenho_comparativo": None,
        "prioridades": "Iluminação Pública (LED/troca de lâmpada), Asfalto/Pavimentação, Drenagem (boca de lobo/erosão) e Patrolamento.",
        "fontes": ["Ouvidoria 2025 (Joinville)", "Joinville 360 (FEPESE)", "Consultor IPA SEINFRA"],
    },
    "SAMA": {
        "nome": "Meio Ambiente",
        "ouvidoria_2025": "17.492 processos (23,14% — 2º lugar da Prefeitura); principais denúncias: Maus-tratos a animais (1.614), Falta de asseio em imóvel particular (1.478), Poluição sonora (1.425) e Falta de alvará em obra (1.115); 519 reclamações de coleta de lixo orgânico; 38 elogios (2,85%); recorte por bairro: null.",
        "fepese": "30 de 31 indicadores sem painel de acompanhamento e 1 em fila.",
        "rankings": f"CLP 2026 Meio Ambiente em {_clp('Meio ambiente')}; Saneamento em {_clp('Saneamento')} (compartilhado com CAJ); IEGM 2024 i-Amb: {_iegm('i-Amb')}.",
        "prioridades": "Coleta de resíduos sólidos (Ouro · 5 índices) e proteção da posição em Meio Ambiente.",
        "fontes": ["Ouvidoria 2025 (Joinville)", "CLP 2026", "IEGM/TCE-SC", "Consultor IPA SAMA"],
    },
    "SES": {
        "nome": "Saúde",
        "ouvidoria_2025": "10.428 processos (13,80% — 3º lugar entre as Pastas); Qualidade do serviço SES (1.459 reclamações) e Demora em consulta especializada (1.269 reclamações); 775 elogios (58,18% — 1º lugar em elogios); recorte por bairro: null.",
        "fepese": "3 perguntas prontas e 31 em fila de espera; desfechos clínicos (mortalidade infantil, pré-natal 7+ e DCNT) sem painel entregue (null).",
        "rankings": f"IDGM 2024: 2º lugar no Brasil em Saúde (0,665); CLP 2026 Qualidade da Saúde em {_clp('Qualidade da saúde')} e Acesso à Saúde em {_clp('Acesso à saúde')}; IEGM 2024 i-Saúde: {_iegm('i-Saúde')}.",
        "prioridades": "Consolidar Acesso à Saúde (Atenção Primária, consultas especializadas e vacinação) e proteger a excelência assistencial.",
        "fontes": ["Ouvidoria 2025 (Joinville)", "CLP 2026", "IDGM 2024", "IEGM/TCE-SC", "Consultor IPA SES"],
    },
    "SED": {
        "nome": "Educação",
        "ouvidoria_2025": "3.050 processos (4,04%); 571 reclamações sobre qualidade do serviço SED; 132 elogios (9,91% — 2º lugar em elogios); recorte por bairro: null.",
        "fepese": "Painel de fila de creches mapeado em fila de espera; pré-escola (4–5 anos) sem painel operacional entregue (null).",
        "rankings": f"IDGM 2024: 1º lugar no IDEB Anos Finais (EF II) entre as 100 maiores cidades, empatada com Teresina (PI); CLP 2026 Qualidade da Educação em {_clp('Qualidade da educação')}; alertas em Acesso à Educação em {_clp('Acesso à educação')} e Capital Humano em {_clp('Capital humano')}; IEGM 2024 i-Educ: {_iegm('i-Educ')}.",
        "prioridades": "Ampliar vagas de creche (0–3 anos), destravar acesso à educação infantil e manter a liderança no IDEB.",
        "fontes": ["Ouvidoria 2025 (Joinville)", "CLP 2026", "IDGM 2024", "IEGM/TCE-SC", "Consultor IPA SED"],
    },
    "SITEC": {
        "nome": "Inovação e Tecnologia",
        "ouvidoria_2025": "Sem registro nominal separado no consolidado da Ouvidoria 2025 (null).",
        "fepese": "0 perguntas (sem painel de acompanhamento).",
        "rankings": f"CLP 2026 Telecomunicações em {_clp('Telecomunicações')}, com peso de 8,47% e compartilhado com Anatel e operadoras; Inovação e Dinamismo Econômico em {_clp('Inovação e dinamismo econômico')} (compartilhado com SDE); IEGM 2024 i-GovTI: {_iegm('i-GovTI')}.",
        "prioridades": "Acompanhar dados abertos da Anatel (4G/5G, banda larga SCM/SMP), agilizar licenciamento de antenas e criar painel de serviços públicos digitais e i-GovTI.",
        "fontes": ["CLP 2026", "IEGM/TCE-SC", "Joinville 360 (FEPESE)", "Consultor IPA SITEC"],
    },
    "DETRANS": {
        "nome": "Departamento de Trânsito",
        "ouvidoria_2025": "4.280 processos (5,71%); 653 reclamações de sinalização/placas e 672 denúncias de infração de trânsito; 20 elogios (1,50%); recorte por bairro: null.",
        "fepese": "Acompanhamento vinculado aos indicadores de segurança viária e mortalidade no trânsito (IPS/CSC).",
        "fontes": ["Ouvidoria 2025 (Joinville)", "IPS Brasil 2026", "CSC 2026"],
    },
    "CAJ": {
        "nome": "Companhia Águas de Joinville",
        "ouvidoria_2025": "Sem registro nominal separado no consolidado da Ouvidoria 2025 (null).",
        "rankings": f"CLP 2026 Saneamento em {_clp('Saneamento')}, com peso de 7,63%; tema com impacto simultâneo nos 5 rankings ativos.",
        "prioridades": "Ampliar a coleta de esgoto, reduzir as perdas de água e evitar interrupções no abastecimento.",
        "fontes": ["CLP 2026", "IPS Brasil 2026", "CSC 2026", "IDGM 2024", "SINISA 2026"],
    },
    "SEFAZ": {
        "nome": "Fazenda",
        "ouvidoria_2025": "1.558 processos (2,06%); 31 elogios (2,33%); recorte por bairro: null.",
        "rankings": f"CLP 2026 Sustentabilidade fiscal em {_clp('Sustentabilidade fiscal')}.",
        "fontes": ["CLP 2026", "Ouvidoria 2025 (Joinville)", "IEGM/TCE-SC"],
    },
}


def _normalizar_texto(valor: str) -> str:
    sem_acento = unicodedata.normalize("NFD", valor)
    limpo = "".join(ch for ch in sem_acento if unicodedata.category(ch) != "Mn")
    return limpo.lower().strip()


def _sanitizar_pasta_sigla(pasta_sigla: str | None) -> str | None:
    if not pasta_sigla:
        return None
    bruta = pasta_sigla.strip().upper()
    if not _PASTA_SIGLA_REGEX.fullmatch(bruta):
        return None
    return bruta


def _sanitizar_cidade_ibge(cidade_ibge: str) -> str:
    limpa = re.sub(r"[^0-9]", "", cidade_ibge.strip())
    return limpa[:7] if limpa else MUNICIPIO_IBGE_JOINVILLE


def _anexar_fontes_unicas(destino: list[str], novas: list[str]) -> list[str]:
    for fonte in novas:
        if fonte and fonte not in destino:
            destino.append(fonte)
    return destino


def _limpar_texto_curto(valor: Any, max_len: int) -> str:
    if not isinstance(valor, str):
        return ""
    limpo = re.sub(r"\s+", " ", valor).strip()
    return limpo[:max_len]


def _sanitizar_prioridades_contexto(
    prioridades_contexto: list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Sanitiza até 5 itens pré-calculados de prioridade sem converter score_final null em zero."""
    if not prioridades_contexto or not isinstance(prioridades_contexto, list):
        return []
    itens: list[dict[str, Any]] = []
    for bruto in prioridades_contexto[:5]:
        if not isinstance(bruto, dict):
            continue
        indicador = _limpar_texto_curto(bruto.get("indicador"), 220)
        pasta = _limpar_texto_curto(bruto.get("pasta"), 40)
        if not indicador or not pasta:
            continue
        score_raw = bruto.get("score_final")
        score_final: float | None = None
        if isinstance(score_raw, (int, float)) and not isinstance(score_raw, bool):
            score_num = float(score_raw)
            if 0.0 <= score_num <= 100.0:
                score_final = round(score_num, 1)
        faixa = _limpar_texto_curto(bruto.get("faixa"), 40) or (
            "Sem dados" if score_final is None else "Prioridade"
        )
        pesos_aplicados = _limpar_texto_curto(bruto.get("pesos_aplicados"), 60) or "45/30/25"
        posicao_oficial = _limpar_texto_curto(bruto.get("posicao_oficial"), 180)
        itens.append(
            {
                "indicador": indicador,
                "pasta": pasta,
                "score_final": score_final,
                "faixa": faixa,
                "pesos_aplicados": pesos_aplicados,
                "posicao_oficial": posicao_oficial,
            }
        )
    return itens


def _formatar_score_ptbr(score: float | None) -> str:
    if score is None:
        return "null (Sem dados)"
    return f"{score:.1f}".replace(".", ",")


def _formatar_bloco_prioridades_prompt(
    prioridades: list[dict[str, Any]],
    pasta_sigla: str | None,
) -> str:
    escopo = f"Pasta {pasta_sigla}" if pasta_sigla else "Cidade de Joinville (Top 5 Prioridades)"
    linhas = [
        f"\n\nRanking pré-calculado de Score de Prioridade Executiva (0–100) — {escopo} (FONTE ÚNICA DA VERDADE):",
        "Instrução obrigatória: ao responder perguntas sobre prioridades, foco executivo ou por onde começar, "
        "RESPEITE EXATAMENTE a ordem numérica e os scores abaixo (sem recalcular nem alterar números). "
        "Em perguntas sobre outros assuntos, não cite este ranking. "
        "Só explique os pesos se perguntarem como o score é calculado: 45% Gap de Performance / 30% Importância IPA / 25% Pressão de Ouvidoria, "
        "ou redistribuição automática 60% Performance / 40% IPA quando ouvidoriaNull: true (nunca convertendo null em zero).",
    ]
    for idx, item in enumerate(prioridades, start=1):
        pos = f" · {item['posicao_oficial']}" if item["posicao_oficial"] else ""
        linhas.append(
            f"{idx}. [Pasta {item['pasta']}] {item['indicador']} — "
            f"Score {_formatar_score_ptbr(item['score_final'])} "
            f"({item['faixa']} · pesos {item['pesos_aplicados']}{pos})"
        )
    return "\n".join(linhas)


def _sanitizar_okrs_contexto(
    okrs_contexto: list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Sanitiza até 12 OKRs resumidos, preservando congress_id como None quando ausente."""
    if not okrs_contexto or not isinstance(okrs_contexto, list):
        return []
    itens: list[dict[str, Any]] = []
    for bruto in okrs_contexto[:12]:
        if not isinstance(bruto, dict):
            continue
        titulo = _limpar_texto_curto(bruto.get("titulo"), 260)
        pasta = _limpar_texto_curto(bruto.get("pasta"), 40).upper()
        if not titulo or not pasta:
            continue
        status = _limpar_texto_curto(bruto.get("status"), 60) or "NAO_INFORMADO"
        congress_raw = bruto.get("congress_id")
        congress_id = (
            _limpar_texto_curto(congress_raw, 80) or None
            if isinstance(congress_raw, str)
            else None
        )
        itens.append(
            {
                "titulo": titulo,
                "pasta": pasta,
                "status": status,
                "congress_id": congress_id,
                "prazo": _limpar_texto_curto(bruto.get("prazo"), 10) or None,
                "vencida": bruto.get("vencida") is True,
                "responsavel": _limpar_texto_curto(bruto.get("responsavel"), 120) or None,
                "avanco_pct": _percentual_ou_none(bruto.get("avanco_pct")),
                "resultados": _limpar_lista(bruto.get("resultados"), 6, 300),
            }
        )
    return itens


def _percentual_ou_none(valor: Any) -> int | None:
    if isinstance(valor, bool) or not isinstance(valor, (int, float)) or not 0 <= valor <= 100:
        return None
    return round(valor)


def _limpar_lista(valores: Any, max_itens: int, max_len: int) -> list[str]:
    if not isinstance(valores, list):
        return []
    return [texto for v in valores[:max_itens] if (texto := _limpar_texto_curto(v, max_len))]


def _sanitizar_semaforo_contexto(
    semaforo_contexto: list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Cor e motivos de cada Pasta, como a pessoa vê na tela."""
    if not isinstance(semaforo_contexto, list):
        return []
    itens: list[dict[str, Any]] = []
    for bruto in semaforo_contexto[:30]:
        if not isinstance(bruto, dict):
            continue
        pasta = _limpar_texto_curto(bruto.get("pasta"), 40).upper()
        cor = _limpar_texto_curto(bruto.get("cor"), 20)
        if pasta and cor:
            itens.append(
                {"pasta": pasta, "cor": cor, "motivos": _limpar_lista(bruto.get("motivos"), 8, 400)}
            )
    return itens


def _sanitizar_historico(historico: list[dict[str, Any]] | None) -> list[dict[str, str]]:
    """Últimas trocas da conversa, sem as citações [n], que valiam só para a resposta anterior."""
    if not isinstance(historico, list):
        return []
    trocas: list[dict[str, str]] = []
    for bruto in historico[-4:]:
        if not isinstance(bruto, dict):
            continue
        pergunta = _limpar_texto_curto(bruto.get("pergunta"), 1000)
        resposta = _limpar_texto_curto(
            re.sub(r"\s*\[\d+\]", "", str(bruto.get("resposta") or "")), 2000
        )
        if pergunta and resposta:
            trocas.append({"pergunta": pergunta, "resposta": resposta})
    return trocas


def _sanitizar_comparativo_contexto(
    comparativo_contexto: dict[str, Any] | None,
) -> dict[str, Any] | None:
    """Sanitiza resumo comparativo da cidade preservando null explícito em cada eixo."""
    if not comparativo_contexto or not isinstance(comparativo_contexto, dict):
        return None
    cidade_ref = _limpar_texto_curto(comparativo_contexto.get("cidade_referencia"), 120)
    if not cidade_ref:
        return None
    escopo = _limpar_texto_curto(comparativo_contexto.get("escopo_comparacao"), 160)
    eixos_raw = comparativo_contexto.get("eixos")
    eixos: list[dict[str, Any]] = []
    if isinstance(eixos_raw, list):
        for item in eixos_raw[:10]:
            if not isinstance(item, dict):
                continue
            nome_eixo = _limpar_texto_curto(item.get("eixo"), 140)
            if not nome_eixo:
                continue
            vc_raw = item.get("valor_cidade")
            vr_raw = item.get("valor_referencia")
            valor_cidade: float | None = (
                round(float(vc_raw), 1)
                if isinstance(vc_raw, (int, float))
                and not isinstance(vc_raw, bool)
                and 0.0 <= float(vc_raw) <= 100.0
                else None
            )
            valor_ref: float | None = (
                round(float(vr_raw), 1)
                if isinstance(vr_raw, (int, float))
                and not isinstance(vr_raw, bool)
                and 0.0 <= float(vr_raw) <= 100.0
                else None
            )
            ref_label = _limpar_texto_curto(item.get("referencia_label"), 120) or escopo
            eixos.append(
                {
                    "eixo": nome_eixo,
                    "valor_cidade": valor_cidade,
                    "valor_referencia": valor_ref,
                    "referencia_label": ref_label,
                }
            )
    return {
        "cidade_referencia": cidade_ref,
        "escopo_comparacao": escopo,
        "eixos": eixos,
    }


def _formatar_data(iso: str) -> str:
    return "/".join(reversed(iso.split("-")))


def _formatar_acompanhamento_meta(okr: dict[str, Any]) -> str:
    """Prazo, responsável e avanço de uma meta; o que falta é dito, nunca vira zero."""
    prazo = f"Prazo: {_formatar_data(okr['prazo'])}" if okr["prazo"] else "Prazo: não informado"
    if okr["vencida"]:
        prazo += " (VENCIDO)"
    avanco = (
        f"Avanço: {okr['avanco_pct']}%"
        if okr["avanco_pct"] is not None
        else "Avanço: ainda sem medição"
    )
    return f"{prazo} · Responsável: {okr['responsavel'] or 'não informado'} · {avanco}"


def _formatar_bloco_semaforo_prompt(semaforo: list[dict[str, Any]]) -> str:
    linhas = [
        "\n\nSemáforo das Pastas, igual ao que a pessoa vê na tela:",
        "- Ao falar da cor ou da situação de uma Pasta, use a cor e TODOS os motivos abaixo, e nenhum outro. "
        "Não troque o motivo por posição em ranking nem por outro indicador.",
        "- Escreva os motivos em frases naturais, sem copiar o rótulo.",
        "- Pasta fora desta lista está sem dados para o semáforo.",
    ]
    for item in semaforo:
        motivos = item["motivos"]
        if item["cor"] != "Verde":
            # O que vai bem não explica amarelo nem vermelho; junto, a IA lia como motivo.
            motivos = [m for m in motivos if not m.startswith(PREFIXO_NO_ALVO)]
        linhas.append(f"- Pasta {item['pasta']}: {item['cor']}. Motivos: {'; '.join(motivos)}")
        linhas += [f"  Vai bem: {m}" for m in item["motivos"] if m not in motivos]
    return "\n".join(linhas)


def _bloco_dados_desatualizados() -> str:
    linhas = [
        "\n\nDados desatualizados:",
        "- Ao citar um deles, diga o ano e que está desatualizado.",
        "- Não proponha meta, ação, cobrança nem prioridade a partir deles: essas ações estão "
        "congeladas até sair um dado mais novo. Se pedirem, explique isso e diga o que falta.",
    ]
    for item in ITENS:
        if item["situacao"] == "CONGELADO":
            linhas.append(
                f"- {item['assunto']} (Pasta {item['pasta']}): dado de {item['ano']}. "
                f"O que falta: {item['comoResolver']}"
            )
    return "\n".join(linhas)


def _formatar_bloco_cobrancas_prompt(cobrancas: list[str]) -> str:
    return "\n".join(
        [
            "\n\nCobranças da prefeita às Pastas ainda não encerradas:",
            "- Use só quando a pergunta tratar de cobranças, respostas ou pendências das Pastas. "
            "O texto é o que a prefeita e a Pasta escreveram: relate, sem tratar como dado oficial.",
            "- Não troque quem falou: o que a prefeita perguntou não é fala da Pasta. "
            "Diga o que ficou sem resposta.",
            *(f"- {item}" for item in cobrancas),
        ]
    )


def _formatar_bloco_colegiado_prompt(
    okrs_contexto: list[dict[str, Any]] | None,
    comparativo_contexto: dict[str, Any] | None,
) -> str:
    linhas = [
        "\n\nDiretriz de Reunião de Colegiado (CÉREBRO DE COLEGIADO):",
        "- Responda em tom executivo de reunião de colegiado: direto, objetivo e acionável. Use OKRs, Congress, "
        "Score de Prioridade e comparativo de referência apenas quando a pergunta tratar deles.",
        "- NUNCA invente OKRs, prazos, notas comparativas ou IDs/status do Congress que não estejam listados abaixo; "
        "quando um campo vier como null, declare explicitamente, em palavras, que está indisponível ou sem vínculo, sem escrever \"null\".",
        "- Ao falar de uma meta com prazo VENCIDO, diga que o prazo venceu e quando.",
        "- Cite metas e semáforo sem colchetes: colchetes são só para o número de uma ficha da biblioteca.",
    ]

    if okrs_contexto:
        linhas.append("\nOKRs ativos no painel (Carteira oficial carregada):")
        for idx, okr in enumerate(okrs_contexto, start=1):
            congress_txt = (
                f"Congress ID {okr['congress_id']}"
                if okr["congress_id"]
                else "Congress: null (sem vínculo)"
            )
            linhas.append(
                f"{idx}. [Pasta {okr['pasta']}] {okr['titulo']} — Status: {okr['status']} · {congress_txt} · "
                f"{_formatar_acompanhamento_meta(okr)}"
            )
            linhas += [f"   - Resultado: {resultado}" for resultado in okr["resultados"]]

    if comparativo_contexto:
        escopo = comparativo_contexto.get("escopo_comparacao") or "referência comparativa"
        linhas.append(
            f"\nComparativo de referência ({comparativo_contexto['cidade_referencia']} × {escopo} · escala 0–100):"
        )
        for eixo in comparativo_contexto.get("eixos", []):
            vc = _formatar_score_ptbr(eixo["valor_cidade"])
            vr = _formatar_score_ptbr(eixo["valor_referencia"])
            linhas.append(f"- {eixo['eixo']}: Cidade = {vc} · Referência = {vr}")

    return "\n".join(linhas)


def _carregar_documento_pasta(pasta_sigla: str) -> tuple[str | None, str | None]:
    """Carrega com segurança docs/knowledge/{pasta_sigla.lower()}.md quando existir."""
    if not _PASTA_SIGLA_REGEX.fullmatch(pasta_sigla):
        return None, None
    try:
        base_dir = KNOWLEDGE_DIR.resolve()
        candidato = (base_dir / f"{pasta_sigla.lower()}.md").resolve()
        if not candidato.is_relative_to(base_dir) or not candidato.is_file():
            return None, None
        conteudo = candidato.read_text(encoding="utf-8").strip()
        if not conteudo:
            return None, None
        return f"docs/knowledge/{candidato.name}", conteudo
    except OSError as exc:
        logger.warning("Não foi possível ler documento da Pasta %s (%s).", pasta_sigla, type(exc).__name__)
        return None, None


def _resumir_documento_markdown(conteudo: str, max_itens: int = 5) -> str:
    """Extrai título e principais tópicos auditados de um documento Markdown sem alterar números."""
    linhas_uteis: list[str] = []
    for linha in conteudo.splitlines():
        limpa = linha.strip()
        if not limpa:
            continue
        if limpa.startswith("# "):
            linhas_uteis.append(limpa.lstrip("# ").strip())
        elif limpa.startswith("- "):
            linhas_uteis.append(limpa)
            if len(linhas_uteis) >= max_itens + 1:
                break
    return "\n".join(linhas_uteis)


def _extrair_destaques_playbook(conteudo: str, max_itens: int = 2) -> list[str]:
    """Extrai recomendações de playbook ou benchmarking diretamente do documento carregado."""
    destaques: list[str] = []
    em_secao_alvo = False
    for linha in conteudo.splitlines():
        limpa = linha.strip()
        if limpa.startswith("## "):
            titulo_norm = _normalizar_texto(limpa)
            em_secao_alvo = any(k in titulo_norm for k in ("playbook", "benchmarking", "matriz ipa"))
            continue
        if em_secao_alvo and limpa.startswith("- "):
            texto_sem_md = limpa[2:].replace("**", "").replace("*", "").replace("`", "").strip()
            if texto_sem_md:
                destaques.append(texto_sem_md)
            if len(destaques) >= max_itens:
                break
    return destaques


_ARQUIVOS_GUIA_KNOWLEDGE = {"fontes_e_metodologias.md"}


def _carregar_base_consolidada_knowledge() -> tuple[list[dict[str, str]], list[str]]:
    """Carrega todos os playbooks de Pastas em docs/knowledge/*.md para o Orquestrador da Prefeita."""
    resumos: list[dict[str, str]] = []
    arquivos: list[str] = []
    try:
        base_dir = KNOWLEDGE_DIR.resolve()
        if not base_dir.is_dir():
            return resumos, arquivos
        for caminho in sorted(base_dir.glob("*.md")):
            if caminho.name.lower() in _ARQUIVOS_GUIA_KNOWLEDGE:
                continue
            resolvido = caminho.resolve()
            if not resolvido.is_relative_to(base_dir) or not resolvido.is_file():
                continue
            conteudo = resolvido.read_text(encoding="utf-8").strip()
            if not conteudo:
                continue
            rel_path = f"docs/knowledge/{resolvido.name}"
            arquivos.append(rel_path)
            resumos.append(
                {
                    "pasta_sigla": resolvido.stem.upper(),
                    "arquivo": rel_path,
                    "resumo": _resumir_documento_markdown(conteudo),
                }
            )
    except OSError as exc:
        logger.warning("Falha ao listar docs/knowledge (%s).", type(exc).__name__)
    return resumos, arquivos


def _montar_system_prompt(
    pasta_sigla: str | None,
    prioridades_contexto: list[dict[str, Any]] | None = None,
    okrs_contexto: list[dict[str, Any]] | None = None,
    comparativo_contexto: dict[str, Any] | None = None,
    com_biblioteca: bool = False,
    semaforo_contexto: list[dict[str, Any]] | None = None,
    cobrancas_contexto: list[str] | None = None,
    com_investigacoes: bool = False,
    com_governanca_ti: bool = False,
    com_arrecadacao: bool = False,
) -> str:
    base = (
        SYSTEM_PROMPT + PROMPT_MODO_ESPECIALISTA
        if pasta_sigla
        else SYSTEM_PROMPT + PROMPT_MODO_ORQUESTRADOR
    )
    base += DIRETRIZ_CIDADE
    if com_biblioteca:
        base += PROMPT_BIBLIOTECA
    if com_arrecadacao:
        base += DIRETRIZ_IA + DIRETRIZ_CP03
    if com_investigacoes:
        base += PROMPT_INVESTIGACOES
    if com_governanca_ti:
        base += PROMPT_GOVERNANCA_TI
    if prioridades_contexto:
        base += _formatar_bloco_prioridades_prompt(prioridades_contexto, pasta_sigla)
    if okrs_contexto or comparativo_contexto:
        base += _formatar_bloco_colegiado_prompt(okrs_contexto, comparativo_contexto)
    if semaforo_contexto:
        base += _formatar_bloco_semaforo_prompt(semaforo_contexto)
    if cobrancas_contexto:
        base += _formatar_bloco_cobrancas_prompt(cobrancas_contexto)
    base += _bloco_dados_desatualizados()
    hoje = datetime.now(FUSO_JOINVILLE).strftime("%d/%m/%Y")
    return f"{base}\n\nHoje é {hoje}."


def _montar_contexto_e_fontes(
    cidade_ibge: str,
    pasta_sigla: str | None,
    prioridades_contexto: list[dict[str, Any]] | None = None,
    okrs_contexto: list[dict[str, Any]] | None = None,
    comparativo_contexto: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], list[str]]:
    eh_joinville = cidade_ibge == MUNICIPIO_IBGE_JOINVILLE
    if not eh_joinville:
        contexto = {
            "cidade_ibge": cidade_ibge,
            "eh_modelo_referencia_joinville": False,
            "aviso": (
                "Os dados detalhados de 25 Pastas, painéis FEPESE, OKRs e Ouvidoria 2025 "
                "pertencem exclusivamente ao modelo-referência de Joinville/SC (IBGE 4209102). "
                "Para outros municípios, qualquer dado não carregado oficialmente deve ser informado como indisponível (null)."
            ),
            "pasta_solicitada": pasta_sigla,
        }
        fontes_ext = ["Catálogo Multi-Cidade CitInsight (somente dados oficiais)"]
        if comparativo_contexto:
            contexto["comparativo_referencia"] = comparativo_contexto
            _anexar_fontes_unicas(fontes_ext, ["Comparativo de Cidades (Radar 0–100)"])
        return contexto, fontes_ext

    fontes = [
        "IPS Brasil 2026",
        "Ranking CSC 2026",
        "CLP 2026 (7ª Edição)",
        "IDGM 2024 (Macroplan)",
        "IEGM 2024 (TCE-SC)",
        "Joinville 360 (FEPESE)",
        "Ouvidoria 2025 (Joinville)",
    ]
    contexto: dict[str, Any] = {"cidade": CONTEXTO_JOINVILLE}

    if pasta_sigla:
        contexto["modo_agente"] = "AGENTE_ESPECIALISTA_PASTA"
        pasta_ctx = CONTEXTO_PASTAS.get(pasta_sigla)
        if pasta_ctx:
            contexto["pasta_foco"] = {"sigla": pasta_sigla, **pasta_ctx}
            _anexar_fontes_unicas(fontes, list(pasta_ctx.get("fontes", [])))
        else:
            contexto["pasta_foco"] = {
                "sigla": pasta_sigla,
                "status_calibracao": "Pasta ainda sem calibração dedicada no Consultor IPA (null).",
            }

        arquivo_doc, conteudo_doc = _carregar_documento_pasta(pasta_sigla)
        if arquivo_doc and conteudo_doc:
            contexto["playbook_documental"] = {
                "arquivo": arquivo_doc,
                "conteudo_markdown": conteudo_doc,
            }
            _anexar_fontes_unicas(fontes, [arquivo_doc])
        else:
            contexto["playbook_documental"] = None
    else:
        contexto["modo_agente"] = "AGENTE_ORQUESTRADOR_PREFEITA"
        resumos_knowledge, arquivos_knowledge = _carregar_base_consolidada_knowledge()
        contexto["orquestrador_prefeita"] = {
            "papel": "Agente Orquestrador da Prefeita",
            "ouvidoria_2025_resumo": {
                "total_processos": 75577,
                "concentracao_top3_pastas": ["SEINFRA", "SAMA", "SES"],
                "concentracao_top3_total": 49791,
                "concentracao_top3_percentual": 65.9,
                "recortePorBairro": None,
            },
            "base_documental_pastas_piloto": resumos_knowledge,
        }
        _anexar_fontes_unicas(fontes, arquivos_knowledge)

    if prioridades_contexto:
        contexto["prioridades_score_ipa"] = {
            "formula_com_ouvidoria": "45% Performance / 30% IPA / 25% Ouvidoria",
            "formula_ouvidoria_null": "60% Performance / 40% IPA (ouvidoriaNull: true)",
            "ranking": prioridades_contexto,
        }
        _anexar_fontes_unicas(fontes, ["Score de Prioridade IPA (45/30/25)"])

    if okrs_contexto:
        contexto["okrs_ativos"] = okrs_contexto
        _anexar_fontes_unicas(fontes, ["Carteira de OKRs / Congress"])

    if comparativo_contexto:
        contexto["comparativo_referencia"] = comparativo_contexto
        _anexar_fontes_unicas(fontes, ["Comparativo de Cidades (Radar 0–100)"])

    return contexto, fontes


def _obter_chave_llm() -> str:
    return (os.getenv("GEMINI_API_KEY") or os.getenv("LLM_API_KEY") or "").strip()


def _sanitizar_modelo_gemini(valor: str | None) -> str:
    bruto = (valor or "").strip()
    if bruto.startswith("models/"):
        bruto = bruto[len("models/") :]
    if bruto and _GEMINI_MODEL_REGEX.fullmatch(bruto):
        return bruto
    return GEMINI_DEFAULT_MODEL


def _extrair_texto_generate_content(payload: dict[str, Any]) -> str | None:
    candidates = payload.get("candidates")
    if not isinstance(candidates, list):
        return None
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        content = candidate.get("content")
        if not isinstance(content, dict):
            continue
        parts = content.get("parts")
        if not isinstance(parts, list):
            continue
        textos = [
            part["text"].strip()
            for part in parts
            if isinstance(part, dict) and isinstance(part.get("text"), str) and part["text"].strip()
        ]
        if textos:
            return "\n".join(textos)
    return None


def _chamar_gemini(
    pergunta: str,
    contexto: dict[str, Any],
    api_key: str,
    pasta_sigla: str | None = None,
    prioridades_contexto: list[dict[str, Any]] | None = None,
    okrs_contexto: list[dict[str, Any]] | None = None,
    comparativo_contexto: dict[str, Any] | None = None,
    semaforo_contexto: list[dict[str, Any]] | None = None,
    historico: list[dict[str, str]] | None = None,
    cobrancas_contexto: list[str] | None = None,
) -> str | None:
    modelo = _sanitizar_modelo_gemini(os.getenv("GEMINI_MODEL"))
    prompt_usuario = (
        f"Material de consulta, com fontes de tipos diferentes (JSON):\n{json.dumps(contexto, ensure_ascii=False)}\n\n"
        f"Pergunta do gestor público:\n{pergunta}"
    )

    body = json.dumps(
        {
            "system_instruction": {
                "parts": [
                    {
                        "text": _montar_system_prompt(
                            pasta_sigla,
                            prioridades_contexto=prioridades_contexto,
                            okrs_contexto=okrs_contexto,
                            comparativo_contexto=comparativo_contexto,
                            com_biblioteca=bool(contexto.get("biblioteca")),
                            com_investigacoes=bool(contexto.get("investigacoes_arrecadacao")),
                            com_governanca_ti=bool(contexto.get("governanca_ti")),
                            com_arrecadacao=bool(contexto.get("diretriz_arrecadacao")),
                            semaforo_contexto=semaforo_contexto,
                            cobrancas_contexto=cobrancas_contexto,
                        )
                    }
                ],
            },
            "contents": [
                *(
                    {"role": papel, "parts": [{"text": troca[campo]}]}
                    for troca in historico or []
                    for papel, campo in (("user", "pergunta"), ("model", "resposta"))
                ),
                {
                    "role": "user",
                    "parts": [{"text": prompt_usuario}],
                },
            ],
        }
    ).encode("utf-8")

    # A chave vai no cabeçalho, forma documentada pelo Google; na URL, as chaves novas (AQ.) são recusadas.
    req = urllib.request.Request(
        GEMINI_GENERATE_CONTENT_URL_TEMPLATE.format(model=modelo),
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                texto = _extrair_texto_generate_content(parsed)
                if texto:
                    return texto
            logger.warning(
                "Resposta do Gemini sem texto extraível (modelo=%s). Acionando fallback determinístico.",
                modelo,
            )
    except urllib.error.HTTPError as exc:
        detalhe = ""
        try:
            corpo_erro = " ".join(exc.read().decode("utf-8", errors="replace").split())
            detalhe = corpo_erro.replace(api_key, "[REDACTED]")[:300]
        except OSError:
            detalhe = str(exc.reason)
        logger.warning(
            "Erro HTTP %s ao chamar Gemini (modelo=%s): %s. Acionando fallback determinístico.",
            exc.code,
            modelo,
            detalhe or exc.reason,
        )
    except urllib.error.URLError as exc:
        logger.warning(
            "Erro de conexão/timeout ao chamar Gemini (modelo=%s): %s. Acionando fallback determinístico.",
            modelo,
            exc.reason,
        )
    except (TimeoutError, ValueError, OSError) as exc:
        logger.warning(
            "Falha inesperada ao chamar Gemini (modelo=%s, erro=%s). Acionando fallback determinístico.",
            modelo,
            type(exc).__name__,
        )
    return None


def _formatar_linhas_prioridades_fallback(prioridades: list[dict[str, Any]], max_itens: int = 5) -> list[str]:
    linhas: list[str] = []
    for idx, item in enumerate(prioridades[:max_itens], start=1):
        pos = f" · {item['posicao_oficial']}" if item["posicao_oficial"] else ""
        linhas.append(
            f"• {idx}º [{item['pasta']}] {item['indicador']} — Score {_formatar_score_ptbr(item['score_final'])} "
            f"({item['faixa']} · {item['pesos_aplicados']}{pos})"
        )
    return linhas


def _formatar_resumo_okrs_fallback(okrs: list[dict[str, Any]], max_itens: int = 3) -> list[str]:
    total = len(okrs)
    vinculados = sum(1 for item in okrs if item.get("congress_id"))
    linhas = [
        f"• OKRs ativos no painel ({total} total · {vinculados} vinculados ao Congress · {total - vinculados} sem vínculo/null):"
    ]
    for item in okrs[:max_itens]:
        cong = f"Congress {item['congress_id']}" if item["congress_id"] else "Congress: null"
        linhas.append(
            f"  - [Pasta {item['pasta']}] {item['titulo']} ({item['status']} · {cong} · "
            f"{_formatar_acompanhamento_meta(item)})"
        )
    return linhas


def _formatar_resumo_comparativo_fallback(comparativo: dict[str, Any], max_eixos: int = 4) -> str:
    partes = []
    for eixo in comparativo.get("eixos", [])[:max_eixos]:
        vc = _formatar_score_ptbr(eixo["valor_cidade"])
        vr = _formatar_score_ptbr(eixo["valor_referencia"])
        partes.append(f"{eixo['eixo']}: {vc} × {vr}")
    escopo = comparativo.get("escopo_comparacao") or "referência"
    return (
        f"• Comparativo ({comparativo['cidade_referencia']} × {escopo} · 0–100): "
        + (" | ".join(partes) if partes else "sem eixos carregados (null)")
    )


def _gerar_resposta_deterministica(
    cidade_ibge: str,
    pasta_sigla: str | None,
    pergunta: str,
    prioridades_contexto: list[dict[str, Any]] | None = None,
    okrs_contexto: list[dict[str, Any]] | None = None,
    comparativo_contexto: dict[str, Any] | None = None,
) -> tuple[str, list[str]]:
    if cidade_ibge != MUNICIPIO_IBGE_JOINVILLE:
        fontes_ext = ["Catálogo Multi-Cidade CitInsight (dados oficiais)"]
        extra_comp = ""
        if comparativo_contexto:
            extra_comp = "\n" + _formatar_resumo_comparativo_fallback(comparativo_contexto)
            _anexar_fontes_unicas(fontes_ext, ["Comparativo de Cidades (Radar 0–100)"])
        return (
            f"O código IBGE {cidade_ibge} não possui diagnóstico completo de 25 Pastas, painéis FEPESE ou Ouvidoria 2025 carregados nesta base (dados indisponíveis: null). "
            "Para acompanhar metas por Pasta, indicadores operacionais e manifestações da Ouvidoria, selecione o modelo-referência de Joinville/SC (IBGE 4209102)."
            + extra_comp,
            fontes_ext,
        )

    texto = _normalizar_texto(pergunta)

    # MODO 1: Agente Especialista da Pasta (quando pasta_sigla é informada)
    if pasta_sigla:
        arquivo_doc, conteudo_doc = _carregar_documento_pasta(pasta_sigla)
        info = CONTEXTO_PASTAS.get(pasta_sigla)
        if info:
            partes = [f"Agente Especialista · Pasta {pasta_sigla} ({info['nome']}):"]
            if prioridades_contexto:
                partes.append(
                    "• Ranking de Prioridade (0–100 · pesos 45% Performance / 30% IPA / 25% Ouvidoria, ou 60/40 quando ouvidoriaNull: true):"
                )
                partes.extend(_formatar_linhas_prioridades_fallback(prioridades_contexto, max_itens=5))
            if okrs_contexto:
                partes.extend(_formatar_resumo_okrs_fallback(okrs_contexto, max_itens=3))
            if comparativo_contexto:
                partes.append(_formatar_resumo_comparativo_fallback(comparativo_contexto, max_eixos=3))
            if "rankings" in info:
                partes.append(f"• Rankings: {info['rankings']}")
            if "ouvidoria_2025" in info:
                partes.append(f"• Ouvidoria 2025: {info['ouvidoria_2025']}")
            if "fepese" in info:
                partes.append(f"• Acompanhamento operacional: {info['fepese']}")
            if "prioridades" in info and not prioridades_contexto:
                partes.append(f"• Onde focar: {info['prioridades']}")
            if conteudo_doc:
                destaques = _extrair_destaques_playbook(conteudo_doc, max_itens=2)
                if destaques:
                    partes.append(f"• Playbook técnico ({arquivo_doc}): {' | '.join(destaques)}")
            fontes = list(info.get("fontes", ["Dados oficiais CitInsight"]))
            if prioridades_contexto:
                _anexar_fontes_unicas(fontes, ["Score de Prioridade IPA (45/30/25)"])
            if okrs_contexto:
                _anexar_fontes_unicas(fontes, ["Carteira de OKRs / Congress"])
            if comparativo_contexto:
                _anexar_fontes_unicas(fontes, ["Comparativo de Cidades (Radar 0–100)"])
            if arquivo_doc:
                _anexar_fontes_unicas(fontes, [arquivo_doc])
            return "\n".join(partes), fontes

        fontes_pasta = ["Dados oficiais CitInsight"]
        if prioridades_contexto:
            _anexar_fontes_unicas(fontes_pasta, ["Score de Prioridade IPA (45/30/25)"])
        if okrs_contexto:
            _anexar_fontes_unicas(fontes_pasta, ["Carteira de OKRs / Congress"])
        if comparativo_contexto:
            _anexar_fontes_unicas(fontes_pasta, ["Comparativo de Cidades (Radar 0–100)"])
        if arquivo_doc:
            _anexar_fontes_unicas(fontes_pasta, [arquivo_doc])
        if prioridades_contexto or okrs_contexto or comparativo_contexto:
            blocos = [f"Agente Especialista · Pasta {pasta_sigla} (síntese de colegiado):"]
            if prioridades_contexto:
                blocos.extend(_formatar_linhas_prioridades_fallback(prioridades_contexto, max_itens=5))
            if okrs_contexto:
                blocos.extend(_formatar_resumo_okrs_fallback(okrs_contexto, max_itens=3))
            if comparativo_contexto:
                blocos.append(_formatar_resumo_comparativo_fallback(comparativo_contexto, max_eixos=3))
            return "\n".join(blocos), fontes_pasta
        return (
            f"Agente Especialista · Pasta {pasta_sigla}: esta Pasta ainda não possui calibração dedicada no Consultor IPA nem playbook documental carregado na base atual (status: null). "
            "Nenhum dado municipal é estimado sem fonte oficial verificada.",
            fontes_pasta,
        )

    # MODO 2: Agente Orquestrador da Prefeita (quando pasta_sigla é omitida / null)
    resumos_knowledge, arquivos_knowledge = _carregar_base_consolidada_knowledge()
    pastas_piloto = ", ".join(item["pasta_sigla"] for item in resumos_knowledge) if resumos_knowledge else "nenhuma"

    # 2a. Perguntas diretas de Colegiado / OKRs / Congress / Comparativo de Cidades
    if (okrs_contexto or comparativo_contexto) and any(
        k in texto for k in ("colegiado", "okr", "meta", "congress", "compar", "radar", "porte", "pauta")
    ):
        fontes_col = ["CLP 2026 (7ª Edição)", "Ouvidoria 2025 (Joinville)"]
        if prioridades_contexto:
            _anexar_fontes_unicas(fontes_col, ["Score de Prioridade IPA (45/30/25)"])
        if okrs_contexto:
            _anexar_fontes_unicas(fontes_col, ["Carteira de OKRs / Congress"])
        if comparativo_contexto:
            _anexar_fontes_unicas(fontes_col, ["Comparativo de Cidades (Radar 0–100)"])
        _anexar_fontes_unicas(fontes_col, arquivos_knowledge)

        blocos_col = [
            "Agente Orquestrador da Prefeita · Pauta Executiva de Reunião de Colegiado:"
        ]
        if prioridades_contexto:
            blocos_col.append(
                "• Prioridades (Score IPA 0–100 · 45/30/25 ou 60/40 · ouvidoria null):"
            )
            blocos_col.extend(_formatar_linhas_prioridades_fallback(prioridades_contexto, max_itens=3))
        if okrs_contexto:
            blocos_col.extend(_formatar_resumo_okrs_fallback(okrs_contexto, max_itens=4))
        if comparativo_contexto:
            blocos_col.append(_formatar_resumo_comparativo_fallback(comparativo_contexto, max_eixos=4))
        blocos_col.append(
            "• Transparência: campos sem vínculo ou sem dado oficial seguem explicitamente como null (recortePorBairro: null)."
        )
        return "\n".join(blocos_col), fontes_col

    # 2b. Perguntas sobre Ouvidoria / reclamações / denúncias / bairros
    if any(k in texto for k in ("ouvidoria", "reclamac", "denuncia", "elogio", "bairro", "lampada", "asfalto", "boca de lobo")):
        fontes = ["Ouvidoria 2025 (Joinville)"]
        _anexar_fontes_unicas(fontes, arquivos_knowledge)
        return (
            "Agente Orquestrador da Prefeita · Leitura consolidada da Ouvidoria 2025:\n"
            "• Total oficial: 75.577 processos (95,21% respondidos e 3.619 em aberto até o corte de 20/01), sendo 31.113 reclamações (41,17%), 12.495 denúncias (16,53%) e 1.332 elogios.\n"
            "• Concentração executiva: as Pastas SEINFRA (21.871 · 28,94%), SAMA (17.492 · 23,14%) e SES (10.428 · 13,80%) concentram 65,9% dos 75.577 processos.\n"
            f"• Integração com Pastas piloto ({pastas_piloto}): priorizar zeladoria preventiva em LED/drenagem (SEINFRA) e gestão de resíduos/fiscalização (SAMA). Transparência: recortePorBairro: null.",
            fontes,
        )

    # 2c. Perguntas sobre IEGM / TCE-SC
    if any(k in texto for k in ("iegm", "tce", "i-govti", "i-amb", "i-saude", "i-educ")):
        fontes = ["IEGM 2024 (TCE-SC)"]
        _anexar_fontes_unicas(fontes, arquivos_knowledge)
        return (
            "Agente Orquestrador da Prefeita · Leitura do IEGM 2024 (TCE-SC):\n"
            f"• Joinville: {_iegm('IEGM')}. A média de SC em 2024 foi 0,47.\n"
            + "".join(f"• {codigo}: {_iegm(codigo)}.\n" for codigo in _IEGM_2024 if codigo != "IEGM")
            + "• O IEGM mede a gestão pelo questionário respondido ao TCE-SC. O arquivo oficial de 2025 para SC ainda está vazio.",
            fontes,
        )

    # Perguntas sobre o IGMA
    if "igma" in texto:
        fontes = ["IGMA 2026 (Instituto Aquila)"]
        _anexar_fontes_unicas(fontes, arquivos_knowledge)
        return (
            "Agente Orquestrador da Prefeita · Leitura do IGMA 2026 (Instituto Aquila):\n"
            f"• Joinville: {_igma(_IGMA['geral'])}.\n"
            + "".join(f"• {p['nome']}: {_igma(p)}.\n" for p in _IGMA["pilares"])
            + "• O IGMA reúne dados públicos e não informa o ano de cada um.",
            fontes,
        )

    # 2d. Perguntas sobre FEPESE / painéis / lacunas / atenção
    if any(k in texto for k in ("fepese", "painel", "cegueira", "lacuna", "pendenc", "atencao", "rem-f", "remf")):
        fontes = ["Joinville 360 (FEPESE)", "Ouvidoria 2025 (Joinville)", "Catálogo de Rankings CitInsight"]
        _anexar_fontes_unicas(fontes, arquivos_knowledge)
        return (
            "Agente Orquestrador da Prefeita · Pontos de atenção intersetoriais:\n"
            "• Painéis operacionais (FEPESE): 16 de 25 Pastas seguem fora do escopo inicial (22 perguntas prontas e 146 em fila); nas Pastas piloto, SAMA (30/31), SEINFRA (0 perguntas) e SITEC (0 perguntas) estão sem painel entregue.\n"
            "• Ouvidoria 2025: SEINFRA, SAMA e SES concentram 65,9% dos 75.577 processos (recortePorBairro: null).\n"
            "• Ranking pendente: o REM-F aguarda base oficial (null).",
            fontes,
        )

    # 2e. Perguntas sobre prioridades / CLP / intersetorial / caminho executivo
    if any(
        k in texto
        for k in (
            "focar",
            "priorid",
            "score",
            "ipa",
            "clp",
            "pilar",
            "critico",
            "alerta",
            "comecar",
            "intersetor",
            "caminho",
            "executivo",
            "orquestr",
            "prefeita",
            "piloto",
        )
    ):
        fontes = ["CLP 2026 (7ª Edição)", "Ouvidoria 2025 (Joinville)", "Consultores IPA das Pastas"]
        if prioridades_contexto:
            _anexar_fontes_unicas(fontes, ["Score de Prioridade IPA (45/30/25)"])
        if okrs_contexto:
            _anexar_fontes_unicas(fontes, ["Carteira de OKRs / Congress"])
        if comparativo_contexto:
            _anexar_fontes_unicas(fontes, ["Comparativo de Cidades (Radar 0–100)"])
        _anexar_fontes_unicas(fontes, arquivos_knowledge)
        if prioridades_contexto:
            linhas_resp = [
                "Agente Orquestrador da Prefeita · Top Prioridades da Cidade (Score IPA 0–100: 45% Performance / 30% IPA / 25% Ouvidoria, ou redistribuição 60/40 quando ouvidoriaNull: true):",
                *_formatar_linhas_prioridades_fallback(prioridades_contexto, max_itens=5),
            ]
            if okrs_contexto:
                linhas_resp.extend(_formatar_resumo_okrs_fallback(okrs_contexto, max_itens=2))
            if comparativo_contexto:
                linhas_resp.append(_formatar_resumo_comparativo_fallback(comparativo_contexto, max_eixos=3))
            linhas_resp.append(
                "• Transparência: Ouvidoria 2025 concentra 65,9% dos 75.577 processos em SEINFRA, SAMA e SES (recortePorBairro: null); o REM-F segue como null."
            )
            return "\n".join(linhas_resp), fontes
        return (
            f"Agente Orquestrador da Prefeita · Caminho executivo intersetorial (Pastas piloto: {pastas_piloto}):\n"
            "• Alívio imediato ao cidadão (Ouvidoria 2025 — SEINFRA, SAMA e SES = 65,9% dos 75.577 processos; recortePorBairro: null): atuar em iluminação LED/telegestão e drenagem preventiva na Pasta SEINFRA (21.871 processos) e em resíduos/reciclagem na Pasta SAMA (17.492 processos · CLP Saneamento 214º).\n"
            "• Destravar gargalos estruturais do CLP 2026 (19º geral): Telecomunicações em 253º na Pasta SITEC (Δ +24 · compartilhado Anatel/Operadoras), Acesso à educação em 254º (Pasta SED), Saneamento em 214º (Pastas CAJ e SAMA) e Capital humano em 197º (Pastas SED e SDE).\n"
            "• Governança de dados: eliminar o vazio de painéis em SAMA (30/31), SEINFRA (0) e SITEC (0), mantendo transparência explícita sobre dados null (REM-F e recortePorBairro).",
            fontes,
        )

    # 2f. Síntese executiva geral do Orquestrador da Prefeita
    fontes_geral = [
        "IPS Brasil 2026",
        "Ranking CSC 2026",
        "CLP 2026 (7ª Edição)",
        "IDGM 2024 (Macroplan)",
        "IEGM 2024 (TCE-SC)",
        "Ouvidoria 2025 (Joinville)",
    ]
    if okrs_contexto:
        _anexar_fontes_unicas(fontes_geral, ["Carteira de OKRs / Congress"])
    if comparativo_contexto:
        _anexar_fontes_unicas(fontes_geral, ["Comparativo de Cidades (Radar 0–100)"])
    _anexar_fontes_unicas(fontes_geral, arquivos_knowledge)

    blocos_geral = [
        f"Agente Orquestrador da Prefeita · Visão consolidada de Joinville/SC (Pastas piloto: {pastas_piloto}):",
        "• Rankings ativos: IPS Brasil 2026 em 35º no Brasil (69,93 pts · 2º em SC), CSC 2026 em 28º no Top 100 "
        f"(Δ {_CSC_JOINVILLE['deltaPosicao2024_2026']:+d}; nota {str(_CSC_JOINVILLE['nota2026']).replace('.', ',')}), "
        "IDGM 2024 em 22º no Brasil (2º em Saúde e 1º no IDEB EF II, empatada com Teresina) e CLP 2026 em 19º geral (4 pilares abaixo da 100ª posição).",
        "• Ouvidoria 2025: 75.577 processos (95,21% respondidos), com SEINFRA (21.871), SAMA (17.492) e SES (10.428) concentrando 65,9% das demandas (recortePorBairro: null).",
    ]
    if okrs_contexto:
        blocos_geral.extend(_formatar_resumo_okrs_fallback(okrs_contexto, max_itens=2))
    if comparativo_contexto:
        blocos_geral.append(_formatar_resumo_comparativo_fallback(comparativo_contexto, max_eixos=3))
    blocos_geral.append(
        "• Frentes integradas nas Pastas piloto: LED/drenagem preventiva (SEINFRA), resíduos/compostagem e proteção de Meio Ambiente 33º Δ +12 (SAMA), e conectividade 253º + serviços digitais ISO 37122 (SITEC). "
        "Transparência: o REM-F permanece como null."
    )
    return "\n".join(blocos_geral), fontes_geral



def _avisar_sem_ia(resposta: str, pasta_sigla: str | None) -> str:
    """Deixa claro que a síntese é geral, e não a resposta à pergunta feita."""
    alvo = f"da Pasta {pasta_sigla}" if pasta_sigla else "da cidade"
    return (
        "A inteligência artificial não está disponível agora, por isso não consigo responder a esta pergunta em específico. "
        f"Veja abaixo o resumo geral {alvo}, com dados oficiais.\n{resposta}"
    )


def _buscar_na_biblioteca(cidade_ibge: str, pasta_sigla: str | None, pergunta: str) -> list[Any]:
    """Fichas que servem à pergunta. Ficha inválida ou ilegível não pode derrubar o assistente."""
    if cidade_ibge != MUNICIPIO_IBGE_JOINVILLE:
        return []
    try:
        return buscar_fichas(pergunta, pasta_sigla)
    except (FichaInvalida, OSError) as exc:
        logger.warning("Biblioteca indisponível (%s): %s", type(exc).__name__, exc)
        return []


def responder_pergunta_assistente(
    cidade_ibge: str,
    pergunta: str,
    pasta_sigla: str | None = None,
    prioridades_contexto: list[dict[str, Any]] | None = None,
    okrs_contexto: list[dict[str, Any]] | None = None,
    comparativo_contexto: dict[str, Any] | None = None,
    permitir_llm: Callable[[], bool] | None = None,
    semaforo_contexto: list[dict[str, Any]] | None = None,
    historico: list[dict[str, Any]] | None = None,
    cobrancas_contexto: list[str] | None = None,
    investigacoes: dict[str, Any] | None = None,
    governanca_ti: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Processa pergunta livre com LLM (quando configurado) ou fallback determinístico seguro."""
    pergunta_limpa = pergunta.strip()
    if len(pergunta_limpa) < 2:
        raise ValueError("A pergunta deve conter ao menos 2 caracteres.")
    if len(pergunta_limpa) > 1000:
        pergunta_limpa = pergunta_limpa[:1000]

    ibge_limpo = _sanitizar_cidade_ibge(cidade_ibge)
    pasta_limpa = _sanitizar_pasta_sigla(pasta_sigla)
    prioridades_limpas = _sanitizar_prioridades_contexto(prioridades_contexto)
    okrs_limpos = _sanitizar_okrs_contexto(okrs_contexto)
    comparativo_limpo = _sanitizar_comparativo_contexto(comparativo_contexto)
    semaforo_limpo = _sanitizar_semaforo_contexto(semaforo_contexto)
    historico_limpo = _sanitizar_historico(historico)

    contexto, fontes_contexto = _montar_contexto_e_fontes(
        ibge_limpo,
        pasta_limpa,
        prioridades_contexto=prioridades_limpas or None,
        okrs_contexto=okrs_limpos or None,
        comparativo_contexto=comparativo_limpo,
    )

    # A diretriz vai em cada pedido, e a versão volta na resposta: não depende de conversa anterior.
    diretriz = (
        DIRETRIZES_ARRECADACAO
        if investigacoes or trata_de_arrecadacao(pergunta_limpa, pasta_limpa)
        else None
    )
    if diretriz:
        contexto["diretriz_arrecadacao"] = diretriz
    if investigacoes:
        contexto["investigacoes_arrecadacao"] = investigacoes
        _anexar_fontes_unicas(fontes_contexto, ["Contas oficiais de arrecadação (Tesouro Nacional)"])

    if governanca_ti:
        contexto["governanca_ti"] = governanca_ti

    if ibge_limpo == MUNICIPIO_IBGE_JOINVILLE and "igma" in _normalizar_texto(pergunta_limpa):
        contexto["indicadores_igma"] = indicadores_igma_para_contexto()
        _anexar_fontes_unicas(fontes_contexto, ["IGMA 2026 (Instituto Aquila)"])

    fichas = _buscar_na_biblioteca(ibge_limpo, pasta_limpa, pergunta_limpa)
    if not fichas and historico_limpo:
        # "E em outras cidades?" só faz sentido junto da pergunta anterior.
        anterior = historico_limpo[-1]["pergunta"]
        fichas = _buscar_na_biblioteca(ibge_limpo, pasta_limpa, f"{anterior} {pergunta_limpa}")
    if fichas:
        contexto["biblioteca"] = fichas_para_contexto(fichas)

    api_key = _obter_chave_llm()
    if api_key and (permitir_llm is None or permitir_llm()):
        texto_llm = _chamar_gemini(
            pergunta_limpa,
            contexto,
            api_key,
            pasta_sigla=pasta_limpa,
            prioridades_contexto=prioridades_limpas or None,
            okrs_contexto=okrs_limpos or None,
            comparativo_contexto=comparativo_limpo,
            semaforo_contexto=semaforo_limpo or None,
            historico=historico_limpo,
            cobrancas_contexto=_limpar_lista(cobrancas_contexto, 12, 1500),
        )
        if texto_llm:
            citacoes: list[dict[str, Any]] = []
            if fichas or diretriz:
                texto_llm, citacoes = conferir_citacoes(texto_llm, fichas)
            return {
                "resposta": texto_llm,
                "modo": "LLM",
                "fontes_usadas": fontes_contexto,
                "citacoes": citacoes,
                "diretriz": diretriz,
            }

    resposta_det, fontes_det = _gerar_resposta_deterministica(
        ibge_limpo,
        pasta_limpa,
        pergunta_limpa,
        prioridades_contexto=prioridades_limpas or None,
        okrs_contexto=okrs_limpos or None,
        comparativo_contexto=comparativo_limpo,
    )
    return {
        "resposta": _avisar_sem_ia(resposta_det, pasta_limpa),
        "modo": "FALLBACK_DETERMINISTICO",
        "fontes_usadas": fontes_det,
        "citacoes": [],
        "diretriz": None,
    }
