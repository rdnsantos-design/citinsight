"""IGMA 2026: o arquivo de Joinville e o que a IA recebe dele."""

import json
import os
from pathlib import Path
from unittest.mock import patch

from backend.services import assistant
from backend.services.governanca_seed import SECRETARIAS_JOINVILLE_SEED

DADOS = json.loads(
    (Path(__file__).resolve().parents[1] / "data" / "igma_2026.json").read_text("utf-8")
)
ITENS = DADOS["indicadores"]


def test_arquivo_tem_98_indicadores_so_de_joinville():
    assert DADOS["codigoIbge"] == "4209102"
    assert len(ITENS) == len({i["id"] for i in ITENS}) == 98
    assert {i["pilar"] for i in ITENS} == {p["nome"] for p in DADOS["pilares"]}
    assert all(i["fonteOriginal"] for i in ITENS)


def test_dado_ausente_fica_null():
    assert {i["nome"] for i in ITENS if i["valor"] is None} == {
        "Apuração do pagamento dos precatórios",
        "Pagamento RPPS",
        "Transferências do governo federal para a segurança pública do município",
    }
    assert all(i["posicaoBrasil"] is None for i in ITENS if i["valor"] is None)


def test_indicador_do_estado_inteiro_nao_tem_posicao():
    estado = [i for i in ITENS if i["medeEstadoInteiro"]]
    assert len(estado) == 4
    assert all(i["posicaoBrasil"] is None and i["posicaoSc"] is None for i in estado)
    assert all(i["competencia"] == "EXTERNA" for i in estado)


def test_pasta_existe_e_competencia_externa_diz_o_orgao():
    siglas = {p["sigla"] for p in SECRETARIAS_JOINVILLE_SEED}
    assert {i["pasta"] for i in ITENS} <= siglas
    assert all((i["orgaoExterno"] is None) == (i["competencia"] == "MUNICIPAL") for i in ITENS)


def test_nota_atual_e_a_de_2026():
    for linha in [DADOS["geral"], *DADOS["pilares"]]:
        assert linha["nota"] == linha["notasPorAno"]["2026"]


def _responder(pergunta: str, ibge: str = "4209102"):
    recebido = {}

    def falso(_pergunta, contexto, *_args, **_kwargs):
        recebido.update(contexto)
        return None

    with patch.dict(os.environ, {"GEMINI_API_KEY": "chave-de-teste"}), patch.object(
        assistant, "_chamar_gemini", falso
    ):
        return assistant.responder_pergunta_assistente(ibge, pergunta), recebido


def test_ia_recebe_os_indicadores_so_quando_a_pergunta_cita_o_igma():
    resposta, contexto = _responder("Como Joinville está no IGMA?")
    assert len(contexto["indicadores_igma"]["itens"]) == 98
    assert "67,13" in resposta["resposta"] and "57º de 5.568" in resposta["resposta"]
    assert "indicadores_igma" not in _responder("Como está a saúde?")[1]
    assert "indicadores_igma" not in _responder("Como está o IGMA?", "3550308")[1]


def test_igma_saiu_dos_pendentes():
    assert assistant.CONTEXTO_JOINVILLE["rankings_pendentes"] == {"remf": None}
    assert "igma_2026" in assistant.CONTEXTO_JOINVILLE["rankings_ativos"]
