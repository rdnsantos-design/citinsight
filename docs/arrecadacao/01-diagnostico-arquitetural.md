# 01 Diagnóstico arquitetural

Base: `main` em `58e4801` (26/12/2026). Suíte do backend nesse commit: 239 testes aprovados.

## 1. Conclusão

O módulo cabe no CitInsight sem aplicação separada. Filtro de cidades, estatística com `n / N`, coleta do Siconfi e do IBGE, gráficos e barra lateral já existem. Falta guardar a receita **por tributo, por ano, com bruto e deduções**: a tabela atual só guarda um número por indicador e ano. A saída é criar tabelas novas, sem alterar as existentes.

## 2. O que será reaproveitado

| Componente | Onde está | Uso no módulo |
| :--- | :--- | :--- |
| Coletor do Siconfi (paginação, nova tentativa, pausa) | `backend/services/etl/ibge_siconfi.py`, `coletar_siconfi_dca` | Baixar a DCA; falta ler as contas por tributo |
| População do IBGE | mesmo arquivo, `coletar_populacao_ibge`; tabela `populacao_ibge` | Receita por habitante |
| Carga em blocos | `backend/services/etl/ingestao_lote.py` | Gravação das linhas |
| Arquivo oficial versionado + carga inicial | `backend/scripts/gerar_medicoes_oficiais.py`, `services/dados_oficiais.py` | Mesmo caminho para a receita por tributo |
| Seleção por faixa de habitantes ou cidades | `/api/v1/benchmark/faixa-populacional` e `/comparar`; `BenchmarkingView.tsx` | Filtro da comparação |
| Mediana, posição e cobertura | `backend/services/benchmark.py` | Reaproveitar o cálculo, sem o alvo P80 (ver seção 5) |
| Selo de cobertura | `ConfiancaBadge.tsx` | Mostrar `n / N` |
| Gráfico de série | `SeriesHistoricasView.tsx` (Recharts) | Evolução nominal e real |
| Navegação | `Sidebar.tsx` (`NAV_GROUPS`), `App.tsx` (`NavSection`) | Novo grupo "Arrecadação" |
| Metas e cobranças | `metas.py`, `cobrancas.py`, `FormularioMeta.tsx`, `BotaoCobrar.tsx` | Só a partir da S4, pela Gestão |

## 3. Lacunas do modelo atual

`medicoes_indicadores` tem uma linha por cidade, indicador e ano, com `valor` obrigatório. Por isso ela não comporta:

1. mês ou trimestre;
2. bruto, deduções e líquido lado a lado;
3. código da conta contábil, que muda ao longo do tempo;
4. ausência explícita (`null` com motivo);
5. data da coleta, versão do arquivo e retificação;
6. valor em dinheiro com precisão decimal (hoje é `Float`).

Também não existem índice de preços, indicadores econômicos (PIB, empresas, empregos), saldo da dívida ativa, legislação e alíquotas com vigência.

O documento E02-A sugere reaproveitar `medicoes_indicadores` para o valor anual e guardar as ausências à parte. O E02-B pede bruto, dedução, líquido, versão e tipo da receita, o que não cabe nela. Este plano segue o E02-B: a tabela nova é a única origem do número, e `medicoes_indicadores` só recebe uma cópia do indicador quando ele virar meta em Gestão (S4), para não haver dois valores para a mesma coisa.

**Grupo de comparação incompleto (corrigido no PR 1 da S1).** O cadastro inicial (`MUNICIPIOS_PUBLICOS_SEED`) tem 34 cidades, das quais só 32 na faixa de 500 mil a 1 milhão. Falta **São José do Rio Preto (3549805)**. O IBGE confirma 33 cidades em 2024 e em 2025. Os comparativos do CLP e do CSC já usam 33; o Siconfi e "Comparar Cidades" usam 32. O número 32 também está fixo em textos e em `backend/tests/test_etl_silver.py`.

## 4. Rotas e telas necessárias

Um arquivo de rotas novo, `backend/arrecadacao.py`, registrado como os de metas e cobranças. Todas as rotas são de leitura:

