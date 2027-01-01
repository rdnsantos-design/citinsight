# 08 Critérios de aceite

## Sprint S0

- [x] Os 12 itens pedidos estão respondidos (tabela abaixo).
- [x] Arquivos recebidos conferidos por hash e contra a fonte oficial.
- [x] Divergências registradas, com efeito medido e responsável pela decisão.
- [x] Nenhuma mudança em código, banco ou produção.
- [x] Plano homologado por Rodrigo (28/12/2026).
- [x] E02-A e relatório E02-B lidos e comparados com este plano.
- [ ] Pacote de dados E02-B aberto (não trava a S1).

| Item pedido | Onde está |
| :--- | :--- |
| 1. Componentes reutilizáveis | 01, seção 2 |
| 2. Lacunas do modelo | 01, seção 3 |
| 3. Receitas tributárias | 02, seção 1 |
| 4. Indicadores econômicos e unidades pagadoras | 02, seção 2 |
| 5. Legislação, alíquotas e vigências | 02, seção 3 |
| 6. Importação dos arquivos | 03, seções 1 e 4 |
| 7. Atualização por APIs oficiais | 03, seção 4 |
| 8. Rotas e componentes de interface | 01, seção 4 |
| 9. Integrações com módulos existentes | 01, seção 5 |
| 10. Testes e migração | 04 |
| 11. Dependências metodológicas | 07 |
| 12. Riscos técnicos e inconsistências | 01, seção 6; 03, seção 3; 07, seções 1 e 2 |

## Sprint S1

### Dados

- [x] O grupo padrão tem exatamente as 33 cidades, com São José do Rio Preto.
- [x] Os valores de 2025 coincidem com o benchmark das 33 cidades, e a série de Joinville com o doc 03.
- [x] Sorocaba aparece sem COSIP, com motivo, e a comparação mostra 32 de 33.
- [x] Nenhum dado ausente aparece como zero, na API ou na tela.
- [x] Cada número tem fonte, ano e data da coleta.
- [x] Rodar a carga duas vezes não duplica nem muda valores.

### Telas

- [x] O Resumo mostra total, composição e os cinco tributos, com COSIP em bloco próprio.
- [x] O IRRF traz a explicação de que não mede competitividade.
- [x] A Evolução alterna nominal e real, e total e por habitante, com a quebra do Censo marcada.
- [x] A Comparação filtra por mesmo porte, cidades escolhidas ou faixa de habitantes.
- [x] Com menos de 17 cidades com dado, nenhuma posição aparece.
- [x] Município, período e tributo podem ser filtrados.
- [x] Os alertas do doc 03 aparecem em Fontes e qualidade.
- [x] A interface diz "Pastas" e segue o visual atual, no computador e no celular.

### Limites

- [x] Nenhuma meta, alvo, cor de desempenho, nota única ou recomendação de tributo.
- [x] Nenhum dado pessoal de contribuinte.
- [x] Metas, cobranças, implantação, semáforo e IA funcionam como antes.

### Entrega

- [x] Suíte do backend, `npm run lint` e `npm run build` sem erro.
- [ ] Cópia do banco criada antes da publicação.
- [x] Cada PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Sprint S2

- [x] A soma dos meses de 2025 de Joinville bate com a declaração anual em todos os tributos (diferença de até R$ 1).
- [x] O acumulado compara só meses iguais, e a falta de um mês não aparece como queda.
- [x] A comparação entre cidades usa o último mês que quase todas enviaram (30 de 33 até outubro de 2026).
- [x] Receita e economia de cada medida são do mesmo ano.
- [x] ISS por estabelecimento confere com o relatório E02-C.2B (R$ 9.681, 21º de 33).
- [x] Estabelecimentos e pessoas ocupadas aparecem como aproximação, e não como contribuintes.
- [x] O bloco da Visão da Prefeita mostra os mesmos números do módulo e avisa que a diferença não é meta.
- [x] Nenhum alvo, cor de desempenho ou recomendação de tributo.
- [x] Cada PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Alíquotas de ISS por serviço

- [x] A alíquota aparece como informada ao cadastro da NFS-e, e não como a da lei.
- [x] Cidade sem cadastro, com poucos serviços ou com mais de uma alíquota fica fora, com o motivo.
- [x] As duas leituras, com e sem as cidades que repetem a mesma alíquota, aparecem juntas.
- [x] As 22 reduções de Joinville explicam toda a diferença entre a lista da LC 484/2017 e o cadastro de 2026.
- [x] A conta de equilíbrio aparece como simulação, sem recomendar alíquota.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Investigações

