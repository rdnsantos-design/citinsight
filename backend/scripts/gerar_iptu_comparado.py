"""Gera `backend/data/iptu_mesmo_imovel.json`: o IPTU que a regra de cada cidade daria a imóveis de exemplo.

Uso: python -m backend.scripts.gerar_iptu_comparado <pasta da pesquisa IPTU04D v0.5>

A pasta traz `matriz_48x15.csv` e `catalogo_48_v05.csv`. É simulação da pesquisa, com o mesmo valor de
cadastro em todas as cidades, e não carnê nem imposto pago. O motor da pesquisa não é refeito aqui: o
arquivo é conferido e copiado, com o motivo de cada valor que falta.
"""

from __future__ import annotations

import csv
import hashlib
import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any

SAIDA = Path(__file__).resolve().parent.parent / "data" / "iptu_mesmo_imovel.json"

NOMES = {
    "C01": "Casa de 65 m²",
    "C02": "Casa de 80 m²",
    "C03": "Casa de 100 m²",
    "C04": "Casa de 200 m²",
    "C05": "Casa de 350 m²",
    "A01": "Apartamento de 80 m²",
    "A02": "Apartamento de 160 m²",
    "S01": "Sala de serviços de 150 m²",
    "M01": "Loja de 250 m²",
    "I01": "Indústria de 600 m²",
    "I02": "Indústria de 3.000 m²",
    "I03": "Indústria de 6.000 m²",
    "T01": "Terreno de 500 m², zona 1",
    "T02": "Terreno de 500 m², zona 2",
    "T03": "Terreno de 500 m², zona 3",
}
USOS = {
    "casa": "residencial",
    "apartamento": "residencial",
    "servico": "servico",
    "comercio": "comercio",
    "industria": "industria",
    "terreno": "terreno",
}
_SEM_REGRA = "A pesquisa ainda não confirmou a regra que valia em 2025."
_FAIXAS = "Falta confirmar as faixas ou os descontos da regra de 2025."
MOTIVOS = {
    "CADEIA_D_SEM_REGRA_2025_ELEGIVEL": _SEM_REGRA,
    "CADEIA_H_SEM_REGRA_2025_ELEGIVEL": "A lei encontrada é antiga. Falta confirmar se valia em 2025.",
    "CADEIA_N_SEM_REGRA_2025_ELEGIVEL": "A lei não foi localizada.",
    "CADEIA_ALIQUOTAS_2025_NAO_LOCALIZADA": "As alíquotas de 2025 não foram localizadas.",
    "TABELA_REDUTORES_2025_PRIMARIA_NAO_CONFIRMADA": _FAIXAS,
    "LIMITES_RESIDENCIAIS_2025_NAO_RECONSTRUIDOS": _FAIXAS,
    "FAIXA_DEPENDE_MARCO_MONETARIO_2022": _FAIXAS,
    "PISO_MONETARIO_ART179_NAO_RECONCILIADO": _FAIXAS,
    "ZONA_LOCAL_SEM_DE_PARA": "A zona da cidade não tem equivalente nas outras.",
    "INFRAESTRUTURA_LOCAL_COMPLETA_NAO_DEMONSTRADA": "A regra depende dos serviços que existem na rua.",
    "CONFLITO_NORMA_NAO_RESIDENCIAL": "Os textos da lei se contradizem para este uso.",
    "FAIXAS_SOBREPOSTAS_CENTAVO": "Duas faixas da lei se sobrepõem neste valor.",
    "SUBTIPO_GALPAO_NAO_DETERMINADO": "A regra muda conforme o tipo de galpão.",
}
# Total de casos, com valor e sem valor, conferidos com o relatório da pesquisa.
ESPERADO = (720, 331, 389)


def _ler(caminho: Path) -> list[dict[str, str]]:
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        return list(csv.DictReader(arquivo))


def gerar(pasta: Path) -> dict[str, Any]:
    matriz = pasta / "matriz_48x15.csv"
    linhas = _ler(matriz)
    com_valor = sum(bool(r["iptu_nominal_bruto_rs"]) for r in linhas)
    if (len(linhas), com_valor, len(linhas) - com_valor) != ESPERADO:
        raise SystemExit(f"A matriz tem {len(linhas)} casos e {com_valor} valores, fora do esperado.")

    perfis: dict[str, dict[str, Any]] = {}
    cidades: dict[str, dict[str, Any]] = {
        c["codigo_ibge"]: {
            "nome": c["municipio"],
            "url": c["url"] or None,
            "ato": c["ato_referencia"] or None,
            "pendencia": c["pendencia"] or None,
            "valores": {},
        }
        for c in _ler(pasta / "catalogo_48_v05.csv")
    }
    for r in linhas:
        id_, imposto = r["perfil"], r["iptu_nominal_bruto_rs"]
        base = Decimal(r["base_venal_ficticia"])
        perfis.setdefault(
            id_,
            {
                "id": id_,
                "nome": NOMES[id_],
                "uso": USOS[r["tipo"]],
                "valor_cadastro": int(base),
                "area_construida_m2": int(r["area_construida_m2"]),
                "area_terreno_m2": int(r["area_terreno_m2"]),
                # A zona de cada cidade é só dela: o terreno não se compara.
                "comparavel": r["tipo"] != "terreno",
            },
        )
        valores = cidades[r["codigo_ibge"]]["valores"]
        if id_ in valores:
            raise SystemExit(f"{r['municipio']}, {id_}: repetido.")
        if imposto:
            valor = Decimal(imposto)
            if valor < 0 or valor > base:
                raise SystemExit(f"{r['municipio']}, {id_}: imposto fora do possível.")
            # Zero aqui é o que a regra dá, e não falta de dado.
            valores[id_] = {"imposto": float(round(valor, 2))}
        else:
            valores[id_] = {"imposto": None, "motivo": MOTIVOS[r["motivo_bloqueio"]]}
    return {
        "coletado_em": "2026-12-30",
        "ano": 2025,
        "versao": "IPTU04D v0.5",
        "conferencia": {
            "casos": len(linhas),
            "com_valor": com_valor,
            "sem_valor": len(linhas) - com_valor,
            "sha256_da_matriz": hashlib.sha256(matriz.read_bytes()).hexdigest(),
        },
        "fontes": {
            "pesquisa": {
                "fonte": "Leis e atos de IPTU das cidades, reunidos na pesquisa IPTU04D v0.5 "
                "(o link abre a lei de Joinville para usos não residenciais)",
                "url": "https://www.joinville.sc.gov.br/public/portaladm/pdf/jornal/"
                "8f56771c3eef11e03c34e67c7010f3ab.pdf",
            }
        },
        "perfis": [perfis[i] for i in NOMES],
        "cidades": cidades,
    }


if __name__ == "__main__":
    SAIDA.write_text(
        json.dumps(gerar(Path(sys.argv[1])), ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(SAIDA)
