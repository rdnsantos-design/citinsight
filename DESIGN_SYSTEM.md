# Design system do CitInsight

Base visual das telas, tirada do projeto do UX Pilot em 30/12/2026. Telas já trocadas: **Visão da Prefeita** (seção 10), **Escolha das prioridades** (seção 11) e **Definição de Metas** (seção 12) e **Acompanhamento** (seção 13): as quatro do desenho.

## 1. De onde veio cada coisa

- Rodrigo exportou o HTML das quatro telas aprovadas em 30/12/2026: Visão da Prefeita, Escolha das Prioridades, Metas e Acompanhamento. **As medidas abaixo são as do código**, não mais as medidas na imagem.
- O HTML é protótipo: as escolhas ficam só no navegador, a IA é simulada, e valores, comparações e situações das Pastas são ilustrativos. Serve de referência visual; nenhum dado nem regra dele entra no sistema.
- No desenho as cores se chamam `ink`, `brand` e `mist`; aqui são `marinho`, `petroleo` e `fundo`.
- **Proposta:** o que o desenho não mostra, sempre marcado assim.

## 2. Cores

A coluna Tailwind traz a classe equivalente. As três cores sem equivalente estão em `frontend/src/index.css` (`@theme`): `marinho`, `petroleo` e `fundo`.

| Uso | Cor | Tailwind |
| :--- | :--- | :--- |
| Azul-marinho: títulos, números, aba aberta, abertura, botão "Escrever meta" | `#0f2a43` | `marinho` |
| Verde-petróleo: ação principal, links, seleção, IA | `#0b6e6e` | `petroleo` |
| Fundo da página | `#f4f6f8` | `fundo` |
| Cartão | `#ffffff` | `white` |
| Fundo neutro: "Sem dado", etiquetas | `#f1f5f9` | `slate-100` |
| Borda de cartão | `#e2e8f0` | `slate-200` |
| Borda de botão e de Pasta sem dado | `#cbd5e1` | `slate-300` |
| Texto de apoio | `#475569` | `slate-600` |
| Texto secundário | `#64748b` | `slate-500` |
| Destaque da abertura | `#5eead4` | `teal-300` |
| Aviso informativo: fundo e borda | `#f0fdfa` e `#99f6e4` | `teal-50` e `teal-200` |

Cores com significado:

| Significado | Fundo | Borda ou faixa | Texto |
| :--- | :--- | :--- | :--- |
| Escolhido como prioridade | `#fffbeb` (`amber-50`) | `#f59e0b` (`amber-500`) | `#78350f` (`amber-900`) |
| Atrás das cidades parecidas | `#ffffff` | `#f43f5e` (`rose-500`) | `#be123c` (`rose-700`) |
| Na média ou à frente | `#ffffff` | `#10b981` (`emerald-500`) | `#047857` (`emerald-700`) |
| Sem dado | `#f1f5f9` (`slate-100`) | tracejada, `#cbd5e1` ou `#94a3b8` | `#475569` (`slate-600`) |

Regras:

- Vermelho e verde só com comparação calculada. Falta de dado é sempre neutra.
- Cor nunca vem sozinha: há sempre o texto ("Atrás das pares", "Sem dado").
- **Pede atenção** (`amber-500`, texto `amber-800`) é a terceira situação da Pasta, que o desenho não tem. Mantida, porque é regra do sistema.
- **Contraste.** `#64748b` fica um pouco abaixo do mínimo de leitura (4,5) sobre `#f4f6f8` (4,4) e `#f1f5f9` (4,3); nesses fundos, usar `#475569`. `#94a3b8` como texto, usado em "Joinville" ao lado da marca, tem 2,6: também trocar por `#475569`.

## 3. Letras

Uma família só, **Public Sans**, pesos 400 a 800. Números com `tabular-nums`.

