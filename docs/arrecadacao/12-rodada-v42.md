# 12 Rodada v4.2

Pedido de Rodrigo de 01/01/2027: auditar o que existe, aplicar só as lacunas do prompt v4.2 (até a IF03A) e entregar o relatório, sem publicar. A IF03B vem depois, em separado.

## O que mudou para quem usa

- **Como as cidades fazem:** no caso do ISS, 18 tarefas do trabalho com o imposto em Joinville, São Bernardo do Campo, Sorocaba e São José dos Campos. Cada documento traz o tipo, a data, a fonte e o que não prova. Há filtro por cidade e por tipo de documento.
- **Sistemas contratados:** cinco contratos, com prazo e escopo. Não há comparação de preço.
- **São Bernardo do Campo:** quantas empresas, notas e declarações a cidade informa, de 2019 a 2025. Não são pagadores.
- **Duas perguntas novas:** notas do portal nacional no sistema da Prefeitura (ISS-H07) e relatórios para escolher o que fiscalizar (ISS-H08). As outras cinco prioridades da pesquisa já tinham caso.

## Conformidade

| Pedido | Situação | Onde |
| :--- | :--- | :--- |
| CP-01, CP-02 e CP-03 no repositório | IMPLEMENTADO_VALIDADO, antes desta rodada | `docs/governance/`, `test_clausula_cp01.py`, `test_clausulas_cp02_cp03.py` |
| Receita de 2025 das quatro cidades | IMPLEMENTADO_VALIDADO, antes desta rodada | `cidades_em_estudo`, no caso do ISS |
| 144 valores mensais do TCE-SP | IMPLEMENTADO_VALIDADO | A receita mensal do sistema, do Tesouro, é igual nos 36 meses das três cidades. Importar seria repetir |
| Resposta de 2024 sobre queda de notas | IMPLEMENTADO_VALIDADO, antes desta rodada | ISS-H02a: 22 de 32 cidades, 17 por sistema, 4 à mão e 1 não |
| 46 evidências e 18 funções (F01 a F18) | IMPLEMENTADO_VALIDADO, sem repetir | `praticas_documentadas.json`, `funcoes_iss.json`, `GET /arrecadacao/como-fazem`, `test_rodada_v42.py` |
| Cinco contratos | IMPLEMENTADO_VALIDADO | `funcoes_iss.json` |
| 43 números operacionais de São Bernardo | PARCIAL | Entraram as empresas, os bancos e as quatro séries. A receita do edital aparece só na nota sobre a diferença |
| Sete fichas P1 a P7 | IMPLEMENTADO_VALIDADO | P1 é ISS-H02a, P2 é H02, P3 é H03, P5 é H04, P7 é H05. P4 e P6 são H07 e H08 |
| Alíquotas: São Bernardo contra Joinville | IMPLEMENTADO_VALIDADO, antes desta rodada | Aba Alíquotas, por serviço |
| 336 divisões de alíquota em duas datas, 27 regras legais, IPTU de Curitiba e mais evidências de Campinas | NÃO FEITO | Rodrigo confirmou em 01/01/2027, num cartão, que fica para depois de 04/01/2027 |
| Receita com a mesma regra | BLOQUEADO_DADOS | Nenhuma cidade tem base, imposto devido e pago por serviço e regime |

## Onde a pesquisa precisava de correção

1. **Bancos e obras em São Bernardo:** a pesquisa lê como exigência nova do edital de 2026. O mesmo edital (item 13.17) conta declarações dos bancos e notas da construção civil desde 2019. Entram as duas informações.
2. **Queda de notas em São Bernardo:** o edital também pede ver queda e falta de notas (item 13.12.3.5, letras h e i), e a pesquisa não cita.
3. **"Sem evidência" em Sorocaba:** os planos de 2024 e 2025 preveem acompanhar a declaração dos bancos.
4. **"Sem evidência" em Joinville:** a SEFAZ já respondeu, em junho de 2026, que tem as notas e as declarações do Simples. Não diz se são cruzadas.
5. **Treinamento em Sorocaba (2022):** os três encontros foram para empresas que emitem muitas notas, e não para a equipe.
6. **São José dos Campos:** o contrato fala em gerenciar a fiscalização, e não em lista automática de diferenças. Não entra nessa tarefa.
7. **Revisão de cobrança em Sorocaba:** acontece depois do débito. Não conta como correção antes da fiscalização.
8. **Resultado geral da receita de Sorocaba:** não mede o efeito de ação nenhuma. Na tarefa "medir o resultado de cada ação", nenhuma das quatro cidades tem documento.

## Não conferido no original

O site da Prefeitura de São Bernardo não respondeu, e o do diário oficial da cidade recusou o acesso automático. Por isso, três documentos aparecem como "ainda não conferido no original": a correção antes da fiscalização, a retenção por quem contrata e a lei do aviso eletrônico. O contrato da Eicon também.

## IA

Testada em 01/01/2027, na cópia local, com o modelo do site. Ela dizia "Joinville não mede o resultado" onde só falta documento. Depois do ajuste, a pergunta repetida quatro vezes começou sempre por "Não sabemos se". Ela não comparou cidades por quantidade de tarefas nem ligou o sistema de 2026 à receita de 2025. Limite: em uma pergunta dupla, disse que não sabemos se Sorocaba treina a equipe e só depois citou a apresentação para empresas. São poucas perguntas, e a resposta varia.

## Decisões

- As evidências entraram no arquivo de práticas que já existia, com a tarefa que mostram. Uma segunda camada repetiria o mesmo documento.
- "Sem documento" aparece como "Não sabemos", sem contagem por cidade: contar viraria nota.
- Nenhuma tabela do banco mudou. Para desfazer, basta reverter o PR.

CP-01: PARCIAL. Finalidade P0; as duas perguntas novas são E0 e levam a buscar dados; falta saber como Joinville trabalha hoje. CP-02: PARCIAL, a rota serve a qualquer cidade, mas o estudo é de Joinville e três cidades, e outra cidade recebe vazio; o login por pessoa ainda não está ligado. CP-03: PARCIAL, com condições iguais BLOQUEADA.
