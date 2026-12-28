# Governança do módulo de Arrecadação

O documento que vale é a [Cláusula Pétrea CP-01 v1.0](CitInsight_Arrecadacao_Clausula_Petrea_v1.0.md), aprovada em 28/12/2026. O arquivo é cópia idêntica do original da pasta do projeto, e um teste confere isso.

**Mudar o propósito do módulo exige decisão explícita do responsável pelo projeto.** Nesse caso: novo arquivo com nova versão, registro na tabela no fim desta página, e só então `VERSAO` e `SHA256_DOCUMENTO` em `backend/services/clausula_cp01.py`.

## Onde a cláusula age

| Lugar | O que faz |
| :--- | :--- |
| `CLAUDE.md` e `AGENTS.md` | Mandam ler a cláusula antes de qualquer trabalho no módulo |
| `backend/services/clausula_cp01.py` | Confere cada caso e recusa mudança de situação sem evidência, busca de dados sem critério, plano sem causa confirmada e ganho estimado |
| `backend/arrecadacao_investigacoes.py` | Só mostra caso que passa na conferência; a melhoria do trabalho da Prefeitura vem primeiro |
| `backend/services/assistant.py` | Envia a diretriz à IA em toda pergunta da SEFAZ ou sobre arrecadação, e devolve a versão no campo `diretriz` |
| Tela Investigações | Mostra a finalidade do caso, o que já se sabe, por que a comparação em condições iguais ainda não existe e onde buscar o dado |

## Contrato de cada caso

O bloco `cp01` em `backend/data/investigacoes_arrecadacao.json` completa os campos que já existiam.

| Exigência da cláusula (seção 3) | Onde está |
| :--- | :--- |
| Versão, tributo, regime, atividade | `cp01.versao`, `tributo`, `regime`, `atividade` |
| Cidade, comparadores, período, sinal e fonte | Calculados pelo servidor: `cidade`, `grupo`, `numeros`, `fontes` |
| Comparação normalizada ou bloqueio | `cp01.normalizacao`, com `motivo` e `candidatas` |
| Nível de evidência e limitações | `cp01.evidencia`, `cp01.limites` |
| Dimensões de melhoria | `cp01.dimensoes`; os `caminhos` precisam caber nelas |
| Hipóteses, a favor e sem dado | `explicacoes`; causa confirmada exige `cp01.mecanismo` |
| Dados necessários, encaminhamento, responsável | `falta`, `cp01.encaminhamento`, `cp01.busca`, `proximo_passo` |
| Gatilho e histórico | `cp01.gatilho`, `cp01.historico` |
| Plano | `cp01.plano`, sempre rascunho até uma pessoa autorizar |

"Gestão", um dos quatro caminhos do módulo, é a prática administrativa da cláusula: atravessa as quatro dimensões e não vira uma quinta.

## Testes de conformidade

Em `backend/tests/test_clausula_cp01.py`, com o número da cláusula no nome (`t01` a `t12`). Conferem a regra, e não a verdade da conclusão: isso segue com revisão humana. O texto que a IA escreve também não é conferido por teste.

## Divergências entre os documentos e o site

Registradas, sem mudança no site. A decisão é do responsável pelo projeto.

| Tema | Documentos de 28/12/2026 | Site | Situação |
| :--- | :--- | :--- | :--- |
| Mediana | Dos 32 pares, sem Joinville | Das 33 cidades, com Joinville | A escolher. A especificação aceita as duas, se o nome disser qual é |
| Alíquotas de ISS | 333 códigos, 20 cidades: 128 abaixo, 205 iguais, nenhuma acima | 199 serviços, 22 cidades: 86 abaixo, 113 na mediana, nenhuma acima | Listas diferentes, com a mesma conclusão |
| Matriz com 13 estados e nova ligação com OKR | Proposta na especificação v1.2 | Quatro situações; metas só em Gestão | Mantido o site: não repetir Gestão |
| Meta com evidência E0 ou E1 | Plano e OKR só com evidência suficiente | O botão cria meta **de investigação**, que a pessoa confirma | Mantido: a meta é descobrir a causa, e não executar uma solução |
| Níveis E0 a E4, testes e campos | "Propostas a homologar" | Implementados a pedido do responsável | Rever se a SEFAZ propuser outra escala |

## Registro de versões

| Versão | Data | Decisão | Quem aprovou |
| :--- | :--- | :--- | :--- |
| 1.0 | 28/12/2026 | Texto inicial, incorporado ao repositório e à IA | Responsável pelo projeto |
