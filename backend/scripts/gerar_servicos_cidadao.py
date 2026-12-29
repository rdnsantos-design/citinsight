"""Copia do IPS 2026 as medidas do módulo Cidadão, para as cidades dos comparativos.

Uso: python3 -m backend.scripts.gerar_servicos_cidadao
"""

import csv
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
IPS = RAIZ / "public/assets/aistudio/IPS_Brasil_2026_-_Tabela_de_Dados_Brasil_c77d938f.csv"
CIDADES = RAIZ / "frontend/src/data/clp2026Comparativo.json"
SAIDA = RAIZ / "backend/data/ips_servicos_cidadao.json"

MEDIDAS = {
    "internacoes_evitaveis": "Hospitalizações por Condições Sensíveis à Atenção Primária",
    "mortes_evitaveis": "Mortalidade Ajustada por Condições Sensíveis à Atenção Primária",
}


def numero(texto: str) -> float | None:
    return float(texto.replace(",", ".")) if texto.strip() else None


def gerar() -> dict[str, dict[str, float | None]]:
    with IPS.open(encoding="utf-8-sig", newline="") as arquivo:
        linhas = {(x["Município"].strip(), x["UF"].strip()): x for x in csv.DictReader(arquivo)}
    cidades = json.loads(CIDADES.read_text(encoding="utf-8"))["cidades"]
    return {
        medida: {c["ibge"]: numero(linhas[c["nome"], c["uf"]][coluna]) for c in cidades}
        for medida, coluna in MEDIDAS.items()
    }


if __name__ == "__main__":
    SAIDA.write_text(json.dumps(gerar(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
