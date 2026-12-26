# 03 Mapeamento dos arquivos recebidos

Nove arquivos, recebidos em 26/12/2026 na pasta CitInsight-Arrecadacao do Google Drive. Oito foram abertos e conferidos. O nono, o pacote E02-B (22,6 MB), passa do limite de leitura do conector: usei o relatório dele e conferi os números principais direto no Tesouro.

## 1. Arquivos e destino

### Etapas E01, E02-A e E02-B

| Arquivo | Conteúdo | Conferência | Uso | Onde guardar |
| :--- | :--- | :--- | :--- | :--- |
| Catálogo de Fontes v0.1 (E01, `.xlsx`) | 13 fontes, testes, DCA 2025 de 10 cidades em valor **bruto** | Substituído pelo E02-A no critério de receita e no grupo de cidades | Referência das fontes | Arquivos do projeto |
| Alinhamento arquitetural (E02-A, `.md`) | O que manter, mudar e tirar; divergências | Lido; base das decisões do doc 06 | S1 | Arquivos do projeto |
| Dados tributários (E02-A, `.zip`, 952 arquivos) | DCA de 157 cidades (2021 a 2025), população, PIB, IPCA, renda | Hashes conferem. Nas 33 cidades, 2023 a 2025, **1.979 de 1.980 valores iguais** à minha coleta; a exceção é o sinal de uma dedução do FPM de Feira de Santana | Conferência da S1; ampliação na S2 | Arquivos do projeto |
| Relatório técnico (E02-B, `.md`) | MSC, dívida ativa, empresas, empregos, leis | Lido; números principais conferidos (seção 2) | S2 | Arquivos do projeto |
| Dados complementares (E02-B, `.zip`) | Extratos do relatório | **Não aberto** | S2 | Arquivos do projeto |
| Benchmark das 33 cidades (`.csv`) | Receita de 2025 por cidade, réguas econômicas, dívida ativa | **231 de 231** valores de receita iguais à minha coleta | Conferência da S1 e da S2 | Pode ir ao Git (30 KB) |
| Especificação-base v3 (`.md`) | Texto deste projeto | Já substituída por versão mais nova | Nenhum | Arquivos do projeto |

### Etapa E02-C: metodologia e pacote (65 arquivos, 37,3 MB)

| Arquivo | Conteúdo | Conferência | Uso | Onde guardar |
| :--- | :--- | :--- | :--- | :--- |
| Metodologia E02-C v0.1 (`.md`) | Diretriz, método, cenários e etapas | Igual à cópia do pacote | Base das S3 e S5 | Arquivos do projeto |
| `grupo_padrao_500mil_1milhao_2025.csv` | 33 cidades, população 2024 e 2025 | **Confere** com o IBGE, código a código | S1 | Pode ir ao Git (1,4 KB) |
| `catalogo_legislacao_33.csv` | Norma candidata por cidade | Endereços, sem conferência de vigência | S3 | Arquivos do projeto |
| `evidencias_acesso_legislacao.csv` | Resultado do acesso a 59 endereços | Registro técnico | S3 | Arquivos do projeto |
| `fontes_legais_semente.tsv` | Lista inicial de endereços | Insumo do anterior | S3 | Arquivos do projeto |
| `nfse_aliquotas_33_snapshot_20260903.csv` | 8.449 linhas informadas à NFS-e | Arquivo nacional baixado de novo: hash igual | S3 | Arquivos do projeto |
| `nfse_aliquotas_33_ativas_20260903.csv` | 7.299 linhas ativas, 24 cidades | **Confere** (recontado) | S3 | Arquivos do projeto |
| `nfse_cobertura_33.csv` | Cobertura por cidade | 9 cidades sem registro | S3 | Arquivos do projeto |
| `nfse_dicionario_servicos_20260122.csv` | 338 serviços | Revisão de 2026 | S3 | Arquivos do projeto |
| `nfse_perfis_exploratorios_20260903.csv` | 8 serviços comparados | Média e mediana diferem (doc 07, D-06) | Só ilustração | Arquivos do projeto |
| `nfse_metadados.json` | Origem e hash | Confere | S3 | Arquivos do projeto |
| `brutos/legal/` (47) e Anexo B | Páginas e PDFs de leis | Cópia, sem validade jurídica conferida | S3 | Fora do Git |
| `scripts/` (4) | Triagem | Não são da aplicação | Consulta | Arquivos do projeto |

## 2. O que os dados oficiais mostram

DCA de 2019 a 2025, Anexo I-C, das 33 cidades: 231 combinações de cidade e ano, todas com resposta.

| Tributo | Cobertura | Ausências |
| :--- | :--- | :--- |
| IPTU, ITBI, taxas, total | 33 de 33 em todos os anos | nenhuma |
| ISS | 33; 32 em 2019, 2020 e 2023 | Belford Roxo |
| COSIP | 32 em todos os anos | Sorocaba |
| IRRF | 33; 32 em 2020; 30 em 2022 | São Gonçalo (2020 e 2022); Nova Iguaçu e Aparecida de Goiânia (2022) |