- [x] Taxas de fiscalização e de serviços somam o total de taxas; os semestres somam o ano.
- [x] A coleta de lixo de Joinville aparece sem dado, e não zero.
- [x] Cada caso mostra ano, mediana e cobertura; com menos de 17 cidades, não há posição.
- [x] Todo número de outra cidade tem link para a fonte.
- [x] O que tem indício fica separado do que ainda não tem dado, e nenhum caso está como causa confirmada.
- [x] A meta só é gravada quando a pessoa confirma no formulário de Gestão.
- [x] A IA explica sem recomendar aumento ou redução.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## 157 cidades

- [x] O grupo padrão de 33 cidades e os números dele não mudam.
- [x] Nenhuma cidade nova entra no cadastro do banco nem em outra tela.
- [x] Cidade sem declaração aparece sem dado, com o motivo.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Mês a mês e dívida ativa nas 157 cidades

- [x] As 157 cidades estão nos dois arquivos, e os dados das 35 já publicadas são os mesmos.
- [x] Cidade que não enviou o mês, ou cuja soma não bate com a declaração anual, fica fora com o motivo.
- [x] No ano aberto, mês vazio ou repetido não é lido como receita (Londrina e Niterói, em 2026). As duas saem da comparação do acumulado de 2026, que passa de 32 para 30 das 33 cidades.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Simples Nacional e resumo dos casos

- [x] O caso do ISS mostra o repasse do Simples de seis cidades ao lado do ISS total, sem posição e com os limites.
- [x] O repasse não é subtraído do ISS total, na tela nem pela IA.
- [x] A tabela no topo mostra cada caso com situação, um número com ano e mediana, e o próximo passo.
- [x] A pergunta livre à IA vale só para o caso aberto, e a resposta não muda o caso.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Simples Nacional nas 33 cidades

- [x] Os 12 meses de 2022 e de 2025 estão nas 33 cidades, e a soma dos dias bate com o total do banco em cada mês.
- [x] Os valores das seis cidades são iguais aos da coleta anterior.
- [x] O caso mostra repasse por habitante e variação sem inflação, com mediana, posição e cobertura.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## A base está crescendo?

- [x] Cada tributo e taxa mostra a variação por habitante, sem inflação, com mediana, posição e cobertura.
- [x] No ISS, empresas e valor por empresa, juntos, explicam a variação da receita.
- [x] Onde não há contagem pública de pagadores, a tela diz quem tem o dado.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Cláusula Pétrea CP-01

- [x] Texto da cláusula em `docs/governance/`, idêntico ao aprovado, com referência em `CLAUDE.md` e `AGENTS.md`.
- [x] A IA recebe a diretriz em toda pergunta da SEFAZ ou sobre arrecadação, e a resposta registra a versão.
- [x] Os sete casos cumprem o contrato; caso fora dele não aparece.
- [x] Os 12 testes da cláusula passam.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

## Jornada da oportunidade até a meta

- [x] A prefeita vê os casos na tela dela, abre o caso direto e cobra a SEFAZ por ele.
- [x] A página da SEFAZ mostra os mesmos casos, com a meta de cada um ou o aviso de que não há.
- [x] A IA diz qual é o próximo passo e, se já houver meta, em que pé ela está.
- [x] A meta leva o próximo passo como ação e um prazo, e a pessoa pode mudar os dois antes de gravar.
- [x] Do caso se chega à meta. Vencido o prazo, ela aparece para a prefeita.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).
- [x] Se o servidor não responde, a tela de Arrecadação tenta de novo sozinha.

CP-01: CONFORME. Finalidade P0; a evidência dos casos não mudou (E0 a E1). A meta criada é de investigação, e a ação é de busca de dados. O caminho de volta está na seção seguinte.

## O que a equipe descobre volta para o caso

- [x] A equipe registra no caso o que descobriu, a fonte e como o caso fica: continua, causa confirmada ou descartado.
- [x] Causa confirmada só é aceita com quem conferiu e como a causa reduz a arrecadação. Descartar também pede quem conferiu.
- [x] A prefeita vê o achado e a situação nova no bloco dela, inclusive do caso descartado pela equipe.
- [x] A IA conta o que foi descoberto como registro da equipe, com a fonte.
- [x] Caso descartado reabre com informação nova, e nenhum registro se perde.
- [x] Com a causa confirmada, a meta sugerida passa a ser de melhoria, e a pessoa escreve o objetivo.
- [x] O achado fica gravado com a cidade e não aparece em outra (CP-02).
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

CP-01: CONFORME. Finalidade P0. Nenhum caso mudou de evidência nesta entrega: só o registro da equipe muda. Causa confirmada leva a comparar alternativas (custo, risco e prazo), e não a um plano pronto. O sistema confere os campos; se a causa é verdadeira, responde quem conferiu. Falta identificar a pessoa que registra, o que depende do login. CP-02: PARCIAL, o achado fica preso à cidade, mas a permissão por cidade depende do login. CP-03: NÃO APLICÁVEL, a entrega não compara nem ordena cidades.

