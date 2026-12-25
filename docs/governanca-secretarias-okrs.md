# Governança por Pastas e OKRs — Prefeitura de Joinville (IBGE 4209102)

Este documento define o modelo de governança organizacional, a estrutura não destrutiva de banco de dados e a metodologia de auditoria de despesas de TI adotados no **CitInsight** para Joinville (IBGE `4209102`).

> **Nota de nomenclatura (UX):** O termo oficial adotado na interface do CitInsight é **Pastas**, refletindo o vocabulário interno da Prefeitura de Joinville para o conjunto das 25 estruturas da Administração Direta e Indireta. Os nomes técnicos das tabelas (`secretarias`, `indicador_governanca`) e das rotas da API (`/api/v1/governanca/secretarias`) são mantidos por compatibilidade retroativa.

---

## 1. Escopo Organizacional de Joinville (25 Unidades)

A estrutura municipal é composta por **25 unidades** divididas entre Administração Direta e Administração Indireta, tendo a **SITEC** como unidade de referência para governança de dados e tecnologia:

### Administração Direta (21 secretarias/órgãos)

| Sigla | Nome Oficial | Papel no Escopo |
| :--- | :--- | :--- |
| **SITEC** | Secretaria de Inovação e Tecnologia | **Unidade de referência** (governança digital e Subfunção 126) |
| **SAP** | Secretaria de Administração e Planejamento | Administração geral, compras e planejamento |
| **SGP** | Secretaria de Gestão de Pessoas | Gestão de pessoas e desenvolvimento funcional |
| **SEGOV** | Secretaria de Governo | Articulação política e coordenação governamental |
| **SECOM** | Secretaria de Comunicação | Comunicação institucional |
| **PGM** | Procuradoria-Geral do Município | Representação judicial e consultoria jurídica |
| **CGM** | Controladoria-Geral do Município | Controle interno, transparência e integridade |
| **GAP** | Gabinete do Prefeito | Chefia do Executivo Municipal |
| **GVP** | Gabinete do Vice-Prefeito | Apoio executivo institucional |
| **SES** | Secretaria da Saúde | Atenção básica, rede de saúde e DataSUS |
| **SED** | Secretaria de Educação | Rede municipal de ensino e IDEB/Inep |
| **SEFAZ** | Secretaria da Fazenda | Arrecadação, finanças públicas e Siconfi |
| **SEINFRA** | Secretaria de Infraestrutura Urbana | Mobilidade viária, obras e drenagem |
| **SAMA** | Secretaria de Meio Ambiente | Licenciamento, meio ambiente e fiscalização |
| **SDE** | Secretaria de Desenvolvimento Econômico | Ambiente de negócios, RedeSIM e fomento econômico |
| **SEPUR** | Secretaria de Pesquisa e Planejamento Urbano | Planejamento territorial e dados urbanos |
| **SEPROT** | Secretaria de Proteção Civil e Segurança Pública | Defesa civil, guarda e segurança pública |
| **SAS** | Secretaria de Assistência Social | Proteção social básica e especial |
| **SEHAB** | Secretaria de Habitação | Política habitacional e regularização fundiária |
| **SECULT** | Secretaria de Cultura e Turismo | Equipamentos culturais, patrimônio e turismo |
| **SESPORTE** | Secretaria de Esportes | Esporte, lazer e equipamentos esportivos |

### Administração Indireta (4 entidades)

| Sigla | Nome Oficial | Escopo Principal |
| :--- | :--- | :--- |
| **CAJ** | Companhia Águas de Joinville | Água potável e esgotamento sanitário (SNIS/SINISA) |
| **DETRANS** | Departamento de Trânsito de Joinville | Gestão e fiscalização do trânsito municipal |
| **HMSJ** | Hospital Municipal São José | Atenção hospitalar e leitos SUS |
| **IPREVILLE** | Instituto de Previdência Social dos Servidores Públicos do Município de Joinville | Regime Próprio de Previdência Social (RPPS) |

---

## 2. Modelo de Atribuição de Indicadores e OKRs

Para evitar diluição de responsabilidade e, ao mesmo tempo, refletir a natureza transversal das entregas públicas, cada indicador monitorado em uma safra recebe exatamente:

- **1 secretaria responsável principal (`secretaria_responsavel_id`):** chave estrangeira obrigatória para `secretarias.id`. É a titular pela prestação de contas, validação da metodologia e acompanhamento da meta/OKR.
- **0..N secretarias corresponsáveis (`secretarias_corresponsaveis`):** lista em JSON contendo siglas válidas (ex.: `["SEFAZ", "SAP"]`). Registra unidades que contribuem para a coleta, execução ou entrega sem duplicar a titularidade principal.
- **Unicidade por safra:** cada combinação `(indicador_codigo, municipio_ibge, safra_referencia)` possui um único registro de governança, garantindo histórico auditável entre ciclos anuais (padrão `municipio_ibge = "4209102"`).

---

## 3. Metodologia de Auditoria de TI em 3 Caixas

Para qualificar o gasto e os indicadores de Tecnologia da Informação (especialmente o cruzamento com a Subfunção 126 do Siconfi/DCA), toda despesa ou métrica de TI deve ser classificada em uma das **3 caixas auditáveis**, documentando o critério no campo `observacao_metodologica`:

