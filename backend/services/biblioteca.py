"""Biblioteca de fichas por Pasta: leitura e validação de docs/knowledge/biblioteca/<pasta>/*.md."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path

BIBLIOTECA_DIR = Path(__file__).resolve().parents[2] / "docs" / "knowledge" / "biblioteca"

PRATELEIRAS = ("diagnostico", "comparacao", "boa_pratica", "metodologia", "norma")
SITUACOES = ("aguardando_revisao", "revisada")
CAMPOS = (
    "id",
    "titulo",
    "prateleira",
    "cidade",
    "periodo",
    "fonte",
    "url",
    "paginas",
    "conferido_em",
    "situacao",
    "palavras",
)
SECOES_BOA_PRATICA = (
    "Problema / Indicador alvo",
    "Cidade referência + Fonte oficial",
    "Ação executada + Resultado medido",
    "Referencial teórico / Norma",
    "Alerta jurídico / Competência",
)
_SIGLA_REGEX = re.compile(r"^[A-Z0-9_-]{1,24}$")


class FichaInvalida(ValueError):
    """Ficha fora do modelo descrito em docs/knowledge/biblioteca/README.md."""


@dataclass(frozen=True)
class Ficha:
    id: str
    titulo: str
    prateleira: str
    cidade: str
    periodo: str
    fonte: str
    url: str
    paginas: str
    conferido_em: str
    situacao: str
    palavras: tuple[str, ...]
    secoes: tuple[tuple[str, str], ...]


def ler_ficha(caminho: Path) -> Ficha:
    """Lê uma ficha e recusa a que não tiver fonte, link ou modelo completo."""
    partes = caminho.read_text(encoding="utf-8").split("---\n", 2)
    if len(partes) != 3 or partes[0].strip():
        raise FichaInvalida(f"{caminho.name}: cabeçalho ausente")

    campos: dict[str, str] = {}
    for linha in partes[1].splitlines():
        chave, separador, valor = linha.partition(":")
        if separador:
            campos[chave.strip()] = valor.strip()

    faltando = [campo for campo in CAMPOS if not campos.get(campo)]
    if faltando:
        raise FichaInvalida(f"{caminho.name}: sem {', '.join(faltando)}")
    if campos["prateleira"] not in PRATELEIRAS:
        raise FichaInvalida(f"{caminho.name}: prateleira desconhecida")
    if campos["situacao"] not in SITUACOES:
        raise FichaInvalida(f"{caminho.name}: situação desconhecida")
    if not campos["url"].startswith("https://"):
        raise FichaInvalida(f"{caminho.name}: o link da fonte deve começar com https://")
    try:
        date.fromisoformat(campos["conferido_em"])
    except ValueError as exc:
        raise FichaInvalida(f"{caminho.name}: data de conferência inválida") from exc

    secoes = tuple(
        (titulo.strip(), corpo.strip())
        for titulo, _, corpo in (
            bloco.partition("\n") for bloco in re.split(r"^## ", partes[2], flags=re.MULTILINE)[1:]
        )
    )
    titulos = {titulo for titulo, _ in secoes}
    obrigatorias = ("Limites",) + (
        SECOES_BOA_PRATICA if campos["prateleira"] == "boa_pratica" else ("O que a fonte mostra",)
    )
    ausentes = [secao for secao in obrigatorias if secao not in titulos]
    if ausentes:
        raise FichaInvalida(f"{caminho.name}: sem a seção {', '.join(ausentes)}")

    palavras = tuple(p.strip() for p in campos.pop("palavras").split(",") if p.strip())
    return Ficha(**{campo: campos[campo] for campo in CAMPOS[:-1]}, palavras=palavras, secoes=secoes)


@lru_cache(maxsize=64)
def carregar_fichas(pasta_sigla: str) -> tuple[Ficha, ...]:
    """Fichas da Pasta em ordem de arquivo; vazio quando a Pasta ainda não tem biblioteca."""
    if not _SIGLA_REGEX.fullmatch(pasta_sigla):
        return ()
    pasta = BIBLIOTECA_DIR / pasta_sigla.lower()
    if not pasta.is_dir():
        return ()
    return tuple(ler_ficha(caminho) for caminho in sorted(pasta.glob("*.md")))