## Cláusulas CP-02 e CP-03: posição estratégica e condições iguais

- [x] Textos em `docs/governance/`, idênticos aos aprovados, com referência em `CLAUDE.md` e `AGENTS.md`. A IA recebe a regra das duas.
- [x] A mediana não conta a cidade avaliada em nenhuma tela do módulo.
- [x] ISS por empresa e por pessoa ocupada aparecem do menor para o maior, com a ordem escrita ao lado e sem a palavra "melhor" como elogio.
- [x] A matriz usa as mesmas cidades nos dois eixos, mostra cobertura e ano, e tem lista equivalente ao gráfico.
- [x] Imposto do ano e total usam as mesmas cidades.
- [x] Nenhum valor em condições iguais aparece. A tela diz o que falta e em quantas cidades.
- [x] A conta recusa pago maior que devido, base zero, regime especial, arquivo incompleto e coluna fora do contrato, como CPF.
- [x] Trocar a cidade não exige mudar o código, e nenhum caso de Joinville aparece em outra.
- [ ] Dados e permissões separados por cidade. Depende do login por pessoa.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

CP-01: CONFORME. Finalidade: a matriz e a separação do imposto são P1, complementares; o caso do ISS segue P0. Evidência E1. CP-02: PARCIAL, falta separar dados e permissões por cidade. CP-03: CONFORME no que tem dado público; os modos com pagadores e com regras iguais estão BLOQUEADOS por falta de dado.

## Rodada ISS05E: oportunidades, práticas e tecnologia

- [x] Com Joinville, o módulo abre na matriz de oportunidades. Com outra cidade, abre no Resumo.
- [x] Cada linha da matriz diz o que se vê, com quem aprender, o que fazer agora e em que pé está a meta.
- [x] As seis perguntas novas do ISS ficam dentro do caso do ISS. ISS-H02a fica dentro de ISS-H02, e os resultados não se somam.
- [x] Cada pergunta tem o que a descartaria, como acompanhar e o que falta. Nenhuma promete ganho nem afirma causa.
- [x] As leituras do ISS ficam lado a lado, e a que não tem dado mostra o motivo, nunca zero.
- [x] Respostas aos Tribunais de Contas aparecem literais, com cidades, cobertura e ano. Opções diferentes não são somadas.
- [x] Sem resposta da cidade, não há comparação, e o silêncio nunca vira "Não".
- [x] As fichas de tecnologia não falam de receita e só geram meta de investigação, que a pessoa confirma.
- [x] O conector da NFS-e só lê, fica desligado sem certificado e marca resposta simulada como simulada.
- [x] Nenhuma ficha de Joinville aparece em outra cidade.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (29/12/2026).

CP-01: CONFORME. Finalidade P0. ISS-H02a é E1, porque há comparação de respostas; as outras cinco são E0. Todas levam a buscar dados. CP-02: PARCIAL, faltam permissões por cidade (login) e fichas para outras cidades. CP-03: CONFORME, sem nota única e sem posição nas práticas; a comparação em condições iguais segue BLOQUEADA, com 0 de 36 combinações prontas. Detalhes em [09](09-iss05e.md).

## Consultor da SEFAZ

- [x] Cada ficha tem fonte, link, período e limites, e aguarda a revisão da Pasta.
- [x] Os números da dívida ativa e da comparação das contas são refeitos por teste a partir dos dados do repositório.
- [x] A IA propõe uma meta de dívida ativa, com ponto de partida medido e alvo a validar pela Pasta.
- [x] A proposta não muda imposto, taxa ou alíquota nem cria desconto, e começa por descobrir a causa da alta do saldo.
- [x] A meta foi criada, medida e acompanhada pelas telas, em cópia.
- [x] Pergunta sem dado público recebe "não está disponível", sem estimativa.
- [x] O semáforo da SEFAZ não muda.
- [ ] Fichas revisadas por alguém da SEFAZ.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (28/12/2026).

CP-01: PARCIAL. Finalidade P0. Evidência E1: há sinal nos números, e a causa da alta do saldo não foi confirmada em Joinville. Falta a explicação da SEFAZ e a idade das dívidas. CP-02: PARCIAL, porque só Joinville tem fichas. CP-03: NÃO APLICÁVEL, sem posição nem nota entre cidades.

## Navegação pelos três módulos (29/12/2026)

- [x] As oito partes do módulo ficam no menu de Arrecadação, com os mesmos endereços de antes.
- [x] Cada caso tem página própria, com o próximo passo e a passagem para Gestão.
- [x] Criada a meta, a pessoa vai para a página dela em Gestão e consegue voltar ao caso.
- [x] Nenhum texto, número, ordem ou situação de caso mudou.
- [x] Aprovado por Rodrigo e conferido no site depois de publicado (PR 121, 29/12/2026).

