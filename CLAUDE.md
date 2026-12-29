# Instruções para assistentes de código

Projeto: controle de estoque de ferramentas e insumos de usinagem, em Google Apps Script com Google Sheets.

## Antes de qualquer código
Leia, nesta ordem, na pasta `docs/`: `01-objetivo.md`, `02-especificacao.md`, `03-stack.md`, `05-testes.md`, `06-decisoes.md`.

A especificação é a fonte da verdade. Se o código precisar divergir dela, pare, explique o motivo e, depois da aprovação, atualize a especificação e `06-decisoes.md` antes de codificar.

## Como trabalhar
- Um assunto por vez. Ao terminar, pare e aguarde revisão.
- Não adicione funções fora do escopo. Sugestões vão para "Ideias para depois", em `docs/01-objetivo.md`.
- Se algo estiver ambíguo, pergunte. Não presuma.
- Responda e comente o código em português.
- Siga o `CONTRIBUTING.md` (branch, commit, PRs empilhados) e preencha o modelo de PR.
- Documentos e comentários dizem o que a regra é e por quê, sem citar quem pediu.

## Quem mantém precisa entender o código
Escreva para quem tem Python e SQL básicos e pouca experiência em JavaScript.
- Funções curtas, nomes claros, sem bibliotecas desnecessárias.
- Ao fim de cada mudança, explique: o que foi feito, quais arquivos mudaram, como o dado percorre o sistema, como testar e onde mexer se der erro.

## Segurança e dados
- Toda função chamada pela tela valida a sessão. Funções internas terminam com `_`.
- Desenvolva com uma planilha de teste e dados fictícios ou de exemplo.
- Nunca grave no repositório e-mails reais, códigos de acesso, IDs da planilha de produção ou arquivos da empresa.
- Não publique em produção nem altere a planilha real sem pedido explícito.

## Pronto significa
Critérios de aceite atendidos, testes passando e explicação entregue.
