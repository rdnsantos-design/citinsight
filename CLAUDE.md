# CLAUDE.md — CitInsight

Instruções permanentes para qualquer sessão de desenvolvimento neste repositório.

## 1. O produto

**CitInsight** é uma plataforma de governança municipal, inteligência executiva e benchmarking nacional.

- **Município-foco:** Joinville (SC), código IBGE `4209102`. A arquitetura atende qualquer município brasileiro pelo código IBGE.
- **Unidade de referência:** SITEC.
- **Objetivo final:** assistente executivo em tempo real para as reuniões de colegiado da Prefeita com os titulares das Pastas, com contexto completo da cidade, métricas, OKRs/Congress e comparativos.
- **Frontend publicado:** https://citinsight.netlify.app/ (Netlify). **Backend:** FastAPI no Render, com PostgreSQL no Neon.

## 2. Regras de Ouro (nunca violar)

1. **"Pastas", nunca "Secretarias"**, na interface e na documentação. Nomes técnicos antigos no banco e na API (`secretarias`, `secretaria_responsavel_id`) ficam só por compatibilidade.
2. **Zero dados inventados; `null` explícito.** Dado ausente permanece `null` e nunca vira `0`. Casos ativos:
   - Ouvidoria 2025: `recortePorBairro: null`.
   - REM-F (Folha de S.Paulo): `nota_oficial_remf: null` (paywall).
   - IEGM (TCE-SC): a nota de Joinville existe para 2023 e 2024 (`backend/data/iegm_municipal.json`). O arquivo oficial de SC de 2025 está vazio. Nunca apresentar a média estadual como nota de Joinville.
   - IDEB (Inep): ciclo bienal (2019, 2021, 2023, 2025). Proibido interpolar anos pares.
3. **Competências externas separadas.** Indicadores fora do controle direto da Prefeitura (TJSC, CNJ, INSS, ENEM/rede estadual, operadoras Anatel) nunca penalizam os contadores da Pasta.
4. **`n / N` e `safra_referencia` sempre visíveis** junto de médias e medianas. Valores de escala são comparados sempre *per capita* (R$/hab).
5. **Fluxo seguro.** PRs pequenos, reversíveis e não destrutivos. Rodar todas as verificações da seção 4 antes de concluir.
6. **Comunicação com o responsável pelo projeto:** em português, linguagem direta, jargão só com explicação, opções claras e uma recomendação objetiva a cada etapa.

7. **Arrecadação: Cláusula Pétrea CP-01 v1.0** (aprovada em 28/12/2026). Ler `docs/governance/CitInsight_Arrecadacao_Clausula_Petrea_v1.0.md` antes de qualquer trabalho no módulo e ao retomá-lo.
   - Propósito permanente: achar oportunidades de melhorar a arrecadação por processos, práticas, ferramentas, treinamento e informação (P0). Competitividade (P1) e política tributária (P2) são complementares, sem recomendação automática.
   - Ordem: comparar números → igualar condições → escolher cidades candidatas → estudar como trabalham → conferir em Joinville → propor ação. Sem dado, `BUSCAR_DADOS`; nunca ganho estimado a partir da diferença.
   - Nenhuma decisão técnica muda o propósito sem aprovação explícita do responsável. Contradição se aponta, não se resolve em silêncio.
   - Cada entrega registra `CP-01: CONFORME / PARCIAL / BLOQUEADO / NÃO APLICÁVEL`, a finalidade, a evidência e o que falta.
   - Também valem, e completam a CP-01: **CP-02 v1.0**, servir a qualquer cidade (`docs/governance/CitInsight_Clausula_Petrea_CP02_v1.0.md`), e **CP-03 v1.0**, competitividade e posicionamento (`docs/governance/CitInsight_Clausula_Petrea_CP03_v1.0.md`), aprovadas em 28/12/2026. A mediana é sempre das outras cidades, sem a avaliada. Empresa registrada e pessoa ocupada não são pagadores: lista do menor para o maior, sem chamar de melhor. Sem nota única entre desempenho, competitividade e eficiência. Registrar as três em cada entrega.

## 3. Segredos e variáveis de ambiente

Nunca commitar, exibir valores nem expor no frontend. Se faltar alguma, informar apenas o nome.

