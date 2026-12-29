# Prioridades propostas para a implantação

Dois arquivos por ano, lidos por `backend/implantacao.py`. A prefeita escolhe a partir desta lista.

**`2027-notas.json`**: a nota de prioridade de cada assunto, vinda do inventário de indicadores. Não editar à mão.

- `pesos` e `pontosClasse`: a regra usada. Os pontos por classe são provisórios, sem pesquisa com cidadãos.
- `parcial` e `falta`: a nota foi feita sem um dos dados. A tela mostra "nota parcial" e diz o que falta.
- `null` é dado que não existe. Nunca trocar por 0.
- `peso` zero é diferente de `null`: o assunto não está em CLP, IPS nem CSC, os três índices da conta. É o caso da alfabetização, incluída em 29/12/2026 pela mesma regra.

**`2027.json`**: o que a nota não diz sobre alguns temas.

- `id`: o mesmo de `docs/knowledge/indicadores/<pasta>.json`. Liga a nota ao número da Pasta, e é o que permite à IA propor o alvo. `null` quando o tema não está na biblioteca da Pasta.
- `assunto`: o nome exato em `2027-notas.json`, ou `null` quando o tema não tem nota.
- `nome`, `motivo` e `fonte`: opcionais, só com fatos que têm fonte.
- `medicao`: proposta de como medir, que a Pasta confirma.

Vêm marcadas na primeira abertura as cinco maiores notas, uma por Pasta, só entre assuntos que a Prefeitura controla e que o cidadão percebe (classe diferente de "Interno"). Ficam fora as que têm `quaseAtendido` (tema para manter) e as medidas há mais de cinco anos. A escolha é sempre da prefeita.

Os demais indicadores medidos das Pastas entram na lista sozinhos, sem nota.

Esta nota vale só para a implantação. A nota que o resto do site mostra não usa estes arquivos.