| Rota | Entrega |
| :--- | :--- |
| `GET /api/v1/arrecadacao/resumo` | Números do ano, por tributo, com posição, mediana e `n / N` |
| `GET /api/v1/arrecadacao/composicao` | Participação de cada tributo no total |
| `GET /api/v1/arrecadacao/serie` | Evolução nominal e real, total ou por habitante |
| `GET /api/v1/arrecadacao/comparacao` | Valor de cada cidade do filtro, por tributo e ano |
| `GET /api/v1/arrecadacao/qualidade` | Fontes, cobertura, ausências, alertas e data da coleta |

Parâmetros comuns: `codigo_base`, `ano`, `tributo`, `pop_min`/`pop_max` ou `codigos_pares`, `base=liquida|bruta`, `precos=nominal|real`.

Exemplo de item da resposta:

```json
{
  "tributo": "COSIP",
  "ano": 2025,
  "base": "liquida",
  "natureza": "oficial",
  "por_habitante": 89.86,
  "posicao": 21,
  "mediana_grupo": 109.79,
  "n": 32,
  "N": 33,
  "ausentes": [{"codigo_ibge": "3552205", "motivo": "nao_informado_na_dca"}],
  "alertas": ["deducao_alta"],
  "fonte": "Siconfi, DCA 2025, Anexo I-C",
  "coletado_em": "2026-12-26"
}
```

Na interface: um item "Arrecadação" na barra lateral, com abas **Resumo**, **Evolução**, **Comparar** e **Fontes e qualidade**. Reaproveita `Sidebar`, `ConfiancaBadge` e o filtro de "Comparar Cidades", que hoje está dentro de `BenchmarkingView.tsx` (1.404 linhas) e precisa ser separado em componente antes de ser usado em dois lugares.

## 5. Integração com o que existe

| Módulo | Relação |
| :--- | :--- |
| Gestão (metas, cobranças, implantação) | Nenhuma mudança na S1. Na S4, a Arrecadação envia um gap e lê a situação da meta |
| Semáforo da SEFAZ | Não muda. Receita tributária não entra no semáforo sem homologação |
| Visão da Prefeita | Visão própria do módulo na S2 |
| Assistente de IA | Nenhuma mudança na S1. Depois, recebe só números prontos do módulo |
| Comparar Cidades | Continua como está; o filtro é extraído sem mudar o comportamento |

**Cuidado no reaproveitamento.** `calcular_estatisticas_indicador` devolve também alvo P80, gap e `status_alvo`. Em tributo isso diria que arrecadar mais é "estar no alvo", o que contraria a regra de não estabelecer meta tributária. O módulo usa posição, mediana e cobertura, e não devolve alvo nem cor. "1º" quer dizer apenas maior valor.

## 6. Riscos técnicos

| Risco | Efeito | Resposta |
| :--- | :--- | :--- |
| Código das contas muda em 2018 e em 2022 | Série quebra ou soma conta errada | Tabela de correspondência por período, testada (doc 02) |
| População de 2019 a 2021 é anterior ao Censo, e 2023 não tem estimativa | Valor por habitante distorcido | Marcar a quebra; comparar cidades só a partir de 2022 (doc 07, D-03 e D-04) |
| `create_all` cria tabela, mas não altera a existente | Coluna nova não apareceria no Neon | Só tabelas novas |
| Coleta padrão usa a última população do banco | Gravar 2025 em `populacao_ibge` mudaria a próxima carga do Siconfi 2023 | Fixar o ano na chamada antes de carregar outros anos |
| Servidor gratuito dorme | Primeira abertura lenta | Carregar do arquivo versionado, sem coletar na abertura |
| MSC e DCA divergem em algumas cidades | Decomposição errada | Usar a MSC só onde ela fecha com a DCA (doc 03) |
| Cidade retifica a DCA | Número muda sem aviso | Lote de coleta com data e hash; o anterior é preservado |
| Repositório público | Publicação indevida | Só dados públicos agregados; brutos ficam fora do Git |