| Uso | Classe | Tamanho |
| :--- | :--- | :--- |
| Frase da abertura | `text-2xl sm:text-4xl font-extrabold leading-tight` | 24 e 36 px |
| Título da página | `text-3xl font-extrabold` | 30 px |
| Número de Joinville na abertura | `text-2xl font-extrabold` | 24 px |
| Título de seção | `text-xl font-bold` | 20 px |
| Marca no alto | `text-lg font-extrabold` | 18 px |
| Número de Joinville na escolha | `text-lg font-extrabold` | 18 px |
| Número das outras cidades | `text-lg font-bold` na abertura, `text-base font-bold` na escolha | 18 e 16 px |
| Nome do assunto, título de cartão | `text-base font-bold` | 16 px |
| Texto de apoio, botão comum | `text-sm`, botão `font-semibold` | 14 px |
| Rótulo do número | `text-xs` na abertura, `text-[11px]` na escolha | 12 e 11 px |
| Etiqueta | `text-[11px] font-semibold` | 11 px |

No celular, nenhuma letra fica abaixo de 12 px (regra já ativa em `index.css`).

## 4. Espaços e cantos

- Conteúdo: `max-w-7xl` (1280 px), margem lateral de 16 px no celular e 32 px no resto, 32 px entre seções.
- Título de seção: 16 px acima do conteúdo. Cartões da mesma lista: 12 px. Colunas da página: 24 px.
- Dentro: abertura `p-6 sm:p-9`; painel lateral `p-5`; linha da abertura `p-4 sm:p-5`; cartão da escolha `p-4`; cartão da Pasta `p-3`; painel das metas `p-5 sm:p-7`.
- Cantos: 16 px (`rounded-2xl`) na abertura, nas listas, nos painéis e na janela; 12 px (`rounded-xl`) em cartões e botões grandes; 8 px (`rounded-lg`) em botões comuns, abas e campos; 6 px em "Sem dado"; redondo nas etiquetas.
- Colunas: linha da abertura `2rem 1fr 8rem 10rem 11rem`; cartão da escolha `1.5rem 1fr 7rem 8rem`; escolha com painel de `22rem` à direita; metas com lista de `22rem` à esquerda; Pastas em 2, 3 e 6 colunas.
- No sistema há o menu lateral de 256 px: as cinco colunas da abertura e as seis de Pastas só entram a partir de 1280 px de tela.

## 5. Cartões

| Cartão | Como é |
| :--- | :--- |
| Abertura | Fundo marinho, frase branca com a segunda linha em `teal-300`, fonte e ano logo abaixo, uma ação branca à direita |
| Assunto | Nome, Pasta e etiquetas à esquerda; número de Joinville e das cidades parecidas, cada um com o ano no rótulo; ação à direita |
| Assunto escolhido | O mesmo, com fundo `amber-50`, borda ou faixa `amber-500` e a etiqueta "Prioridade" |
| Pasta | Faixa de cor no alto, sigla, situação por extenso, ano e origem |
| Pasta sem dado | Fundo `slate-100`, borda tracejada, "Sem dado" e o motivo |
| Meta | Ponto de partida, alvo com prazo, última medição e situação |
| Painel lateral | Branco, borda `slate-200`, uma ação principal |
| Aviso informativo | Fundo `teal-50`, borda `teal-200`, ícone e frase em negrito |

Selecionado em lista de navegação (tela Metas): borda de 2 px em petróleo. O âmbar é só para "Prioridade".

## 6. Etiquetas

| Etiqueta | Aparência | Quando usar |
| :--- | :--- | :--- |
| **Prioridade** | Fundo `#fbbf24` (`amber-400`), texto `#451a03` (`amber-950`), 12 px, canto de 6 px com estrela na abertura e de 4 px na escolha | Assunto escolhido pela prefeita |
| **Sem dado** | Fundo `slate-100`, borda tracejada `#94a3b8` (`slate-400`), texto `slate-600`; motivo abaixo em 12 px | Número que não existe. Componente `SemDado` |
| **Rascunho** | Texto curto: fundo `violet-100`, texto `violet-800`, 12 px negrito, canto de 4 px. Meta escrita pela IA: fundo `violet-600`, texto branco, 14 px. Componente `SeloRascunho` | Texto da IA que ninguém aprovou |
| **meta aprovada** | Fundo `#f0fdfa` (`teal-50`), texto `#0b6e6e`, ícone de confirmação, redonda | Meta que a Pasta confirmou |
| **dados públicos** | Fundo `#f1f5f9`, texto `#475569`, 11 a 12 px, redonda | Número de fonte oficial aberta |
| **a confirmar pela Pasta** | Igual a "dados públicos"; ícone de relógio na abertura | O que a Pasta ainda não conferiu |
| **hipótese** | Igual a "dados públicos"; ícone de frasco na abertura | Efeito esperado, sem pesquisa que o confirme |