1. **Caixa A — Confirmado:**
   - Despesas, contratos ou entregas de TI diretamente identificáveis, empenhadas na própria secretaria e com comprovação documental clara (ex.: sistemas finalísticos exclusivos, licenças dedicadas à unidade).
   - **Regra:** entra integralmente no cômputo confirmado da unidade.

2. **Caixa B — Híbrido / Rateio:**
   - Despesas ou iniciativas compartilhadas entre tecnologia e operação finalística (ex.: conectividade de unidades escolares/saúde, contratos mistos de manutenção predial com infraestrutura de rede, soluções setoriais com co-gestão).
   - **Regra:** exige regra explícita de rateio ou percentual atribuível registrada em `observacao_metodologica` antes de somar à visão executiva.

3. **Caixa C — Centralizado / Subfunção 126 sem duplicação:**
   - Despesas corporativas de TI consolidadas centralmente na **Subfunção 126 (Tecnologia da Informação)** — tipicamente sob gestão da **SITEC** (ou compras corporativas via **SAP**), atendendo diversas secretarias simultaneamente (datacenter, nuvem, segurança da informação, ERP corporativo, link central).
   - **Regra anti-duplicação:** contabilizada **uma única vez** na visão consolidada municipal (Subfunção 126). Quando exibida em recortes por secretaria beneficiada, deve aparecer apenas como referência informativa e **nunca** somada novamente ao total municipal.

---

## 4. Contrato das Tabelas Não Destrutivas

Ambas as tabelas são adicionadas via `Base.metadata.create_all` sem alterar nem remover tabelas existentes (`municipios`, `populacao_ibge`, `medicoes_indicadores`, `execucoes_etl`):

- **`secretarias`**: `id`, `sigla` (única), `nome`, `tipo` (`DIRETA` ou `INDIRETA`), `ativa`, `created_at`.
- **`indicador_governanca`**: `id`, `indicador_codigo`, `municipio_ibge` (padrão `4209102`), `safra_referencia`, `secretaria_responsavel_id` (FK para `secretarias.id`), `secretarias_corresponsaveis` (JSON de siglas), `observacao_metodologica`, `updated_at`.
- **`okrs`**: `id`, `titulo`, `descricao`, `secretaria_id` (FK para `secretarias.id`), `ciclo_referencia`, `status` (`PLANEJADO`, `EM_ANDAMENTO`, `CONCLUIDO`), `created_at`, `updated_at`.
- **`okr_key_results`**: `id`, `okr_id` (FK para `okrs.id`), `titulo`, `indicador_codigo` (opcional), `meta_valor`, `valor_atual`, `unidade`, `safra_referencia`, `created_at`, `updated_at`.

---

## 5. Resumo Final Entregue (PRs 1 a 5)

Este ciclo consolidou a base somente leitura de governança organizacional e OKRs de Joinville de forma 100% não destrutiva:

1. **Banco de Dados e Seed (PR 1 e PR 3):**
   - 4 novas tabelas não destrutivas criadas em `backend/models.py`: `secretarias`, `indicador_governanca`, `okrs` e `okr_key_results`.
   - Seed idempotente em `backend/services/governanca_seed.py` populando exatamente as **25 secretarias** (21 Direta com `SITEC` como unidade de referência + 4 Indireta), sem criar OKRs fictícios em produção.

2. **5 Endpoints GET Somente Leitura (PR 2 e PR 3):**
   - `GET /api/v1/governanca/secretarias` — lista as 25 secretarias ativas ordenadas por tipo e sigla com contagens de responsável principal e corresponsável.
   - `GET /api/v1/governanca/secretarias/{sigla}` — detalhes case-insensitive de uma secretaria e seus indicadores vinculados (HTTP 404 para sigla inexistente).
   - `GET /api/v1/governanca/prefeita-overview` — visão executiva consolidada da Prefeitura destacando lacunas de atribuição.
   - `GET /api/v1/okrs` — lista OKRs e `key_results` aninhados (filtros opcionais `sigla` e `ciclo`; retorna `[]` de forma transparente enquanto não houver metas cadastradas).
   - `GET /api/v1/okrs/matriz` — matriz consolidada de OKRs e KRs nas 25 secretarias com lacunas explícitas.

3. **Telas Somente Leitura no Frontend (PR 4 e PR 5):**
   - `frontend/src/views/GovernancaView.tsx` — visão consolidada da Prefeitura, filtros por Direta/Indireta + busca, destaque para `SITEC` e painel de detalhe por secretaria.
   - `frontend/src/views/OkrsView.tsx` — visão consolidada, matriz das 25 secretarias, lista de OKRs e Key Results com filtros por secretaria e ciclo, e tratamento transparente de lacunas/indisponibilidade da API.

4. **Diretriz de Segurança para Próximos PRs (Escrita/Cadastro):**
   - Todas as consultas `GET` permanecem abertas para transparência e leitura no painel.
   - Metas (`okrs`, `okr_key_results` e `okr_detalhes`): `PUT` e `DELETE /api/v1/metas/{chave}` exigem o cabeçalho `X-Metas-Codigo`, validado contra `METAS_CODIGO`. O código é separado do `ETL_ADMIN_TOKEN` para que a equipe central edite metas sem poder disparar cargas de dados.
   - Qualquer futura rota de escrita para `indicador_governanca` deverá exigir `X-ETL-Token` validado contra `ETL_ADMIN_TOKEN` (mesmo padrão de `POST /api/v1/etl/executar`).
