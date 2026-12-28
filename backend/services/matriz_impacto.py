"""Serviço da Matriz de Impacto (Operacional -> Estratégico) e seed idempotente.

Conecta indicadores operacionais das pastas de Joinville (ex.: painéis do Joinville 360 / FEPESE)
aos indicadores estratégicos públicos do CitInsight, calculando o `score_prioridade` com base
no atraso relativo de Joinville no benchmarking multiplicado pelo `peso_impacto` (ALTO=3, MEDIO=2, BAIXO=1).

Regras de integridade:
- Não inventa notas, valores financeiros nem métricas de painéis operacionais FEPESE.
- Todo ranking e gap estratégico vem exclusivamente do motor de benchmark real do CitInsight.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

from .benchmark import ANO_BASE_POPULACAO_PADRAO, INDICADORES_PUBLICOS_META
from .governanca import MUNICIPIO_IBGE_JOINVILLE

if TYPE_CHECKING:
    from sqlalchemy.orm import Session


PESOS_IMPACTO: dict[str, int] = {
    "ALTO": 3,
    "MEDIO": 2,
    "BAIXO": 1,
}

STATUS_ESTEIRA_VALIDOS: tuple[str, ...] = (
    "Publicado",
    "QA",
    "Backlog",
    "Bloqueado",
)

ORDEM_URGENCIA_STATUS: dict[str, int] = {
    "Bloqueado": 0,
    "Backlog": 1,
    "QA": 2,
    "Publicado": 3,
}

ALIASES_INDICADOR_ESTRATEGICO: dict[str, str] = {
    "RECEITA_PER_CAPITA": "RECEITA_ORCAMENTARIA_PER_CAPITA",
    "DESPESA_TI_PCT": "PCT_DESPESA_TI_SUBFUNCAO_126",
}


def normalizar_nivel_impacto(nivel: str) -> str:
    """Normaliza o nível de impacto para ALTO, MEDIO ou BAIXO."""
    limpo = (nivel or "").strip().upper().replace("É", "E")
    if limpo not in PESOS_IMPACTO:
        raise ValueError(
            f"Nível de impacto inválido: '{nivel}'. Valores aceitos: ALTO, MEDIO, BAIXO."
        )
    return limpo


def peso_por_nivel_impacto(nivel: str) -> int:
    """Retorna o peso determinístico (ALTO=3, MEDIO=2, BAIXO=1) para um nível de impacto."""
    return PESOS_IMPACTO[normalizar_nivel_impacto(nivel)]


def resolver_codigo_estrategico(codigo: str) -> str:
    """Resolve códigos canônicos ou aliases curtos para o código oficial do CitInsight."""
    limpo = (codigo or "").strip().upper()
    return ALIASES_INDICADOR_ESTRATEGICO.get(limpo, limpo)


def calcular_score_prioridade(
    posicao: int | None,
    n_municipios_calculo: int,
    peso_impacto: int,
) -> tuple[float | None, float]:
    """Calcula `(atraso_relativo_pct, score_prioridade)` a partir da posição de Joinville no ranking.

    Fórmula transparente:
    - `atraso_relativo_pct = ((posicao - 1) / (n_municipios_calculo - 1)) * 100`
      * 1º lugar na amostra => 0,0% de atraso relativo (líder na faixa)
      * Último lugar na amostra => 100,0% de atraso relativo
    - `score_prioridade = round(atraso_relativo_pct * peso_impacto, 2)` (escala 0 a 300)
      * Quanto pior a posição relativa de Joinville e maior o peso (1 a 3), maior a prioridade.
    - Quando não há posição disponível na amostra, preserva `atraso_relativo_pct=None` e `score=0.0`.
    """
    peso = int(peso_impacto)
    if peso not in (1, 2, 3):
        raise ValueError(f"peso_impacto inválido: {peso_impacto}. Deve ser 1, 2 ou 3.")

    if posicao is None or n_municipios_calculo <= 0 or posicao < 1:
        return None, 0.0

    if n_municipios_calculo == 1:
        return 0.0, 0.0

    pos_clamped = min(max(int(posicao), 1), int(n_municipios_calculo))
    atraso_relativo_pct = round(((pos_clamped - 1) / (n_municipios_calculo - 1)) * 100.0, 1)
    score_prioridade = round(atraso_relativo_pct * peso, 2)
    return atraso_relativo_pct, score_prioridade


# Exemplos ilustrativos de painéis operacionais. Os status não vêm de levantamento da FEPESE ou do
# Joinville 360, então o catálogo não é gravado no startup e é ignorado na leitura (eh_vinculo_exemplo).
CATALOGO_VINCULOS_OPERACIONAIS_SEED: tuple[dict[str, Any], ...] = (
    {
        "indicador_operacional": "Expansão e Ligações Ativas de Rede de Esgoto",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "CAJ",
        "status_esteira": "Bloqueado",
        "indicador_estrategico_codigo": "COLETA_ESGOTO_PCT",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "Cronograma de Obras de Saneamento e Drenagem Urbana",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SEINFRA",
        "status_esteira": "Backlog",
        "indicador_estrategico_codigo": "COLETA_ESGOTO_PCT",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "Cobertura de Equipes ESF e Agendamentos em UBSFs",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SES",
        "status_esteira": "Bloqueado",
        "indicador_estrategico_codigo": "COBERTURA_ATENCAO_BASICA_PCT",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "Demanda Reprimida e Absenteísmo na Atenção Primária",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SES",
        "status_esteira": "QA",
        "indicador_estrategico_codigo": "COBERTURA_ATENCAO_BASICA_PCT",
        "nivel_impacto": "MEDIO",
        "peso_impacto": 2,
    },
    {
        "indicador_operacional": "Licenciamento Ambiental para Ampliação de Rede Sanitária",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SAMA",
        "status_esteira": "Backlog",
        "indicador_estrategico_codigo": "COLETA_ESGOTO_PCT",
        "nivel_impacto": "MEDIO",
        "peso_impacto": 2,
    },
    {
        "indicador_operacional": "Execução da Carteira de TI e Transformação Digital",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SITEC",
        "status_esteira": "Publicado",
        "indicador_estrategico_codigo": "PCT_DESPESA_TI_SUBFUNCAO_126",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "SLA de Viabilidade e Abertura de Empresas (Alvará Fácil)",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SDE",
        "status_esteira": "QA",
        "indicador_estrategico_codigo": "REDESIM_TEMPO_ABERTURA_HORAS",
        "nivel_impacto": "MEDIO",
        "peso_impacto": 2,
    },
    {
        "indicador_operacional": "Arrecadação Própria e Eficiência de Cobrança (ISS e IPTU)",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SEFAZ",
        "status_esteira": "Publicado",
        "indicador_estrategico_codigo": "RECEITA_ORCAMENTARIA_PER_CAPITA",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "Frequência Escolar e Avaliação Diagnóstica — Anos Finais",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SED",
        "status_esteira": "Backlog",
        "indicador_estrategico_codigo": "IDEB_ANOS_FINAIS",
        "nivel_impacto": "ALTO",
        "peso_impacto": 3,
    },
    {
        "indicador_operacional": "Acompanhamento de Alfabetização e Fluxo — Anos Iniciais",
        "origem": "FEPESE / Joinville 360",
        "pasta_sigla": "SED",
        "status_esteira": "Publicado",
        "indicador_estrategico_codigo": "IDEB_ANOS_INICIAIS",
        "nivel_impacto": "BAIXO",
        "peso_impacto": 1,
    },
)


def eh_vinculo_exemplo(vinculo: Any) -> bool:
    """Reconhece as linhas de exemplo que versões antigas gravaram no banco."""
    chave = (
        vinculo.indicador_operacional,
        vinculo.pasta_sigla,
        vinculo.indicador_estrategico_codigo,
        vinculo.status_esteira,
    )
    return any(
        chave
        == (
            item["indicador_operacional"],
            item["pasta_sigla"],
            resolver_codigo_estrategico(item["indicador_estrategico_codigo"]),
            item["status_esteira"],
        )
        for item in CATALOGO_VINCULOS_OPERACIONAIS_SEED
    )


def seed_vinculos_operacionais(db: Session) -> dict[str, int]:
    """Popula o catálogo inicial de vínculos operacional -> estratégico via ORM de forma idempotente."""
    from ..models import VinculoOperacionalEstrategico

    existentes = {
        (row.indicador_operacional, row.pasta_sigla, row.indicador_estrategico_codigo)
        for row in db.query(
            VinculoOperacionalEstrategico.indicador_operacional,
            VinculoOperacionalEstrategico.pasta_sigla,
            VinculoOperacionalEstrategico.indicador_estrategico_codigo,
        ).all()
    }

    inseridos = 0
    agora = datetime.now(timezone.utc)
    for item in CATALOGO_VINCULOS_OPERACIONAIS_SEED:
        nivel = normalizar_nivel_impacto(str(item["nivel_impacto"]))
        peso = peso_por_nivel_impacto(nivel)
        chave = (
            str(item["indicador_operacional"]).strip(),
            str(item["pasta_sigla"]).strip().upper(),
            resolver_codigo_estrategico(str(item["indicador_estrategico_codigo"])),
        )
        if chave in existentes:
            continue

        db.add(
            VinculoOperacionalEstrategico(
                indicador_operacional=chave[0],
                origem=str(item.get("origem", "FEPESE / Joinville 360")).strip(),
                pasta_sigla=chave[1],
                status_esteira=str(item["status_esteira"]).strip(),
                indicador_estrategico_codigo=chave[2],
                nivel_impacto=nivel,
                peso_impacto=peso,
                created_at=agora,
                updated_at=agora,
            )
        )
        existentes.add(chave)
        inseridos += 1

    if inseridos > 0:
        db.commit()

    total = db.query(VinculoOperacionalEstrategico).count()
    return {
        "total": total,
        "inseridos": inseridos,
        "existentes": total - inseridos,
    }


def seed_vinculos_operacionais_sqlite(conn: sqlite3.Connection) -> dict[str, int]:
    """Executa o mesmo seed idempotente diretamente em uma conexão SQLite (útil para testes stdlib)."""
    cur = conn.cursor()
    cur.execute(
        """
        SELECT indicador_operacional, pasta_sigla, indicador_estrategico_codigo
        FROM vinculo_operacional_estrategico
        """
    )
    existentes = {(row[0], row[1], row[2]) for row in cur.fetchall()}

    inseridos = 0
    agora = datetime.now(timezone.utc).isoformat()
    for item in CATALOGO_VINCULOS_OPERACIONAIS_SEED:
        nivel = normalizar_nivel_impacto(str(item["nivel_impacto"]))
        peso = peso_por_nivel_impacto(nivel)
        chave = (
            str(item["indicador_operacional"]).strip(),
            str(item["pasta_sigla"]).strip().upper(),
            resolver_codigo_estrategico(str(item["indicador_estrategico_codigo"])),
        )
        if chave in existentes:
            continue

        cur.execute(
            """
            INSERT INTO vinculo_operacional_estrategico (
                indicador_operacional,
                origem,
                pasta_sigla,
                status_esteira,
                indicador_estrategico_codigo,
                nivel_impacto,
                peso_impacto,
                created_at,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                chave[0],
                str(item.get("origem", "FEPESE / Joinville 360")).strip(),
                chave[1],
                str(item["status_esteira"]).strip(),
                chave[2],
                nivel,
                peso,
                agora,
                agora,
            ),
        )
        existentes.add(chave)
        inseridos += 1

    if inseridos > 0:
        conn.commit()

    cur.execute("SELECT COUNT(*) FROM vinculo_operacional_estrategico")
    total = int(cur.fetchone()[0])
    return {
        "total": total,
        "inseridos": inseridos,
        "existentes": total - inseridos,
    }