### Receita por habitante, 2025, valor líquido

| Tributo | Joinville | Posição | Mediana do grupo |
| :--- | ---: | :--- | ---: |
| Impostos e taxas (sem COSIP) | R$ 1.998,38 | 13º de 33 | R$ 1.674,71 |
| ISS | R$ 866,23 | 12º de 33 | R$ 766,64 |
| IRRF | R$ 473,59 | 2º de 33 | R$ 262,88 |
| IPTU | R$ 441,84 | 16º de 33 | R$ 385,39 |
| ITBI | R$ 178,11 | 10º de 33 | R$ 127,51 |
| COSIP | R$ 89,86 | 21º de 32 | R$ 109,79 |
| Taxas | R$ 38,60 | 31º de 33 | R$ 113,09 |

Posição 1 é o maior valor, sem juízo de bom ou ruim. O IRRF vem do imposto retido pela própria Prefeitura, em boa parte da folha: não mede competitividade.

### Joinville, impostos e taxas (sem COSIP), líquido

| Ano | R$ milhões | R$ milhões, preços de 2025 |
| :--- | ---: | ---: |
| 2019 | 612,0 | 857,0 |
| 2020 | 647,8 | 879,0 |
| 2021 | 766,0 | 959,6 |
| 2022 | 872,9 | 1.000,7 |
| 2023 | 1.024,6 | 1.123,0 |
| 2024 | 1.178,5 | 1.237,6 |
| 2025 | 1.328,0 | 1.328,0 |

Preços de 2025 pela média anual do IPCA.

### Principal x dívida ativa (MSC, dezembro de 2025)

Conferência própria nas 33 cidades: o valor líquido da MSC fecha com a DCA em **32 de 33**. Belford Roxo diverge. O E02-B aponta ainda diferença na separação entre bruto e dedução em Niterói e no IRRF de Aparecida de Goiânia; no líquido, as duas fecham.

| Parte da receita que veio de dívida ativa | Joinville | Posição | Mediana (32 cidades) |
| :--- | ---: | :--- | ---: |
| Impostos e taxas | 5,6% (R$ 73,8 milhões) | 20º | 6,2% |
| IPTU | 16,0% (R$ 47,0 milhões) | 23º | 20,0% |
| ISS | 4,4% (R$ 25,4 milhões) | 5º | 2,4% |

Percentual alto pode ser boa recuperação ou muito atraso acumulado: sozinho, não mede eficiência.

O saldo de dívida ativa tributária de Joinville (DCA, Anexo I-AB) foi de R$ 518,0 milhões em 2023, R$ 599,1 milhões em 2024 e R$ 832,2 milhões em 2025. A causa da alta de 38,9% no último ano não está nos dados públicos. Só 11 das 33 cidades publicaram as duas contas em 2025, então não há comparação confiável de saldo.

## 3. Valores atípicos: marcar, sem corrigir

- Londrina, IRRF: queda de 99% em 2023 e volta em 2024.
- Aparecida de Goiânia, COSIP: alta de 449% em 2025.
- Ananindeua, IPTU, IRRF e taxas: alta de 112% em 2024.
- Campos dos Goytacazes e Vila Velha, IRRF: altas de 264% e 212% em 2020.
- Joinville, taxas: alta de 81% em 2025.
- Joinville, COSIP: 43,8% do valor bruto foi deduzido em 2025.
- Feira de Santana e Belford Roxo: em 2025, a soma dos tributos fica 9,1% e 7,9% abaixo do total.

## 4. Importação e atualização

1. **Primeira carga:** um script gera `backend/data/receitas_tributarias.json` a partir da API oficial. Os arquivos E02-A e o benchmark servem de prova: o resultado precisa bater com eles.
2. **Brutos fora do Git.** Os três pacotes somam 66 MB, contra 17 MB de todo o histórico do repositório. Ficam nos arquivos do projeto e no Google Drive. SHA-256 do E02-A: `e06f6d62b7350f70a357d7c4ada903d46730b44eada8ff77b09aa254bae79552`; do E02-C: `b7b09bbfa3deebcf03235e80b2cd19098148d1695677db6edc638b89d5f5927b`.
3. **Atualização anual (DCA):** rodar o script, comparar com o lote anterior, revisar diferenças em PR e publicar.
4. **Atualização mensal (MSC, S2):** mesma API do Siconfi. Separa principal, multas e dívida ativa. Fecha com a DCA em 32 das 33 cidades em dezembro de 2025. O acumulado do ano só é publicado depois dessa conferência. A API aceita uma consulta por segundo.
5. **IPCA e população:** API do IBGE, junto com a DCA.
6. **NFS-e:** guardar cada arquivo publicado com data e hash; a versão nova não apaga a anterior.