- Violeta é só da IA e de simulação. A faixa "SIMULAÇÃO" do Acompanhamento é `violet-50` com borda tracejada `violet-500`.
- Na Visão da Prefeita, as etiquetas de origem têm fundo `slate-50`, borda `slate-200` e ícone (`borda` em `EtiquetaOrigem`); nas outras telas, só o fundo `slate-100`.
- "Prioridade" começa com maiúscula por ser estado escolhido por alguém; as de origem ficam em minúsculas, como no desenho.

## 7. Botões

| Tipo | Aparência |
| :--- | :--- |
| Principal | Fundo petróleo, texto branco negrito, `rounded-xl py-3`. Desligado: `slate-300`. Um por tela |
| Escrever à mão | Fundo marinho, texto branco, ou contorno marinho de 2 px |
| Pedir à IA | Contorno petróleo de 2 px, `rounded-xl py-2.5`, negrito |
| Comum | Fundo branco, borda `slate-300`, texto marinho |
| Desmarcar prioridade | Fundo do cartão, borda `amber-500`, texto `amber-900` |

## 8. Componentes já no código

### Modo apresentação

- `components/apresentacao/ModoApresentacao.tsx`: `BotaoApresentacao`, a chave no alto (no celular, em "Mais"), e `FaixaApresentacao`, a faixa âmbar que aparece quando está ligado. Ligado, a chave fica `amber-500` e a faixa, `amber-300`. O botão "Sair" na faixa é *proposta*.
- Ligado, todo controle que salva, aprova ou envia fica apagado, com cadeado, e não responde a clique nem a teclado. Navegar, filtrar, abrir formulário, marcar prioridade na tela e perguntar à IA seguem funcionando.
- Fica guardado no navegador: vale ao recarregar e nas outras abas.
- Segunda proteção: `services/metasApi.ts` e `services/api.ts` recusam a gravação antes de ela sair do navegador. Isso inclui a rotina de acompanhamento, que roda sozinha ao abrir as telas. A proteção é deste navegador, não do servidor: outra pessoa, em outro computador, continua podendo gravar.
- As páginas ainda não marcam os seus botões, então `acoesDeGravacao.ts` os reconhece pelo nome. **Ao trocar uma página, pôr `data-grava` em cada controle que grava**; quando todas tiverem, a lista de nomes sai. Botão com nome de gravação que só abre uma revisão leva `data-so-abre`.

### Sem dado

```tsx
<SemDado motivo="Sem base pública" />
```

`components/dados/SemDado.tsx`. O motivo só aparece quando é conhecido. `faltaDado(valor)` trata como falta: `null`, `undefined`, texto vazio, o texto "null" e número inválido. **Zero é dado.** O valor continua `null` no código e na API; só a tela muda.

### Número com o ano

```tsx
<NumeroComAno valor={27.4} unidade="%" ano={2024} />            // 27,4% (2024)
<NumeroComAno valor={null} ano={2024} motivo="Sem medição" />   // Sem dado, com o motivo
```

`components/dados/NumeroComAno.tsx`. `ano` é obrigatório: sem ele, o código não compila. Ano desconhecido se passa como `null`, e a tela diz "ano não informado".

## 9. Onde o desenho difere do sistema aprovado

A decidir antes de trocar cada página:

