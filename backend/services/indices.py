"""Catálogo dos 7 índices oficiais do CitInsight, seed idempotente e análise de sobreposição.

Escopo (PR F):
- 7 índices oficiais: IPS, ISO37120, ISO37122 (Globais) e IGMA, CSC, REMF, IEGM (Nacionais/Estaduais).
- 15 indicadores-chave canônicos (7 na Torre 1 e 8 na Torre 2) com seus vínculos e pesos por índice.
- Zero scores ou notas fictícias de baseline para Joinville: armazena apenas estrutura e sobreposição.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

ESCOPOS_VALIDOS: tuple[str, ...] = ("GLOBAL", "NACIONAL", "ESTADUAL")
TORRES_VALIDAS: tuple[str, ...] = ("TORRE_1", "TORRE_2")

ORDEM_ESCOPO: dict[str, int] = {
    "GLOBAL": 0,
    "NACIONAL": 1,
    "ESTADUAL": 2,
}

ORDEM_INDICES_OFICIAIS: tuple[str, ...] = (
    "IPS",
    "ISO37120",
    "ISO37122",
    "IGMA",
    "CSC",
    "REMF",
    "IEGM",
)

CATALOGO_INDICES_OFICIAIS: tuple[dict[str, Any], ...] = (
    {
        "codigo": "IPS",
        "nome": "IPS / SPI Global",
        "nome_completo": "Índice de Progresso Social (Social Progress Index)",
        "escopo": "GLOBAL",
        "descricao": (
            "Avalia desempenho social e ambiental (Necessidades Humanas Básicas, "
            "Fundamentos do Bem-Estar e Oportunidades) de forma independente do PIB."
        ),
    },
    {
        "codigo": "ISO37120",
        "nome": "ISO 37120 (WCCD)",
        "nome_completo": "ABNT NBR ISO 37120 — Serviços Urbanos e Qualidade de Vida",
        "escopo": "GLOBAL",
        "descricao": (
            "Norma internacional auditada pelo WCCD para mensuração padronizada "
            "de serviços urbanos essenciais e qualidade de vida municipal."
        ),
    },
    {
        "codigo": "ISO37122",
        "nome": "ISO 37122 (WCCD)",
        "nome_completo": "ABNT NBR ISO 37122 — Indicadores para Cidades Inteligentes",
        "escopo": "GLOBAL",
        "descricao": (
            "Norma internacional auditada pelo WCCD voltada a governança digital, "
            "conectividade, dados abertos, saúde digital e infraestrutura inteligente."
        ),
    },
    {
        "codigo": "IGMA",
        "nome": "IGMA (Aquila / Band)",
        "nome_completo": "Índice de Gestão Municipal Aquila (Prêmio Band Cidades Excelentes)",
        "escopo": "NACIONAL",
        "descricao": (
            "Avalia eficiência da gestão pública municipal no Brasil em 6 pilares "
            "(Governança, Educação, Saúde, Infraestrutura e Sustentabilidade, Segurança e Desenvolvimento)."
        ),
    },
    {
        "codigo": "CSC",
        "nome": "Connected Smart Cities",
        "nome_completo": "Ranking Connected Smart Cities (Urban Systems)",
        "escopo": "NACIONAL",
        "descricao": (
            "Mapeia o potencial de desenvolvimento inteligente dos municípios brasileiros "
            "em 11 eixos temáticos (Tecnologia, Governança, Saneamento, Educação, Saúde e Economia)."
        ),
    },
    {
        "codigo": "REMF",
        "nome": "REM-F (Folha)",
        "nome_completo": "Ranking de Eficiência dos Municípios — Folha de S.Paulo",
        "escopo": "NACIONAL",
        "descricao": (
            "Mede a capacidade de entrega em saúde, educação e saneamento frente à "
            "receita per capita disponível nos municípios brasileiros."
        ),
    },
    {
        "codigo": "IEGM",
        "nome": "IEGM (TCE-SC)",
        "nome_completo": "Índice de Efetividade da Gestão Municipal — Tribunal de Contas de SC",
        "escopo": "ESTADUAL",
        "descricao": (
            "Avaliação oficial do TCE-SC sobre a efetividade das políticas públicas "
            "municipais em 7 dimensões, incluindo Governança de TI, Educação, Saúde e Meio Ambiente."
        ),
    },
)

# 15 indicadores-chave canônicos (7 Torre 1 + 8 Torre 2) e os índices oficiais em que aparecem.
# Contém exclusivamente metadados estruturais e pesos metodológicos (zero scores fictícios).
CATALOGO_INDICADORES_CANONICOS: tuple[dict[str, Any], ...] = (
    # --- TORRE 1: Serviços Urbanos e Eficiência Fiscal (7) ---
    {
        "indicador_codigo": "agua_tratada",
        "indicador_nome": "Abastecimento de Água Tratada",
        "torre": "TORRE_1",
        "eixo": "Saneamento",
        "fonte_oficial": "SNIS / SINISA",
        "indices_pesos": {
            "IPS": 1.0,
            "ISO37120": 1.0,
            "IGMA": 1.0,
            "CSC": 1.0,
            "REMF": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "esgoto_tratado",
        "indicador_nome": "Coleta e Tratamento de Esgoto Sanitário",
        "torre": "TORRE_1",
        "eixo": "Saneamento",
        "fonte_oficial": "SNIS / SINISA",
        "indices_pesos": {
            "IPS": 1.0,
            "ISO37120": 1.0,
            "IGMA": 1.0,
            "CSC": 1.0,
            "REMF": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "coleta_seletiva",
        "indicador_nome": "Coleta Seletiva e Destinação de Resíduos",
        "torre": "TORRE_1",
        "eixo": "Meio Ambiente",
        "fonte_oficial": "SNIS / SINISA — Resíduos Sólidos",
        "indices_pesos": {
            "IPS": 0.8,
            "ISO37120": 1.0,
            "IGMA": 0.8,
            "CSC": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "ideb_iniciais",
        "indicador_nome": "IDEB — Anos Iniciais (Rede Municipal)",
        "torre": "TORRE_1",
        "eixo": "Educação",
        "fonte_oficial": "Inep / MEC",
        "indices_pesos": {
            "IPS": 1.0,
            "IGMA": 1.0,
            "CSC": 1.0,
            "REMF": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "cobertura_creche",
        "indicador_nome": "Cobertura de Creche (0 a 3 anos)",
        "torre": "TORRE_1",
        "eixo": "Educação",
        "fonte_oficial": "Inep (Censo Escolar) + IBGE",
        "indices_pesos": {
            "IPS": 0.8,
            "ISO37120": 0.8,
            "IGMA": 1.0,
            "REMF": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "mortalidade_infantil",
        "indicador_nome": "Taxa de Mortalidade Infantil",
        "torre": "TORRE_1",
        "eixo": "Saúde",
        "fonte_oficial": "DataSUS (SIM / SINASC)",
        "indices_pesos": {
            "IPS": 1.0,
            "ISO37120": 1.0,
            "IGMA": 1.0,
            "CSC": 1.0,
        },
    },
    {
        "indicador_codigo": "investimento_pc",
        "indicador_nome": "Investimento Público per Capita",
        "torre": "TORRE_1",
        "eixo": "Gestão Fiscal",
        "fonte_oficial": "Siconfi (DCA Anexo I-D) + IBGE",
        "indices_pesos": {
            "ISO37120": 0.8,
            "IGMA": 1.0,
            "CSC": 0.8,
            "IEGM": 1.0,
        },
    },
    # --- TORRE 2: Tecnologia, Conectividade e Cidade Inteligente (8) ---
    {
        "indicador_codigo": "servicos_online",
        "indicador_nome": "Serviços Públicos Municipais Online",
        "torre": "TORRE_2",
        "eixo": "Governança Digital",
        "fonte_oficial": "PMJ / SITEC (Portal de Serviços Digitais)",
        "indices_pesos": {
            "ISO37122": 1.0,
            "IGMA": 0.8,
            "CSC": 1.0,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "protocolos_digitais",
        "indicador_nome": "Protocolos e Processos Administrativos Digitais",
        "torre": "TORRE_2",
        "eixo": "Governança Digital",
        "fonte_oficial": "PMJ / SITEC (Processo Eletrônico)",
        "indices_pesos": {
            "ISO37122": 1.0,
            "CSC": 0.8,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "datasets_abertos",
        "indicador_nome": "Conjuntos de Dados Abertos Publicados",
        "torre": "TORRE_2",
        "eixo": "Transparência e Dados Abertos",
        "fonte_oficial": "Portal de Dados Abertos / TCE-SC",
        "indices_pesos": {
            "ISO37122": 1.0,
            "CSC": 1.0,
            "IEGM": 0.8,
        },
    },
    {
        "indicador_codigo": "led_telegestao",
        "indicador_nome": "Iluminação Pública LED com Telegestão",
        "torre": "TORRE_2",
        "eixo": "Energia e Infraestrutura Inteligente",
        "fonte_oficial": "PMJ / SEINFRA (Parque de Iluminação)",
        "indices_pesos": {
            "ISO37122": 1.0,
            "CSC": 1.0,
        },
    },
    {
        "indicador_codigo": "banda_larga_5g",
        "indicador_nome": "Conectividade Banda Larga e Cobertura 5G",
        "torre": "TORRE_2",
        "eixo": "Conectividade",
        "fonte_oficial": "Anatel (SCM / SMP / 5G)",
        "indices_pesos": {
            "IPS": 0.8,
            "ISO37122": 1.0,
            "CSC": 1.0,
        },
    },
    {
        "indicador_codigo": "prontuario_eletronico",
        "indicador_nome": "Prontuário Eletrônico Integrado na Rede de Saúde",
        "torre": "TORRE_2",
        "eixo": "Saúde Digital",
        "fonte_oficial": "DataSUS (e-SUS APS) / SES",
        "indices_pesos": {
            "ISO37122": 1.0,
            "CSC": 0.8,
            "IEGM": 1.0,
        },
    },
    {
        "indicador_codigo": "cameras_lpr",
        "indicador_nome": "Câmeras Inteligentes e Leitura de Placas (LPR)",
        "torre": "TORRE_2",
        "eixo": "Segurança Inteligente",
        "fonte_oficial": "PMJ / SEPROT (Central de Monitoramento)",
        "indices_pesos": {
            "ISO37122": 0.8,
            "CSC": 1.0,
        },
    },
    {
        "indicador_codigo": "tempo_empresas",
        "indicador_nome": "Tempo Médio de Abertura de Empresas",
        "torre": "TORRE_2",
        "eixo": "Ambiente de Negócios",
        "fonte_oficial": "RedeSIM / Mapa de Empresas (MDIC)",
        "indices_pesos": {
            "IGMA": 1.0,
            "CSC": 1.0,
        },
    },
)


def expandir_vinculos_seed() -> list[dict[str, Any]]:
    """Expande o catálogo canônico na lista plana de vínculos `(indice_codigo, indicador_codigo, ...)`."""
    vinculos: list[dict[str, Any]] = []
    for ind in CATALOGO_INDICADORES_CANONICOS:
        for indice_codigo, peso in ind["indices_pesos"].items():
            vinculos.append(
                {
                    "indice_codigo": str(indice_codigo).strip().upper(),
                    "indicador_codigo": str(ind["indicador_codigo"]).strip(),
                    "indicador_nome": str(ind["indicador_nome"]).strip(),
                    "torre": str(ind["torre"]).strip().upper(),
                    "eixo": str(ind["eixo"]).strip(),
                    "fonte_oficial": str(ind["fonte_oficial"]).strip(),
                    "peso": float(peso) if peso is not None else None,
                }
            )
    return vinculos


def seed_indices(db: Session) -> dict[str, int]:
    """Popula de forma idempotente os 7 índices oficiais e os vínculos dos 15 indicadores via ORM."""
    from ..models import Indice, IndiceIndicador

    indices_inseridos = 0
    indices_existentes = 0
    id_por_codigo: dict[str, int] = {}

    for item in CATALOGO_INDICES_OFICIAIS:
        cod = item["codigo"]
        existente = db.query(Indice).filter(Indice.codigo == cod).first()
        if existente is not None:
            indices_existentes += 1
            id_por_codigo[cod] = existente.id
        else:
            novo = Indice(
                codigo=cod,
                nome=item["nome"],
                nome_completo=item["nome_completo"],
                escopo=item["escopo"],
                descricao=item.get("descricao"),
            )
            db.add(novo)
            db.flush()
            indices_inseridos += 1
            id_por_codigo[cod] = novo.id

    vinculos_inseridos = 0
    vinculos_existentes = 0
    for vinc in expandir_vinculos_seed():
        indice_id = id_por_codigo[vinc["indice_codigo"]]
        existente_vinc = (
            db.query(IndiceIndicador)
            .filter(
                IndiceIndicador.indice_id == indice_id,
                IndiceIndicador.indicador_codigo == vinc["indicador_codigo"],
            )
            .first()
        )
        if existente_vinc is not None:
            vinculos_existentes += 1
        else:
            db.add(
                IndiceIndicador(
                    indice_id=indice_id,
                    indicador_codigo=vinc["indicador_codigo"],
                    indicador_nome=vinc["indicador_nome"],
                    torre=vinc["torre"],
                    eixo=vinc["eixo"],
                    fonte_oficial=vinc["fonte_oficial"],
                    peso=vinc["peso"],
                )
            )
            vinculos_inseridos += 1

    db.commit()
    return {
        "indices_inseridos": indices_inseridos,
        "indices_existentes": indices_existentes,
        "total_indices": indices_inseridos + indices_existentes,
        "vinculos_inseridos": vinculos_inseridos,
        "vinculos_existentes": vinculos_existentes,
        "total_vinculos": vinculos_inseridos + vinculos_existentes,
    }


def seed_indices_sqlite(conn: sqlite3.Connection) -> dict[str, int]:
    """Seed idempotente equivalente em SQLite puro (para testes unitários sem dependência ORM)."""
    agora = datetime.now(timezone.utc).isoformat()
    cur = conn.cursor()

    indices_inseridos = 0
    indices_existentes = 0
    id_por_codigo: dict[str, int] = {}

    for item in CATALOGO_INDICES_OFICIAIS:
        cod = item["codigo"]
        cur.execute("SELECT id FROM indices WHERE codigo = ?", (cod,))
        row = cur.fetchone()
        if row is not None:
            indices_existentes += 1
            id_por_codigo[cod] = int(row[0])
        else:
            cur.execute(
                """
                INSERT INTO indices (codigo, nome, nome_completo, escopo, descricao, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    cod,
                    item["nome"],
                    item["nome_completo"],
                    item["escopo"],
                    item.get("descricao"),
                    agora,
                ),
            )
            indices_inseridos += 1
            id_por_codigo[cod] = int(cur.lastrowid)

    vinculos_inseridos = 0
    vinculos_existentes = 0
    for vinc in expandir_vinculos_seed():
        indice_id = id_por_codigo[vinc["indice_codigo"]]
        cur.execute(
            """
            SELECT id FROM indice_indicador
            WHERE indice_id = ? AND indicador_codigo = ?
            """,
            (indice_id, vinc["indicador_codigo"]),
        )
        if cur.fetchone() is not None:
            vinculos_existentes += 1
        else:
            cur.execute(
                """
                INSERT INTO indice_indicador (
                    indice_id, indicador_codigo, indicador_nome,
                    torre, eixo, fonte_oficial, peso, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    indice_id,
                    vinc["indicador_codigo"],
                    vinc["indicador_nome"],
                    vinc["torre"],
                    vinc["eixo"],
                    vinc["fonte_oficial"],
                    vinc["peso"],
                    agora,
                ),
            )
            vinculos_inseridos += 1

    conn.commit()
    return {
        "indices_inseridos": indices_inseridos,
        "indices_existentes": indices_existentes,
        "total_indices": indices_inseridos + indices_existentes,
        "vinculos_inseridos": vinculos_inseridos,
        "vinculos_existentes": vinculos_existentes,
        "total_vinculos": vinculos_inseridos + vinculos_existentes,
    }


def _rank_indice_codigo(codigo: str) -> tuple[int, str]:
    cod = codigo.strip().upper()
    try:
        return (ORDEM_INDICES_OFICIAIS.index(cod), cod)
    except ValueError:
        return (99, cod)


def mapear_indices_por_indicador(
    indices: list[dict[str, Any]],
    vinculos: list[dict[str, Any]],
) -> dict[str, list[str]]:
    """Retorna `{indicador_codigo: [codigos_indices_ordenados]}` a partir das tabelas de índices."""
    codigo_por_id = {
        int(i["id"]): str(i["codigo"]).strip().upper()
        for i in indices
    }
    mapa_sets: dict[str, set[str]] = {}
    for v in vinculos:
        cod_indice = codigo_por_id.get(int(v["indice_id"]))
        if not cod_indice:
            continue
        cod_ind = str(v["indicador_codigo"]).strip()
        if not cod_ind:
            continue
        mapa_sets.setdefault(cod_ind, set()).add(cod_indice)

    return {
        cod_ind: sorted(cods, key=_rank_indice_codigo)
        for cod_ind, cods in mapa_sets.items()
    }


def _normalizar_lista_siglas(bruto: Any) -> list[str]:
    if not isinstance(bruto, list):
        return []
    saida: list[str] = []
    vistos: set[str] = set()
    for item in bruto:
        sigla = str(item).strip().upper()
        if sigla and sigla not in vistos:
            vistos.add(sigla)
            saida.append(sigla)
    return saida


def montar_resumo_indices_sobreposicao(
    indices: list[dict[str, Any]],
    vinculos: list[dict[str, Any]],
    *,
    indice_codigo: str | None = None,
    torre: str | None = None,
    pasta_sigla: str | None = None,
    governancas: list[dict[str, Any]] | None = None,
    secretarias: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Consolida os 7 índices, calcula sobreposição e anexa atribuição de Pastas (somente leitura)."""
    indice_por_id: dict[int, dict[str, Any]] = {int(i["id"]): i for i in indices}

    # Indexa governança (Pasta principal + corresponsáveis) por indicador_codigo
    pasta_por_id: dict[int, dict[str, str]] = {
        int(s["id"]): {
            "sigla": str(s["sigla"]).strip().upper(),
            "nome": str(s.get("nome", "")).strip(),
        }
        for s in (secretarias or [])
    }
    gov_por_indicador: dict[str, dict[str, Any]] = {}
    for gov in sorted(
        governancas or [],
        key=lambda g: str(g.get("safra_referencia", "")),
    ):
        cod_gov = str(gov.get("indicador_codigo", "")).strip()
        if not cod_gov:
            continue
        resp_info = pasta_por_id.get(int(gov["secretaria_responsavel_id"]), {})
        principal_sigla = resp_info.get("sigla") or None
        principal_nome = resp_info.get("nome") or None
        corresponsaveis = _normalizar_lista_siglas(gov.get("secretarias_corresponsaveis"))
        gov_por_indicador[cod_gov] = {
            "pasta_principal_sigla": principal_sigla,
            "pasta_principal_nome": principal_nome,
            "pastas_corresponsaveis": corresponsaveis,
        }

    # Contagens por índice (sobre todos os vínculos persistidos)
    contagem_por_indice: dict[int, dict[str, int]] = {
        int(i["id"]): {"total": 0, "TORRE_1": 0, "TORRE_2": 0}
        for i in indices
    }
    for v in vinculos:
        ind_id = int(v["indice_id"])
        if ind_id not in contagem_por_indice:
            continue
        contagem_por_indice[ind_id]["total"] += 1
        torre_v = str(v.get("torre", "")).strip().upper()
        if torre_v in ("TORRE_1", "TORRE_2"):
            contagem_por_indice[ind_id][torre_v] += 1

    indices_ordenados = sorted(
        indices,
        key=lambda i: (
            ORDEM_ESCOPO.get(str(i.get("escopo", "")).upper(), 9),
            _rank_indice_codigo(str(i.get("codigo", ""))),
        ),
    )

    indices_payload = [
        {
            "id": int(i["id"]),
            "codigo": str(i["codigo"]).strip().upper(),
            "nome": str(i["nome"]),
            "nome_completo": str(i["nome_completo"]),
            "escopo": str(i["escopo"]).strip().upper(),
            "descricao": i.get("descricao"),
            "total_indicadores": contagem_por_indice[int(i["id"])]["total"],
            "total_torre_1": contagem_por_indice[int(i["id"])]["TORRE_1"],
            "total_torre_2": contagem_por_indice[int(i["id"])]["TORRE_2"],
        }
        for i in indices_ordenados
    ]

    # Agrupa todos os vínculos por indicador canônico para preservar a visão real de sobreposição
    agrupado: dict[str, dict[str, Any]] = {}
    for v in vinculos:
        idx_meta = indice_por_id.get(int(v["indice_id"]))
        if idx_meta is None:
            continue
        cod_ind = str(v["indicador_codigo"]).strip()
        cod_indice = str(idx_meta["codigo"]).strip().upper()
        torre_ind = str(v["torre"]).strip().upper()

        if cod_ind not in agrupado:
            agrupado[cod_ind] = {
                "indicador_codigo": cod_ind,
                "indicador_nome": str(v["indicador_nome"]),
                "torre": torre_ind,
                "eixo": str(v["eixo"]),
                "fonte_oficial": str(v["fonte_oficial"]),
                "vinculos_por_indice": {},
            }

        agrupado[cod_ind]["vinculos_por_indice"][cod_indice] = {
            "indice_codigo": cod_indice,
            "indice_nome": str(idx_meta["nome"]),
            "escopo": str(idx_meta["escopo"]).strip().upper(),
            "peso": float(v["peso"]) if v.get("peso") is not None else None,
        }

    # Monta lista completa de indicadores canônicos com sobreposição e atribuição de Pastas
    todos_indicadores: list[dict[str, Any]] = []
    pastas_set: set[str] = set()
    for item in agrupado.values():
        codigos_indices = sorted(
            item["vinculos_por_indice"].keys(),
            key=_rank_indice_codigo,
        )
        vinculos_detalhados = [item["vinculos_por_indice"][c] for c in codigos_indices]
        qtd = len(codigos_indices)
        gov_meta = gov_por_indicador.get(item["indicador_codigo"], {})
        principal_sigla = gov_meta.get("pasta_principal_sigla")
        principal_nome = gov_meta.get("pasta_principal_nome")
        corresponsaveis = list(gov_meta.get("pastas_corresponsaveis", []))

        if principal_sigla:
            pastas_set.add(principal_sigla)
        for corr in corresponsaveis:
            pastas_set.add(corr)

        todos_indicadores.append(
            {
                "indicador_codigo": item["indicador_codigo"],
                "indicador_nome": item["indicador_nome"],
                "torre": item["torre"],
                "eixo": item["eixo"],
                "fonte_oficial": item["fonte_oficial"],
                "indices": codigos_indices,
                "vinculos": vinculos_detalhados,
                "qtd_indices": qtd,
                "sobreposto": qtd >= 2,
                "pasta_principal_sigla": principal_sigla,
                "pasta_principal_nome": principal_nome,
                "pastas_corresponsaveis": corresponsaveis,
            }
        )

    todos_indicadores.sort(
        key=lambda x: (-int(x["qtd_indices"]), str(x["torre"]), str(x["indicador_nome"]).lower())
    )

    # Aplica filtros opcionais (preservando os vínculos reais de sobreposição em cada indicador)
    filtro_indice = indice_codigo.strip().upper() if indice_codigo else None
    filtro_torre = torre.strip().upper() if torre else None
    filtro_pasta = pasta_sigla.strip().upper() if pasta_sigla else None

    indicadores_filtrados = todos_indicadores
    if filtro_indice:
        indicadores_filtrados = [
            ind for ind in indicadores_filtrados if filtro_indice in ind["indices"]
        ]
    if filtro_torre:
        indicadores_filtrados = [
            ind for ind in indicadores_filtrados if ind["torre"] == filtro_torre
        ]
    if filtro_pasta:
        indicadores_filtrados = [
            ind
            for ind in indicadores_filtrados
            if ind["pasta_principal_sigla"] == filtro_pasta
            or filtro_pasta in ind["pastas_corresponsaveis"]
        ]

    # Métricas globais de sobreposição (respeitam os filtros aplicados quando houver)
    if filtro_indice:
        total_vinculos_brutos = len(indicadores_filtrados)
    else:
        total_vinculos_brutos = sum(int(ind["qtd_indices"]) for ind in indicadores_filtrados)

    total_indicadores_unicos = len(indicadores_filtrados)
    total_sobrepostos = sum(1 for ind in indicadores_filtrados if ind["sobreposto"])
    reducao_coleta_pct = (
        round((1.0 - (total_indicadores_unicos / total_vinculos_brutos)) * 100.0, 1)
        if total_vinculos_brutos > 0
        else 0.0
    )

    resumo_por_torre: dict[str, dict[str, int]] = {}
    for t in TORRES_VALIDAS:
        sub = [ind for ind in indicadores_filtrados if ind["torre"] == t]
        resumo_por_torre[t] = {
            "indicadores_unicos": len(sub),
            "sobrepostos": sum(1 for ind in sub if ind["sobreposto"]),
            "vinculos_brutos": len(sub) if filtro_indice else sum(int(ind["qtd_indices"]) for ind in sub),
        }

    pastas_disponiveis = sorted(pastas_set, key=lambda s: (0 if s == "SITEC" else 1, s))

    return {
        "municipio_ibge": "4209102",
        "municipio_nome": "Joinville",
        "uf": "SC",
        "filtros": {
            "indice_codigo": filtro_indice,
            "torre": filtro_torre,
            "pasta_sigla": filtro_pasta,
        },
        "total_indices": len(indices_payload),
        "total_vinculos_brutos": total_vinculos_brutos,
        "total_indicadores_unicos": total_indicadores_unicos,
        "total_sobrepostos": total_sobrepostos,
        "reducao_coleta_pct": reducao_coleta_pct,
        "resumo_por_torre": resumo_por_torre,
        "pastas_disponiveis": pastas_disponiveis,
        "indices": indices_payload,
        "indicadores": indicadores_filtrados,
    }

