# 10 Rodada v3.9

Pedido de Rodrigo de 31/12/2026: auditar o módulo e fazer só o que falta, sem reconstruir. Este documento é a auditoria e o relatório final. As evidências brutas ficam na pasta do Drive do projeto; o repositório guarda só os dados que as telas usam, com o endereço e o código de conferência de cada arquivo.

## O que mudou para quem usa

- **Caso do IPTU:** quantos imóveis a cidade tem, em cinco contagens que não se somam nem se subtraem, e seis perguntas de trabalho. A dos descontos de 2025 já tem sinal nos números.
- **Alíquotas, IPTU do mesmo imóvel:** quanto a regra de 2025 de cada cidade cobraria de 12 imóveis de exemplo com o mesmo valor no cadastro. É simulação e aparece assim.
- **Legislação (parte nova do menu):** onde está a lei de IPTU, ISS e taxas de 48 cidades e o que mudou ao longo do tempo em quatro delas.
- **Alerta jurídico:** o Tema 1.455 do STF aparece no caso do IPTU, na comparação de IPTU e em Legislação, a conferir pela PGM.
- **Todas acima de 500 mil (47):** um toque troca o grupo de 33 pelo de 47 cidades. O padrão segue sendo 33.

## Auditoria e resultado

| Pedido | Antes | Agora |
| :--- | :--- | :--- |
| ISS, i-Fiscal, i-GovTI, metas e cobranças | Feito | Mantido, com os testes anteriores |
| Matriz de oportunidades e fichas | Feito para o ISS | Feito também para o IPTU: seis perguntas (IPTU-H01 a H06) |
| Contagens de imóveis (IPTU04A) | Faltava | Feito |
| Regra de IPTU comparada (IPTU04D v0.5) | Faltava | Feito, só como simulação; terrenos fora |
| Práticas de IPTU de outras cidades | Parcial | Feito: 10 práticas com documento |
| Grupo de 47 cidades | Dava para montar à mão | Feito, com atalho; cada grupo tem a própria mediana |
| Coleta de leis (LEG01 v0.2) | Faltava | Feito: 234 documentos, nenhum conferido por jurista |
| Datas das leis (LEG02-A v0.1) | Só ISS de Joinville | Parcial: 20 mudanças em 4 cidades |
| Condições iguais | Estrutura para o ISS | Parcial: estrutura também para o IPTU. As contas "mesmo imóvel no mercado" e "receita com a mesma regra" existem, são testadas com cidades inventadas e estão bloqueadas nas telas e na IA |
| Alerta do Tema 1.455 | Faltava | Feito, só na cidade e nos imóveis atingidos |
| IA e passagem para metas | Feito | Ampliado: a IA recebe a simulação, as contagens e o alerta, com o que não pode concluir |
| Receita com a mesma regra, em valor | Bloqueado | Segue bloqueado: nenhuma cidade publica os dados |

## Reaproveitado

Páginas de caso, matriz, práticas, passagem para Gestão, filtro de cidades, regras da CP-01, mediana sem a cidade avaliada, leitura dos arquivos sem banco e visual aprovado. Nenhuma tela foi refeita.

## Código e banco

- **Banco:** nenhuma tabela, coluna ou carga nova.
- **Servidor:** `arrecadacao_iptu.py`, `arrecadacao_legislacao.py`, `services/condicoes_iguais_iptu.py`, `services/alertas_juridicos.py`. Mudaram `arrecadacao_investigacoes.py`, `arrecadacao.py` (só o texto da faixa sem limite de cima), `main.py` e as regras do assistente.
- **Telas:** `IptuMesmoImovel.tsx`, `LegislacaoArrecadacao.tsx`, `AlertaJuridico.tsx` e ajustes nas telas de casos, de alíquotas e no menu.
- **Voltar atrás:** reverter o pedido de mudança. Nada fica gravado.

## Dados incorporados

| Arquivo em `backend/data` | Conteúdo | Origem |
| :--- | :--- | :--- |
| `iptu_mesmo_imovel.json` | 48 cidades × 15 imóveis: 331 valores e 389 faltas, cada uma com motivo | IPTU04D v0.5 |
| `legislacao_tributaria.json` | 95 textos, 75 arquivos baixados sem texto conferido, 57 endereços e 7 projetos de lei | LEG01 v0.2 e LEG02-A v0.1 |
| `eventos_legislacao.json` | 12 mudanças em Joinville, 3 em São José dos Campos, 3 em Santo André e 2 em Vila Velha | LEG02-A v0.1 |
| `alertas_juridicos.json` | Tema 1.455 do STF e o que ele não diz | LEG02-A v0.1 e notícias oficiais |