1. **Navegação.** O desenho tem quatro abas no alto. O sistema tem três módulos (Gestão, Arrecadação e Cidadão), menu lateral e atalhos no celular, aprovados em 29/12/2026.
2. **Siglas.** SEPUD, SEGEP, SETUR, SEMIT, SEDUR e SEASP não são Pastas de Joinville. Faltam SEPUR, SGP, SITEC, GAP, CAJ e IPREVILLE.
3. **Nome.** O desenho escreve "Secretarias e órgãos da Prefeitura"; a regra é sempre "Pastas".
4. **Área de risco.** Aparece entre os cinco assuntos e com meta aprovada, mas o dado é de 2022 e está congelado: não pode virar prioridade nem meta.
5. **Os cinco assuntos.** Os do sistema são calculados e diferem dos do desenho.
6. **"Atrás das pares"** deve ser "Atrás das cidades parecidas", como no resto da tela.
7. **Celular.** O HTML se adapta ao celular, mas sem o menu do sistema.
8. **Critério e colegiado.** O desenho da escolha não traz o acordo sobre o critério, "Não agora" nem "Discutir no colegiado". Os três foram mantidos.
9. **Depois de salvar.** Resolvido em 30/12/2026, por decisão de Rodrigo: como no desenho, os cinco assuntos continuam na abertura, com a marca "Prioridade". Escolha fora dos cinco fica em "Outras prioridades escolhidas". A medição de cada meta fica na tela Acompanhamento (seção 13).
10. **Tratamento.** O desenho usa "a senhora"; o sistema usa "você".

## 10. Visão da Prefeita: como o desenho foi aplicado

- `visual-novo`, em `index.css`, troca as cores e a letra só dentro da tela. `App.tsx` põe a classe nas telas já trocadas, listadas em `temVisualNovo` (`navegacao/modulos.ts`). Os blocos usados também em outras telas não precisam de versão própria.
- A barra dos três módulos é uma só para o sistema: ficou branca, com o módulo aberto em marinho, em todas as telas.
- Do desenho: abertura, cinco assuntos em linhas com os números lado a lado e um cartão por Pasta, com as medidas exatas.
- Mantido do sistema: três módulos, menu lateral, dados, "cidade do meio", régua das cidades, impacto para o cidadão, sugestão da IA só a pedido, a situação "Pede atenção", o motivo em cada Pasta e todos os outros blocos.
- **Fora, por mudar regra:** "Marcar prioridade" em cada linha e a contagem de marcados. No lugar do botão está a régua.
- **Fora, por falta de base:** a etiqueta "a confirmar pela Pasta" em cada linha.

## 11. Escolha das prioridades: como o desenho foi aplicado

- Endereço: `/implantacao`, primeiro dos três passos. O terceiro ganhou só as cores, a letra e o título novos.
- Do desenho: cartão com caixa de marcar e os números lado a lado, cinco assuntos em destaque (saem da frente quando há filtro), "Suas prioridades" fixo à direita, "Quer uma segunda opinião?" e a revisão antes de salvar.
- Desde 30/12/2026, a pedido de Rodrigo, a tela abre pela combinação de atraso, impacto e autonomia, com os três à vista em cada assunto, e os filtros voltaram a ficar abertos.
- **A gravação só acontece em "Confirmar e continuar".** Antes, "Continuar para as metas" gravava direto.
- "Quer uma segunda opinião?" mostra a lista que o servidor já calcula, sem espera simulada. A opinião sobre um assunto só fica em *Ver mais*.
- Mantido do sistema: acordo sobre o critério, impacto para o cidadão com o motivo, posição e régua, sete ordens, todos os filtros, "Não agora", "Discutir no colegiado", dado congelado que não pode ser marcado e o limite de cinco.
- *Proposta* para celular: a lista escolhida vem antes dos assuntos, com o botão de salvar também no fim; a opinião da IA fica por último.

## 12. Definição de Metas: como o desenho foi aplicado

