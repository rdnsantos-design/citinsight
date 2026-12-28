# 06 Registro de decisões técnicas

Situação: **Regra** (definida pelo responsável do projeto) ou **Proposta** (aguarda homologação junto com o plano).

| Nº | Decisão | Motivo | Situação |
| :--- | :--- | :--- | :--- |
| T-01 | O módulo fica dentro do CitInsight | Filtro, coleta, estatística e navegação já existem | Regra |
| T-02 | Metas, ações e cobranças só em Gestão; o módulo envia o gap e lê a situação | Um só lugar para cada meta | Regra |
| T-03 | Grupo padrão de 33 cidades, com Joinville | IBGE 2024 e 2025 | Regra |
| T-04 | Grupo congelado pela população de 2025; revisão anual anunciada | Em 2026 são 34, com Boa Vista; mudar sozinho alteraria posições | Proposta |
| T-05 | Tabelas novas; nenhuma existente é alterada | Sem ferramenta de migração, é o caminho reversível. Diverge do E02-A, que reaproveita `medicoes_indicadores` | Proposta |
| T-06 | Lote com data e hash; leitura só do lote publicado | Retificações e volta atrás | Proposta |
| T-07 | Guardar bruto, deduções e líquido | Pedido do E02-A e do E02-B | Proposta |
| T-08 | Mostrar o líquido por padrão e avisar quando a dedução passar de 10% | Definição do E02-A; a receita do sistema já é líquida | Proposta |
| T-09 | COSIP fora do total e em bloco próprio | É contribuição com destino definido | Regra |
| T-10 | IRRF com explicação e fora de leitura de competitividade | É retenção, em boa parte da própria folha | Regra |
| T-11 | Série começa em 2019 | Conferida nas 33 cidades | Proposta |
| T-12 | Preço real pela média anual do IPCA, em preços do último ano | A receita entra ao longo do ano | Proposta |
| T-13 | Mostrar mediana e `n / N`; média só se pedida | Poucas cidades altas puxam a média | Proposta |
| T-14 | Sem alvo, cor ou P80 nos tributos | Não estabelecer meta sem homologação. O P80 vinha da especificação-base e do E02-A | Proposta, ver D-08 |
| T-15 | Posição por tributo, sem nota única. "1º" é só o maior valor | Ordenar um dado não é ranking sintético | Proposta |
| T-16 | Valor atípico recebe alerta e continua como na fonte | Corrigir seria inventar | Regra |
| T-17 | Arquivo oficial gerado no Git; bruto fora | Mesmo padrão do sistema; repositório leve | Proposta |
| T-18 | Alíquota informada à NFS-e separada da alíquota legal | Parâmetro não é prova da lei | Proposta |
| T-19 | Tabelas de legislação e perfis não são criadas na S1 | Metodologia não homologada | Regra |
| T-20 | Posição só com 17 ou mais cidades com dado | Regra da especificação-base, repetida no E02-A | Proposta |
| T-21 | MSC só é publicada onde o acumulado fecha com a DCA, com diferença de até R$ 1 | Critério do E02-B | Proposta |
| T-22 | Nenhum dado de contribuinte; dado da SEFAZ entra só agregado | Privacidade e sigilo fiscal | Regra |
| T-23 | S2 lida direto de arquivos oficiais no repositório, sem tabela no banco. Muda o desenho do doc 02 | São só de leitura; evita carga no banco de produção, responde mais rápido e desfazer é reverter o PR | Proposta |
| T-24 | Acumulado do ano só compara meses iguais; falta de um mês anula a soma | Soma parcial pareceria queda | Proposta |
| T-25 | Cidade só entra na comparação mensal se os 12 meses de 2025 baterem com a declaração anual (até R$ 1), tributo a tributo | Aplica a T-21 ao ano corrente, que ainda não tem declaração | Proposta |
| T-26 | Empregos pelo CEMPRE (pessoal ocupado), e não pelo Ministério do Trabalho | Mesma fonte e mesmo ano dos estabelecimentos | Proposta |
| T-27 | Na Visão da Prefeita, a diferença para a mediana aparece com o aviso de que não é meta nem dinheiro a recuperar | Regra contra meta tributária sem homologação | Proposta |
| T-28 | Comparação do acumulado entre cidades até o último mês que ao menos 80% do grupo já enviou; o acumulado da própria cidade vai até o último mês dela | Em 28/12/2026, novembro só tinha 14 de 33 cidades; outubro tem 32 | Proposta |
| T-29 | Alíquotas em duas leituras: com e sem as 7 cidades que informaram a mesma alíquota em 95% ou mais dos serviços | Com elas, Joinville não fica acima da mediana em nenhum serviço; sem elas, fica em 22. Não há como saber, pelo cadastro, se é a lei ou preenchimento padrão | Proposta |
| T-30 | Serviço com mais de uma alíquota na mesma cidade fica fora da mediana, com o motivo na tela | Escolher uma delas seria inventar | Proposta |
| T-31 | Casos de investigação em arquivo do repositório, com números calculados pelo servidor. Um teste avisa se o dado mudar a ponto de contrariar o texto | Texto é interpretação e precisa de revisão; número não pode ser digitado | Proposta |
| T-32 | Lista de alíquotas a rever: pelo menos 2 pontos abaixo da mediana do país, abaixo também do estado e do grupo, e sem mudança desde 2017 | Triagem simples e à vista na tela. Não é recomendação de aumento | Proposta |
| T-33 | Medianas do estado e do país guardadas como contagem de cidades por alíquota, e não cidade a cidade | O cadastro completo é grande; a contagem basta para a mediana e o gráfico | Proposta |
| T-34 | Peso dos setores na economia usa o PIB de 2021 | O IBGE ainda não abriu 2022 e 2023 por setor nas cidades | Proposta |
| T-35 | As 122 cidades novas ficam em arquivo, fora da tabela `municipios`. Brasília não entra | O cadastro alimenta Comparar Cidades, que não tem dados delas; Brasília soma impostos de estado e de cidade | Proposta |
| T-36 | A leitura da base começa em 2022 e usa empresas e filiais do IBGE só no ISS | É o ano do Censo, da divisão atual das taxas e da contagem atual de empresas. A renovação anual da licença acabou em 2010, então dividir taxas por empresa não mede pagadores | Proposta |
| T-37 | Todo caso de investigação cumpre a Cláusula Pétrea CP-01; o que não cumpre fica fora da tela e da IA | Propósito do módulo aprovado em 28/12/2026. Ver [docs/governance](../governance/README.md) | Regra |
| T-38 | Repasse do Simples Nacional nas 33 cidades, ao lado do ISS total e sem subtração. Crédito por optante fica fora | São duas fontes não conciliadas; o número de optantes pode incluir MEI | Proposta |
| T-39 | Mediana sempre das outras cidades, sem a avaliada, em todo o módulo. Resolve a D-02 | CP-02 e aceite do responsável em 28/12/2026. As posições não mudam. Nas alíquotas, sem as cidades repetidas, os serviços de Joinville acima da mediana passam de 22 para 37 (T-29) | Regra |
| T-40 | ISS por empresa e por pessoa ocupada em ordem crescente, sem chamar o menor de melhor | CP-03: são aproximações, e não pagadores. Joinville passa de 21º do maior para o menor a 13º do menor para o maior | Regra |
| T-41 | Matriz só no ISS, com três formas de contar. Eixos em escala que dobra | Só o ISS tem aproximação pública; Osasco espremeria as outras cidades numa escala comum | Proposta |
| T-42 | A conta em condições iguais existe no código, mas nenhuma rota devolve o valor | 0 de 33 cidades com base, devido e pago. Publicar daria um número inventado | Regra |
| T-43 | Cobertura mínima de 95% da receita e tolerância de R$ 1 para aceitar um arquivo | Proposta do ISS-04D | Proposta |
