# Guia Oficial de Fontes, Cases, Metodologias e Jurisprudência · CitInsight

Documento normativo da base curada do CitInsight (`docs/knowledge/`). Todo diagnóstico, recomendação técnica, benchmarking e alerta de controle entregue às **Pastas** e à Prefeita deve se apoiar exclusivamente nas 4 prateleiras oficiais abaixo, sem invenção de números, sem URLs não verificadas e com transparência explícita (`null` / pendente de pesquisa) sempre que um dado não estiver auditado.

---

## Prateleira 1 — Cases Comprovados
Repositórios oficiais de inovação e gestão municipal com práticas documentadas e replicáveis:
- **ENAP** — Concurso Inovação no Setor Público.
- **Sebrae** — Prêmio Sebrae Prefeitura Empreendedora.
- **Melhores Práticas Municipais e de Controle** — TCE-SC, CNM (Confederação Nacional de Municípios) e FNP (Frente Nacional de Prefeitos).
- **Estudos de Caso dos Rankings Oficiais** — CLP (Ranking de Competitividade dos Municípios), CSC (Ranking Connected Smart Cities) e IDGM (Macroplan).
- **OECD OPSI** — Observatory of Public Sector Innovation (referenciais internacionais comparáveis).

## Prateleira 2 — Metodologias Acadêmicas & Normas
Fundamentação teórica e normas técnicas adotadas para priorização, percepção cidadã e governança por resultados:
- **IPA (Importance-Performance Analysis)** — *Martilla & James (1977)* e aplicação ao setor público de *Van Ryzin & Immerwahr (2007)* (enquadramento em quadrantes Q1–Q4 e identificação de lacunas sem painel `null`).
- **Teoria dos 3 Fatores** — *Kano* / *Matzler & Sauerwein (2002)* (Fatores Básicos, de Desempenho e de Excitação/Encantamento).
- **Expectancy-Disconfirmation Theory (EDT)** — avaliação da satisfação cidadã frente às expectativas de entrega dos serviços públicos.
- **Economia Política Municipal** — Senado Federal (*Texto para Discussão nº 7*) e literatura revisada por pares no **SciELO**.
- **Normas Técnicas ABNT NBR ISO para Cidades** — **ISO 37120** (Serviços Urbanos e Qualidade de Vida), **ISO 37122** (Cidades Inteligentes), **ISO 37123** (Cidades Resilientes) e **ISO 37125** (Indicadores ESG para Cidades).
- **Gestão por Metas e Estratégia** — **OKRs** (*Grove / Doerr*) e **Balanced Scorecard Público** (*Kaplan & Norton*).

## Prateleira 3 — Jurisprudência & Blindagem de Controle
Base de conformidade legal e controle externo para evitar recomendações juridicamente frágeis:
- **TCE-SC** — Prejulgados, Consultas e orientações técnicas aplicáveis aos municípios catarinenses.
- **IRB / ATRICON** — Diretrizes e cadernos metodológicos do IEGM.
- **TJSC, STJ e TCU** — Jurisprudência vinculada à Nova Lei de Licitações (**Lei 14.133/2021**) e à Lei de Responsabilidade Fiscal (**LRF**).

### Regra Obrigatória de Tag de Jurisdição
Toda citação jurídica, prejulgado ou alerta de controle externo **deve** carregar explicitamente sua tag de jurisdição para nunca misturar entendimento de outro estado com a realidade de Santa Catarina:
- `[TCE-SC]` — Prejulgados, consultas e orientações do Tribunal de Contas de Santa Catarina.
- `[TJSC]` — Jurisprudência do Tribunal de Justiça de Santa Catarina.
- `[TCU / Nacional]` — Entendimentos do TCU, STJ, legislação federal (Lei 14.133/2021, LRF) e diretrizes nacionais IRB/ATRICON.

*Nota de governança:* quando um prejulgado ou acórdão específico ainda não tiver sido auditado para o case, registrar explicitamente `null (pendente de pesquisa jurídica)`.

## Prateleira 4 — Dados Vivos & Referenciais Globais
Fontes primárias oficiais de indicadores municipais, setoriais e internacionais:
- **Bases Nacionais Oficiais:** IBGE, Siconfi (DCA), SINISA/SNIS, Inep/IDEB, DataSUS, Anatel e PNCP.
- **Bases Municipais:** Ouvidoria Municipal (Joinville — relatório anual oficial; respeitando `recortePorBairro: null` quando não desagregado) e painéis operacionais das Pastas.
- **Referenciais Globais:** OECD Data Explorer e UN SDG Global Database.

---

## Template Obrigatório de 5 Campos por Case
Todo case ou frente estratégica registrada nos playbooks das Pastas (`docs/knowledge/{pasta}.md`) deve seguir exatamente esta estrutura auditável:

1. **Problema / Indicador alvo:** qual indicador oficial, quadrante IPA ou pressão da Ouvidoria está sendo atacado (com números auditados ou `null` explícito).
2. **Cidade referência + Fonte oficial:** município benchmark e respectiva fonte da Prateleira 1 ou 4 (sem URLs não verificadas).
3. **Ação executada + Resultado medido:** prática adotada pela referência; se o resultado numérico não estiver auditado na base, declarar explicitamente `Resultado medido: null (pendente de pesquisa)`.
4. **Referencial teórico / Norma:** enquadramento na Prateleira 2 (IPA, Teoria dos 3 Fatores, EDT, ABNT NBR ISO 37120/37122/37123/37125, OKRs ou BSC Público).
5. **Alerta jurídico / Competência:** titularidade da Pasta, competência compartilhada (quando houver órgão externo ou outra Pasta) e blindagem de controle com **tag de jurisdição obrigatória** (`[TCE-SC]`, `[TJSC]` ou `[TCU / Nacional]`).
