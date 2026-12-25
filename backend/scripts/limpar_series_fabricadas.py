"""Remove do banco as medições fabricadas e as alavancas de exemplo gravadas por versões antigas.

Uso (usa a DATABASE_URL do ambiente):
    python3 -m backend.scripts.limpar_series_fabricadas            # só mostra o que seria removido
    python3 -m backend.scripts.limpar_series_fabricadas --aplicar  # remove definitivamente
"""

from __future__ import annotations

import argparse
from collections import Counter

from backend.database import SessionLocal
from backend.models import MedicaoIndicador, VinculoOperacionalEstrategico
from backend.services.matriz_impacto import eh_vinculo_exemplo
from backend.services.series_fabricadas import eh_medicao_fabricada


def limpar(aplicar: bool = False) -> dict[str, int]:
    """Conta (e, com `aplicar=True`, remove) as linhas sem fonte real."""
    with SessionLocal() as db:
        medicoes = [m for m in db.query(MedicaoIndicador).all() if eh_medicao_fabricada(m)]
        vinculos = [
            v for v in db.query(VinculoOperacionalEstrategico).all() if eh_vinculo_exemplo(v)
        ]
        por_ano = Counter(m.ano_referencia for m in medicoes)
        print(f"Medições fabricadas: {len(medicoes)} {dict(sorted(por_ano.items()))}")
        print(f"Alavancas de exemplo: {len(vinculos)}")
        resultado = {"medicoes": len(medicoes), "vinculos": len(vinculos)}
        if aplicar:
            for linha in (*medicoes, *vinculos):
                db.delete(linha)
            db.commit()
            print("Linhas removidas.")
        else:
            print("Simulação: nada foi removido. Use --aplicar para remover.")
        return resultado


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--aplicar", action="store_true", help="Remove as linhas do banco.")
    limpar(aplicar=parser.parse_args().aplicar)
