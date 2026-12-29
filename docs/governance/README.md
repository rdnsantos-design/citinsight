# Governança do módulo de Arrecadação

| Cláusula | Assunto | Texto |
| :--- | :--- | :--- |
| CP-01 v1.0 | Propósito: melhorar a arrecadação pelo trabalho da Prefeitura. Vem primeiro | [arquivo](CitInsight_Arrecadacao_Clausula_Petrea_v1.0.md) |
| CP-02 v1.0 | Servir a qualquer cidade, sem emprestar dado de outra | [arquivo](CitInsight_Clausula_Petrea_CP02_v1.0.md) |
| CP-03 v1.0 | Competitividade, sentido dos indicadores e matriz de posição | [arquivo](CitInsight_Clausula_Petrea_CP03_v1.0.md) |

## CP-01

O propósito do módulo está na [Cláusula Pétrea CP-01 v1.0](CitInsight_Arrecadacao_Clausula_Petrea_v1.0.md), aprovada em 28/12/2026. O arquivo é cópia idêntica do original da pasta do projeto, e um teste confere isso.

**Mudar o propósito do módulo exige decisão explícita do responsável pelo projeto.** Nesse caso: novo arquivo com nova versão, registro na tabela no fim desta página, e só então `VERSAO` e `SHA256_DOCUMENTO` em `backend/services/clausula_cp01.py`.

## Onde a cláusula age

| Lugar | O que faz |
| :--- | :--- |
| `CLAUDE.md` e `AGENTS.md` | Mandam ler a cláusula antes de qualquer trabalho no módulo |
| `backend/services/clausula_cp01.py` | Confere cada caso e recusa mudança de situação sem evidência, busca de dados sem critério, plano sem causa confirmada e ganho estimado |
| `backend/arrecadacao_investigacoes.py` | Só mostra caso que passa na conferência; a melhoria do trabalho da Prefeitura vem primeiro |
| `backend/services/assistant.py` | Envia a diretriz à IA em toda pergunta da SEFAZ ou sobre arrecadação, e devolve a versão no campo `diretriz` |
| Tela Oportunidades | Mostra a finalidade do caso, o que já se sabe, por que a comparação em condições iguais ainda não existe e onde buscar o dado |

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
| Mediana | Dos 32 pares, sem Joinville | Das outras cidades, sem a avaliada, em todo o módulo | **Resolvida em 28/12/2026**, com o aceite do responsável. Mudam as medianas, e não as posições |
| Cidades com o imposto principal conferido | 31 de 33, sem Niterói e Belford Roxo | 32 de 33, sem Belford Roxo | Mantido o site: em Niterói, a soma dos meses de 2025 bate com a declaração anual |
| ISS por empresa no quadrante de cima à esquerda | "Cenário desejável" | "É o lado que uma cidade procura", seguido do que falta para afirmar isso | Mantido o aviso: a contagem é de empresas registradas, e não de pagadores |
| Matriz de oportunidades | Tela própria na especificação v1.7 e entrada do módulo na ISS05E | O resumo dos casos virou a matriz e a primeira tela; meta e cobrança seguem só em Gestão | **Resolvida em 29/12/2026**, a pedido do responsável, sem criar tela repetida |
| Evidência das hipóteses ISS-H02 a H06 | E1, pelo sinal em documento | E0, menos ISS-H02a, que tem comparação de respostas | Documento de outra cidade não é sinal em Joinville |
| Alíquotas na equalização (ISS05E) | Nenhuma alíquota obtida | 22 das 33 cidades têm alíquota no cadastro nacional | As duas valem: o cadastro mostra a alíquota de hoje, sem prova da lei do período |
| Respostas de São Paulo no questionário | Somadas às das outras cidades | À parte quando o texto ou as opções são outros | Mudam as contagens de plano de tecnologia, compras e prescrição |
| Limites de alerta de queda de notas (6 meses, 50%) | Propostos | Fora do sistema | Sem homologação da SEFAZ |
| Alíquotas de ISS | 333 códigos, 20 cidades: 128 abaixo, 205 iguais, nenhuma acima | 199 serviços, 22 cidades: 86 abaixo, 113 na mediana, nenhuma acima | Listas diferentes, com a mesma conclusão |
| Matriz com 13 estados e nova ligação com OKR | Proposta na especificação v1.2 | Quatro situações; metas só em Gestão | Mantido o site: não repetir Gestão |
| Meta com evidência E0 ou E1 | Plano e OKR só com evidência suficiente | O botão cria meta **de investigação**, que a pessoa confirma | Mantido: a meta é descobrir a causa, e não executar uma solução |
| Níveis E0 a E4, testes e campos | "Propostas a homologar" | Implementados a pedido do responsável | Rever se a SEFAZ propuser outra escala |

## CP-02 e CP-03: onde agem

| Exigência | Onde está |
| :--- | :--- |
| Sentido e ordem em campos separados; empate 1, 2, 2, 4 | `backend/services/medidas_arrecadacao.py` |
| Mediana sem a cidade avaliada, no mesmo conjunto dos dois eixos | `mediana_das_outras` e `posicionar`, no mesmo arquivo |
| Matriz só com dado público, e os outros dois modos fechados | `backend/arrecadacao_posicao.py` |
| Regra pela data do serviço, conferência do arquivo e conta com a mesma alíquota | `backend/services/condicoes_iguais.py`. A conta roda só em testes com números inventados e marcados como tais |
| IA com a cidade da conversa e sem caso emprestado | `backend/services/clausulas_produto.py` e `casos_para_ia` |
| Troca de cidade sem mudar o código | Testes com Sorocaba (no grupo) e Blumenau (fora da faixa) |

### O que ainda falta para cumprir a CP-02 inteira

- **Separar dados e permissões por cidade:** depende do login por pessoa, que espera a ordem do responsável.
- **Casos de investigação:** só Joinville tem. Outra cidade começa com a lista vazia, e nunca com os casos daqui.
- **Notas de leitura locais:** `BaseArrecadacao.tsx` e `TaxasArrecadacao.tsx` trazem observações sobre Joinville no código, mostradas só para ela.
- **Grupo padrão:** a faixa de 500 mil a 1 milhão é a de Joinville. Outra cidade precisa escolher a sua no filtro.
- **Histórico de alíquotas:** as mudanças com lei localizada existem só para Joinville. Nas outras, a alíquota vale só a partir da data do cadastro.

## Registro de versões

| Cláusula | Data | Decisão | Quem aprovou |
| :--- | :--- | :--- | :--- |
| CP-01 v1.0 | 28/12/2026 | Texto inicial, incorporado ao repositório e à IA | Responsável pelo projeto |
| CP-02 v1.0 e CP-03 v1.0 | 28/12/2026 | Textos incorporados ao repositório, à IA e aos testes | Responsável pelo projeto |
