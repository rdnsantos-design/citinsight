# 02 Proposta de modelo de dados

Só tabelas novas, com `codigo_ibge` em texto de 7 dígitos. Nenhuma coluna ou tabela atual muda. Dinheiro em `Numeric(18,2)`, não em `Float`.

## 1. Tabelas da S1

### `arrecadacao_lotes`: cada coleta feita

| Campo | Tipo | Observação |
| :--- | :--- | :--- |
| `id` | inteiro | |
| `conjunto` | texto | `DCA_IC`, `IPCA`, `MSC` |
| `fonte`, `url` | texto | |
| `coletado_em` | data e hora | |
| `sha256` | texto | Do arquivo gerado |
| `metodo_versao` | texto | Versão da correspondência de contas |
| `situacao` | texto | `carregado`, `publicado`, `substituido` |

A leitura usa o lote `publicado` de cada conjunto. Voltar atrás é republicar o anterior.

### `receitas_tributarias`: um valor por cidade, período e tributo

| Campo | Tipo | Observação |
| :--- | :--- | :--- |
| `id`, `lote_id` | inteiro | |
| `codigo_ibge` | texto(7) | FK `municipios` |
| `periodo` | texto(7) | `2025` ou `2025-12` |
| `tributo` | texto | `IPTU`, `ISS`, `ITBI`, `IRRF`, `TAXAS`, `COSIP`, `TOTAL_IMPOSTOS_TAXAS` |
| `origem` | texto | `total` na DCA; `principal`, `multas_juros`, `divida_ativa` na MSC |
| `conta_codigo` | texto | Código original |
| `valor_bruto`, `deducao_fundeb`, `outras_deducoes`, `valor_liquido` | numérico, aceita `null` | |
| `situacao_dado` | texto | `informado`, `nao_informado_na_dca`, `nao_coletado` |

Os alertas (`variacao_atipica`, `deducao_alta`, `soma_nao_fecha`) são calculados na consulta, e não gravados: mudar um limite não exige nova carga.

Chave única: `lote_id + codigo_ibge + periodo + tributo + origem`. O período é texto porque, no PostgreSQL, uma chave com mês `null` aceitaria linhas repetidas.

`TOTAL_IMPOSTOS_TAXAS` é a conta 1.1, impostos, taxas e contribuições de melhoria. **Não inclui a COSIP**, que é contribuição e aparece separada.

### `arrecadacao_populacao`

`lote_id`, `codigo_ibge`, `ano`, `populacao`. Mudança em relação ao plano, que previa usar `populacao_ibge`: a carga do Siconfi lê de lá a população mais recente, e incluir 2025 alteraria os valores por habitante de 2023 já publicados.

### `indices_precos`

`lote_id`, `indice` (`IPCA`), `periodo` (`2025-12`), `numero_indice`. O valor real usa a média do ano, porque a receita entra ao longo dos 12 meses.

### Correspondência de contas (arquivo em código, com teste)

| Tributo | 2015 a 2017 | 2018 a 2021 | 2022 em diante |
| :--- | :--- | :--- | :--- |
| IPTU | 1.1.1.2.02.00.00 | 1.1.1.8.01.1.0 | 1.1.1.2.50.0.0 |
| ISS | 1.1.1.3.05.00.00 | 1.1.1.8.02.3.0 | 1.1.1.4.51.1.0 |
| ITBI | 1.1.1.2.08.00.00 | 1.1.1.8.01.4.0 | 1.1.1.2.53.0.0 |
| IRRF | 1.1.1.2.04.00.00 | 1.1.1.3.03.0.0 | 1.1.1.3.03.0.0 |
| Taxas | 1.1.2.0.00.00.00 | 1.1.2.0.00.0.0 | 1.1.2.0.00.0.0 |
| COSIP | 1.2.3.0.00.00.00 | 1.2.4.0.00.0.0 | 1.2.4.0.00.0.0 |
| Total | sem conta única | 1.1.0.0.00.0.0 | 1.1.0.0.00.0.0 |

