# Módulo de Arrecadação: documentação técnica da Sprint S0

**Versão 1.0 · 26/12/2026 · Estado: plano homologado em 28/12/2026; Sprints S1 e S2 construídas.** Base documental: os nove arquivos E01, E02-A, E02-B e E02-C (doc 03). As Sprints S3 a S5 seguem como plano.

O módulo de Arrecadação é o segundo dos três módulos do CitInsight (Gestão, Arrecadação e Cidadão). Ele compara a receita tributária de Joinville com a de cidades do mesmo porte, mostra a diferença e ajuda a investigar a causa. Metas, ações e cobranças continuam só em Gestão.

O propósito do módulo está na [Cláusula Pétrea CP-01](../governance/README.md), que prevalece sobre estes documentos.

| Documento | O que responde |
| :--- | :--- |
| [01 Diagnóstico arquitetural](01-diagnostico-arquitetural.md) | O que o sistema já tem, o que falta, integrações e riscos técnicos |
| [02 Modelo de dados](02-modelo-de-dados.md) | Tabelas propostas para receita, economia e legislação |
| [03 Mapeamento dos arquivos recebidos](03-mapeamento-dos-arquivos.md) | O que cada arquivo contém, se confere com a fonte e onde guardar |
| [04 Plano por sprint](04-plano-por-sprint.md) | S1 detalhada, S2 a S5 em linhas gerais, testes, migração e volta atrás |
| [05 Funcionalidades e dados](05-matriz-funcionalidades-dados.md) | O que dá para construir com o dado que existe hoje |
| [06 Decisões técnicas](06-decisoes-tecnicas.md) | Escolhas, motivo e situação de cada uma |
| [07 Dúvidas e dependências](07-duvidas-e-dependencias.md) | Divergências encontradas e quem precisa decidir |
| [08 Critérios de aceite](08-criterios-de-aceite.md) | Como saber que cada entrega terminou |
| [09 Rodada ISS05E](09-iss05e.md) | O que o pedido de 28/12/2026 exigia, o que foi feito e o que falta |
| [10 Rodada v3.9](10-rodada-v39.md) | Auditoria de 31/12/2026, IPTU, legislação, alerta do STF, grupo de 47 cidades e o que falta |
| [11 Rodada v4.0](11-rodada-v40.md) | Alíquotas das 33 cidades, comparação com uma cidade escolhida e práticas novas |
| [12 Rodada v4.2](12-rodada-v42.md) | Como quatro cidades trabalham o ISS, tarefa por tarefa, e duas perguntas novas |

## Regras que valem em todos os documentos

- Todo indicador de arrecadação traz uma avaliação relativa, sem inflação e ao longo dos anos (Rodrigo, 28/12/2026): receita por habitante, quantidade de pagadores e valor médio por pagador. Sem a contagem de pagadores, a tela diz que só a receita por habitante está disponível. Ela sozinha não separa base de preço.
- Dado ausente fica `null`, com o motivo. Nunca vira zero.
- Toda média ou mediana mostra `n / N`, ano e fonte. Com menos de 17 cidades com dado, só valores lado a lado, sem posição.
- Dado oficial, estimativa e simulação aparecem com nomes diferentes.
- O grupo padrão são as 33 cidades de 500 mil a 1 milhão de habitantes, com Joinville (IBGE, 2024 e 2025).
- Sem pesos, nota única, ranking sintético ou meta tributária antes de homologação.
- Sem recomendação automática de aumentar ou reduzir tributo.
- Comparação descritiva não é prova de causa.
- Nenhum dado pessoal de contribuinte.

## Vocabulário

| Termo | O que significa aqui | O que não significa |
| :--- | :--- | :--- |
| Política tributária | O que a lei municipal define: alíquota, base, isenção | Quanto se arrecada |
| Carga tributária legal | Quanto um perfil igual (empresa, imóvel, transação) deve pagar em cada cidade | Receita por habitante |
| Intensidade arrecadatória | Receita recebida por unidade pagadora | Carga legal: sobe também quando se cobra melhor |
| Capacidade econômica | Tamanho da economia que pode ser tributada | Receita efetiva |
| Potencial tributário | Receita esperada para aquela capacidade, por um método declarado | Meta ou valor devido |
| Eficiência administrativa | Quanto do que foi lançado é recebido, e a que custo | Receita alta |
| Resultado fiscal | O que entrou no caixa, por habitante ou no total | Eficiência |
| Desenvolvimento econômico | Evolução de empresas, empregos e renda | Efeito comprovado de uma política tributária |

Receita maior por contribuinte não é boa por si só, e receita menor não é ineficiência por si só.
