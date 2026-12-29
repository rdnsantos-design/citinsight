# Arquivo de cada Pasta

Um arquivo por Pasta (`sefaz.json`, `caj.json`), lido por `backend/services/consultores.py`. Criar uma Pasta nova não exige mexer em arquivo comum, então várias podem ser feitas ao mesmo tempo.

## O que criar para uma Pasta nova

| Arquivo | Para quê | Obrigatório |
| :--- | :--- | :--- |
| `docs/knowledge/biblioteca/<pasta>/*.md` | Fichas com fonte, que o consultor cita | Sim |
| `docs/knowledge/consultores/<pasta>.json` | Contexto da IA, perguntas dos testes e da prova | Sim |
| `docs/knowledge/indicadores/<pasta>.json` | Indicadores medidos: metas com a IA e semáforo | Para ter metas |
| `docs/knowledge/implantacao/<ano>/<pasta>.json` | Motivo e forma de medir de cada tema do ano | Não |
| `frontend/src/data/modelosMeta/<pasta>.ts` | Modelo de texto para o formulário de meta | Não |
| `frontend/src/data/consultores/<pasta>ConsultorData.ts` | Matriz de importância (IPA), só com fonte | Não |

O nome do arquivo é a sigla em minúsculas. O sistema encontra cada um sozinho; não há lista para atualizar.

Continuam comuns, porque são dados de várias Pastas: `backend/data/dados_desatualizados.json`, `frontend/src/data/dadosOficiaisRecentes.json` e `docs/knowledge/implantacao/<ano>-notas.json`. Mexer neles só quando o dado mudar, e juntar a `main` antes.

## Campos de `<pasta>.json`

Todos são opcionais para o servidor. Os testes exigem `busca` de quem tem biblioteca e `comparacoes` de cada indicador com `comparacao`.

- `notas`: estado e cuidados da Pasta, para quem for mexer nela. Não vai para a IA. Substitui a linha que antes entrava no `CLAUDE.md`.
- `contexto`: o que a IA sempre recebe sobre a Pasta (`nome`, `ouvidoria_2025`, `fepese`, `rankings`, `prioridades`, `fontes`). Também forma o resumo mostrado quando a IA não responde. Só `nome` é obrigatório.
  - Nota de índice entra por marcador, nunca digitada: `{clp:Saneamento}` (pilar do CLP) e `{iegm:i-Amb}` (dimensão do IEGM).
- `busca`: perguntas do dia a dia e a `ficha` que a busca deve achar.
- `comparacoes`: de onde sai a comparação de cada indicador, para o teste refazer a conta. `base` é `clp`, `csc`, `ips` ou `recentes`; `coluna` é o nome exato na origem.
- `prova`: perguntas de `python3 -m backend.scripts.prova_consultor <PASTA>`. `com_resposta` traz `trechos`, dos quais ao menos um deve aparecer; `sem_resposta`, o que a IA deve dizer que falta; `da_imprensa`, as perguntas cujos números vêm de notícia; `prioridades_da_tela`, cujo primeiro assunto vai junto como próximo passo de exemplo.