CP-01: CONFORME. Finalidade P0: a mudança aproxima o caso da ação e não altera evidência nem recomendação. CP-02: PARCIAL, porque os casos seguem só de Joinville. CP-03: NÃO APLICÁVEL, sem posição nem nota nova entre cidades.

## Rodada v3.9: IPTU, legislação e alerta jurídico (31/12/2026)

- [x] A comparação de IPTU aparece como simulação, sem posição, com a mediana das outras cidades e quantas têm valor.
- [x] Toda falta de valor tem motivo. Zero só aparece quando a lei dá zero.
- [x] Os grupos de 33 e de 47 cidades têm medianas próprias, iguais às da pesquisa. O padrão segue 33.
- [x] As contagens de imóveis mostram data, fonte e cuidado, sem subtração entre elas.
- [x] Nenhuma lei aparece como conferida, e projeto de lei não aparece como lei.
- [x] O alerta do STF aparece só na cidade e nos imóveis atingidos, e não conclui sobre validade nem devolução.
- [x] A receita com a mesma regra não aparece em tela, rota nem resposta da IA.
- [x] Nenhuma tabela do banco mudou.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado (PR 136, 31/12/2026).

CP-01: CONFORME. CP-02: PARCIAL. CP-03: PARCIAL, com condições iguais BLOQUEADA. Detalhes em [10](10-rodada-v39.md).

## Tributos por mais de um ângulo (01/01/2027)

- [x] Cada tributo mostra juntos a regra de cobrança, quem paga, o valor por pagador e o valor por habitante, sem inflação.
- [x] Sem contagem pública de pagadores, aparece "Sem dado" e o que falta (ITBI, taxas e COSIP).
- [x] As 22 reduções do ISS foram refeitas a partir da lei de 2017 e do cadastro de 2026: 22 de 199 serviços, nenhum aumento.
- [x] O antes e depois compara Joinville só com cidades que seguem em 5% em todos os serviços do setor.
- [x] O resultado aparece mesmo quando não há efeito, com outras formas de fazer a conta e sem afirmar causa.
- [x] O arquivo de empresas guarda só totais por cidade.
- [x] Nenhuma recomendação de mudar alíquota. Nenhuma tabela do banco mudou.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado.

CP-01: PARCIAL. Finalidade P2, complementar: informa o efeito de mudanças já feitas, sem recomendar. Evidência E1. Faltam pagadores e receita por serviço, que só a Prefeitura tem. CP-02: PARCIAL, porque a comparação serve a qualquer cidade e as regras só foram escritas para Joinville. CP-03: PARCIAL, sem nota nem posição de competitividade; a contagem de empresas é aproximação.

## Rodada v4.0: cadastro novo de alíquotas e práticas (01/01/2027)

- [x] O arquivo do governo tem a data interna e a impressão digital gravadas, e refazer a carga dá o mesmo resultado.
- [x] As contas que usam as alíquotas foram refeitas e comparadas com as anteriores: nenhuma conclusão mudou.
- [x] A comparação com uma cidade mostra quantos serviços entram na conta, o ISS por habitante das duas e nenhum ranking.
- [x] Linha com data impossível não entra, e falta de alíquota não vira zero.
- [x] Cada prática nova foi lida na fonte e diz o que não prova. As que não abriram ficaram de fora.
- [x] Nenhuma recomendação de mudar alíquota. Nenhuma tabela do banco mudou.
- [x] PR aprovado por Rodrigo e conferido no site depois de publicado.

CP-01: PARCIAL. Finalidade P0 nas práticas e P2, complementar, nas alíquotas. Evidência: documentos e cadastro públicos; falta conferir como Joinville trabalha. CP-02: CONFORME, a comparação serve a qualquer cidade com cadastro. CP-03: PARCIAL, com condições iguais BLOQUEADA. Detalhes em [11](11-rodada-v40.md).

## Rodada v4.2: como as cidades trabalham o ISS (01/01/2027)

- [x] Nenhum documento entra duas vezes, e cada um tem tipo, data ou "sem data", fonte e limite.
- [x] Falta de documento aparece como "Não sabemos", nunca como falta da tarefa, e não há nota nem contagem por cidade.
- [x] Edital, contrato e demonstração dizem que não provam uso. Sistema de 2026 não explica a receita de 2025.
- [x] Os números do edital de São Bernardo não trocam a receita oficial nem viram pagadores.
- [x] Outra cidade não recebe o estudo de Joinville.
- [x] As duas perguntas novas cumprem a CP-01 e podem ser descartadas.
- [ ] PR aprovado por Rodrigo e conferido no site depois de publicado.

CP-01: PARCIAL. CP-02: PARCIAL. CP-03: PARCIAL, com condições iguais BLOQUEADA. Detalhes em [12](12-rodada-v42.md).
