"""Regras da cobrança automática: datas úteis, leitura do ritmo, casos sensíveis e textos.

Só contas e textos fixos, sem IA e sem banco. O que a prefeita aprovou na implantação está aqui.
"""

from __future__ import annotations

from datetime import date, timedelta
import re
from typing import Any

# Distância, em pontos percentuais, entre o caminho andado e o prazo passado até a meta sair do ritmo.
TOLERANCIA_RITMO = 10
DIAS_PARA_RESPONDER = {"MEDICAO": 3, "RITMO": 5, "PRAZO": 5}
DIAS_COMPLEMENTO = 3

# Feriados nacionais de data fixa e o aniversário de Joinville (9 de março).
_FERIADOS = {
    (1, 1), (3, 9), (4, 21), (5, 1), (9, 7), (10, 12), (11, 2), (11, 15), (11, 20), (12, 25),
}  # fmt: skip
MESES = (
    "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
    "agosto", "setembro", "outubro", "novembro", "dezembro",
)  # fmt: skip

_CASOS = {
    "JUSTICA": r"\bjusti[çc]a\b|judicia|liminar|minist[ée]rio p[úu]blico|\bmp(?:sc|f)?\b|tribunal de contas"
    r"|\btce\b|a[çc][ãa]o civil|mandado de seguran[çc]a",
    "IMPRENSA": r"\bimprensa\b|reportage[mn]|jornalista|\bjornal\b|not[íi]cia n[ao]",
    "PESSOA": r"demiss|demitir|exonera|ass[ée]dio|sindic[âa]ncia|processo disciplinar|den[úu]ncia contra"
    r"|afastamento d[eoa]|falta grave",
    "ENTRE_PASTAS": r"\b(?:outra|demais|entre as) pastas?\b",
}
_SIGLAS = (
    "SITEC SAP SGP SEGOV SECOM PGM CGM GAP GVP SES SED SEFAZ SEINFRA SAMA SDE SEPUR SEPROT SAS "
    "SEHAB SECULT SESPORTE CAJ DETRANS IPREVILLE"
).split()
_CUIDADO = re.compile(r"suic[íi]d", re.IGNORECASE)


def _pascoa(ano: int) -> date:
    a, b, c = ano % 19, ano // 100, ano % 100
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    i = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * i) // 451
    mes, dia = divmod(h + i - 7 * m + 114, 31)
    return date(ano, mes, dia + 1)


def dia_util(dia: date) -> bool:
    sexta_santa = _pascoa(dia.year) - timedelta(days=2)
    return dia.weekday() < 5 and (dia.month, dia.day) not in _FERIADOS and dia != sexta_santa


def somar_dias_uteis(dia: date, total: int) -> date:
    while total:
        dia += timedelta(days=1)
        total -= dia_util(dia)
    return dia


def numero(valor: float) -> str:
    texto = f"{round(valor, 2):,.2f}".rstrip("0").rstrip(".")
    return texto.replace(",", " ").replace(".", ",").replace(" ", ".")


def com_unidade(valor: float, unidade: str | None) -> str:
    if unidade == "%":
        return f"{numero(valor)}%"
    return f"{numero(valor)} {unidade}" if unidade else numero(valor)


def data_br(iso: str) -> str:
    return "/".join(reversed(iso[:10].split("-")))


def nome_do_mes(periodo: str) -> str:
    ano, mes = periodo.split("-")
    return f"{MESES[int(mes) - 1]} de {ano}"


def mes_anterior(dia: date) -> date:
    return (dia.replace(day=1) - timedelta(days=1)).replace(day=1)


def _mensuravel(kr: dict[str, Any]) -> bool:
    partida, alvo = kr.get("valorInicial"), kr.get("valorAlvo")
    return partida is not None and alvo is not None and partida != alvo