def _calcular_gap_para_media(
    valor_base: float | None,
    media: float | None,
    menor_e_melhor: bool,
) -> float | None:
    """Calcula a diferença entre Joinville e a média da faixa (positivo = melhor que a média)."""
    if valor_base is None or media is None:
        return None
    diff = (media - valor_base) if menor_e_melhor else (valor_base - media)
    return round(float(diff), 2)


def montar_matriz_impacto(
    vinculos: list[dict[str, Any]],
    benchmark_faixa: dict[str, Any],
    *,
    secretarias: list[dict[str, Any]] | None = None,
    pasta_sigla: str | None = None,
    nivel_impacto: str | None = None,
    status_esteira: str | None = None,
) -> dict[str, Any]:
    """Cruza os vínculos operacionais com a posição atual de Joinville no benchmark e ordena por prioridade."""
    indicadores_bench: dict[str, dict[str, Any]] = {
        str(ind["indicador_codigo"]).strip().upper(): ind
        for ind in benchmark_faixa.get("indicadores", [])
    }

    nomes_pastas: dict[str, str] = {
        str(s["sigla"]).strip().upper(): str(s["nome"]).strip()
        for s in (secretarias or [])
    }

    filtro_pasta = pasta_sigla.strip().upper() if pasta_sigla and pasta_sigla.strip() else None
    filtro_nivel = (
        normalizar_nivel_impacto(nivel_impacto)
        if nivel_impacto and nivel_impacto.strip()
        else None
    )
    filtro_status = (
        status_esteira.strip().lower()
        if status_esteira and status_esteira.strip()
        else None
    )

    pastas_disponiveis = sorted(
        {str(v.get("pasta_sigla", "")).strip().upper() for v in vinculos if v.get("pasta_sigla")}
    )

    itens: list[dict[str, Any]] = []
    for row in vinculos:
        sigla = str(row["pasta_sigla"]).strip().upper()
        status = str(row["status_esteira"]).strip()
        nivel = normalizar_nivel_impacto(str(row["nivel_impacto"]))
        peso = int(row.get("peso_impacto") or peso_por_nivel_impacto(nivel))
        codigo_raw = str(row["indicador_estrategico_codigo"]).strip().upper()
        codigo_canonico = resolver_codigo_estrategico(codigo_raw)

        if filtro_pasta and sigla != filtro_pasta:
            continue
        if filtro_nivel and nivel != filtro_nivel:
            continue
        if filtro_status and status.lower() != filtro_status:
            continue

        bench = indicadores_bench.get(codigo_canonico)
        meta = INDICADORES_PUBLICOS_META.get(codigo_canonico, {})

        posicao = bench.get("posicao") if bench else None
        n_calc = int(bench.get("n_municipios_calculo", 0)) if bench else 0
        total_faixa = int(bench.get("total_municipios_faixa", 0)) if bench else int(
            benchmark_faixa.get("total_municipios_faixa", 0)
        )
        percentil = bench.get("percentil") if bench else None
        valor_base = bench.get("valor_base") if bench else None
        media = bench.get("media") if bench else None
        menor_e_melhor = bool(
            bench.get("menor_e_melhor")
            if bench is not None
            else meta.get("menor_e_melhor", False)
        )

        atraso_relativo_pct, score_prioridade = calcular_score_prioridade(
            posicao=posicao,
            n_municipios_calculo=n_calc,
            peso_impacto=peso,
        )
        gap_para_media = _calcular_gap_para_media(valor_base, media, menor_e_melhor)
        destaque_destravamento = nivel == "ALTO" and status in {"Bloqueado", "Backlog"}

        itens.append(
            {
                "id": int(row["id"]),
                "indicador_operacional": str(row["indicador_operacional"]).strip(),
                "origem": str(row.get("origem", "FEPESE / Joinville 360")).strip(),
                "pasta_sigla": sigla,
                "pasta_nome": nomes_pastas.get(sigla, sigla),
                "status_esteira": status,
                "indicador_estrategico_codigo": codigo_canonico,
                "indicador_estrategico_nome": str(
                    (bench or {}).get("nome") or meta.get("nome") or codigo_canonico
                ),
                "indicador_unidade": str(
                    (bench or {}).get("unidade") or meta.get("unidade") or ""
                ),
                "menor_e_melhor": menor_e_melhor,
                "nivel_impacto": nivel,
                "peso_impacto": peso,
                "destaque_destravamento": destaque_destravamento,
                "posicao_joinville": posicao,
                "n_municipios_calculo": n_calc,
                "total_municipios_faixa": total_faixa,
                "percentil_joinville": percentil,
                "valor_joinville": valor_base,
                "media_faixa": media,
                "gap_para_media": gap_para_media,
                "atraso_relativo_pct": atraso_relativo_pct,
                "score_prioridade": score_prioridade,
                "confianca_amostral": bench.get("confianca_amostral") if bench else None,
            }
        )

    itens.sort(
        key=lambda item: (
            -float(item["score_prioridade"]),
            -int(item["peso_impacto"]),
            ORDEM_URGENCIA_STATUS.get(item["status_esteira"], 99),
            item["indicador_operacional"],
        )
    )

    municipio_base = benchmark_faixa.get("municipio_base") or {}
    faixa = benchmark_faixa.get("faixa") or {"pop_min": 500000, "pop_max": 1000000}

    return {
        "municipio_ibge": str(municipio_base.get("codigo_ibge") or MUNICIPIO_IBGE_JOINVILLE),
        "municipio_nome": str(municipio_base.get("nome") or "Joinville"),
        "uf": str(municipio_base.get("uf") or "SC"),
        "ano_base_ibge": int(benchmark_faixa.get("ano_base_ibge") or ANO_BASE_POPULACAO_PADRAO),
        "faixa_populacional": {
            "pop_min": int(faixa.get("pop_min", 500000)),
            "pop_max": int(faixa.get("pop_max", 1000000)),
            "total_municipios_faixa": int(benchmark_faixa.get("total_municipios_faixa", 0)),
        },
        "formula_score": "atraso_relativo_pct * peso_impacto (ALTO=3, MEDIO=2, BAIXO=1; escala 0–300)",
        "totais": {
            "total_vinculos": len(itens),
            "criticos_destravar": sum(1 for i in itens if i["destaque_destravamento"]),
            "bloqueados": sum(1 for i in itens if i["status_esteira"] == "Bloqueado"),
            "backlog": sum(1 for i in itens if i["status_esteira"] == "Backlog"),
            "qa": sum(1 for i in itens if i["status_esteira"] == "QA"),
            "publicados": sum(1 for i in itens if i["status_esteira"] == "Publicado"),
            "impacto_alto": sum(1 for i in itens if i["nivel_impacto"] == "ALTO"),
            "impacto_medio": sum(1 for i in itens if i["nivel_impacto"] == "MEDIO"),
            "impacto_baixo": sum(1 for i in itens if i["nivel_impacto"] == "BAIXO"),
            "maior_score_prioridade": itens[0]["score_prioridade"] if itens else 0.0,
        },
        "filtros_disponiveis": {
            "pastas": pastas_disponiveis,
            "niveis_impacto": ["ALTO", "MEDIO", "BAIXO"],
            "status_esteira": list(STATUS_ESTEIRA_VALIDOS),
        },
        "itens": itens,
    }
