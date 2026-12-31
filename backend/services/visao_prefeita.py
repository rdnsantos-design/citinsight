"""Serviço executivo da Visão da Prefeita (Semáforo das 24 Pastas e Top 5 Cobranças da Semana).

Consolida exclusivamente dados reais já existentes no CitInsight:
- Cadastro das 24 Pastas (Administração Direta e Indireta de Joinville)
- Vínculos de governança (indicador_governanca)
- OKRs e Key Results (okrs / okr_key_results)
- Benchmarking e Gap para o Alvo (Mediana P50 / Top 20% P80)
- Alavancas Operacionais / Matriz de Impacto (vinculo_operacional_estrategico)

Regras de integridade:
- Pastas sem indicador, OKR ou alavanca vinculada recebem explicitamente status `SEM_DADOS`.
- Nunca inventa notas, valores financeiros ou status artificiais.
- Dado desatualizado segue visível, mas não define cor, não conta como abaixo do alvo e não vira cobrança.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from .benchmark import calcular_gap_para_alvo
from .dados_desatualizados import dado_congelado
from .indicadores_pasta import listar_indicadores

# Joinville não tem horário de verão desde 2019.
FUSO_JOINVILLE = timezone(timedelta(hours=-3))

PREFIXO_NO_ALVO = "No alvo:"

SEMAFORO_STATUS_VALIDOS: tuple[str, ...] = (
    "VERMELHO",
    "AMARELO",
    "VERDE",
    "SEM_DADOS",
)

ORDEM_SEMAFORO_SEVERIDADE: dict[str, int] = {
    "VERMELHO": 0,
    "AMARELO": 1,
    "VERDE": 2,
    "SEM_DADOS": 3,
}


# Pasta titular de cada indicador público do benchmark. A atribuição segue o catálogo de governança
# (governanca_seed.py). Telecomunicações (Anatel) fica de fora por ser competência externa.
PASTA_TITULAR_INDICADOR_PUBLICO: dict[str, str] = {
    "COLETA_ESGOTO_PCT": "CAJ",
    "IDEB_ANOS_INICIAIS": "SED",
    "IDEB_ANOS_FINAIS": "SED",
    "COBERTURA_ATENCAO_BASICA_PCT": "SES",
    "RECEITA_ORCAMENTARIA_PER_CAPITA": "SEFAZ",
    "INVESTIMENTO_PER_CAPITA": "SEFAZ",
    "PCT_DESPESA_TI_SUBFUNCAO_126": "SITEC",
    "REDESIM_TEMPO_ABERTURA_HORAS": "SDE",
}


def indicadores_com_fonte(pasta_sigla: str) -> tuple[list[dict[str, Any]], set[str]]:
    """Indicadores de Joinville com fonte e comparação, no formato do benchmark.

    Devolve também os códigos do banco, ainda sem conferência, que eles substituem no semáforo.
    """
    itens: list[dict[str, Any]] = []
    substituidos: set[str] = set()
    for ind in listar_indicadores(pasta_sigla):
        comparacao = ind["comparacao"]
        if not comparacao:
            continue
        menor_e_melhor = ind["sentido"] == "menor_melhor"
        itens.append(
            {
                "indicador_codigo": ind["id"].upper(),
                "nome": ind["nome"],
                "unidade": ind["unidade"],
                "menor_e_melhor": menor_e_melhor,
                "ano_competencia": int(ind["ano"]),
                "valor_base": ind["valor"],
                "mediana": comparacao["mediana"],
                "posicao": comparacao["posicao"],
                "n_municipios_calculo": comparacao["total"],
                "total_municipios_faixa": comparacao["total"],
                **calcular_gap_para_alvo(
                    ind["valor"],
                    comparacao["mediana"],
                    comparacao["p80"],
                    menor_e_melhor=menor_e_melhor,
                    n_municipios_calculo=comparacao["total"],
                ),
            }
        )
        if dado_congelado(ind["id"]):
            itens[-1] |= {"status_alvo": "SEM_DADOS", "desatualizado": True}
        if ind.get("substitui"):
            substituidos.add(ind["substitui"])
    return itens, substituidos


def numeros_proprios(pasta_sigla: str) -> list[dict[str, Any]]:
    """Números da Pasta sem comparação justa entre cidades: não dão cor, mas aparecem na tela."""
    return [
        {campo: ind.get(campo) for campo in ("nome", "valor", "unidade", "ano", "anterior")}
        for ind in listar_indicadores(pasta_sigla)
        if not ind["comparacao"] and not dado_congelado(ind["id"])
    ]


def _meta_vencida(okr: dict[str, Any], hoje: date) -> bool:
    """O prazo é o último dia para concluir: a meta só vence no dia seguinte."""
    prazo = okr.get("prazo")
    if not prazo or okr.get("congelada") or okr.get("status") == "CONCLUIDO":
        return False
    return str(prazo) < hoje.isoformat()


def _nomear_indicadores(indicadores: list[dict[str, Any]]) -> str:
    """Nomes com a posição entre as cidades comparadas, para o motivo dizer o que pesou."""
    nomes = []
    for ind in indicadores:
        nome = str(ind.get("nome") or ind.get("indicador_codigo") or "indicador")
        if ind.get("posicao") and ind.get("n_municipios_calculo"):
            ano = f", {ind['ano_competencia']}" if ind.get("ano_competencia") else ""
            nome += f" ({ind['posicao']}º de {ind['n_municipios_calculo']} cidades{ano})"
        nomes.append(nome)
    return ", ".join(nomes)


def _classificar_semaforo_pasta(
    indicadores_bench: list[dict[str, Any]],
    okrs_pasta: list[dict[str, Any]],
    alavancas_pasta: list[dict[str, Any]],
    metas_vencidas: int = 0,
) -> tuple[str, list[str]]:
    """Cor e motivos da Pasta. Meta vencida impede o verde, sem esconder o que vai bem."""
    ativos = [okr for okr in okrs_pasta if not okr.get("congelada")]
    status, motivos = _classificar_evidencias(indicadores_bench, ativos, alavancas_pasta)
    velhos = [ind for ind in indicadores_bench if ind.get("desatualizado")]
    if velhos:
        fora = ", ".join(f"{ind['nome']} (dado de {ind['ano_competencia']})" for ind in velhos)
        aviso_velhos = f"Fora da cor, por estar desatualizado: {fora}"
        motivos = [aviso_velhos] if status == "SEM_DADOS" else [*motivos, aviso_velhos]
    if not metas_vencidas:
        return status, motivos
    plural = "s" if metas_vencidas > 1 else ""
    aviso = f"{metas_vencidas} meta{plural} com prazo vencido"
    return ("AMARELO" if status in {"VERDE", "SEM_DADOS"} else status), [aviso, *motivos]


def _classificar_evidencias(
    indicadores_bench: list[dict[str, Any]],
    okrs_pasta: list[dict[str, Any]],
    alavancas_pasta: list[dict[str, Any]],
) -> tuple[str, list[str]]:
    """Determina `(status, motivos)` de uma Pasta de forma 100% objetiva.

    Retorna `SEM_DADOS` sempre que não houver indicadores com amostra válida, OKRs nem
    alavancas operacionais vinculadas à Pasta.
    """
    alavancas_bloqueadas_alto = [
        a
        for a in alavancas_pasta
        if a.get("nivel_impacto") == "ALTO" and a.get("status_esteira") == "Bloqueado"
    ]
    alavancas_backlog_alto = [
        a
        for a in alavancas_pasta
        if a.get("nivel_impacto") == "ALTO" and a.get("status_esteira") == "Backlog"
    ]
    alavancas_pendentes_outros = [
        a
        for a in alavancas_pasta
        if a.get("status_esteira") in {"Bloqueado", "Backlog", "QA"}
        and a not in alavancas_bloqueadas_alto
        and a not in alavancas_backlog_alto
    ]

    indicadores_validos = [
        ind
        for ind in indicadores_bench
        if ind.get("status_alvo") in {"ACIMA_DO_ALVO", "PROXIMO", "ABAIXO_DO_ALVO"}
    ]
    abaixo_alvo = [ind for ind in indicadores_validos if ind.get("status_alvo") == "ABAIXO_DO_ALVO"]
    proximos_alvo = [ind for ind in indicadores_validos if ind.get("status_alvo") == "PROXIMO"]
    acima_alvo = [ind for ind in indicadores_validos if ind.get("status_alvo") == "ACIMA_DO_ALVO"]

    possui_evidencia = bool(indicadores_validos or okrs_pasta or alavancas_pasta)
    if not possui_evidencia:
        return "SEM_DADOS", ["Sem indicador ou meta ligada"]

    # O que vai bem aparece em qualquer cor, para o alerta não esconder um bom resultado.
    vai_bem = [f"{PREFIXO_NO_ALVO} {_nomear_indicadores(acima_alvo)}"] if acima_alvo else []

    # VERMELHO: indicador abaixo do alvo (P50/P80) ou alavanca de alto impacto bloqueada/backlog
    if alavancas_bloqueadas_alto or alavancas_backlog_alto or abaixo_alvo:
        motivos: list[str] = []
        if alavancas_bloqueadas_alto:
            qtd = len(alavancas_bloqueadas_alto)
            motivos.append(
                f"{qtd} {'ações' if qtd > 1 else 'ação'} de alto impacto parada{'s' if qtd > 1 else ''}"
            )
        if alavancas_backlog_alto:
            qtd = len(alavancas_backlog_alto)
            motivos.append(
                f"{qtd} {'ações' if qtd > 1 else 'ação'} de alto impacto na fila"
            )
        if abaixo_alvo:
            motivos.append(f"Abaixo do alvo: {_nomear_indicadores(abaixo_alvo)}")
        return "VERMELHO", motivos + vai_bem

    # AMARELO: indicador próximo do alvo, esteira pendente (QA/Backlog/Bloqueado médio/baixo) ou OKR em andamento
    okrs_abertos = [o for o in okrs_pasta if o.get("status") in {"PLANEJADO", "EM_ANDAMENTO"}]
    if proximos_alvo or alavancas_pendentes_outros or (okrs_abertos and not acima_alvo):
        motivos_amarelo: list[str] = []
        if proximos_alvo:
            motivos_amarelo.append(f"Perto do alvo: {_nomear_indicadores(proximos_alvo)}")
        if alavancas_pendentes_outros:
            qtd = len(alavancas_pendentes_outros)
            motivos_amarelo.append(
                f"{qtd} {'ações' if qtd > 1 else 'ação'} em andamento"
            )
        if okrs_abertos and not motivos_amarelo:
            qtd = len(okrs_abertos)
            motivos_amarelo.append(f"{qtd} meta{'s' if qtd > 1 else ''} em acompanhamento")
        return "AMARELO", motivos_amarelo + vai_bem

    # VERDE: acima do alvo (P80), alavancas publicadas e/ou OKRs concluídos sem alertas pendentes
    if acima_alvo or any(o.get("status") == "CONCLUIDO" for o in okrs_pasta) or alavancas_pasta:
        if acima_alvo:
            return "VERDE", vai_bem
        return "VERDE", ["Entregas publicadas sem alertas críticos"]

    return "SEM_DADOS", ["Sem indicador ou meta ligada"]


def montar_painel_visao_prefeita(
    *,
    secretarias: list[dict[str, Any]],
    governancas: list[dict[str, Any]],
    okrs: list[dict[str, Any]] | None = None,
    key_results: list[dict[str, Any]] | None = None,
    benchmark_faixa: dict[str, Any] | None = None,
    matriz_impacto: dict[str, Any] | None = None,
    hoje: date | None = None,
    usar_indicadores_com_fonte: bool = False,
) -> dict[str, Any]:
    """Monta os blocos executivos da Visão da Prefeita: resumo, semáforo das 24 pastas e Top 5.

    `usar_indicadores_com_fonte` soma os indicadores de docs/knowledge/indicadores. Eles só valem
    para Joinville comparada às cidades de 500 mil a 1 milhão de habitantes.
    """
    hoje = hoje or datetime.now(FUSO_JOINVILLE).date()
    ordem_tipo = {"DIRETA": 0, "INDIRETA": 1}
    pastas_ativas = sorted(
        [s for s in secretarias if bool(s.get("ativa", True))],
        key=lambda s: (ordem_tipo.get(str(s["tipo"]).upper(), 9), str(s["sigla"]).upper()),
    )

    bench_por_codigo: dict[str, dict[str, Any]] = {
        str(ind["indicador_codigo"]).strip().upper(): ind
        for ind in (benchmark_faixa or {}).get("indicadores", [])
    }

    # Indexa governança por pasta (responsável principal + corresponsável)
    gov_codigos_por_pasta: dict[str, list[str]] = {}
    sigla_por_id = {int(s["id"]): str(s["sigla"]).strip().upper() for s in pastas_ativas}
    for gov in governancas:
        cod = str(gov.get("indicador_codigo", "")).strip().upper()
        if not cod:
            continue
        resp_sigla = sigla_por_id.get(int(gov["secretaria_responsavel_id"]), "")
        if resp_sigla:
            gov_codigos_por_pasta.setdefault(resp_sigla, [])
            if cod not in gov_codigos_por_pasta[resp_sigla]:
                gov_codigos_por_pasta[resp_sigla].append(cod)
        for corr in gov.get("secretarias_corresponsaveis") or []:
            corr_sigla = str(corr).strip().upper()
            if corr_sigla:
                gov_codigos_por_pasta.setdefault(corr_sigla, [])
                if cod not in gov_codigos_por_pasta[corr_sigla]:
                    gov_codigos_por_pasta[corr_sigla].append(cod)

    # Indexa OKRs e KRs por pasta
    krs_por_okr: dict[int, list[dict[str, Any]]] = {}
    for kr in key_results or []:
        krs_por_okr.setdefault(int(kr["okr_id"]), []).append(kr)

    okrs_por_pasta: dict[str, list[dict[str, Any]]] = {}
    for okr in okrs or []:
        sigla = sigla_por_id.get(int(okr["secretaria_id"]), "")
        if sigla:
            okrs_por_pasta.setdefault(sigla, []).append(
                {
                    "id": int(okr["id"]),
                    "titulo": str(okr["titulo"]),
                    "ciclo_referencia": str(okr.get("ciclo_referencia", "")),
                    "status": str(okr.get("status", "PLANEJADO")),
                    "total_key_results": len(krs_por_okr.get(int(okr["id"]), [])),
                    "vencida": _meta_vencida(okr, hoje),
                    "congelada": bool(okr.get("congelada")),
                }
            )

    # Indexa Alavancas Operacionais por pasta
    alavancas_por_pasta: dict[str, list[dict[str, Any]]] = {}
    todos_itens_matriz = (matriz_impacto or {}).get("itens", [])
    for item in todos_itens_matriz:
        sigla = str(item.get("pasta_sigla", "")).strip().upper()
        if sigla:
            alavancas_por_pasta.setdefault(sigla, []).append(item)

    semaforo_pastas: list[dict[str, Any]] = []
    candidatos_cobranca: list[dict[str, Any]] = []
    chaves_cobranca_vistas: set[tuple[str, str, str]] = set()

    for pasta in pastas_ativas:
        sigla = str(pasta["sigla"]).strip().upper()
        nome = str(pasta["nome"]).strip()
        tipo = str(pasta["tipo"]).strip().upper()

        codigos_gov = gov_codigos_por_pasta.get(sigla, [])
        alavancas_pasta = alavancas_por_pasta.get(sigla, [])
        okrs_pasta = okrs_por_pasta.get(sigla, [])

        # Reúne códigos estratégicos ligados à Pasta (governança, titularidade ou alavanca)
        codigos_avaliados = list(codigos_gov)
        for cod, titular in PASTA_TITULAR_INDICADOR_PUBLICO.items():
            if titular == sigla and cod not in codigos_avaliados:
                codigos_avaliados.append(cod)
        substituidos: set[str] = set()
        if usar_indicadores_com_fonte:
            com_fonte, substituidos = indicadores_com_fonte(sigla)
            codigos_avaliados = [cod for cod in codigos_avaliados if cod not in substituidos]
            for ind in com_fonte:
                bench_por_codigo[ind["indicador_codigo"]] = ind
                codigos_avaliados.append(ind["indicador_codigo"])
        codigos_unicos: list[str] = list(codigos_avaliados)
        for alav in alavancas_pasta:
            cod_est = str(alav.get("indicador_estrategico_codigo", "")).strip().upper()
            if cod_est and cod_est not in codigos_unicos and cod_est not in substituidos:
                codigos_unicos.append(cod_est)

        indicadores_pasta_detalhe: list[dict[str, Any]] = []
        for cod in codigos_unicos:
            bench = bench_por_codigo.get(cod)
            if bench is None:
                continue
            indicadores_pasta_detalhe.append(
                {
                    "indicador_codigo": cod,
                    "nome": bench.get("nome", cod),
                    "unidade": bench.get("unidade", ""),
                    "menor_e_melhor": bool(bench.get("menor_e_melhor", False)),
                    "ano_competencia": bench.get("ano_competencia"),
                    "valor_base": bench.get("valor_base"),
                    "mediana": bench.get("mediana"),
                    "p80": bench.get("p80"),
                    "gap_para_mediana": bench.get("gap_para_mediana"),
                    "gap_para_p80": bench.get("gap_para_p80"),
                    "status_alvo": bench.get("status_alvo", "SEM_DADOS"),
                    "desatualizado": bool(bench.get("desatualizado")),
                    "posicao": bench.get("posicao"),
                    "n_municipios_calculo": bench.get("n_municipios_calculo", 0),
                    "total_municipios_faixa": bench.get("total_municipios_faixa", 0),
                }
            )

        metas_vencidas = sum(1 for okr in okrs_pasta if okr["vencida"])
        status_semaforo, motivos_semaforo = _classificar_semaforo_pasta(
            indicadores_bench=indicadores_pasta_detalhe,
            okrs_pasta=okrs_pasta,
            alavancas_pasta=alavancas_pasta,
            metas_vencidas=metas_vencidas,
        )

        alavancas_bloq_alto = sum(
            1
            for a in alavancas_pasta
            if a.get("nivel_impacto") == "ALTO" and a.get("status_esteira") == "Bloqueado"
        )
        alavancas_backlog_alto = sum(
            1
            for a in alavancas_pasta
            if a.get("nivel_impacto") == "ALTO" and a.get("status_esteira") == "Backlog"
        )
        indicadores_abaixo = sum(
            1 for ind in indicadores_pasta_detalhe if ind.get("status_alvo") == "ABAIXO_DO_ALVO"
        )

        semaforo_pastas.append(
            {
                "id": int(pasta["id"]),
                "sigla": sigla,
                "nome": nome,
                "tipo": tipo,
                "semaforo_status": status_semaforo,
                "semaforo_motivos": motivos_semaforo,
                "total_indicadores_governanca": len(codigos_gov),
                "total_indicadores_monitorados": len(indicadores_pasta_detalhe),
                "total_indicadores_abaixo_alvo": indicadores_abaixo,
                "total_okrs": len(okrs_pasta),
                "total_metas_vencidas": metas_vencidas,
                "total_alavancas": len(alavancas_pasta),
                "alavancas_bloqueadas_alto_impacto": alavancas_bloq_alto,
                "alavancas_backlog_alto_impacto": alavancas_backlog_alto,
                "indicadores": indicadores_pasta_detalhe,
                "numeros_proprios": numeros_proprios(sigla) if usar_indicadores_com_fonte else [],
                "alavancas": [
                    {
                        "id": a.get("id"),
                        "indicador_operacional": a.get("indicador_operacional"),
                        "origem": a.get("origem"),
                        "status_esteira": a.get("status_esteira"),
                        "nivel_impacto": a.get("nivel_impacto"),
                        "peso_impacto": a.get("peso_impacto"),
                        "score_prioridade": a.get("score_prioridade"),
                        "indicador_estrategico_codigo": a.get("indicador_estrategico_codigo"),
                        "indicador_estrategico_nome": a.get("indicador_estrategico_nome"),
                    }
                    for a in alavancas_pasta
                ],
                "okrs": okrs_pasta,
            }
        )

        # --- Alimenta candidatos para Top 5 Cobranças da Semana ---
        # 1) Alavancas operacionais BLOQUEADO / BACKLOG com impacto ALTO
        for alav in alavancas_pasta:
            status_est = str(alav.get("status_esteira", ""))
            nivel_imp = str(alav.get("nivel_impacto", "")).upper()
            if nivel_imp != "ALTO" or status_est not in {"Bloqueado", "Backlog"}:
                continue

            cod_est = str(alav.get("indicador_estrategico_codigo", "")).strip().upper()
            bench = bench_por_codigo.get(cod_est, {})
            tipo_motivo = (
                "ALAVANCA_BLOQUEADA" if status_est == "Bloqueado" else "ALAVANCA_BACKLOG"
            )
            bonus_bloqueio = 50.0 if status_est == "Bloqueado" else 20.0
            score_base = float(alav.get("score_prioridade") or 0.0)
            prioridade_score = round(score_base + bonus_bloqueio, 2)

            chave = (sigla, cod_est, str(alav.get("indicador_operacional", "")))
            if chave in chaves_cobranca_vistas:
                continue
            chaves_cobranca_vistas.add(chave)

            candidatos_cobranca.append(
                {
                    "pasta_sigla": sigla,
                    "pasta_nome": nome,
                    "pasta_tipo": tipo,
                    "tipo_motivo": tipo_motivo,
                    "motivo_label": (
                        "Alavanca Bloqueada (Alto Impacto)"
                        if status_est == "Bloqueado"
                        else "Alavanca em Backlog (Alto Impacto)"
                    ),
                    "titulo": str(alav.get("indicador_operacional", "")),
                    "indicador_estrategico_codigo": cod_est,
                    "indicador_estrategico_nome": str(
                        alav.get("indicador_estrategico_nome") or bench.get("nome") or cod_est
                    ),
                    "unidade": str(alav.get("indicador_unidade") or bench.get("unidade") or ""),
                    "menor_e_melhor": bool(
                        alav.get("menor_e_melhor", bench.get("menor_e_melhor", False))
                    ),
                    "status_esteira": status_est,
                    "nivel_impacto": nivel_imp,
                    "gap_para_mediana": bench.get("gap_para_mediana"),
                    "gap_para_p80": bench.get("gap_para_p80"),
                    "status_alvo": bench.get("status_alvo", "SEM_DADOS"),
                    "posicao_joinville": alav.get("posicao_joinville", bench.get("posicao")),
                    "n_municipios_calculo": int(
                        alav.get("n_municipios_calculo", bench.get("n_municipios_calculo", 0))
                    ),
                    "total_municipios_faixa": int(
                        alav.get("total_municipios_faixa", bench.get("total_municipios_faixa", 0))
                    ),
                    "ano_competencia": bench.get("ano_competencia"),
                    "prioridade_score": prioridade_score,
                }
            )

        # 2) Indicadores diretamente vinculados à Pasta em governança que estão ABAIXO_DO_ALVO
        for cod in codigos_avaliados:
            bench = bench_por_codigo.get(cod)
            if not bench or bench.get("status_alvo") != "ABAIXO_DO_ALVO":
                continue

            chave = (sigla, cod, "GAP_ABAIXO_DO_ALVO")
            if chave in chaves_cobranca_vistas:
                continue
            chaves_cobranca_vistas.add(chave)

            posicao = bench.get("posicao")
            n_calc = int(bench.get("n_municipios_calculo", 0))
            if posicao is not None and n_calc > 1:
                atraso_pct = ((int(posicao) - 1) / (n_calc - 1)) * 100.0
            else:
                atraso_pct = 50.0
            prioridade_score = round(atraso_pct * 2.5, 2)

            candidatos_cobranca.append(
                {
                    "pasta_sigla": sigla,
                    "pasta_nome": nome,
                    "pasta_tipo": tipo,
                    "tipo_motivo": "GAP_ABAIXO_DO_ALVO",
                    "motivo_label": "Indicador Abaixo do Alvo (P50/P80)",
                    "titulo": str(bench.get("nome") or cod),
                    "indicador_estrategico_codigo": cod,
                    "indicador_estrategico_nome": str(bench.get("nome") or cod),
                    "unidade": str(bench.get("unidade") or ""),
                    "menor_e_melhor": bool(bench.get("menor_e_melhor", False)),
                    "status_esteira": None,
                    "nivel_impacto": None,
                    "gap_para_mediana": bench.get("gap_para_mediana"),
                    "gap_para_p80": bench.get("gap_para_p80"),
                    "status_alvo": "ABAIXO_DO_ALVO",
                    "posicao_joinville": posicao,
                    "n_municipios_calculo": n_calc,
                    "total_municipios_faixa": int(bench.get("total_municipios_faixa", 0)),
                    "ano_competencia": bench.get("ano_competencia"),
                    "prioridade_score": prioridade_score,
                }
            )

    ordem_tipo_motivo = {
        "ALAVANCA_BLOQUEADA": 0,
        "GAP_ABAIXO_DO_ALVO": 1,
        "ALAVANCA_BACKLOG": 2,
    }
    candidatos_cobranca.sort(
        key=lambda c: (
            -float(c["prioridade_score"]),
            ordem_tipo_motivo.get(str(c["tipo_motivo"]), 9),
            str(c["pasta_sigla"]),
            str(c["titulo"]),
        )
    )

    top_5_cobrancas = [
        {"rank": idx + 1, **item}
        for idx, item in enumerate(candidatos_cobranca[:5])
    ]

    semaforo_contagem = {
        status: sum(1 for p in semaforo_pastas if p["semaforo_status"] == status)
        for status in SEMAFORO_STATUS_VALIDOS
    }
    pastas_com_dados = len(semaforo_pastas) - semaforo_contagem["SEM_DADOS"]
    metas_vencidas_total = sum(p["total_metas_vencidas"] for p in semaforo_pastas)
    pastas_com_okr = sum(1 for p in semaforo_pastas if p["total_okrs"] > 0)
    total_alavancas_bloqueadas_alto = sum(
        1
        for a in todos_itens_matriz
        if a.get("nivel_impacto") == "ALTO" and a.get("status_esteira") == "Bloqueado"
    )
    total_alavancas_criticas = sum(
        1
        for a in todos_itens_matriz
        if a.get("nivel_impacto") == "ALTO"
        and a.get("status_esteira") in {"Bloqueado", "Backlog"}
    )

    return {
        "resumo_executivo": {
            "total_pastas": len(semaforo_pastas),
            "pastas_com_dados": pastas_com_dados,
            "pastas_sem_dados": semaforo_contagem["SEM_DADOS"],
            "pastas_com_okr": pastas_com_okr,
            "total_okrs": sum(p["total_okrs"] for p in semaforo_pastas),
            "alavancas_bloqueadas_alto_impacto": total_alavancas_bloqueadas_alto,
            "alavancas_criticas_destravar": total_alavancas_criticas,
            "total_alertas_cobranca": len(candidatos_cobranca) + metas_vencidas_total,
            "metas_vencidas": metas_vencidas_total,
            "semaforo_contagem": semaforo_contagem,
        },
        "top_5_cobrancas": top_5_cobrancas,
        "semaforo_pastas": semaforo_pastas,
    }