def ler_meta(
    prioridade: dict[str, Any], conteudo: dict[str, Any] | None, inicio: date, hoje: date
) -> dict[str, Any]:
    """Onde a meta está hoje. O que não foi medido fica nulo."""
    leitura: dict[str, Any] = {
        "medido": None, "medidoEm": None, "partida": None, "alvo": None, "unidade": None,
        "resultado": None, "prazo": conteudo.get("prazo") if conteudo else None,
        "andouPct": None, "esperadoPct": None, "mesFaltando": None, "ultimaMedicao": None,
    }  # fmt: skip
    if prioridade["situacao"] == "CONGELADA":
        return {**leitura, "situacao": "CONGELADA"}
    if conteudo is None or prioridade["situacao"] != "CONFIRMADA":
        return {**leitura, "situacao": "SEM_CONFIRMACAO"}

    # Medição anterior ao começo do acompanhamento ou com data futura não conta.
    def _data(kr: dict[str, Any]) -> str | None:
        dia = kr.get("medidoEm")
        valida = kr.get("valorAtual") is not None and dia and inicio.isoformat() <= dia
        return dia if valida and dia <= hoje.isoformat() else None

    krs = [kr for kr in conteudo["krs"] if _mensuravel(kr)]
    # O número do mês pode ser de um resultado que ainda não tem alvo.
    datas = [d for d in map(_data, conteudo["krs"]) if d]
    leitura["ultimaMedicao"] = max(datas, default=None)
    # Sem ponto de partida ainda não há ritmo, mas a medição e o prazo já são cobrados.
    com_alvo = [kr for kr in conteudo["krs"] if kr.get("valorAlvo") is not None]
    principal = next((kr for kr in krs if _data(kr)), next(iter(krs or com_alvo), None))
    if principal is None:
        return {**leitura, "situacao": "SEM_NUMERO"}
    medido_em = _data(principal) if _mensuravel(principal) else None
    leitura |= {
        "resultado": principal["descricao"],
        "partida": principal.get("valorInicial"),
        "alvo": principal["valorAlvo"],
        "unidade": principal.get("unidadeAlvo"),
        "medido": principal["valorAtual"] if medido_em else None,
        "medidoEm": medido_em,
    }
    mes = mes_anterior(hoje)
    if re.search(r"\bm[êe]s\b|mensal", prioridade["medicao"] or "", re.IGNORECASE):
        if mes >= inicio.replace(day=1) and (leitura["ultimaMedicao"] or "") < mes.isoformat():
            leitura["mesFaltando"] = mes.isoformat()[:7]
    prazo = date.fromisoformat(leitura["prazo"])
    if medido_em:
        total = leitura["alvo"] - leitura["partida"]
        andou = (leitura["medido"] - leitura["partida"]) / total * 100
        leitura["andouPct"] = round(max(0.0, min(100.0, andou)))
        if andou >= 100:
            return {**leitura, "situacao": "ALCANCADA"}
        dias = max((prazo - inicio).days, 1)
        passou = (date.fromisoformat(medido_em) - inicio).days / dias * 100
        leitura["esperadoPct"] = round(min(100.0, passou))
    if prazo < hoje:
        return {**leitura, "situacao": "VENCIDA"}
    if leitura["mesFaltando"]:
        return {**leitura, "situacao": "SEM_MEDICAO"}
    if not medido_em:
        return {**leitura, "situacao": "AGUARDA_MEDICAO"}
    fora = leitura["andouPct"] < leitura["esperadoPct"] - TOLERANCIA_RITMO
    return {**leitura, "situacao": "FORA_DO_RITMO" if fora else "NO_RITMO"}


def meses_medidos(
    prioridade: dict[str, Any],
    conteudo: dict[str, Any] | None,
    historico: list[list[dict[str, Any]]],
    inicio: date,
    hoje: date,
) -> list[dict[str, str]]:
    """Mês a mês, se a Pasta mediu e se estava no ritmo. Vazio quando a medição não é mensal."""
    mensal = re.search(r"\bm[êe]s\b|mensal", prioridade["medicao"] or "", re.IGNORECASE)
    if conteudo is None or prioridade["situacao"] != "CONFIRMADA" or not mensal:
        return []
    total = max((date.fromisoformat(conteudo["prazo"]) - inicio).days, 1)
    # O retrato mais novo vale para a mesma data de medição.
    lidas: dict[tuple[str, str], float] = {}
    for krs in [*historico, conteudo["krs"]]:
        for kr in krs:
            if kr.get("valorAtual") is not None and kr.get("medidoEm"):
                lidas[(kr["medidoEm"], kr["id"])] = kr["valorAtual"]
    alvos = {kr["id"]: kr for kr in conteudo["krs"] if _mensuravel(kr)}
    meses = []
    mes, ultimo = inicio.replace(day=1), mes_anterior(hoje)
    # O mês aberto só entra depois de medido: antes disso, ainda não faltou.
    while mes <= hoje:
        chave = mes.isoformat()[:7]
        do_mes = sorted(
            (d, i) for d, i in lidas if d[:7] == chave and inicio.isoformat() <= d <= hoje.isoformat()
        )
        if mes > ultimo and not do_mes:
            break
        com_alvo = [(d, i) for d, i in do_mes if i in alvos]
        situacao = "MEDIU" if do_mes else "FALTOU"
        if com_alvo:
            dia, i = com_alvo[-1]
            partida, alvo = alvos[i]["valorInicial"], alvos[i]["valorAlvo"]
            andou = max(0.0, min(100.0, (lidas[(dia, i)] - partida) / (alvo - partida) * 100))
            passou = min(100.0, (date.fromisoformat(dia) - inicio).days / total * 100)
            if andou < 100 and round(andou) < round(passou) - TOLERANCIA_RITMO:
                situacao = "ABAIXO"
        meses.append({"mes": chave, "situacao": situacao})
        mes = (mes + timedelta(days=32)).replace(day=1)
    return meses


