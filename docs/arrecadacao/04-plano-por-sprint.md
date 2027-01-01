# 04 Plano de implementação por sprint

Cada PR é pequeno, pode ser desfeito e só entra com aprovação. O plano foi homologado em 28/12/2026.

## S1: painel de arrecadação com dados oficiais

Usa apenas DCA, população e IPCA. Não depende de legislação, NFS-e nem dados da SEFAZ.

| PR | Entrega | Mexe no que existe? |
| :--- | :--- | :--- |
| 1 | Grupo de 33: inclui São José do Rio Preto no cadastro e na carga oficial; corrige textos e testes com 32 | Sim: medianas de receita, despesa, investimento e TI em "Comparar Cidades" |
| 2 | Tabelas da S1, correspondência de contas, script e arquivo de receita de 2019 a 2025, com IPCA e população | Não |
| 3 | Rotas `/api/v1/arrecadacao/...` com testes | Não |
| 4 | Telas Resumo e Fontes e qualidade; novo item na barra lateral | Só o menu |
| 5 | Telas Evolução e Comparar, com o filtro extraído de "Comparar Cidades" | Extração sem mudar comportamento |

### O que cada tela mostra

- **Resumo:** total por habitante, participação de cada tributo e quadro com ISS, IPTU, ITBI, IRRF e taxas: valor, posição, mediana, `n / N`. A COSIP fica em bloco próprio, com bruto e líquido. O IRRF traz a explicação de que não mede competitividade.
- **Evolução:** 2019 a 2025, nominal ou a preços de 2025, no total ou por habitante, com a quebra da população do Censo marcada. A série por habitante mostra em cada ano qual população foi usada.
- **Comparar:** cidades do mesmo porte, cidades escolhidas ou faixa de habitantes. Ausentes são listados com o motivo. Com menos de 17 cidades com dado, não há posição.
- **Fontes e qualidade:** fonte, ano, data da coleta, cobertura por tributo e alertas do doc 03.

Filtros comuns: município, período e tributo.

### Fora da S1

Meta, semáforo, recomendação, nota única, alíquota, perfil de empresa, receita por contribuinte, IA e envio para Gestão.

## S2: mês a mês, dívida ativa, economia e visão da Prefeita

Pedida por Rodrigo em 28/12/2026, com a tela de alíquotas logo depois.

| PR | Entrega | Mexe no que existe? |
| :--- | :--- | :--- |
| 1 | Arquivos oficiais, coletor, rotas `/mensal`, `/economia` e `/prefeita`, com testes | Não |
| 2 | Abas "Mês a mês" e "Economia" e o bloco de Arrecadação na Visão da Prefeita | Só acrescenta um bloco à Visão da Prefeita |

- **Mês a mês:** ano corrente e anterior, acumulado dos mesmos meses com e sem inflação, mediana e posição.
- **Dívida ativa:** saldo de 2019 a 2025, valor recebido e parte da receita que veio dela.
- **Economia:** receita sobre o PIB, estabelecimentos e pessoas ocupadas, ISS por estabelecimento e por pessoa ocupada. Receita e economia sempre do mesmo ano.
- **Visão da Prefeita:** acumulado do ano, posição por habitante, dívida ativa e tributos abaixo da mediana. Metas e cobranças abrem na Pasta, em Gestão.
- **Depois:** o filtro passou de 35 para 157 cidades acima de 200 mil habitantes, a pedido de Rodrigo em 28/12/2026. As novas ficam em arquivo e só neste módulo. A receita mês a mês e a dívida ativa também foram coletadas para as 157.

## Alíquotas de ISS por serviço (primeira parte da S3)

Um PR, só de leitura, sem banco. Usa o cadastro nacional da NFS-e de 03/09/2026: 22 das 33 cidades têm lista em vigor. Mostra a alíquota de cada um dos 199 serviços ao lado da mediana, as mudanças de Joinville desde 2017 e uma conta de equilíbrio marcada como simulação. A conferência lei a lei segue na S3.

## Investigações (primeira parte da S4, só com dados públicos)

Pedido de Rodrigo em 28/12/2026: avançar sem depender de dado da Prefeitura, deixar em Gestão o que é de Gestão e procurar melhorias por processo, gestão, treinamento ou ferramenta. Rever uma alíquota muito abaixo do país, sem justificativa econômica, continua possível.