- Endereço: `/implantacao`, segundo passo (`components/implantacao/PassoMetas.tsx`). Só aparecem as prioridades escolhidas.
- Do desenho: lista à esquerda (`22rem`, borda petróleo de 2 px no aberto), painel à direita com hoje, cidade do meio e prazo em três caixas (`bg-fundo rounded-xl p-4`), rascunho da IA com a etiqueta violeta, espera e falha da IA.
- **O rascunho não grava nada.** "Revisar e criar a meta" abre o formulário único de meta, já preenchido; "Escrever a meta" abre o mesmo formulário em branco. O desenho grava direto da tela.
- Mantido do sistema: situação de cada meta, pedido de ajuste da Pasta, o que mudou depois do envio, "Como será medido", envio de todas as metas prontas de uma vez, dado congelado.
- **Diferente do desenho:** o prazo já vem no fim do ano do ciclo, e não em 2028; a espera não mostra barra de avanço, porque o sistema não sabe quanto falta.

## 13. Acompanhamento: como o desenho foi aplicado

- Endereço: `/acompanhamento`, no menu de Gestão (`views/AcompanhamentoView.tsx` e `components/acompanhamento/PainelAcompanhamento.tsx`). O placar que ficava na Visão da Prefeita veio para cá; a abertura mostra quantas decisões esperam e leva à tela.
- Do desenho: as duas abas, a faixa de simulação, o aviso de que nada sai por e-mail, "Precisa da sua decisão" no alto e um cartão por meta, com partida, alvo, última medição, situação e "Pedir medição".
- **Ver exemplo simulado** usa `data/acompanhamentoSimulado.ts`: alvos, medições e respostas inventados, sempre sob a faixa de simulação. Os botões ficam desligados e nada disso vai para a IA ou para outra tela.
- Mantido do sistema, embaixo de cada meta: caminho até o alvo, mês a mês e ritmo. No fim, o que a IA fez e o que foi para o colegiado.
- **Diferente do desenho:** "confirmada pela Pasta" no lugar de "meta aprovada", porque quem confirma é a Pasta; "Pedir medição" abre a cobrança já escrita, para rever antes de enviar, e fica desligado se já há pedido aberto; sem as quatro caixas de contagem do placar anterior, que repetiam os cartões.

## 14. Telas sem desenho próprio

O UX Pilot só tem quatro telas. Estas seguem as mesmas regras, sem mudar conteúdo, regra nem endereço:

- **Gestão:** Pastas e metas (três abas), página da Pasta, página da meta, formulário de meta e Colegiado.
- **Arrecadação:** Oportunidades e a página de cada caso.
- **Cidadão:** todas as telas do módulo: lista e página de cada serviço, O que tem indicador, Catálogo, Jornadas, Oportunidades e Percepção da população. Em Oportunidades, a ordem de impacto e a de execução ficam em dois cartões lado a lado, e quem não tem entrega leva um traço, e não um número. O material de uma entrega (`/cidadao/oportunidades/orientar-na-entrada`) é página de revisão: o texto proposto à pessoa fica em caixa `bg-fundo`, e a nota interna, fechada abaixo dele. Em Jornadas, a abertura marinho traz o achado, cada caminho é um cartão e a etiqueta "hipótese" marca o que ninguém confirmou. Uma jornada aberta etapa por etapa (`/cidadao/jornadas/exame-de-laboratorio` e `/cidadao/jornadas/abordagem-social`, com as peças de `components/cidadao/JornadaPorEtapas.tsx`) é uma lista numerada dentro de um cartão: círculo cheio marinho quando há número, só o contorno quando não há. Sem funil nem cor de bom ou ruim.

Peças comuns, em `components/prefeita/estilos.ts`: `TITULO_PAGINA`, `ABERTURA` (faixa marinho, uma por tela, para o que vem primeiro), `FAIXA_ABAS` e `classeAba`. Abas dentro de uma aba são pílulas, como os filtros.

- Peça usada também em tela antiga muda só com a variante `novo:` (vale dentro de `.visual-novo`).
- Botão que chama a IA é contornado em petróleo; o que grava é cheio. Texto da IA leva `SeloRascunho`.
- **Ainda no visual antigo:** as outras partes da Arrecadação, Ouvidoria, *Consultar* e *Sobre os dados*.
