# Usimetria

### Onde está cada ferramenta, por que ela acabou e quanto comprar.

![O app aberto no computador e no celular, com o valor do estoque total, as baixas do mês e do ano e os itens abaixo do mínimo](docs/imagens/capa.png)

A broca não está na prateleira. Está em alguma máquina? Quebrou? Sumiu? Numa planilha que só guarda totais, ninguém sabe responder, e o pedido de compra vira um palpite.

O **Usimetria** faz a gestão das ferramentas de usinagem, do estoque à análise do consumo. Ele registra o caminho de cada ferramenta, da chegada à baixa, e transforma isso em respostas. Roda de graça numa conta Google, no computador e no celular, sem servidor e sem instalação.

**[Monte o seu](docs/como-reproduzir.md)** · **[Veja como usar](docs/manual.md)** · **[Entenda como funciona](docs/como-funciona.md)**

## O que ele responde

### O que precisa de atenção hoje?
A tela inicial mostra os itens que vão acabar primeiro, em quantos dias, e se o desgaste, a quebra ou o extravio estão aumentando.

![Parte de baixo da tela inicial: itens que acabam primeiro, com os dias que restam, e a tendência de cada motivo de baixa](docs/imagens/inicio.png)

### Quanto tenho, onde está e até quando dura?
O estoque separa o que está no almoxarifado do que está em cada máquina, avisa o que está abaixo do mínimo e estima quantos dias cada item ainda dura.

![Tela de estoque, com a quantidade no almoxarifado e em uso, o mínimo e a duração prevista de cada item](docs/imagens/estoque.png)

### Para onde foi o dinheiro?
Os relatórios separam as baixas por motivo, máquina, item e mês, e mostram quanto se perdeu com quebra e extravio. Ao clicar num número ou num gráfico, você vê os registros que foram somados ali. Todo relatório pode ser salvo em PDF.

![Relatório de ferramentas, com o valor das baixas por motivo e a evolução de cada mês](docs/imagens/relatorio.png)

### De cada R$ 100 comprados, quanto se perde?
O relatório de entradas compara o que chegou, o que saiu e o que se perdeu com quebra e extravio, em R$ ou em unidades. Ele mostra em quais categorias a perda pesa mais e se um item ficou mais caro.

![Relatório de entradas, com as entradas, as baixas e as perdas de cada mês e a perda a cada R$ 100 por categoria](docs/imagens/entradas.png)

*Todas as imagens usam dados fictícios.*

## O que mais ele faz
- **Registros do dia a dia:** entrada, envio para uma máquina, transferência, baixa e ajuste de contagem. Um registro errado é anulado, e nunca apagado.
- **Pedidos de compra:** lista de compras com a quantidade sugerida e a explicação da conta, aprovação e entregas em partes.
- **Histórico:** quem fez o quê, dia a dia.
- **Acesso controlado:** a pessoa entra com um código enviado ao e-mail dela. Só entra quem o administrador autorizou.
- **Segurança dos dados:** cópia automática da planilha todos os dias, ligada durante a montagem.

## Monte o seu
O guia [Como reproduzir](docs/como-reproduzir.md) vai do zero até o primeiro registro. Você só precisa de uma conta Google e de um navegador. Um botão no app cria dois anos de dados fictícios, para você experimentar antes de usar de verdade.

## Entenda o projeto
| Para... | Leia |
| :-- | :-- |
| montar a sua cópia | [Como reproduzir](docs/como-reproduzir.md) |
| usar o app no dia a dia | [Manual](docs/manual.md) |
| entender as partes e o caminho dos dados | [Como funciona](docs/como-funciona.md) |
| consultar uma regra ou uma conta | [Regras](docs/regras.md) |
| ver cada aba da planilha com exemplos | [Tabelas](docs/tabelas/README.md) |
| saber por que o app é assim | [Decisões](docs/decisoes.md) |

O código do app está em [`src/`](src), os testes em [`tests/`](tests) e uma base de dados fictícia, em CSV, em [`datasinth/`](datasinth).

## Próximas atualizações
Duas mudanças estão previstas e **ainda não foram feitas**:

- **A base de dados fictícia vai sair do código do app.** Hoje o app traz um gerador de dados de exemplo, e isso pode confundir quem só quer usar o app.
- **Pedidos vai ficar sempre ligado.** Hoje essa parte começa desligada e precisa ser ligada em **Cadastros > Configurações**.

## Encontrou um erro?
Conte em [Issues](https://github.com/Gabriel-Roledo-ds/usimetria/issues): o que você fez, o que esperava e o que aconteceu. Não inclua e-mails, links do seu app nem dados da sua empresa.

## Licença
[MIT](LICENSE). Você pode usar, copiar e adaptar o projeto, inclusive numa empresa, desde que mantenha o aviso de autoria. Ele é oferecido sem garantia.
