# 08 Critérios de aceite

## Sprint S0

- [x] Os 12 itens pedidos estão respondidos (tabela abaixo).
- [x] Arquivos recebidos conferidos por hash e contra a fonte oficial.
- [x] Divergências registradas, com efeito medido e responsável pela decisão.
- [x] Nenhuma mudança em código, banco ou produção.
- [ ] Plano homologado por Rodrigo.
- [x] E02-A e relatório E02-B lidos e comparados com este plano.
- [ ] Pacote de dados E02-B aberto (não trava a S1).

| Item pedido | Onde está |
| :--- | :--- |
| 1. Componentes reutilizáveis | 01, seção 2 |
| 2. Lacunas do modelo | 01, seção 3 |
| 3. Receitas tributárias | 02, seção 1 |
| 4. Indicadores econômicos e unidades pagadoras | 02, seção 2 |
| 5. Legislação, alíquotas e vigências | 02, seção 3 |
| 6. Importação dos arquivos | 03, seções 1 e 4 |
| 7. Atualização por APIs oficiais | 03, seção 4 |
| 8. Rotas e componentes de interface | 01, seção 4 |
| 9. Integrações com módulos existentes | 01, seção 5 |
| 10. Testes e migração | 04 |
| 11. Dependências metodológicas | 07 |
| 12. Riscos técnicos e inconsistências | 01, seção 6; 03, seção 3; 07, seções 1 e 2 |

## Sprint S1

### Dados

- [ ] O grupo padrão tem exatamente as 33 cidades, com São José do Rio Preto.
- [ ] Os valores de 2025 coincidem com o benchmark das 33 cidades, e a série de Joinville com o doc 03.
- [ ] Sorocaba aparece sem COSIP, com motivo, e a comparação mostra 32 de 33.
- [ ] Nenhum dado ausente aparece como zero, na API ou na tela.
- [ ] Cada número tem fonte, ano e data da coleta.
- [ ] Rodar a carga duas vezes não duplica nem muda valores.

### Telas

- [ ] O Resumo mostra total, composição e os cinco tributos, com COSIP em bloco próprio.
- [ ] O IRRF traz a explicação de que não mede competitividade.
- [ ] A Evolução alterna nominal e real, e total e por habitante, com a quebra do Censo marcada.
- [ ] A Comparação filtra por mesmo porte, cidades escolhidas ou faixa de habitantes.
- [ ] Com menos de 17 cidades com dado, nenhuma posição aparece.
- [ ] Município, período e tributo podem ser filtrados.
- [ ] Os alertas do doc 03 aparecem em Fontes e qualidade.
- [ ] A interface diz "Pastas" e segue o visual atual, no computador e no celular.

### Limites

- [ ] Nenhuma meta, alvo, cor de desempenho, nota única ou recomendação de tributo.
- [ ] Nenhum dado pessoal de contribuinte.
- [ ] Metas, cobranças, implantação, semáforo e IA funcionam como antes.

### Entrega

- [ ] Suíte do backend, `npm run lint` e `npm run build` sem erro.
- [ ] Cópia do banco criada antes da publicação.
- [ ] Cada PR aprovado por Rodrigo e conferido no site depois de publicado.
