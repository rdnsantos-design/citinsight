"""Biblioteca de fichas por Pasta (docs/knowledge/biblioteca/<pasta>/*.md): leitura, busca e citação."""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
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


MAX_FICHAS_POR_PERGUNTA = 4
# Fichas com menos desta fração da nota da melhor colocada são ruído, não resposta.
CORTE_RELATIVO = 0.35
_PESO_DESTAQUE = 3
_PALAVRAS_VAZIAS = frozenset(
    "ainda algum alguma antes aos aqui bom cada com como das depois dia dos ela ele eles entre era essa "
    "esse esta estao este estou fazer foi fez hoje isso joinville mais maior mas menos mesmo muito nas nos nossa "
    "nossas nosso nossos onde para pasta pela pelo pelos por porque posso pode podemos quais qual "
    "quando quanta quantas quanto quantos que quem sao sem ser seu seus sobre sua suas tem temos "
    "ter teve uma vai cidade cidades municipio municipal".split()
)


def _termos(texto: str) -> list[str]:
    """Palavras sem acento, reduzidas a 6 letras para juntar variações (creche, creches)."""
    sem_acento = "".join(
        c for c in unicodedata.normalize("NFD", texto.lower()) if unicodedata.category(c) != "Mn"
    )
    return [p[:6] for p in re.findall(r"[a-z0-9]{3,}", sem_acento) if p not in _PALAVRAS_VAZIAS]


def _contar_termos(ficha: Ficha) -> Counter[str]:
    destaque = " ".join((ficha.titulo, ficha.cidade, " ".join(ficha.palavras)))
    contagem = Counter(_termos(" ".join(corpo for _, corpo in ficha.secoes)))
    for termo in _termos(destaque):
        contagem[termo] += _PESO_DESTAQUE
    return contagem


@lru_cache(maxsize=64)
def _indice(pasta_sigla: str | None) -> tuple[tuple[Ficha, Counter[str]], ...]:
    siglas = (
        [pasta_sigla]
        if pasta_sigla
        else sorted(p.name.upper() for p in BIBLIOTECA_DIR.glob("*") if p.is_dir())
    )
    return tuple((ficha, _contar_termos(ficha)) for sigla in siglas for ficha in carregar_fichas(sigla))


def buscar_fichas(
    pergunta: str,
    pasta_sigla: str | None,
    limite: int = MAX_FICHAS_POR_PERGUNTA,
) -> list[Ficha]:
    """Fichas mais próximas da pergunta (BM25). Sem Pasta, procura em todas as bibliotecas."""
    indice = _indice(pasta_sigla)
    termos = set(_termos(pergunta))
    if not indice or not termos:
        return []

    tamanho_medio = sum(sum(contagem.values()) for _, contagem in indice) / len(indice)
    notas: list[tuple[float, Ficha]] = []
    for ficha, contagem in indice:
        tamanho = sum(contagem.values())
        nota = 0.0
        for termo in termos:
            frequencia = contagem[termo]
            if not frequencia:
                continue
            com_termo = sum(1 for _, outra in indice if outra[termo])
            raridade = math.log(1 + (len(indice) - com_termo + 0.5) / (com_termo + 0.5))
            nota += (
                raridade * frequencia * 2.2 / (frequencia + 1.2 * (0.25 + 0.75 * tamanho / tamanho_medio))
            )
        if nota > 0:
            notas.append((nota, ficha))

    if not notas:
        return []
    notas.sort(key=lambda item: (-item[0], item[1].id))
    corte = notas[0][0] * CORTE_RELATIVO
    return [ficha for nota, ficha in notas[:limite] if nota >= corte]


_CITACAO_REGEX = re.compile(r"\s?\[(\d{1,3}(?:\s*[,;]\s*\d{1,3})*)\]")


# A IA às vezes cita a diretriz, um índice ou um campo interno como se fosse ficha: [CP-01], [CLP 2026],
# [Pasta SEFAZ, ouvidoria_2025]. Só número de ficha fica entre colchetes; link de Markdown não entra aqui.
_COLCHETE_COM_TEXTO = r"\[(?=[^\[\]\n]*[^\W\d_])([^\[\]\n]{1,160})\](?!\()"
# No começo da linha é rótulo, como "1. [Pasta SED] Título": sai o colchete e fica o texto.
_ROTULO_DE_LINHA = re.compile(r"^(\s*(?:[-*•]\s+|\d+[.)]\s+)?\**)" + _COLCHETE_COM_TEXTO, re.MULTILINE)
_CITACAO_SEM_FICHA = re.compile(r"[ \t]?" + _COLCHETE_COM_TEXTO)
_NOME_TECNICO = re.compile(r"\w_\w|\bCP-\d{2}")


def _so_numeros_de_ficha(achado: re.Match[str]) -> str:
    """[Pasta SEFAZ, 1] vira [1]; sem número de ficha, sai inteiro."""
    numeros = [p.strip() for p in re.split(r"[,;]", achado.group(1)) if re.fullmatch(r"\s*\d{1,3}\s*", p)]
    return f" [{', '.join(numeros)}]" if numeros else ""


def tirar_citacoes_sem_ficha(texto: str) -> str:
    texto = _ROTULO_DE_LINHA.sub(
        lambda a: a.group(0) if _NOME_TECNICO.search(a.group(2)) else a.group(1) + a.group(2), texto
    )
    return _CITACAO_SEM_FICHA.sub(_so_numeros_de_ficha, texto)


def conferir_citacoes(texto: str, fichas: list[Ficha]) -> tuple[str, list[dict[str, str | int]]]:
    """Retira do texto as citações sem ficha correspondente e lista as fichas de fato citadas."""
    usadas: set[int] = set()

    def _filtrar(achado: re.Match[str]) -> str:
        numeros = [int(n) for n in re.split(r"\s*[,;]\s*", achado.group(1))]
        validos = [n for n in numeros if 1 <= n <= len(fichas)]
        usadas.update(validos)
        return "".join(f" [{n}]" for n in validos)

    texto_conferido = _CITACAO_REGEX.sub(_filtrar, tirar_citacoes_sem_ficha(texto))
    citacoes: list[dict[str, str | int]] = [
        {
            "numero": n,
            "titulo": fichas[n - 1].titulo,
            "fonte": fichas[n - 1].fonte,
            "paginas": fichas[n - 1].paginas,
            "url": fichas[n - 1].url,
            "situacao": fichas[n - 1].situacao,
        }
        for n in sorted(usadas)
    ]
    return texto_conferido, citacoes


def fichas_para_contexto(fichas: list[Ficha]) -> list[dict[str, object]]:
    """Formato enviado à IA, com o número que ela deve citar."""
    return [
        {
            "numero": numero,
            "titulo": ficha.titulo,
            "prateleira": ficha.prateleira,
            "cidade": ficha.cidade,
            "periodo": ficha.periodo,
            "fonte": ficha.fonte,
            "conteudo": {titulo: corpo for titulo, corpo in ficha.secoes},
        }
        for numero, ficha in enumerate(fichas, start=1)
    ]
