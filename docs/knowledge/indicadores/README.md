# Indicadores usados na proposta de OKR

Um arquivo por Pasta (`sed.json`). A IA parte destes valores para propor um OKR, e o servidor usa `valor` como ponto de partida: a IA não pode trocá-lo.

- Todo indicador tem `valor`, `ano` e `fonte`. Sem fonte, não entra.
- `comparacao` fica `null` quando não há a mesma medida para outras cidades. Nunca usar uma medida parecida no lugar.
- `sentido` diz se o indicador melhora quando sobe (`maior_melhor`) ou quando desce (`menor_melhor`).
- `ficha` e `referencias[].ficha` apontam para a biblioteca da Pasta.
- `arvore` lista os indicadores da árvore da Pasta que este valor ajuda a acompanhar (ids de `lacunasOperacionaisData.ts`). Vazio quando nenhum corresponde. É o que leva a pessoa do indicador à proposta com IA.
