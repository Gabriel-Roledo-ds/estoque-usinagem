# tests

Testes automáticos que rodam no Node.js, fora do Google. Rode da raiz do repositório:

```
npm test
```

**Entra aqui:** um arquivo `.test.js` por assunto (em nomes como `t22-leitura`, o número é só a ordem de criação) e as peças que imitam o Google. **Não entra:** código do app (vai em `src/`).

| Arquivo | O que faz |
| :-- | :-- |
| `carregar.js` | Junta todos os `.js` de `src/` num mesmo espaço, como o Apps Script faz |
| `google-falso.js` | Imita a planilha, o cache, as propriedades, o e-mail e o Drive |
| `ajuda.js` | Atalhos usados por vários testes |
| `base-dois-anos.js` | Gera 2 anos de dados fictícios e calcula os resultados esperados por conta própria, para conferir os do app |
| `seguranca.test.js` | Confere sozinho que toda função pública valida a sessão |
| `tabelas.test.js` | O `docs/tabelas/README.md` tem cada coluna do `ESQUEMA` no diagrama e os exemplos em dia |
| `documentos.test.js` | O guia lista todos os arquivos de `src/`, e os links, as seções e as imagens dos documentos existem |
| `repositorio.test.js` | Confere que nenhum arquivo proibido entrou no Git (planilha, `.clasp.json`, `.env`, arquivo grande) |
| `tela/simular-tela.js` | Abre as telas num navegador com o servidor simulado para conferir as telas sem o Google (precisa do Playwright: `npm install playwright` e `npx playwright install chromium`) |

## O que os testes conferem
- **Contas:** saldos, mínimo, duração, sugestão de compra e os totais de cada relatório.
- **Recusas:** saldo insuficiente, quantidade inválida, estorno repetido, cadastro duplicado, datas fora de ordem.
- **Acesso:** código vencido ou usado, função chamada sem sessão, ações só do administrador, e-mails escondidos.
- **Uso ao mesmo tempo:** toque duplo em Salvar, duas pessoas na última unidade ou no mesmo cadastro.
- **Pedidos, histórico, backup e fechamento do mês.**
- **Telas:** textos, gráficos e o caminho do botão Voltar.
- **Documentos:** links, imagens, tabelas e a lista de arquivos do guia.

## Se um teste falhar
A mensagem diz o arquivo e o que era esperado. Procure a regra em [Regras](../docs/regras.md) para saber quem está certo, o teste ou o código, antes de mudar qualquer um dos dois.

O envio de e-mail, o Drive e a publicação dependem do Google e não são testados aqui. Para isso, use a lista [Conferir se está tudo certo](../docs/como-reproduzir.md#7-conferir-se-está-tudo-certo).
