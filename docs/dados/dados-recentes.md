# Dados oficiais mais novos que os dos índices

Levantamento de 28/12/2026. Os valores das 39 cidades estão em `frontend/src/data/dadosOficiaisRecentes.json` e aparecem nas telas do IDGM, do CSC e do IPS e na aba de comparação de cada Pasta. Não são notas desses índices e não entram na nota deles. Só entram no semáforo os que também estão em `docs/knowledge/indicadores/`.

| Indicador | Código | Fonte |
| :--- | :--- | :--- |
| Creche (0 a 3) e pré-escola (4 e 5) | tabela 10056 | [Censo 2022, IBGE](https://sidra.ibge.gov.br/tabela/10056) |
| Mortalidade infantil | tabela 2654 (mortes de menores de 1 ano) dividida pela 2612 (nascidos vivos) | [Registro Civil 2025, IBGE](https://sidra.ibge.gov.br/tabela/2654) |
| Água: atendimento e perdas | IAG0001 e IAG2013 | [SINISA 2026](https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa/resultados-sinisa/2026) |
| Esgoto: coleta e tratamento | IES0001 e IES2003 | SINISA 2026 |
| Lixo: coleta e recuperação | IRS0001 e IRS3010 | SINISA 2026 |
| Drenagem: parte da despesa e por habitante urbano | IFD0007 e IFD0008 | SINISA 2026 |
| Abandono no ensino médio, todas as redes | 3_CAT_MED | [Taxas de Rendimento 2025, Inep](https://download.inep.gov.br/informacoes_estatisticas/indicadores_educacionais/2025/tx_rend_municipios_2025.zip) |

Os dados do SINISA 2026 são de 2025. O esgoto de 2024 dessa base é igual ao do CLP 2026, o que confirma a mesma medida.

## Indicadores que só o IGMA trazia (28/12/2026)

Para refazer: `python3 -m backend.scripts.gerar_indicadores_igma_fonte --renaest arquivo.zip`.

| Indicador | Ano | Fonte | Joinville | IGMA |
| :--- | :--- | :--- | :--- | :--- |
| Crianças alfabetizadas, rede municipal | 2025 | [Inep, resultados e metas dos municípios](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/avaliacao-da-alfabetizacao/resultados/2025) | 66% | 66% |
| Câncer: tratamento em até 60 dias | 2025 | [Painel-Oncologia, DataSUS](http://tabnet.datasus.gov.br/cgi/dhdat.exe?PAINEL_ONCO/PAINEL_ONCOLOGIABR.def), atualizado em 15/12/2026 | 62,4% | 56,6% |
| Moradores em ruas com árvores | 2022 | Censo 2022, IBGE, tabela 6591 | 55,3% | 55,32% |
| Saúde bucal na atenção primária | set. 2026 | [Relatórios da APS, Ministério da Saúde](https://relatorioaps.saude.gov.br/) | 30,3% | 29,23% |
| Acidentes registrados por 100 mil hab. | 2025 | [Renaest, Ministério dos Transportes](https://dados.transportes.gov.br/dataset/renaest), arquivo de 12/11/2026 | 3.109,5 | 3.109,51 |

- **Câncer:** entram os casos da Lei 12.732/2012 com data de tratamento, pelo lugar de residência. Em Joinville, os casos sem data foram 38% em 2023, 57% em 2024 e 26% em 2025. Não reproduzimos o número do IGMA; ele acompanha melhor a conta que trata caso sem data como atraso, e por isso as medianas dele são bem menores.
- **Saúde bucal:** `pcCoberturaSbAps`. O IGMA bate com maio de 2026, em outra coluna do mesmo relatório (`pcCoberturaSbSf`). Joinville passou de 8,2% em junho para 20,2% em julho de 2025, sem mudar o número de equipes de 40 horas: conferir o motivo com a SES. O Relatório de Gestão de 2025 da Prefeitura cita 35%.
- **Acidentes:** sem posição (`naoComparavel`). Em 2025, Joinville registrou 383 acidentes por morte; Campos dos Goytacazes, 5. Ananindeua e Natal não têm registro e ficam nulas.

## Transparência e resposta ao cidadão (29/12/2026)

Para refazer: `python3 -m backend.scripts.gerar_transparencia avaliacoes_pntp_2026.xlsx avaliacao_cgu.xls`. Entram no semáforo da CGM.

| Indicador | Ano | Fonte | Joinville |
| :--- | :--- | :--- | :--- |
| Transparência do portal da Prefeitura | 2026 | [Atricon, dados abertos](https://pntp.atricon.org.br/dados-abertos/), `dados_pntp_2026.zip`, coluna `indice_final`, poder Executivo | 100% |
| Resposta ao cidadão e transparência | 2025/2026 | [CGU, Escala Brasil Transparente](https://mbt.cgu.gov.br/publico/avaliacao/escala_brasil_transparente/71), planilha de notas (`EBT___2025_2026`) | 8,85 |

- **Portal:** só a Prefeitura. O CLP usa a média com a Câmara, e os dois não se comparam. Campos dos Goytacazes, São Gonçalo, Santo André e Feira de Santana têm só a nota informada pela própria cidade.
- **CGU:** as Prefeituras podem contestar até 1º de janeiro de 2027; conferir de novo depois disso.

**Continua sem dado:** mortes prematuras por doenças crônicas (IDGM), expectativa de vida depois de 2010, áreas verdes, praças e cultura. O MonitorAr de 2025 não tem estação de Joinville. O ministério informa famílias em situação de rua que recebem o Bolsa Família (23 em dezembro de 2026), que não é o total de pessoas nessa situação.
