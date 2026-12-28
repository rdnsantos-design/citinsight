# IGMA 2026 (Instituto Aquila)

Dados de Joinville copiados da [página da cidade no IGMA](https://igma.aquila.com.br/cidades/5184) em 28/12/2026, na versão de 17/09/2026: nota geral, 6 pilares, notas de 2022 a 2026, posições e 98 indicadores. Ficam em `backend/data/igma_2026.json`.

- **Sem dado:** precatórios, pagamento do RPPS e transferências federais para a segurança aparecem como "n/d" na plataforma e ficam `null`.
- **Ano:** o IGMA não informa o ano de cada dado e repete o último disponível. A expectativa de vida é a de 2010 e está na lista de dados desatualizados. Esgoto e tratamento são de 2024; o CitInsight usa os de 2025.
- **Fonte original:** o órgão indicado pelo IGMA está em `fonteOriginal`.
- **Estado inteiro:** quatro indicadores medem o estado (governança do Estado, rodovias, matriz elétrica e roubo de veículos) e ficam sem posição.
- **Posição na faixa:** contada pelo CitInsight entre as 33 cidades de 500 mil a 1 milhão de habitantes, com as notas abertas uma a uma no site.
- **Classificação do CitInsight, a revisar:** Pasta, competência e comparação com os outros índices (`pasta`, `competencia`, `situacao`, `noCitInsight`).
- **Uso:** as perguntas frequentes do IGMA dizem que a consulta é gratuita e que a base completa só é cedida para estudo acadêmico, com termo assinado. Não localizamos regra sobre republicar valores, e o instituto não foi consultado. O responsável pelo projeto escolheu publicar os 98 indicadores de Joinville em 28/12/2026. Os valores das outras cidades não estão no repositório.