| Variável | Uso |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL (Neon). Sem ela, `backend/database.py` usa SQLite local. |
| `GEMINI_API_KEY` | LLM do assistente, só em `backend/services/assistant.py`. Sem ela, resposta determinística. |
| `GEMINI_MODEL` | Opcional: troca o modelo do Gemini sem mudar o código. Padrão: `gemini-3.5-flash-lite`. O Google retira modelos antigos; quando isso acontece, o assistente cai na resposta determinística. |
| `COLEGIADO_MODEL` | Opcional: troca o modelo do Colegiado. Padrão: `gemini-3.8-flash`. O leve, usado no resto, juntava Pastas sem relação com a pergunta. |
| `ETL_ADMIN_TOKEN` | Protege o disparo de ETL pelo cabeçalho `X-ETL-Token`. Leituras seguem abertas. |
| `EXIGIR_CODIGOS` | Interruptor dos dois códigos abaixo. Vazio (padrão desde 25/12/2026, a pedido de Rodrigo): o consultor e as metas funcionam sem código, também para editar. `sim`: volta a exigir. Religar antes de divulgar o site ou de outra pessoa usar. Não afeta `ETL_ADMIN_TOKEN`. |
| `METAS_CODIGO` | Código da equipe central que edita as metas, enviado em `X-Metas-Codigo`. Mínimo de 12 caracteres; sem ele, a edição fica desativada. |
| `ASSISTENTE_CODIGO` | Código para usar o assistente e ler as metas, enviado em `X-Assistente-Codigo`. Mínimo de 12 caracteres; sem ele, os dois ficam fechados no servidor publicado e livres no SQLite local. `METAS_CODIGO` também abre a leitura das metas. |
| `VITE_API_URL` | Endereço público da API usado pelo frontend. Não é segredo. |

## 4. Comandos de verificação

A partir da raiz do repositório:

```bash
pip install -r backend/requirements.txt
python -m pytest backend/tests -q
python -m compileall -q backend
npm install
npm run lint
npm test
npm run build
npm run test:telas   # precisa das dependências do backend e do Chrome
```

- `npm run lint` é a checagem de tipos (`tsc --noEmit`); não há ESLint.
- `npm run test:telas` abre cada endereço num Chrome de verdade (computador e celular), com a API local e um banco SQLite novo, e confere que não há erro (`frontend/e2e/`). `PYTHON` indica outro Python; `PLAYWRIGHT_CHANNEL` indica outro navegador.
- `npm test` abre as telas principais num navegador simulado, sem servidor (`frontend/src/testes/`). O `vitest` fica na versão 3: com a 4 ou a 5, o `npm install` falha neste repositório.
- O CI (`.github/workflows/ci.yml`) roda em push e PR para `main`, com Python 3.11 e Node 22.
- `httpx2` está em `backend/requirements.txt` porque o `TestClient` do Starlette atual o exige; sem ele, 6 arquivos de teste não carregam.
- Não há `package-lock.json` versionado; o `npm install` pode gerar um. Não commitar sem decisão explícita.

## 5. Mapa do código

