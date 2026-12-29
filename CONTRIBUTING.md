# Como contribuir

## O fluxo
1. **Uma branch por assunto**, saindo da `main`: `relatorio-por-turno`, `fix-estorno`, `docs-guia`.
2. **Commits pequenos**, dizendo o que muda, no presente.
3. **Um pull request por assunto.** O modelo de PR traz as perguntas e o checklist.
4. **Revisão e CI verde** antes do merge. Ninguém faz push direto na `main`.

Quando uma mudança depende de outra ainda não aprovada, empilhe: a segunda branch sai da primeira, e o merge é feito na ordem.

## Mensagem de commit
`<tipo>: <o que muda>`

```text
feat: relatório por turno
fix: estorno de baixa devolve a ferramenta para a máquina certa
docs: explica a troca de administrador
```

| Tipo | Quando |
| :-- | :-- |
| `feat` | função nova |
| `fix` | corrige um erro |
| `docs` | só texto |
| `test` | só testes |
| `chore` | manutenção: CI, `.gitignore`, organização |

## Regra mudou?
A especificação ([`docs/02-especificacao.md`](docs/02-especificacao.md)) é a fonte da verdade. No mesmo PR:
1. atualize a especificação;
2. registre o motivo em [`docs/06-decisoes.md`](docs/06-decisoes.md);
3. mude o código e o teste.

## Como escrever código aqui
- Funções curtas, nomes claros e em português, sem bibliotecas.
- Função chamada pela tela confere a sessão. Função interna termina com `_`.
- Coluna nova entra no fim da aba, para não desalinhar as planilhas que já existem.
- Comentário diz o porquê, e não repete o que a linha faz.

## O que o CI confere
`npm test`: as regras, a segurança (toda função da tela valida a sessão), os documentos (links, decisões citadas, lista de arquivos do guia) e o repositório (nenhum arquivo proibido).

## O que nunca entra no Git
- **Planilhas e dados reais** (`.ods`, `.xlsx`, `.csv`). A única exceção é `datasinth/csv/`, com dados fictícios.
- **E-mails reais e códigos de acesso.**
- **IDs e tokens**: `.clasp.json`, `.clasprc.json`, `.env`. O modelo é o `.clasp.json.exemplo`.

Se algo disso entrou num commit, apagar no commit seguinte não resolve: continua no histórico. Pare e avise antes de seguir.
