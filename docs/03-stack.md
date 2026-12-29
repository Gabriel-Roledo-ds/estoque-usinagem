# Stack e arquitetura

| Parte | Tecnologia |
|---|---|
| Tela | HTML, CSS e JavaScript simples (HtmlService), feita primeiro para o computador e funcionando no celular (D21) |
| Regras | Google Apps Script |
| Dados | Google Sheets, uma aba por tabela |
| Gráficos | SVG desenhado pelo próprio app, sem biblioteca (`Graficos.html`, D45) |
| E-mail do código | MailApp |
| Códigos (10 min) e sessão rápida (5 min) | CacheService |
| Sessões (30 dias) | PropertiesService |
| Backup | Drive, com gatilho diário |
| Versões | Git e GitHub |

```
Navegador (tela)
   | google.script.run
Apps Script (sessão, validação, cálculo)
   | lê e grava
Google Sheets  ->  backup no Drive
```

## Publicação
Web app "Executar como: eu" e "Acesso: qualquer pessoa". O controle de acesso é feito pelo próprio app. Qualquer função sem `_` no final pode ser chamada de fora, por isso todas validam a sessão, menos as exceções da seção 9 da especificação.

## Ambientes
- **Teste:** planilha e publicação próprias, com a base de exemplo.
- **Uso real:** outra planilha e outra publicação, de preferência numa conta do setor.

Cada ambiente é uma cópia completa, montada com [`como-reproduzir.md`](como-reproduzir.md).

## Desenvolvimento
- Os testes rodam no Node.js (`npm test`), fora do Google, com uma planilha falsa. `Calculos.js` só tem contas, sem serviços do Google.
- A cada PR, o GitHub Actions roda `npm test` (`.github/workflows/ci.yml`). O resultado aparece na aba "Checks".
- O código vai para o Apps Script pelo `clasp` ou copiando os arquivos no editor.
- O mapa dos arquivos está no [`README.md`](../README.md) da raiz.

## Velocidade medida
Tempo no servidor do Google, com 2 anos de dados fictícios (60 itens e cerca de 18.500 movimentos). A ida e volta da tela soma cerca de 1 segundo.

| Ação | Tempo |
|---|---|
| Abrir o app | 1,3 a 2,0 s |
| Salvar um registro | 1,6 a 2,5 s |
| Relatório de Ferramentas, 3 meses | 1,1 a 1,6 s |
| Relatório de Ferramentas, 12 meses | 2,4 a 2,7 s |
| Comparar anos | 2,4 a 3,3 s |
| Histórico, 30 dias | 0,7 a 1,0 s |

Abrir e salvar não ficam mais lentos com o histórico. Os relatórios crescem com o período escolhido (D26).

## Limites do Google
- **E-mails por dia:** cerca de 100 na conta gratuita. Cada código e cada aviso de acesso gasta um.
- **Tempo por execução:** 6 minutos. Só a geração da base de exemplo leva minutos.
- **Contas de empresa (Workspace):** o administrador do domínio pode proibir a publicação para "Qualquer pessoa".