- `backend/main.py`: rotas da API. `backend/metas.py`: metas compartilhadas. `backend/cobrancas.py`: cobranças da prefeita e respostas das Pastas. `backend/acesso.py`: conferência dos códigos de acesso. `backend/models.py`: tabelas. `backend/database.py`: conexão.
- `backend/cidade_gestao.py`: a cidade de cada meta, indicador do dia a dia, cobrança, implantação e resumo (`cidade_ibge`). Toda consulta nova a essas tabelas filtra por ela. Sem o parâmetro `cidade_ibge`, vale Joinville; cidade fora de `CIDADES_COM_GESTAO` é recusada, porque as Pastas (`secretarias`) e as prioridades do ano ainda são só de Joinville. As telas não enviam a cidade.
- `backend/migracoes.py`: ajusta tabelas que já existem, porque `create_all` só cria as que faltam. Roda ao iniciar, em uma transação, e não faz nada com o banco em dia. Coluna nova em tabela existente entra ali, com padrão no banco, para a versão anterior do servidor continuar funcionando.
- `backend/services/assistant.py`: assistente IA (`POST /api/v1/assistant/chat`).
- `backend/services/colegiado.py` (`POST /api/v1/assistant/colegiado`), `frontend/src/views/ColegiadoView.tsx` e `components/colegiado/`: a IA responde sobre todas as Pastas e a Arrecadação, só com uma lista de fontes numeradas montada pelo servidor. Primeiro escolhe as fichas pelo título; depois responde. O servidor confere cada número com a fonte citada, pede nova resposta uma vez e retira a frase que não bate; frase sem fonte aparece como sugestão. Fonte nova entra como `_fonte(...)` e, se abrir em outra tela, em `telaDaFonte`. A conferência é de números, não do sentido da frase. A conversa fica só na aba aberta (`data/colegiadoStore.ts`). Só Joinville.
- `backend/services/etl/`: coletores e parsers oficiais; `ingestao_lote.py` é o motor de carga em lote.
- `backend/services/{governanca,governanca_seed,okrs,visao_prefeita,indices,planilhas_indices,matriz_impacto}.py`: governança, OKRs e índices.
- `frontend/src/navegacao/`: endereço de cada tela. `rotas.ts` lê e monta os endereços, `navegador.ts` cuida do Voltar, do Avançar e da rolagem, e `LinkInterno.tsx` é o link entre telas. Tela ou aba nova entra em `rotas.ts` e em `e2e/telas.spec.ts`. Endereço já publicado não muda. A cidade escolhida ainda não fica no endereço: um link abre sempre em Joinville.
- Cada tela é baixada só quando alguém abre (`navegacao/telaSobDemanda.ts`). Tela nova entra em `App.tsx` por `telaSobDemanda`, nunca por `import` direto. Dado grande que só uma tela usa não deve ser importado por `services/api.ts`, `context/` ou `App.tsx`, que entram na abertura do site.
- Celular: as regras gerais ficam em `frontend/src/index.css` (altura de botão e campo, letra mínima de 12px, borda que esmaece em tabela que rola para o lado). Tabela larga fica sozinha dentro de `overflow-x-auto`, sem texto junto; com o nome da linha na primeira coluna, usa também `coluna-fixa`. Grupo de botões usa `flex-wrap`. `e2e/telas.spec.ts` confere que cada tela cabe em 360px.
- `frontend/src/components/Protecao.tsx`: se uma parte da tela falhar, mostra um aviso no lugar dela e mantém o resto. Envolver com ela todo bloco novo que busca dados ou que não é essencial à tela.
- `frontend/src/views/`: telas (`VisaoPrefeitaView`, `PastasEMetasView`, `PastaDetailView`, `IndicesView`...). Pastas e metas tem três abas: Situação (`components/pastas/`), Metas e projetos (`OkrsView`) e Indicadores e ações (`GovernancaView`). Os blocos da Visão da Prefeita ficam em `components/prefeita/`. A sugestão da IA nunca aparece antes dos fatos: fica atrás de *Ver a sugestão da IA*, na Visão, no passo 1 da implantação (`components/implantacao/PassoPrioridades.tsx`: os cinco piores em destaque e a lista dos demais, com ordem e filtros) e nas decisões do acompanhamento (`components/prefeita/Placar.tsx`).
- `components/caminho/`, `StatusBancoView` (`/status-do-banco`) e `data/caminhoDoIndice.{json,ts}`: ligação entre índice, indicador estratégico, indicador operacional da FEPESE e meta. *Do índice à meta* é a primeira aba de Indicadores e ações. As ligações, a situação e a origem ficam em `backend/data/fepese_ligacoes.json`; depois de mudar esse arquivo, ou as notas da implantação, rodar `python3 -m backend.scripts.gerar_caminho_indice`, que refaz também `coberturaFepese.json`, usado nas páginas das Pastas. São leitura nossa, a confirmar com a FEPESE e as Pastas. Coleta só vira `AUTOMATICA` com confirmação da FEPESE, e nome de sistema interno da Prefeitura não entra, porque o repositório é público. Os indicadores que propomos para o que falta ficam em `frontend/src/data/propostasDeIndicadores.json`, com o mesmo cuidado: todo assunto sem pergunta e toda pergunta só mapeada tem o seu. Não contam como indicador operacional até a Pasta confirmar; depois de mudar esse arquivo, rodar o mesmo gerador.
- Palavras na tela: meta (não OKR), resultado esperado (KR), cidade do meio (mediana), 20% melhores (P80), importância e desempenho (IPA), ação que melhora os índices (alavanca), situação da Pasta (semáforo). No código e na conversa com a IA os nomes antigos seguem.
- `frontend/src/components/assistant/LowPolyAssistant.tsx`: interface do assistente. Na página da Pasta, a IA recebe em `proximo_passo` o mesmo passo da tela, e, na Visão da Prefeita, em `prioridades_da_tela` a mesma lista (`utils/prioridadesDaPrefeita.ts`). A nota de prioridade antiga (`prioridades_contexto`) não é mais enviada pelas telas. Mudança de posição vai à IA por extenso (`_mudanca_de_posicao`), nunca como `Δ +90`, que ela já leu como pontos.
- `frontend/src/components/metas/FormularioMeta.tsx` e `ResultadosMeta.tsx`: único formulário de meta e único lugar de medição, usados em Pastas e metas e na página da Pasta.
- `frontend/src/components/cobrancas/` e `frontend/src/data/cobrancasStore.ts`: conversa de cobrança na Visão da Prefeita e na página da Pasta. Sem login por pessoa, a tela usada define quem fala (`PREFEITA` ou `PASTA`). Cobrança aberta não muda a cor do semáforo. A IA recebe as não encerradas em `cobrancas_contexto`.
- `backend/implantacao.py`, `frontend/src/views/ImplantacaoView.tsx` e `frontend/src/data/implantacaoStore.ts`: implantação do ano (prioridades, confirmação das Pastas e regras de cobrança), aberta pela Visão da Prefeita. A Pasta responde em `components/implantacao/ConfirmarMetas.tsx`. Mudar alvo, prazo ou forma de medir depois do envio desfaz a confirmação; medir não desfaz, nem a primeira medição de um resultado sem ponto de partida, que passa a ser a partida.
- `backend/acompanhamento.py`: cobrança automática das prioridades confirmadas, depois de ativada a implantação. `POST /api/v1/metas/acompanhamento/rodar` é idempotente (chave fixa por mensagem) e roda ao abrir as telas e uma vez por dia por `.github/workflows/acompanhamento.yml`, que lê o endereço da API no segredo `API_URL` do repositório (sem ele, a rotina só avisa e termina); em repositório público, o GitHub desliga o agendamento após 60 dias sem atividade. `services/regras_cobranca.py` tem prazos, ritmo, feriados, casos sensíveis e textos fixos; `services/conferencia_ia.py` confere a resposta da Pasta com o Gemini e descarta apontamento sem trecho ou número de origem. A IA grava como `IA`, em nome da prefeita e sempre identificada, nunca muda alvo, prazo ou medida, e para de enviar quando a prefeita escreve; se o prazo dela vence ou a medição chega, o assunto volta ao resumo. O resumo (`resumos_prefeita`) não muda depois de gerado. As mensagens ficam só no sistema: não há e-mail nem aviso.
- `frontend/src/components/acompanhamento/` e `frontend/src/data/acompanhamentoStore.ts`: resumo da prefeita, decisões e conferência das respostas.
- `docs/knowledge/implantacao/<ano>/<pasta>.json`: motivo e forma de medir das prioridades propostas para o ano. Os valores vêm de `docs/knowledge/indicadores/`.
- `frontend/src/components/pasta/` e `frontend/src/utils/resumoPasta.ts`: página de cada Pasta. O Resumo abre primeiro e mostra **um** próximo passo, escolhido por `proximoPasso` nesta ordem: cobrança sem resposta, meta a confirmar, meta vencida ou sem medição, número antigo a conferir, caso de Arrecadação sem meta (menos os que são só pergunta, E0), indicador mais abaixo do alvo sem meta, primeiro número da Pasta. Sem todos os dados do servidor, a tela não escolhe passo nenhum. Confirmação de metas e cobranças ficam em Metas e projetos. A aba Indicadores (`?aba=arvore`) recebeu a comparação entre cidades, e `?aba=comparar` segue abrindo com ela à vista.
- `frontend/src/utils/leituraPasta.ts`: leitura única da Pasta (cor e motivos) para a Visão da Prefeita, a página da Pasta e a IA. O servidor (`visao_prefeita.py`) junta indicadores, alavancas e metas vencidas; o navegador soma as prioridades críticas. Meta vencida e prioridade crítica impedem o verde, mas não geram vermelho.
- `frontend/src/services/api.ts`: chamadas à API. Cada consulta espera até 30 segundos; a verificação de conexão, 6.
- `frontend/src/utils/buscarAoConectar.ts`: busca ao abrir a tela e de novo só se a primeira falhou. Tela nova que lê o servidor usa isto, e não o evento de conexão direto, que repetia o pedido.
- O banco (Neon) fica em São Paulo, longe do servidor (Render): cada consulta custa cerca de 0,14 s só de viagem. Juntar consultas vale mais que acelerar contas. `backend/services/memoria_temporaria.py` guarda por 5 minutos a comparação entre cidades da Visão da Prefeita e da matriz de impacto, e uma carga de dados feita pela API a refaz na hora; por script direto no banco, ela pode levar 5 minutos para aparecer. Metas, governança e alavancas não são guardadas. A base de receitas da Arrecadação (`obter_dados`) fica guardada por até uma hora, porque só muda quando o servidor inicia: ninguém pode alterar o objeto `Dados`. Os achados da equipe são lidos na hora.
- `frontend/src/utils/prioridadeScore.ts`: Score de Prioridade.
- **Pasta nova fica só nos próprios arquivos.** `docs/knowledge/consultores/README.md` diz quais criar; nenhum arquivo comum tem lista de Pastas para atualizar. `docs/knowledge/consultores/<pasta>.json` (lido por `backend/services/consultores.py`) traz o contexto da IA, as perguntas dos testes e da prova e as `notas` da Pasta: ler antes de mexer nela, e registrar ali, não aqui, o estado de cada consultor.
- `frontend/src/data/consultores/<pasta>ConsultorData.ts`: calibragem da Pasta (matriz IPA e termos que a ligam aos índices), reunida em `CONSULTORES_POR_PASTA`. `frontend/src/data/modelosMeta/<pasta>.ts`: modelo de texto da meta.
- `docs/knowledge/biblioteca/<pasta>/`: fichas com fonte e link, lidas por `backend/services/biblioteca.py`. Modelo e regras no `README.md` da pasta. Só fontes públicas.
- `docs/knowledge/indicadores/<pasta>.json`: indicadores medidos que a IA usa para propor OKRs (`backend/services/proposta_okr.py`). Os que têm comparação com outras cidades também entram no semáforo (`indicadores_pasta.py` lê, `visao_prefeita.py` soma). Regras no `README.md` da pasta. O histórico das medições fica na tabela `okr_historico`.
- `frontend/src/data/dadosOficiaisRecentes.{json,ts}`: dados oficiais mais novos que os dos índices (SINISA, Censo, Registro Civil, Inep, DataSUS, APS e Renaest), nas telas do IDGM, CSC, IPS e IGMA e na comparação da Pasta. Os do IGMA são refeitos por `backend/scripts/gerar_indicadores_igma_fonte.py`. `naoComparavel` mostra os valores sem posição nem mediana (acidentes de trânsito, que cada estado registra de um jeito). Não são notas do índice e não entram em semáforo nem prioridade. Fontes em `docs/dados/dados-recentes.md`.
- `backend/data/dados_desatualizados.json`: lista única dos dados desatualizados, lida pelo servidor (`services/dados_desatualizados.py`) e pelas telas (`data/dadosDesatualizados.ts`). `CONGELADO` segue visível com marca, fora do semáforo, e o servidor recusa proposta, meta, prioridade e cobrança ligadas a ele; `SUBSTITUIDO` só avisa que o índice ainda usa o número antigo. As `chaves` são ids da árvore, dos indicadores da Pasta, das prioridades do ano ou `<índice>:<nome>` do comparativo. Para descongelar, atualizar o dado e tirar o item. Marca e símbolo em `components/dados/DadoDesatualizado.tsx`; página única em `views/DadosDesatualizadosView.tsx`.
- `docs/arrecadacao/`: análise, plano por sprint e critérios de aceite do módulo de Arrecadação.
- `backend/arrecadacao.py`, `frontend/src/views/ArrecadacaoView.tsx`, `frontend/src/components/arrecadacao/` e `frontend/src/services/arrecadacaoApi.ts`: módulo de Arrecadação (Oportunidades, Resumo, Mês a mês, Evolução, Comparar, Economia, Alíquotas, Fontes e qualidade), só de leitura. Sem alvo, cor de desempenho nem recomendação de tributo; metas ficam em Gestão. Posição só com 17 ou mais cidades com dado; COSIP fora do total; IRRF sempre com a explicação.
- `backend/services/receitas_tributarias.py` e `backend/data/receitas_tributarias.json`: contas da DCA e receita por tributo de 2019 a 2025. O servidor carrega o arquivo ao iniciar, como lote novo, só se o conteúdo mudou. Para refazer: `backend/scripts/gerar_receitas_tributarias.py`. A população do módulo fica em `arrecadacao_populacao`: não pôr anos novos em `populacao_ibge`, que muda a carga do Siconfi.
- `backend/arrecadacao_s2.py` e `backend/services/arrecadacao_complementos.py`: receita mês a mês, dívida ativa, economia e bloco da Visão da Prefeita. Lidos de `backend/data/{receitas_mensais,divida_ativa,economia_municipios}.json`, sem banco. Para refazer: `backend/scripts/gerar_complementos_arrecadacao.py` (`mensal` cobre as 157 cidades do módulo e pode levar horas; `--cache` retoma de onde parou). Cidade só entra na comparação mensal se a soma de 2025 bate com a declaração anual. No ano aberto, mês enviado vazio ou repetido vira sem dado, com o motivo (`meses_validos`).
- `backend/arrecadacao_aliquotas.py` e `backend/services/arrecadacao_aliquotas.py`: ISS por serviço no cadastro nacional da NFS-e (`backend/data/aliquotas_iss.json`; para refazer, `backend/scripts/gerar_aliquotas_iss.py`). O cadastro não prova a lei. A conclusão muda conforme entram ou não as cidades que repetem a mesma alíquota: mostrar sempre as duas leituras. As mudanças de Joinville, com as leis, ficam em `mudancas_aliquota_iss.json`. O mesmo script grava `aliquotas_iss_regioes.json`, com a contagem de cidades por alíquota em Santa Catarina e no Brasil.
- `backend/services/cidades_arrecadacao.py` e `backend/data/arrecadacao_cidades_maiores.json`: 122 cidades acima de 200 mil habitantes que só a Arrecadação usa (157 no total). Não vão para a tabela `municipios`. Para refazer: `backend/scripts/gerar_cidades_arrecadacao.py`.
- `backend/arrecadacao_investigacoes.py` e `backend/data/investigacoes_arrecadacao.json`: taxas por tipo e casos de Joinville. Os textos ficam no arquivo, e os números são calculados; se um teste acusar que o dado contraria o texto, rever o texto. Dado que só a Prefeitura tem entra como lacuna e não trava. A meta abre no formulário de Gestão; a IA (consultor da SEFAZ) só explica e responde perguntas sobre o caso. O caso do ISS mostra o repasse do Simples Nacional das 33 cidades em 2022 e 2025 (`simples_nacional.json`; para refazer, `backend/scripts/gerar_simples_nacional.py`): nunca subtrair do ISS total, porque são fontes não conciliadas. Para refazer os dados: `backend/scripts/gerar_investigacoes_arrecadacao.py`.
- `frontend/src/components/arrecadacao/CasosEmGestao.tsx`: os casos P0 dentro de Gestão, no bloco da Visão da Prefeita (com *Cobrar*) e na página da SEFAZ, com o andamento da meta de cada um. O que liga caso, meta e cobrança é o texto `Investigação: <título>` (`nomeDaInvestigacao`): mudar o título de um caso desfaz a ligação com a meta já criada. A meta nasce com o `proximo_passo` como ação e prazo no fim do ciclo.
- `backend/arrecadacao_praticas.py`, `services/praticas_municipais.py`, `PraticasArrecadacao.tsx` e `MatrizOportunidades.tsx` (aba Oportunidades, a primeira do módulo em Joinville): matriz dos casos, respostas das cidades aos Tribunais de Contas (`praticas_declaradas.json`; para refazer, `backend/scripts/gerar_praticas_declaradas.py`), práticas com documento (`praticas_documentadas.json`) e fichas de tecnologia (`fichas_governanca_ti.json`). Resposta literal, sem nota; silêncio não é "Não"; opções diferentes de São Paulo não se somam; tecnologia nunca se liga a receita. Caso com `parte_de` é linha de investigação de outro e não se soma a ele.
- `backend/services/parametros_nfse.py`: consulta só de leitura aos parâmetros da NFS-e nacional, desligada sem `NFSE_CERTIFICADO` e `NFSE_CHAVE` (caminhos dos arquivos). Guarda a resposta como veio e não tira alíquota dela. `eventos_receita.json` traz os fatos de 2026 mostrados em Mês a mês.
- `backend/achados.py` e `frontend/src/components/arrecadacao/AchadosDoCaso.tsx`: o que a equipe descobre volta para o caso. Tabela `arrecadacao_achados`, que só recebe registro novo: não há como editar nem apagar pela tela. A situação do caso é a do arquivo de textos mais os achados, em ordem, sempre por `mudar_situacao` (CP-01): causa confirmada exige fonte, quem conferiu e como reduz a arrecadação. Com os códigos ligados, a consulta aberta esconde os achados. Com a causa confirmada, a meta nova se chama `Melhoria: <título>`.
- `docs/governance/` e `backend/services/clausula_cp01.py`: texto da CP-01 (não editar: um teste confere) e as regras que o servidor aplica. Todo caso de investigação tem o bloco `cp01`; caso que descumpre a cláusula não aparece na tela nem vai para a IA. Mudança de situação ou de evidência entra em `historico`. A diretriz vai para a IA em toda pergunta da SEFAZ ou sobre arrecadação, e a versão volta em `diretriz`. Os 12 testes estão em `backend/tests/test_clausula_cp01.py`.
- `backend/arrecadacao_posicao.py`, `PosicaoEstrategica.tsx` e `PrincipalArrecadacao.tsx` (aba Comparar): cidade em dois eixos (ISS por habitante e por unidade), imposto do ano ao lado do total e o que falta para igualar condições. IPTU, ITBI e taxas ficam sem matriz, com o motivo, por falta da contagem de quem paga.
- `backend/services/medidas_arrecadacao.py`: sentido e ordem de cada medida, posição com empate (1, 2, 2, 4), mediana das outras cidades e quadrantes. Medida nova entra aqui. `services/condicoes_iguais.py`: alíquota por data, conferência do arquivo agregado e a conta com a mesma alíquota; nenhuma rota devolve o valor igualado, porque nenhuma cidade tem o dado. `services/clausulas_produto.py`: textos guardados da CP-02 e da CP-03 e a regra delas para a IA. Testes em `backend/tests/test_clausulas_cp02_cp03.py`.
- `GET /api/v1/arrecadacao/base` e `BaseArrecadacao.tsx` (aba Evolução): variação por habitante de cada tributo e taxa, sem inflação, de 2022 ao último ano. Todo indicador novo de arrecadação precisa de uma medida relativa como esta. Só o ISS separa quantidade (empresas do IBGE) de valor por empresa; nos outros, a contagem de pagadores só a Prefeitura tem.
- `frontend/src/components/FiltroGrupoCidades.tsx`: filtro de cidades (faixa de habitantes ou escolha livre), usado em Comparar Cidades e em Arrecadação.
- `docs/knowledge/`: base documental. `FONTES_E_METODOLOGIAS.md` é normativo (4 prateleiras, template de 5 campos, tags de jurisdição).