Os dois primeiros são refeitos por `backend/scripts/gerar_iptu_comparado.py` e `gerar_legislacao_tributaria.py`.

## O que os números mostram

- **Casa de 100 m² com R$ 300 mil no cadastro:** R$ 1.500 em Joinville. A cidade do meio também fica em R$ 1.500 no grupo de 33 e em R$ 1.800 no de 47. Têm valor 11 de 33 e 21 de 47 cidades, com Joinville.
- **Loja de 250 m² com R$ 1 milhão:** R$ 15.000 em Joinville, contra R$ 6.210,34 (33) e R$ 12.000 (47). A distância depende muito do grupo, e por isso não há posição.
- **IPTU recebido por habitante em 2025:** R$ 441,84, 16º de 33.
- **Descontos no IPTU:** de 0,1% em 2024 para 5,2% em 2025. O motivo não é público. Não é perda.

## Divergências encontradas

- **Imóveis no cadastro:** o Joinville Cidade em Dados imprime 276.718, e a soma dos bairros dá 282.472. A tela mostra as duas.
- **Lei Complementar 389/2013:** as faixas de 0,5%, 0,65% e 0,8% vêm da pesquisa. O texto original não foi aberto nesta rodada, e o alerta diz isso.
- **Curitiba:** 389.560 imóveis na pesquisa e 389.535 na página da Prefeitura.
- **São José dos Campos:** a pesquisa cita ora a LC 697, ora a LC 699.
- **i-Fiscal:** o arquivo de 2025 não traz Joinville. Seguem as respostas sobre 2024.
- **Pergunta parecida:** a M04Q02800 tem outra redação nas cidades de São Paulo e não foi somada.
- **Contagem (MG):** a página do serviço de revisão não abriu; a prática aparece como não conferida na fonte.

## Testes

- `backend/tests/test_rodada_v39.py`: medianas dos dois grupos iguais às do relatório, motivo em toda falta, zero só quando a lei dá zero, sem posição, bloqueio em vez de estimativa, alerta só onde se aplica, cidade fora da pesquisa, estado das leis e o que vai para a IA.
- As contagens de casos nos testes antigos passaram de 13 para 19.
- Resultado da rodada completa: ver o pedido de mudança.
- Sete respostas da IA foram lidas em cópia. Duas estavam imprecisas; as regras foram corrigidas, e as duas perguntas, refeitas.

## Para demonstrar

1. Arrecadação, *IPTU: cadastro dos imóveis*: contagens e perguntas.
2. *Descontos no IPTU de 2025*: do sinal ao próximo passo e à meta em Gestão.
3. Alíquotas, *IPTU do mesmo imóvel*: trocar o imóvel e o grupo de 33 para 47.
4. Legislação: o que mudou em Joinville.

## Pendências e próximos passos

1. **PGM:** parecer sobre o artigo 17 da LC 389/2013 e o IPTU de 2027, cujo primeiro vencimento é 11/01/2027.
2. **SEFAZ:** motivo dos descontos de 2025, imposto lançado e pago por ano, imóveis tributados e isentos, andamento do contrato 223/2025.
3. **Conferência jurídica** das leis, a começar por Joinville. Sem ela nada passa a "conferido".
4. **Preço de venda comparado ao cadastro**, por tipo de imóvel, para liberar a comparação do mesmo imóvel no mercado.
5. **Datas das leis** das outras 44 cidades.

## Conformidade

- **CP-01: CONFORME.** Finalidade P0. IPTU-H02 e H03 são E1; as outras quatro são E0. Todas levam a buscar dados, e nenhuma propõe imposto maior.
- **CP-02: PARCIAL.** Cálculos, grupos, legislação e alertas valem para qualquer cidade; os casos escritos seguem só de Joinville.
- **CP-03: PARCIAL.** Mediana sempre das outras cidades, sem posição nem nota única. A comparação em condições iguais segue **BLOQUEADA** por falta de dados.
