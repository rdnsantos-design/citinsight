# 11 Rodada v4.0

Pedido de Rodrigo de 01/01/2027: criticar o prompt v4.0 antes de implementar. Depois da crítica, Rodrigo escolheu o "pacote pequeno". Este documento registra o que entrou, o que mudou em relação ao prompt e o que ficou de fora.

## O que mudou para quem usa

- **Alíquotas:** as 33 cidades do grupo padrão têm lista de serviços no cadastro, contra 22 antes.
- **Uma cidade e outra:** na mesma aba, a pessoa escolhe uma cidade do grupo e vê as alíquotas das duas, serviço por serviço, com o ISS por habitante ao lado.
- **Casos:** oito práticas de Sorocaba, São José dos Campos, Campinas e Curitiba, cada uma com fonte e com o que ela não prova.

## O cadastro novo

O governo trocou o arquivo em 30/12/2026 sem mudar o nome nem o endereço. A coleta anterior era de 28/12. O script passou a usar a data que está dentro do pacote e a gravar a impressão digital.

| | Coleta de 28/12/2026 | Coleta de 01/01/2027 |
| :--- | :--- | :--- |
| Cidades do grupo padrão com lista | 22 de 33 | 33 de 33 |
| Joinville, todas: abaixo, igual, acima da mediana | 86, 113, 0 | 87, 113, 0 |
| Joinville, sem as que repetem a mesma alíquota | 77, 85, 37 (15 cidades) | 78, 98, 24 (24 cidades) |
| Brasil: cidades com lista | 5.264 | 5.389 |
| Santa Catarina: cidades com lista | 293 | 295 |

- **Serviço novo:** 11.05, rastreamento de veículos, cargas e pessoas, incluído na lista federal pela LC 183/2021. A lista passa de 199 para 200 serviços.
- **Alíquotas a rever:** seguem os mesmos nove serviços.
- **Antes e depois das reduções:** o grupo de cidades que segue em 5% aumentou (lazer, de 30 para 31; festas, de 21 para 27; logística, de 42 para 54), e as três conclusões são as mesmas.

## O que mudou em relação ao prompt

| Pedido | Decisão | Motivo |
| :--- | :--- | :--- |
| Comparar por 336 divisões | Por serviço (200) | As divisões contam o mesmo serviço várias vezes |
| Tela "Parâmetros cadastrados NFS-e" | Dentro da aba Alíquotas | Seriam duas telas do mesmo dado |
| Corte de 2025 e de 2026 | Não entrou | Em Joinville, mudaram quatro serviços, já mostrados; 11.05 só aparece no corte de 2026. A data de início no cadastro é a do registro, e não a da lei |
| Arquivos de 3 MB no repositório | Script e arquivo resumido | Regra de armazenamento do projeto |
| Nova camada de evidências | `praticas_documentadas.json` | Já liga prática, fonte, limite e caso |
| Revisão do valor dos imóveis, CIB, retenção, prazos de licença | Não entrou | Aumenta a base do imposto, ou não muda a cobrança |
| 27 regras legais candidatas | Não entrou | Nenhum jurista conferiu |

## Não confirmado, e por isso fora

- **Curitiba, fiscalização e correção de cadastro:** o site que guarda os relatórios recusou o acesso automático. Os valores citados pela pesquisa são de imposto lançado, e não pago.
- **São Bernardo do Campo, caso de 2025:** o site não respondeu. O caso de 2024 já estava no sistema.

## Pendências

- Ler os documentos que não abriram.
- Estudar como São Bernardo do Campo cobra: em 2025, recebeu R$ 1.117,64 de ISS por habitante, contra R$ 866,23 em Joinville, com alíquota menor ou igual em 151 de 173 serviços. Isso não prova que cobra melhor: a economia das duas é diferente.
- Rodada IF02-A, sobre São Bernardo, e as seguintes: analisar depois de 04/01/2027.
- A receita com a mesma regra segue bloqueada, por falta de dados.