## 6. As 24 Pastas

- **Administração Direta (21):** SITEC, SAP, SGP, SEGOV, SECOM, PGM, CGM, GAP, GVP, SES, SED, SEFAZ, SEINFRA, SAMA, SDE, SEPUR, SEPROT, SAS, SEHAB, SECULT, SESPORTE.
- **Administração Indireta (3):** CAJ, DETRANS, IPREVILLE.
- **Retirada (28/12/2026):** HMSJ, o Hospital São José, em estatização. O cadastro fica desativado no banco (`PASTAS_RETIRADAS`, em `governanca_seed.py`). Na Ouvidoria de 2025 ele segue como linha sem Pasta, para o total fechar.
- **Atribuição:** 1 responsável principal (`secretaria_responsavel_id`) + 0..N corresponsáveis (`secretarias_corresponsaveis`).

## 7. Estado atual (concluído até a Fase 2.8)

- **Dados:** ETL dinâmico IBGE + Siconfi (inclui Subfunção 126 TI) sem depender de disco no Render; ingestão em lote; parsers Inep/IDEB, SNIS/SINISA, DataSUS/e-Gestor AB e Anatel; catálogo dos 5.570 municípios; correção de Juiz de Fora/MG (`3136700` → `3136702`).
- **CLP 2026 (7ª edição, 423 municípios):** Joinville 19º, nota 59,26. Os textos, o comparativo e os indicadores de SED e SES usam a 7ª edição; `backend/data/clp_2025_cidades.json` guarda a edição anterior para a evolução. As notas de prioridade de 2027 também usam a 7ª edição, e o esgoto de 2025 do SINISA (`backend/scripts/atualizar_notas_prioridade.py`). Transparência, ENEM e áreas recuperadas mudaram de método ou fonte e não se comparam com 2025.
- **Dados desatualizados (28/12/2026, regra de Rodrigo):** congelados área de risco (SEPROT, que fica sem cor até conferir o número), evasão no ensino médio, expectativa de vida, áreas verdes, praças e parques, e cultura, lazer e esporte. Situação de rua usa o Cadastro Único de 2025 também no comparativo do CSC. Prioridade sugerida exige dado não congelado, indicador e forma de medir.
- **Alfabetização na SED (29/12/2026):** resultado de 2025 e metas até 2030 do Inep, na ficha SED-14 e em `indicadores/sed.json`. Entra no semáforo, na proposta da IA e na implantação de 2027, com nota 43,8 (7ª entre os 12 assuntos municipais da SED com nota). A nota não considera queda nem meta descumprida: por decisão de Rodrigo, as duas são só avisos na lista da implantação (`2027-quedas.json` e `meta` do indicador).
- **Dados oficiais (25/12/2026):** receita, despesa, investimento e gasto em TI (Siconfi 2025; 2023 fica guardado) e IDEB (2019, 2021, 2023 e 2025) das 35 cidades, em `backend/data/medicoes_oficiais.json`. Backend e frontend leem esse arquivo; para refazer, `backend/scripts/gerar_medicoes_oficiais.py`. Joinville e outras 32 cidades formam a faixa de 500 mil a 1 milhão. São José do Rio Preto (`3549805`) entrou em 28/12/2026; as medições das outras 34 cidades (396, `validado`) estão no Neon desde 25/12 (backup: branch `backup-antes-carga-oficial-siconfi-ideb`).
  - **Receita é a líquida:** sem as intra-orçamentárias e sem FUNDEB e demais deduções. A despesa é o total empenhado, com as intra-orçamentárias; não subtrair uma da outra.
  - **População:** o IBGE não estimou 2023; o per capita de 2023 usa a de 2024 em todas as cidades; o de 2025 usa a de 2025.
  - **Esgoto:** coleta de 2025 (SINISA 2026, IES0001) nas 35 cidades, a mesma medida do CLP, que para em 2024. Vale em Comparar Cidades, no semáforo e nas metas da CAJ. `gerar_medicoes_clp.py` junta os dois anos.
  - **Siconfi sem IDEB:** `python3 -m backend.scripts.gerar_medicoes_oficiais`, sem argumentos, atualiza só as contas. O ano das telas é `ano_competencia_padrao` (backend) e `ANO_SICONFI` (frontend): mudar os dois juntos.
