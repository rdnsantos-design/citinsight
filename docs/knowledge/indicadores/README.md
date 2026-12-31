# Indicadores usados na proposta de OKR

Um arquivo por Pasta (`sed.json`, `ses.json`). A IA parte destes valores para propor um OKR, e o servidor usa `valor` como ponto de partida: a IA não pode trocá-lo.

- Todo indicador tem `valor`, `ano` e `fonte`. Sem fonte, não entra.
- `comparacao` fica `null` quando não há a mesma medida para outras cidades. Nunca usar uma medida parecida no lugar. Quando há comparação, `p80` é o valor a partir do qual a cidade fica entre as 20% melhores, e o indicador entra no semáforo da Pasta.
- `sem_comparacao` (opcional) é a frase que a tela mostra quando `comparacao` é `null` por outro motivo que não a falta da medida nas outras cidades.
- `anterior` (opcional) é o valor de Joinville no ano ou na edição anterior, com `valor` e `ano`, só quando a conta é a mesma. As telas o mostram ao lado do número novo, sem dizer se melhorou. Vale principalmente para a Pasta que não tem comparação entre cidades.
- `substitui` (opcional) é o código de um indicador do banco, ainda sem conferência, que mede a mesma coisa. Ele sai do semáforo da Pasta, para não haver dois números para o mesmo assunto.
- `sentido` diz se o indicador melhora quando sobe (`maior_melhor`) ou quando desce (`menor_melhor`).
- `ficha` e `referencias[].ficha` apontam para a biblioteca da Pasta.
- `referencias[].valor` só recebe número na mesma unidade do indicador, porque a tela mostra os dois com a mesma unidade. Quando a unidade é outra, o número vai no `texto` e `valor` fica `null`.
- `meta` (opcional) é a meta pública já em vigor para o ano medido, com `texto` e `valor`. Quando o indicador não a cumpre, a lista da prefeita mostra um aviso, sem mudar a nota. Só entra quando vale para o dado mais novo que temos: a mortalidade infantil ficou sem ela porque a meta era de 2024 e o dado de 2025 já fica abaixo de 8.
- `medida_mensal` (opcional) é o número que a Pasta informa todo mês quando o próprio indicador só sai uma vez por ano ou precisa de um segundo resultado. Entra na proposta sem alvo e sem ponto de partida, se a IA não trouxer um resultado na mesma unidade. A unidade vai em minúsculas.
- Indicador com dado desatualizado continua aqui e nas telas, mas fica congelado enquanto o `id` dele estiver em `chaves` de `backend/data/dados_desatualizados.json`: sai do semáforo e não vira proposta, meta nem cobrança.
- `arvore` lista os indicadores da árvore da Pasta que este valor ajuda a acompanhar (ids de `lacunasOperacionaisData.ts`). Vazio quando nenhum corresponde. É o que leva a pessoa do indicador à proposta com IA.
