# Estoque Usinagem

Controle de estoque de ferramentas e insumos para um setor de usinagem. Roda no Google Apps Script e guarda os dados numa planilha do Google: sem servidor, sem instalação e sem custo.

**O problema que resolve.** Numa planilha solta, só com totais, não dá para saber em que máquina está uma ferramenta, por que ela acabou nem quanto pedir. O app registra cada entrada, uso e baixa, com data, máquina e motivo, e transforma isso em relatórios que justificam a compra.

## O que o app faz
| Tela | Para quê |
| :-- | :-- |
| **Início** | Valor em estoque, baixas do mês e do ano, itens abaixo do mínimo e o que acaba primeiro |
| **Registros** | Entrada, Em uso (máquina ou uso comum), Baixa, Transferência e Ajuste. Erro se corrige com estorno |
| **Estoque** | Quanto há de cada item, onde está e quantos dias dura |
| **Pedidos** (opcional) | Lista de compras com a quantidade sugerida e o porquê, aprovação e entregas |
| **Relatórios** | Ferramentas, Máquinas e Comparar anos, com PDF. Todo número abre os registros que o formam |
| **Histórico** | Quem fez o quê, dia a dia |
| **Cadastros** | Itens com foto, máquinas, categorias, usuários e configurações |

A entrada é por um código enviado ao e-mail, só para quem o administrador autorizou. Funciona no computador e no celular.

## Como montar o seu
Siga [`docs/como-reproduzir.md`](docs/como-reproduzir.md): do zero ao primeiro registro, com ou sem terminal. Um botão gera dois anos de dados fictícios para experimentar.

## Como funciona
```
Navegador (telas, src/*.html)
   | google.script.run
Apps Script (regras e contas, src/*.js)
   | lê e grava
Planilha do Google (uma aba por tabela)  ->  backup diário no Drive
```

Exemplo, ao salvar uma baixa: `TelaRegistrar.html` chama `registrarMovimento` em `Movimentos.js`, que confere a sessão (`Auth.js`), valida o saldo (`Calculos.js`), grava na aba `movimentos` (`Dados.js`), atualiza a aba `saldos` (`Saldos.js`) e devolve o saldo novo para a tela.

## Mapa do código (`src/`)
| Arquivo | O que faz |
| :-- | :-- |
| `Main.js` | Abre o app (`doGet`) |
| `Auth.js` | Código por e-mail, sessão e administrador |
| `Dados.js` | Lê e grava nas abas; esquema das tabelas e configurações padrão |
| `Saldos.js` | Aba `saldos`, com o saldo pronto de cada item |
| `Setup.js` | `montarPlanilha`, executada uma vez |
| `Calculos.js` | Só contas, sem acesso à planilha |
| `Cadastros.js`, `Movimentos.js`, `Pedidos.js`, `Relatorios.js`, `Historico.js` | Regras de cada área |
| `Fotos.js` | Foto dos itens no Drive |
| `Backup.js`, `Fechamento.js` | Cópia diária e retrato de cada mês |
| `Simulacao.js` | Base de exemplo |
| `Index.html`, `Estilo.html`, `App.html` | Página, cores e partes comuns das telas |
| `Graficos.html`, `SeletorItem.html` | Gráficos em SVG e escolha de item |
| `Tela*.html` | Uma tela por arquivo |

Função terminada em `_` é interna. As outras podem ser chamadas pela tela e conferem a sessão.

## Testes
Precisa só do Node.js 20 ou mais novo, sem instalar pacotes:

```
npm test
```

O mesmo comando roda no GitHub a cada pull request. O que depende do Google está em [`docs/testes-no-google.md`](docs/testes-no-google.md).

## Onde está cada coisa
| Lugar | Conteúdo |
| :-- | :-- |
| [`docs/`](docs) | Guia, manual, especificação e decisões. O [`docs/README.md`](docs/README.md) diz qual ler |
| [`src/`](src) | O código que vai para o Google |
| [`tests/`](tests) | Testes que rodam fora do Google |
| [`datasinth/`](datasinth) | Base de dados fictícia em CSV e o gerador |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Como propor uma mudança e o que nunca entra no Git |

## Licença
[MIT](LICENSE): use, copie e adapte à vontade, mantendo o aviso de autoria. Sem garantia.