De 2019 a 2025, conferida nas 33 cidades. De 2015 a 2018, só em Joinville: por isso a S1 começa em 2019. Até 2017, multas, juros e dívida ativa ficavam em contas separadas (família 1.9): usar só a conta da tabela criaria um salto falso em 2018. O E02-A soma essas contas, mas marca o resultado como provisório.

> **Mudança na S2 (28/12/2026, T-23):** receita mensal, saldo da dívida ativa e indicadores econômicos ficam em arquivos de `backend/data/`, lidos direto pela API. As tabelas abaixo ficam como desenho para quando houver dado da SEFAZ ou volume maior.

### MSC mensal (S2): mesma tabela, outras origens

O último dígito da natureza da receita diz a origem: 1 principal; 2, 5 e 6 multas e juros; 3 principal da dívida ativa; 4, 7 e 8 multas e juros da dívida ativa. Conta 6212 soma, 6213 deduz. O fluxo do mês (`period_change`) pode ser somado; o saldo acumulado (`ending_balance`), nunca.

### `saldos_divida_ativa` (S2)

`lote_id`, `codigo_ibge`, `ano`, `prazo` (`curto`, `longo`), `valor` (aceita `null`), `situacao_dado`. Fonte: DCA, Anexo I-AB. É estoque, não receita: fica em tabela própria e não se soma à arrecadação.

## 2. Indicadores econômicos e unidades pagadoras (S2)

### `indicadores_economicos`

`lote_id`, `codigo_ibge`, `periodo`, `indicador`, `valor` (aceita `null`), `unidade`, `natureza`, `situacao_dado`.

| Indicador | Fonte | Natureza |
| :--- | :--- | :--- |
| PIB e valor adicionado | IBGE, PIB dos Municípios | oficial |
| Unidades locais e pessoal ocupado | IBGE, CEMPRE | **aproximação**: não é número de contribuintes |
| Vínculos formais | Ministério do Trabalho, estoque de dezembro | **aproximação** |
| Imóveis e domicílios | Censo e SEFAZ | aproximação ou oficial, conforme a origem |
| Contribuintes ativos e pagantes | SEFAZ, só totais | oficial interno |

`natureza` vale `oficial`, `aproximacao`, `estimativa` ou `simulacao`, e a tela sempre mostra. A divisão só usa receita e unidade do **mesmo ano**. População: `arrecadacao_populacao`.

## 3. Legislação, alíquotas e vigência (S3: desenho, sem criar agora)

| Tabela | Conteúdo |
| :--- | :--- |
| `fontes_legais` | cidade, tipo e número da norma, URL, publicação, data da consulta, hash, situação da conferência |
| `regras_tributarias` | fonte, artigo ou anexo, tributo, serviço da LC 116, regime, base, alíquota ou valor fixo, isenção |
| `aliquotas_parametrizadas` | cópia do que a cidade informou ao sistema nacional da NFS-e, separada da lei |

Cada regra tem **duas datas**: a vigência legal (`vale_de`, `vale_ate`) e o registro no sistema (`registrado_em`, `substituido_em`). Assim é possível responder "qual era a alíquota em junho de 2025" e "o que o sistema mostrava em janeiro de 2027". Conflito entre fontes mantém as duas e bloqueia a publicação.

`aliquotas_parametrizadas` nunca preenche `regras_tributarias`: parâmetro de sistema não é prova da lei.

Perfis de empresa, pesos e resultados simulados (`tax_profile`, `reference_weights`, `tax_profile_result`, `policy_event`) ficam fora do modelo até a metodologia ser homologada.

## 4. Volume

S1: 35 cidades (as 33, Blumenau e Caxias do Sul) × 7 anos × 7 tributos = 1.715 linhas por lote. MSC mensal: 33 × 12 × 6 tributos × 3 origens = 7.128 linhas por ano. Ambos cabem no banco atual.
