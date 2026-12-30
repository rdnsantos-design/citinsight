# Design system do CitInsight

Base visual das telas, tirada do projeto do UX Pilot em 30/12/2026. A primeira tela trocada é a **Visão da Prefeita** (seção 10); as outras ainda seguem o visual anterior.

## 1. De onde veio cada coisa

- O item **CitInsight Design System** no UX Pilot está vazio: nenhum componente, nenhuma cor e nenhuma regra guardados. O código das telas também não é liberado pela integração.
- Por isso, tudo aqui foi medido nas imagens das quatro telas aprovadas: Visão da Prefeita, Escolha das Prioridades, Metas e Acompanhamento (1440 px de largura, só computador).
- **Medido:** as cores, lidas ponto a ponto na imagem. **Aproximado:** tamanho de letra, espaço e canto, com erro de 1 ou 2 px. **Proposta:** o que nenhuma das quatro imagens mostra, sempre marcado assim.
- Valores, comparações e situações das Pastas nas quatro telas são ilustrativos, como o próprio protótipo avisa. Nenhum deles entra no sistema.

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

Uma família só, **Public Sans**, em títulos e textos (identificada pela forma das letras). Os títulos do sistema hoje usam Plus Jakarta Sans. Números com `tabular-nums`.

| Uso | Tamanho aproximado | Peso |
| :--- | :--- | :--- |
| Frase da abertura | 36 px | 700 a 800 |
| Título da página | 30 px | 700 |
| Número em destaque | 24 px | 700 |
| Título de seção | 20 px | 600 a 700 |
| Nome do assunto no cartão | 16 px | 600 |
| Número comum | 16 a 20 px | 600 a 700 |
| Texto de apoio e botão | 14 a 16 px | 400 e 600 |
| Rótulo do número, etiqueta e nota | 11 a 12 px | 400 a 600 |

No celular, nenhuma letra fica abaixo de 12 px (regra já ativa em `index.css`).

## 4. Espaços e cantos

- Escala de 4 px: 4, 8, 12, 16, 20, 24, 32 e 36.
- Conteúdo com no máximo 1216 px, centralizado. Hoje o sistema usa 1280 px (`max-w-7xl`), com o menu lateral ao lado.
- Entre cartões da mesma lista: 12 px. Entre seções: 32 a 36 px. Dentro do cartão: 16 a 20 px; no painel principal, 28 px; na abertura, 36 px.
- Cantos: 16 px na abertura e nos painéis; 12 px em cartões e botões grandes; 8 px em botões comuns; 6 px em "Sem dado"; 4 a 6 px em "Prioridade"; redondo nas etiquetas.
- Altura de botão: 48 a 52 px no principal; 36 a 38 px no comum. No celular, mínimo de 36 px (regra já ativa).
- Cartões sem sombra forte: borda fina ou só o branco sobre o cinza.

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
| **Prioridade** | Fundo `#fbbf24` (`amber-400`), texto `#451a03` (`amber-950`), 12 px negrito, canto de 4 a 6 px, estrela opcional | Assunto escolhido pela prefeita |
| **Sem dado** | Fundo `slate-100`, borda tracejada `#94a3b8` (`slate-400`), texto `slate-600`; motivo abaixo em 12 px | Número que não existe. Componente `SemDado` |
| **Rascunho** | *Proposta:* fundo branco, borda tracejada petróleo, texto petróleo | Meta escrita pela IA ou por alguém, ainda não salva |
| **meta aprovada** | Fundo `#f0fdfa` (`teal-50`), texto `#0b6e6e`, ícone de confirmação, redonda | Meta que a Pasta confirmou |
| **dados públicos** | Fundo `#f1f5f9`, texto `#475569`, 11 a 12 px, redonda | Número de fonte oficial aberta |
| **a confirmar pela Pasta** | Igual a "dados públicos"; ícone de relógio opcional | O que a Pasta ainda não conferiu |
| **hipótese** | Igual a "dados públicos"; ícone de frasco opcional | Efeito esperado, sem pesquisa que o confirme |

- "Rascunho" não aparece em nenhuma das quatro imagens: a tela de Metas só o mostra depois de pedir à IA, e a integração entrega só o estado inicial. A aparência acima é proposta, a confirmar.
- Na Visão da Prefeita, as três etiquetas de origem têm fundo `#f8fafc`, borda `#e2e8f0` e ícone; nas outras telas, só o fundo `#f1f5f9`. Proposta: usar a segunda forma em todas, por ser a mais frequente.
- "Prioridade" começa com maiúscula por ser estado escolhido por alguém; as de origem ficam em minúsculas, como no desenho.

## 7. Botões

| Tipo | Aparência |
| :--- | :--- |
| Principal | Fundo petróleo, texto branco. Um por tela |
| Escrever à mão | Fundo marinho, texto branco, ou contorno marinho de 2 px |
| Pedir à IA | Contorno petróleo de 2 px com ícone; preenchido só quando é a ação principal da tela |
| Comum | Fundo branco, borda `slate-300`, texto marinho |
| Desmarcar prioridade | Fundo do cartão, borda `amber-500`, texto `amber-900` |

## 8. Componentes já no código

### Modo apresentação

- `components/apresentacao/ModoApresentacao.tsx`: `BotaoApresentacao`, a chave no alto (no celular, em "Mais"), e `FaixaApresentacao`, a faixa âmbar que aparece quando está ligado. O UX Pilot só mostra a chave desligada; a faixa e o estado ligado são *proposta*.
- Ligado, todo controle que salva, aprova ou envia fica apagado, com cadeado, e não responde a clique nem a teclado. Navegar, filtrar, abrir formulário, marcar prioridade na tela e perguntar à IA seguem funcionando.
- Fica guardado no navegador: vale ao recarregar e nas outras abas.
- Segunda proteção: `services/metasApi.ts` e `services/api.ts` recusam a gravação antes de ela sair do navegador. Isso inclui a rotina de acompanhamento, que roda sozinha ao abrir as telas. A proteção é deste navegador, não do servidor: outra pessoa, em outro computador, continua podendo gravar.
- As páginas ainda não marcam os seus botões, então `acoesDeGravacao.ts` os reconhece pelo nome. **Ao trocar uma página, pôr `data-grava` em cada controle que grava**; quando todas tiverem, a lista de nomes sai.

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
7. **Celular.** O UX Pilot só tem as telas de computador.

## 10. Visão da Prefeita: como o desenho foi aplicado

- `visual-novo`, em `index.css`, troca as cores e a letra só dentro da tela. `App.tsx` põe a classe nas telas já trocadas. Os blocos usados também em outras telas não precisam de versão própria.
- A barra dos três módulos é uma só para o sistema: ficou branca, com o módulo aberto em marinho, em todas as telas.
- Do desenho: abertura marinho com o lugar no CLP, os cinco assuntos em linhas com os números lado a lado e um cartão por Pasta.
- Mantido do sistema: três módulos, menu lateral, dados, "cidade do meio", régua das cidades, impacto para o cidadão, sugestão da IA só a pedido e todos os outros blocos.
- **Fora, por mudar regra:** "Marcar prioridade" em cada linha. A escolha segue em "Começar", onde estão as condições para um assunto virar prioridade.
- **Fora, por falta de base:** a etiqueta "a confirmar pela Pasta" em cada linha.
- *Proposta* para celular: cada assunto empilha nome, números e régua; Pastas com dado em duas colunas, e sem dado em três, com o motivo numa frase só.
