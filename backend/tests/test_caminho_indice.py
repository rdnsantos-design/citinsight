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
    ) + gerador.PROPOSTAS.read_text(encoding="utf-8")
    for nome in ("EVN", "Olostech", "GMAS", "E-pública", "DETRANNET", "Sênior", "SIMGeo", "SEAESC"):
        assert nome not in texto


def test_sem_origem_conhecida_a_coleta_fica_a_definir():
    perguntas = json.loads(gerador.LIGACOES.read_text(encoding="utf-8"))["perguntas"].values()
    for p in perguntas:
        assert (p["origem"] is None) == (p["coleta"] == "ORIGEM_A_DEFINIR")


def test_cada_assunto_sem_pergunta_tem_uma_sugestao_nossa():
    caminho, _ = gerador.montar()
    propostas = json.loads(gerador.PROPOSTAS.read_text(encoding="utf-8"))["assuntos"]
    sem = {(a["pasta"], a["assunto"]) for a in caminho["assuntos"] if not a["perguntas"]}
    assert len(propostas) == len(sem)
    assert {(p["pasta"], p["assunto"]) for p in propostas} == sem
    for a in caminho["assuntos"]:
        assert bool(a["sugestao"]) + bool(a["motivo"]) == (not a["perguntas"])


def test_toda_pergunta_so_mapeada_tem_proposta_e_todo_numero_tem_fonte():
    ligacoes = json.loads(gerador.LIGACOES.read_text(encoding="utf-8"))["perguntas"]
    propostas = json.loads(gerador.PROPOSTAS.read_text(encoding="utf-8"))
    codigos = [p["codigo"] for p in propostas["perguntas"]]
    assert len(codigos) == len(set(codigos))
    assert {c for c, p in ligacoes.items() if p["situacao"] == "MAPEADO"} <= set(codigos)
    for p in propostas["assuntos"] + propostas["perguntas"]:
        if p.get("numero"):
            assert p["numero"]["texto"] and p["numero"]["fonte"]
