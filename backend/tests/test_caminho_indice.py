"""Do índice à meta e Status do banco: os arquivos das telas seguem as ligações e as notas."""

import json

from backend.scripts import gerar_caminho_indice as gerador


def test_arquivos_das_telas_estao_em_dia():
    """Se falhar: python3 -m backend.scripts.gerar_caminho_indice"""
    caminho, cobertura = gerador.montar()
    assert gerador.SAIDA_CAMINHO.read_text(encoding="utf-8") == gerador.texto(caminho)
    assert gerador.SAIDA_COBERTURA.read_text(encoding="utf-8") == gerador.texto(cobertura)


def test_ligacoes_nao_trazem_nome_de_sistema_interno():
    """O repositório é público: a origem diz o que é a base, e não o nome do sistema."""
    texto = json.dumps(
        [p["origem"] for p in json.loads(gerador.LIGACOES.read_text(encoding="utf-8"))["perguntas"].values()],
        ensure_ascii=False,
    )
    for nome in ("EVN", "Olostech", "GMAS", "E-pública", "DETRANNET", "Sênior"):
        assert nome not in texto


def test_sem_origem_conhecida_a_coleta_fica_a_definir():
    perguntas = json.loads(gerador.LIGACOES.read_text(encoding="utf-8"))["perguntas"].values()
    for p in perguntas:
        assert (p["origem"] is None) == (p["coleta"] == "ORIGEM_A_DEFINIR")