def motivo_de_cobranca(leitura: dict[str, Any]) -> tuple[str, str] | None:
    """Tipo e período da cobrança que as regras pedem hoje, ou None."""
    situacao = leitura["situacao"]
    if situacao == "VENCIDA":
        return "PRAZO", leitura["prazo"]
    if situacao == "SEM_MEDICAO":
        return "MEDICAO", leitura["mesFaltando"]
    if situacao == "FORA_DO_RITMO":
        return "RITMO", leitura["medidoEm"][:7]
    return None


def casos_sensiveis(texto: str, pasta: str) -> set[str]:
    """Casos em que a prefeita fala antes. Na dúvida, a palavra basta para a IA esperar."""
    casos = {caso for caso, padrao in _CASOS.items() if re.search(padrao, texto, re.IGNORECASE)}
    if any(s != pasta and re.search(rf"\b{s}\b", texto) for s in _SIGLAS):
        casos.add("ENTRE_PASTAS")
    return casos


def assunto(tipo: str, periodo: str, nome: str) -> str:
    inicio = {
        "MEDICAO": f"Medição de {nome_do_mes(periodo)}" if tipo == "MEDICAO" else "",
        "RITMO": "Meta fora do ritmo",
        "PRAZO": "Prazo vencido",
    }[tipo]
    return f"{inicio}: {nome}"[:300]


def pergunta(
    tipo: str, periodo: str, nome: str, medicao: str | None, leitura: dict[str, Any]
) -> str:
    """Texto da cobrança, só com números registrados na meta."""
    if tipo == "MEDICAO":
        como = f" A forma combinada é: {medicao.rstrip('.')}." if medicao else ""
        return (
            f"A medição de {nome_do_mes(periodo)} de “{nome}” ainda não foi registrada.{como} "
            "Registre na meta o valor e a data a que ele se refere: a cobrança se encerra sozinha. "
            "Se algo impede a medição, responda o motivo e quando ela sai."
        )
    alvo = com_unidade(leitura["alvo"], leitura["unidade"])
    prazo = data_br(leitura["prazo"])
    if leitura["medido"] is None:
        onde = f"Não há medição registrada. O alvo é {alvo} até {prazo}."
    else:
        onde = (
            f"A última medição, de {data_br(leitura['medidoEm'])}, é "
            f"{com_unidade(leitura['medido'], leitura['unidade'])}. "
            f"A partida foi {com_unidade(leitura['partida'], leitura['unidade'])} "
            f"e o alvo é {alvo} até {prazo}."
        )
    if tipo == "RITMO":
        abre = f"“{nome}” está fora do ritmo. {onde}"
        abre += f" Já passou {leitura['esperadoPct']}% do prazo e a meta andou {leitura['andouPct']}% do caminho."
    else:
        abre = f"O prazo de “{nome}” venceu em {prazo} sem o alvo cumprido. {onde}"
    if _CUIDADO.search(f"{nome} {leitura['resultado']}"):
        # Assunto delicado: a cobrança é sobre o cuidado oferecido, e nunca sobre casos.
        return (
            f"{abre} O que a rede de cuidado já oferece, o que falta para acolher e acompanhar quem "
            "precisa, e em que data cada ação começa?"
        )
    return (
        f"{abre} Qual é a causa, o que a Pasta vai fazer e que número espera em cada mês até chegar "
        "ao alvo? Diga também onde isso pode ser conferido."
    )


def repetir(vez: int, enviada_em: str, responder_ate: str, texto: str) -> str:
    ordem = {2: "Segunda", 3: "Terceira"}[vez]
    return (
        f"{ordem} cobrança do mesmo assunto. A anterior, de {data_br(enviada_em)}, pedia resposta até "
        f"{data_br(responder_ate)} e ficou sem resposta.\n\n{texto}"
    )


def pedir_complemento(faltou: list[str]) -> str:
    itens = "\n".join(f"• {item}" for item in faltou)
    return f"A resposta chegou. Para fechar o assunto, ainda falta:\n{itens}\n\nPode completar?"
