# tests

Testes automáticos que rodam no Node.js, fora do Google. Rode da raiz do repositório:

```
npm test
```

**Entra aqui:** um arquivo `.test.js` por assunto (o número no nome é só a ordem em que foram criados) e as peças que imitam o Google. **Não entra:** código do app (vai em `src/`).

| Arquivo | O que faz |
| :-- | :-- |
| `carregar.js` | Junta todos os `.js` de `src/` num mesmo espaço, como o Apps Script faz |
| `google-falso.js` | Imita a planilha, o cache, as propriedades, o e-mail e o Drive |
| `ajuda.js` | Atalhos usados por vários testes |
| `base-dois-anos.js` | Gera 2 anos de dados fictícios com um gabarito próprio, para o `t22-leitura.test.js` |
| `seguranca.test.js` | Confere sozinho que toda função pública valida a sessão |
| `tabelas.test.js` | O `docs/tabelas/README.md` tem cada coluna do `ESQUEMA` no diagrama e os exemplos em dia |
| `documentos.test.js` | O guia lista todos os arquivos de `src/`, os links abrem e as decisões citadas existem |
| `repositorio.test.js` | Confere que nenhum arquivo proibido entrou no Git (planilha, `.clasp.json`, `.env`, arquivo grande) |
| `tela/simular-tela.js` | Abre as telas num navegador com o servidor simulado para conferir as telas sem o Google (precisa do Playwright: `npm install playwright` e `npx playwright install chromium`) |

**Se um teste falhar:** a mensagem diz o arquivo e o que era esperado. Leia o caso em `docs/05-testes.md`, depois a regra em `docs/02-especificacao.md`, e só então mexa no código de `src/`.

O que depende do Google de verdade não dá para testar aqui: fica em `docs/testes-no-google.md`.