- **Arrecadação, Sprints S1 e S2:** painel com contas oficiais de 157 cidades (o grupo padrão segue com 33), receita mês a mês, dívida ativa, economia e bloco na Visão da Prefeita. A aba Alíquotas compara o ISS por serviço em 22 das 33 cidades, pelo cadastro da NFS-e, e também com Santa Catarina e o Brasil. A aba Oportunidades traz sete casos, só com dados públicos, com seis perguntas de trabalho dentro do caso do ISS (rodada ISS05E, `docs/arrecadacao/09-iss05e.md`). Faltam a conferência lei a lei (S3), S4 e S5 (`docs/arrecadacao/04-plano-por-sprint.md`).
- **Governança:** 24 Pastas mapeadas; página da Pasta com próximo passo, números comparados e, na aba Indicadores, a árvore de 3 níveis (Índice → Estratégico → Operacional FEPESE); OKRs com vínculo Fase 1 ao Congress (`congress_id` / `congress_url`); `VisaoPrefeitaView` com a situação das Pastas e o despacho em PDF, no menu Exportar ou imprimir; Ouvidoria 2025 (75.577 processos).
- **Índices ativos (6):** IPS Brasil 2026 (57 indicadores), CSC 2026 (75), CLP 2026 (65), IDGM 2024 (só o resumo oficial: 4 de 15 indicadores; falta importar a base completa), IGMA 2026 (98) e IEGM TCE-SC 2024 (7 dimensões, nota de Joinville 0,538, 41º de 295 em SC; para refazer, `backend/scripts/gerar_iegm_municipal.py`).
- **IGMA 2026 (28/12/2026):** só Joinville, 98 indicadores em `backend/data/igma_2026.json`, lido pelo backend (`services/assistant.py`) e pelo frontend (`data/igma2026.ts`). Copiado da tela, sem coletor; a plataforma não informa o ano dos dados. Não entra em semáforo, metas nem prioridade. As outras cidades ficaram só na planilha do projeto. Uso e fontes em `docs/dados/igma.md`.
- **Índice pendente (1):** REM-F (Folha, paywall; terá proxy auditável). **Em pausa:** ABNT NBR ISO 37120 / 37122.
- **Score de Prioridade:** 45% Performance / 30% IPA / 25% Ouvidoria; vira 60/40 quando a Ouvidoria é `null`. Sem Performance ou IPA, o score é `null`.
- **Assistente IA:** recebe `prioridades_da_tela` (Visão da Prefeita), `proximo_passo` (página da Pasta), `okrs_contexto` e `comparativo_contexto` (Fase 2.7; 6 eixos de 0 a 100, preservando `null`). Recebe também prazo, responsável, avanço e resultados das metas, `semaforo_contexto` (cor e motivos) e `historico` (últimas 4 trocas).
- **Colegiado, versão 1:** tela própria no menu, com resposta por escrito, o que cada Pasta traz, o que falta saber (com o pedido à Pasta pela cobrança) e as fontes. Sem avatar nem voz.
- **Pastas piloto calibradas (5):** SAMA, SEINFRA, SITEC, SES e SED.
- **Eficiência do Gasto (Fase 2.8):** `frontend/src/utils/eficienciaProxy.ts` + `EficienciaGastoView.tsx`, em Comparar Cidades. Pontos de entrega (média de IDEB anos iniciais ÷ 10, atenção básica ÷ 100 e esgoto ÷ 100) por R$ 1.000 de receita/hab. Escala fixa, mesmo ano-base para todas as cidades e `null` se faltar qualquer insumo. `nota_oficial_remf` é sempre `null`. Ainda não alimenta o Assistente IA.
- **UX:** índices em linguagem leiga, mantendo sigla e ano-base, e Radar Comparativo por temas/Pastas.

