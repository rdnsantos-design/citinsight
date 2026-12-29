# Prioridades propostas para a implantação

Dois arquivos e uma pasta por ano, lidos por `backend/implantacao.py`. A prefeita escolhe a partir desta lista.

**`2027-notas.json`**: a nota de prioridade de cada assunto, vinda do inventário de indicadores. Não editar à mão. Desde 29/12/2026 usa o CLP 2026 e o esgoto de 2025 (SINISA); para refazer com dado novo, `python3 -m backend.scripts.atualizar_notas_prioridade`.

- `pesos` e `pontosClasse`: a regra usada. Os pontos por classe são provisórios, sem pesquisa com cidadãos.
- `parcial` e `falta`: a nota foi feita sem um dos dados. A tela mostra "nota parcial" e diz o que falta.
- `medidas`: de onde sai a distância, nos assuntos que usam o CLP ou o SINISA. A distância é a média delas.
- `null` é dado que não existe. Nunca trocar por 0.
- `peso` zero é diferente de `null`: o assunto não está em CLP, IPS nem CSC, os três índices da conta. É o caso da alfabetização, incluída em 29/12/2026 pela mesma regra.

**`2027/<pasta>.json`**: o que a nota não diz sobre alguns temas, um arquivo por Pasta.

- `id`: o mesmo de `docs/knowledge/indicadores/<pasta>.json`. Liga a nota ao número da Pasta, e é o que permite à IA propor o alvo. `null` quando o tema não está na biblioteca da Pasta.
- `assunto`: o nome exato em `2027-notas.json`, ou `null` quando o tema não tem nota.
- `nome`, `motivo` e `fonte`: opcionais, só com fatos que têm fonte.
- `medicao`: proposta de como medir, que a Pasta confirma.

**`2027-quedas.json`**: os assuntos em que Joinville piorou e perdeu 3 ou mais lugares entre as cidades do porte. Gerado por `backend/scripts/gerar_quedas_prioridade.py`; não editar à mão. Vira aviso na lista, assim como a meta pública não cumprida (`meta` em `docs/knowledge/indicadores/`). **Aviso não muda a nota nem as sugeridas**, por decisão de Rodrigo em 28/12/2026. Assunto sem ano anterior comparável fica sem aviso, o que não quer dizer que melhorou.

Vêm marcadas na primeira abertura as cinco maiores notas, uma por Pasta, só entre assuntos que a Prefeitura controla e que o cidadão percebe (classe diferente de "Interno"). Ficam fora as que têm `quaseAtendido` (tema para manter) e as medidas há mais de cinco anos. A escolha é sempre da prefeita.

Os demais indicadores medidos das Pastas entram na lista sozinhos, sem nota.

Esta nota vale só para a implantação. A nota que o resto do site mostra não usa estes arquivos.
