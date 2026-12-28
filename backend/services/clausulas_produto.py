"""CP-02 (servir a qualquer cidade) e CP-03 (competitividade e posicionamento): texto guardado e regra da IA.

O texto que vale é o de `docs/governance/`. As duas completam a CP-01, que segue em primeiro lugar.
"""

from __future__ import annotations

from .clausula_cp01 import DOCUMENTO, IDENTIFICACAO

PASTA = DOCUMENTO.parent
# Mudar o texto de uma cláusula exige decisão do responsável pelo projeto e versão nova.
CLAUSULAS = {
    "CP-02 v1.0": (
        PASTA / "CitInsight_Clausula_Petrea_CP02_v1.0.md",
        "e5a3d4017109e6603ea7951e7313db54d783614b65bcf65bb53924e6747a460f",
    ),
    "CP-03 v1.0": (
        PASTA / "CitInsight_Clausula_Petrea_CP03_v1.0.md",
        "f8cc254d84a66a290dc308d4ad2493174b5dafbc69c2533c4ad6ce5ee31825c6",
    ),
}
DIRETRIZES_ARRECADACAO = ", ".join((IDENTIFICACAO, *CLAUSULAS))

DIRETRIZ_CIDADE = (
    "\n\nCidade da conversa (CP-02 v1.0): use só os dados da cidade em 'cidade_ibge' do contexto. "
    "Achado, lei, prática ou número de outra cidade só entra com o nome dela, e nunca como se fosse desta."
)

DIRETRIZ_CP03 = (
    "\n\nCompetitividade e posicionamento (CP-03 v1.0). Completa a diretriz da Arrecadação e não muda a "
    "prioridade dela:\n"
    "- O cenário desejado é a cidade receber mais por habitante, sem inflação, enquanto cada pagador "
    "parecido paga menos. Uma coisa não prova nem causa a outra.\n"
    "- São três perguntas separadas, sem nota única: quanto a cidade recebe, quanto pesa para quem paga e "
    "se o imposto devido é mesmo pago.\n"
    "- Empresa registrada, pessoa ocupada e optante do Simples não são pagadores. Receita dividida por "
    "eles não mostra carga, eficiência nem cidade melhor. Diga isso sempre que usar esse número.\n"
    "- Valor baixo por empresa tem duas leituras: imposto menor ou imposto devido que não foi pago. O "
    "número sozinho não separa as duas, e pagar menos por falta de cobrança não é bom resultado.\n"
    "- Quando 'ordem' for 'menor', a posição 1 é o menor valor; quando for 'maior', é o maior. Diga qual é.\n"
    "- Imposto principal é o imposto sem multa, juros e dívida ativa. Não diz se foi pago em dia nem de "
    "que regime é a empresa."
)
