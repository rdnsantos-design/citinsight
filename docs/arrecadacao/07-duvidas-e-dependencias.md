# 07 Dúvidas e dependências metodológicas

Quem decide: **Rodrigo** (rumo do produto), **Metodologia** (especificação feita com o ChatGPT), **SEFAZ** e **PGM**.

## 1. Divergências em aberto

| Nº | Divergência | Efeito medido | Recomendação | Quem decide | Trava a S1? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D-01 | O E02-C manda integrar só depois da etapa E02-D; o E02-B prevê antes uma etapa E03; o pedido da S1 é construir já | A S1 usa só receita oficial, sem legislação | Construir a S1 já e deixar legislação e perfis para depois | Rodrigo | **Sim** |
| D-02 | A mediana **inclui** Joinville no sistema e no E02-A, e **exclui** no E02-B e no E02-C | Até 2% (total: R$ 1.675 com, R$ 1.663 sem) | Incluir, como no restante do site | Rodrigo | Não |
| D-03 | População para a receita de **2023**: o sistema usa a de 2024; o E02-A usa a do Censo 2022 | Joinville: R$ 1.564 ou R$ 1.662 por habitante; a posição é a mesma (13º) | Manter a de 2024, com aviso, para não ter dois números no site | Rodrigo | Não |
| D-04 | População de 2019 a 2021 é estimativa anterior ao Censo, e nenhum documento trata disso | De 2021 para 2022 ela **cai** em 24 das 33 cidades, até 18,4%: a receita por habitante sobe sem a receita subir | Marcar a quebra; não medir crescimento por habitante através de 2022 | Metodologia | Não |
| D-05 | "Intensidade arrecadatória" em um texto, "pressão tributária" em outro | São medidas diferentes: a primeira também sobe quando se cobra melhor | Definir uma medida para cada termo | Rodrigo e Metodologia | Não |
| D-06 | Exemplos de alíquota comparados pela **média** no E02-C; o E02-A adota **mediana** | Consultoria: Joinville 5%, média 4,17%, mediana **5%** | Usar mediana e listar as cidades ausentes | Metodologia | Não |
| D-07 | O E02-A guarda o valor anual em `medicoes_indicadores`; este plano cria tabela | A tabela atual não guarda bruto, dedução nem ausência | Tabela nova | Rodrigo, ao homologar o plano | Não |
| D-08 | O E02-A propõe mostrar a distância até o P80; o pedido da S1 proíbe meta não homologada | A distância em R$ pode ser lida como meta ou promessa | Deixar fora da S1 | Rodrigo | Não |
| D-09 | O E02-B diz que o IRRF de Aparecida de Goiânia diverge entre MSC e DCA; o benchmark a marca como conciliada | No valor líquido, fecha | Dizer se a diferença é só na separação entre bruto e dedução | Metodologia | Não |

## 2. Divergências já resolvidas

| Assunto | Como ficou |
| :--- | :--- |
| Receita bruta (E01) ou líquida (E02-A em diante) | **Líquida**, com bruto e deduções guardados. A escolha muda pouco, menos na COSIP: 4º lugar no bruto, 21º no líquido |
| Grupo de 32, 33 ou 10 cidades | **33**. O sistema e a especificação-base deste projeto usavam 32 por falta de São José do Rio Preto no cadastro; o PR 1 corrige |
| ISS de 2025 ao lado de "R$ 9.681 por unidade local" (E02-C) | O valor é ISS de **2024** sobre empresas de 2024, como o E02-B explica. Na tela, os dois anos aparecem no rótulo |
| PIB de 2023 com receita de 2025 | Não usar. Só receita e PIB do mesmo ano |

## 3. Dependências

| Nº | Assunto | Quem | Trava |
| :--- | :--- | :--- | :--- |
| P-01 | Pacote de dados E02-B (22,6 MB), não aberto | Rodrigo | Nada na S1 |
| P-02 | O que é "unidade pagadora economicamente equivalente" para cada tributo | Metodologia | S2 e S5 |
| P-03 | Cesta de perfis, pesos e cobertura mínima | Metodologia propõe, Rodrigo homologa | S5 |
| P-04 | Vigência das leis em 2025, artigo por artigo | Metodologia, com revisão da PGM | S3 |
| P-05 | 9 cidades sem registro na NFS-e: Teresina, Maceió, Campos dos Goytacazes, Niterói, Santo André, São Bernardo do Campo, São José dos Campos, Sorocaba e Campo Grande | Metodologia | S3 |
| P-06 | Motivo da dedução de R$ 46,5 milhões (43,8%) na COSIP de Joinville em 2025 | SEFAZ | Interpretação da COSIP |
| P-07 | Alta de 81% nas taxas em 2025, e quais serviços são cobrados fora da Prefeitura, como o lixo | SEFAZ | Interpretação das taxas |
| P-08 | Motivo da alta de 38,9% no saldo da dívida ativa em 2025: novas inscrições, correção ou reclassificação | SEFAZ e PGM | Interpretação da dívida ativa |
| P-11 | Queda do saldo da dívida ativa de R$ 898 milhões em 2020 para R$ 353 milhões em 2021 | SEFAZ e PGM | Interpretação da dívida ativa |
| P-12 | Lei que reduziu o ISS de armazenagem, portos, aeroportos e terminais de 5% para 2% em 01/01/2026 | SEFAZ | Fonte legal na aba Alíquotas |
| P-09 | Totais de lançado, pago, inadimplência, isenção e contribuintes ativos | SEFAZ | S4 |
| P-10 | Efeito do IBS: ISS reduzido de 2029 a 2032 e extinto em 2033 (EC 132/2023) | Metodologia e PGM | Horizonte das simulações |

Desde 28/12/2026, dado que só a Prefeitura tem aparece como lacuna no caso e não trava o trabalho.

## 4. O que não se pode concluir com os dados atuais

- Que Joinville é mais ou menos eficiente na cobrança.
- Que uma alíquota explica a diferença de receita.
- Que reduzir ou aumentar um tributo mudaria a economia.
- Que a cidade cobra de uma empresa mais ou menos que as outras.
