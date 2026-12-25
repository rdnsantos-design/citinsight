# Biblioteca das Pastas

Cada Pasta tem uma subpasta com a sigla em minúsculas, como `sed/`. Cada arquivo é uma ficha: um assunto, uma fonte principal e um link.

**Este repositório é público.** Só entram fontes já publicadas. Documento interno e dado pessoal não entram aqui.

## Modelo

O cabeçalho tem os campos `id`, `titulo`, `prateleira`, `cidade`, `periodo`, `fonte`, `url`, `paginas`, `conferido_em`, `situacao` e `palavras`. Todos são obrigatórios.

- **`prateleira`:** `diagnostico`, `comparacao`, `boa_pratica`, `metodologia` ou `norma`.
- **`situacao`:** `aguardando_revisao` até uma pessoa conferir a ficha na fonte; depois, `revisada`.
- **`palavras`:** termos do dia a dia que ajudam a busca a achar a ficha.

Toda ficha tem a seção `Limites`. As de `boa_pratica` seguem os 5 campos de `FONTES_E_METODOLOGIAS.md`; as demais têm `O que a fonte mostra`.

## Regras

1. Número só entra com fonte aberta e página ou seção indicada.
2. O que não tem fonte fica escrito como pendente, nunca como zero.
3. `Leitura para Joinville` é interpretação e fica separada do que a fonte mostra.
4. O texto é um resumo próprio. Obras e normas pagas não são copiadas.
5. Número lido em notícia não é dado oficial. O campo `fonte` começa com "Notícia" quando ela é a fonte principal, e o texto diz quem informou.
6. Indicador que muda com frequência fica no banco de dados. A ficha registra o que a fonte dizia, com o ano.

`backend/tests/test_biblioteca.py` confere o modelo.
