# src

Código do Apps Script. Esta pasta inteira vai para o Google (pelo `clasp`, que lê `rootDir: src`). O `clasp` só envia `.js`, `.html` e `appsscript.json`, então este README não vai junto.

**Entra aqui:** só código do app e o manifesto `appsscript.json`. **Não entra:** testes (vão em `tests/`), dados e IDs de planilha.

Regras que valem para todo arquivo daqui:
- Função sem `_` no fim pode ser chamada pela tela, então confere a sessão. Função com `_` no fim é interna.
- `Calculos.js` não usa serviços do Google: só contas, para poder ser testado no Node.js.
- As abas e as colunas da planilha estão na lista `ESQUEMA`, em `Dados.js`, e explicadas em [Tabelas](../docs/tabelas/README.md).

O que cada arquivo faz está em [Como funciona](../docs/como-funciona.md#os-arquivos-de-src).