## 8. Roadmap

1. **Dados oficiais para a Proxy REM-F:** receita e IDEB já conferidos. Falta conferir e carregar atenção básica e esgoto das 33 cidades da faixa (hoje `n = 10 / N = 33`).
2. **Novos consultores:** SEFAZ e CAJ têm fichas e metas e aguardam a revisão das Pastas. Depois, simular a reunião de colegiado completa.
3. **Pós-recesso (04/01):** cruzar microdados da Ouvidoria 2025 por bairro com a votação TSE 2024 por seção/local (`votacao_secao_2024_SC.zip` + eleitorado por local de votação).

## 9. Divergências encontradas na recepção (24/12/2026)

Ainda não corrigidas; remover cada item quando resolver.

- **Regra 1:** `nomeDePasta()` (`services/api.ts`) troca "Secretaria" por "Pasta" nos nomes que vêm do banco já criado. O seed só vale para banco novo.
- **Regra 2:** `null` vira `0` em `frontend/src/components/indices/IpsBrasilPanel.tsx` (`valor_atual ?? 0`, na largura das barras) e em `frontend/src/data/citinsightData.ts` (`populacao_ibge ?? 0`).

- **Histórico estimado (retirado do código em 24/12/2026):** o seed gerava 789 medições de 2019 em diante por multiplicador fixo e as gravava como "validado". Agora só o ano-base é gravado, com `status_workflow = "a_confirmar"`. **O banco de produção (Neon) foi limpo em 25/12/2026:** de 1.051 medições restaram 197, todas `a_confirmar`. Também saiu o cadastro duplicado de Juiz de Fora (`3136700`). Backup: branch `backup-antes-limpeza-estimados` no Neon. O backend anterior ao PR 3 recria as estimativas ao iniciar: nunca voltar a ele. O filtro `backend/services/series_fabricadas.py` segue na API como proteção. Nunca recriar séries por fator.
- **Ainda sem conferência:** esgoto, atenção básica, transparência (TCE-SC), Anatel e RedeSIM. São 63 medições digitadas em `MUNICIPIOS_PUBLICOS_SEED` e `MUNICIPIOS_REFERENCIA`, marcadas `a_confirmar`. Os coletores `snis_inep.py`, `datasus_tcesc.py` e `anatel_redesim.py` ainda têm valores fixos que a carga gravaria como "validado": corrigir antes de usá-los.

Atualizar as seções 7 e 8 ao concluir cada fase.