- **Resumo:** taxas separadas entre fiscalização e serviços, com o aviso sobre o lixo cobrado como tarifa e o pico do segundo semestre de 2025.
- **Alíquotas:** cada serviço ao lado de Santa Catarina (293 cidades) e do Brasil (5.264), com e sem as que repetem a mesma alíquota.
- **Investigações:** sete casos de Joinville, com situação, números, explicações possíveis, o que falta saber, próximo passo e caminhos usados em outras cidades.
- **Ligação com Gestão:** o caso abre o formulário de metas já preenchido. Nada é gravado sem a confirmação da pessoa.
- **IA:** o consultor da SEFAZ recebe os casos e explica. Não decide, não muda a situação e não cria meta.
- **Fora daqui:** o valor de cada taxa em outras cidades é pesquisa lei a lei, em tarefa própria.

## Posição estratégica e condições iguais (28/12/2026)

Pedido de Rodrigo na rodada v1.8, com as cláusulas CP-02 e CP-03. Só leitura, sem banco.

- **Comparar, Posição estratégica:** ISS por habitante e por empresa, empresa de serviços ou pessoa ocupada, com ficha de cada cidade e ligação com o caso do ISS.
- **Comparar, Imposto do ano e total:** separa imposto, multas e juros, e dívida ativa, nas mesmas cidades.
- **Condições iguais:** a conta e a conferência do arquivo estão prontas e testadas com números inventados. A tela mostra só o que falta, porque nenhuma cidade tem o dado.
- **Próximo passo, quando houver dado:** totais de base, devido, pago e pagadores por serviço, mês e regime, sem contribuinte; lei de 2025 conferida; escolha da alíquota de referência e da cobertura mínima (95% é proposta).

## Rodada ISS05E (29/12/2026)

A matriz de oportunidades virou a primeira tela, o caso do ISS ganhou seis perguntas de trabalho, e entraram as práticas declaradas, a governança de tecnologia, as leituras do ISS e o conector da NFS-e, desligado. Matriz de conformidade, decisões e pendências em [09](09-iss05e.md).

## Rodada v3.9 (31/12/2026)

Perguntas do IPTU, simulação do IPTU do mesmo imóvel, Legislação, alerta do STF e grupo de 47 cidades. Matriz do pedido, testes e pendências em [10](10-rodada-v39.md). Da S3, falta a conferência jurídica das leis.

## Rodada v4.0 (01/01/2027)

O governo trocou o cadastro da NFS-e em 30/12/2026, e agora as 33 cidades têm lista de serviços. Entraram também a comparação com uma cidade escolhida e oito práticas de outras cidades. O que foi feito, mudado e deixado de fora está em [11](11-rodada-v40.md).

## Rodada v4.2 (01/01/2027)

O caso do ISS mostra como Joinville e três cidades trabalham o imposto, com documento e limite, e ganhou duas perguntas. Conformidade, correções à pesquisa e bloqueios em [12](12-rodada-v42.md).

## S3 a S5, em linhas gerais

| Sprint | Entrega | Depende de |
| :--- | :--- | :--- |
| S3 | Legislação e alíquotas com vigência, começando pelo piloto da metodologia (6 cidades) | Pesquisa lei a lei; revisão jurídica |
| S4 | Investigação da causa e envio do gap para Gestão | Dados da SEFAZ (lançado, inadimplência, isenções); regra de homologação do gap |
| S5 | Perfis equivalentes, cesta e simulações | Cesta, pesos e cobertura mínima homologados |

Grupos personalizados salvos e comparação por semelhança econômica ficam para depois da S2, que traz os indicadores econômicos.

## Testes

- **Correspondência de contas:** um caso por período (2019, 2022, 2025) com respostas reais reduzidas da API.
- **Valores conhecidos:** os 231 valores do benchmark das 33 cidades e as posições do doc 03.
- **Ausência:** Sorocaba sem COSIP devolve `null` com motivo, e `n = 32`.
- **Conta zerada x conta ausente:** resultados diferentes.
- **Grupo:** exatamente 33 códigos.
- **Preços reais:** 2025 real igual ao nominal.
- **Grupo pequeno:** com 16 cidades com dado, a posição volta `null`.
- **Sem alvo:** nenhuma rota do módulo devolve `status_alvo`, P80 ou recomendação.
- **Não regressão:** suíte atual inteira, `npm run lint` e `npm run build`. As telas são conferidas em cópia local, porque o frontend não tem testes automatizados.

## Migração e volta atrás

1. As tabelas novas nascem pelo `create_all` ao iniciar o servidor. Nenhuma tabela atual é alterada ou apagada.
2. Antes do PR 1 e do PR 2 irem ao ar, criar uma cópia do banco (branch no Neon), como nas cargas anteriores.
3. A carga é repetível: rodar duas vezes não duplica.
4. Para desfazer: reverter o PR. As tabelas novas ficam sem uso; apagá-las é decisão separada.
5. Erro só no dado: republicar o lote anterior.
