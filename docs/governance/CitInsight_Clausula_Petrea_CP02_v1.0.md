# CitInsight — Cláusula pétrea CP-02: replicabilidade municipal
**v1.0 · 28/12/2026 · Diretriz de produto aprovada pelo gestor Rodrigo Santos.**
Escopo: todo o CitInsight — análises, arquitetura, dados, IA, UX, indicadores, OKRs, projetos, integrações, documentação e testes. Implementação e homologação ainda não verificadas.

## 1. Texto normativo
Toda investigação, metodologia, integração, indicador, funcionalidade ou componente desenvolvido no CitInsight deverá ser concebido para aplicação em múltiplos municípios brasileiros. Joinville será o município piloto e ambiente de validação, não uma dependência estrutural do produto. Particularidades municipais deverão ser tratadas por parametrização, configuração ou adaptadores de integração, evitando alterações no núcleo da aplicação. Cada investigação aplicada deverá produzir, além de seus resultados específicos, conhecimento estruturado e requisitos reutilizáveis para evolução do produto.

CP-02 complementa CP-01 (missão de arrecadação) sem relaxar controles de evidência, ciência, segurança, legalidade ou decisão humana. Alteração material exige decisão explícita do gestor, versão e rastreabilidade. A aprovação de produto replicável não autoriza reutilizar, comercializar ou transferir dados, código ou ativos da prefeitura. Direitos, licenças, permissões e segregação institucional/comercial devem ser verificados antes de qualquer uso comercial.

## 2. Dois entregáveis permanentes
A — Caso aplicado: município-alvo, recorte, coorte, dados observados, método, limitações, evidências e recomendações permitidas.
B — Evolução do produto: contrato de entrada/saída, fórmula ou workflow, parâmetros, fontes/catálogo, cobertura, bloqueios, critérios de aceite, testes, versão e referências ao caso A.
Distinguir fatos, decisões, hipóteses e propostas. Extração manual permitida no piloto com trilha e plano de automação; não alegar automação não testada. Se dados faltantes, entregar estrutura e gate sem resultado fictício. Atualizar documentação de continuidade e repassar delta ao implementador.

## 3. Requisitos arquiteturais (mapear ao código atual, sem reconstrução)
| ID | Requisito |
|---|---|
| CP02-R01 | Município-alvo pelo IBGE de 7 dígitos, contexto temporal. Nome apenas rótulo. Código não mapeado bloqueia consulta. |
| CP02-R02 | Coorte parametrizada/versionada, seleção por covariáveis sem escolher pelo resultado, mediana exclui alvo, n/N, cobertura e sensibilidade. Coorte histórica congelada permanece reproduzível. Não aplicar a mesma coorte a qualquer porte. |
| CP02-R03 | Funções independentes do município; fórmula, unidade, denominador, sentido, período, arredondamento, agregação, nulos e versão. Tributo, regime, atividade, competência, incidência contextualizados. |
| CP02-R04 | Legislação, vigência, alíquotas, benefícios, perfis, fontes específicas, maturidade e organograma configuráveis; regras versionadas, auditáveis e não homologadas com gate. |
| CP02-R05 | Bases públicas nacionais compartilhadas por fonte, safra, IBGE e dimensão; atualização, proveniência e licença. Dados internos isolados; nunca usam-se como benchmark de terceiros sem autorização e agregação adequada. |
| CP02-R06 | Adaptadores de integração versionados para schema canônico, mapeamento, testes, tratamento de falhas, menor privilégio e alternativas manual/CSV/API. Sem pressupor fornecedor de Joinville. |
| CP02-R07 | Isolamento multi-tenant com autorização no servidor para consultas, exports, jobs, índices, cache, logs e prompts. Não confiar em filtros de UI. Separar ambientes institucionais e comerciais. |
| CP02-R08 | IA com contexto explícito de município, recorte, autorização e fonte. Não reutilizar achados locais automaticamente. CP-01 governa arrecadação. |
| CP02-R09 | Onboarding por IBGE, cobertura, benchmark público preliminar e integração interna opcional; componentes reaproveitados e textos contextualizados. |
| CP02-R10 | Homologar função central só após demonstrar em pelo menos um outro município por troca de configuração/dados, sem alteração do núcleo. |
| CP02-R11 | Ausente, não coletado, não aplicável, bloqueado, parcial e válido distintos; não imputar zero. Recortes adequados a porte/maturidade. |
| CP02-R12 | Inventário de origem, titularidade, licenças, autorizações, retenção e compartilhamento; uso comercial depende de regularidade. Sem inferência de aprovação jurídica ou transferência de PI. |

Modelo conceitual, sem impor schema: município, tenant, permissão, fonte, safra, observação, metodologia, coorte, regra local/vigência, adapter, execução analítica, oportunidade, evidência, ação e OKR. Chaves: IBGE, tenant quando privado, período, versão da fonte/metodologia/coorte, tributo/regime/atividade e autorização. Dado público compartilhado não autoriza exposição de observação interna.
Não exigir migração arquitetural total no MVP de janeiro; eliminar novas dependências rígidas, propor migrações seguras, testar e registrar dívida técnica. Não publicar/comercializar sem isolamento e direitos verificados.

## 4. Testes mínimos
| ID | Cenário | Aceite |
|---|---|---|
| CP02-T01 | Trocar IBGE do alvo (Joinville→Sorocaba) | Mesma lógica, contexto, dados e rótulos corretos; sem alterar o núcleo. |
| CP02-T02 | Homônimo/código inválido | Município correto ou bloqueio explícito. |
| CP02-T03 | Coorte e alvo | Mediana exclui alvo; seleção e cálculo reproduzíveis. |
| CP02-T04 | Município menor | Coorte adequada; se cobertura insuficiente, ranking bloqueado. |
| CP02-T05 | Regra local/vigência diferente | Só células elegíveis mudam; regra antiga reproduzível. |
| CP02-T06 | Fonte faltante/falha | Estado distinto de zero; origem e ação de obtenção; demais recortes continuam. |
| CP02-T07 | Dois tenants sintéticos | Leitura/edição/export/cache/IA cruzados negados pelo servidor. |
| CP02-T08 | Público e privado | Público reutilizável; dados internos segregados. |
| CP02-T09 | Adapter alternativo | Saída canônica equivalente e falhas tratadas. |
| CP02-T10 | IA em outro município | Fontes/contexto/hipóteses corretos, sem contaminação. |
| CP02-T11 | Reexecução histórica | Versões e insumos iguais reproduzem; correções criam versão. |
| CP02-T12 | Direitos e permissões | Produção/comercialização não habilitadas se autorização, licença ou isolamento não comprovados. |

Registrar ambiente, versão, casos, evidências e bloqueios; teste analítico local não equivale a teste do produto ou segurança. Antes de comercialização exigir também onboarding, operabilidade e regularidade dos ativos. Incluir CP-02 em CLAUDE.md/AGENTS.md, contexto IA, especificação-mestra e manifesto; relatórios futuros mostram entregas A/B e testes relevantes.
