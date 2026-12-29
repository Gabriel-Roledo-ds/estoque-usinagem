# Estoque Usinagem

Aplicativo web para controlar o estoque de ferramentas e insumos de um setor de usinagem: pastilhas, brocas, fresas, machos, óleos. Ele roda dentro de uma conta do Google e guarda os dados numa planilha, então não precisa de servidor, de instalação nem de mensalidade.

![Tela inicial, com o valor do estoque total, as baixas do mês e do ano e os itens abaixo do mínimo](docs/imagens/inicio.png)

*Todas as imagens usam dados fictícios.*

## O problema
É comum controlar essas ferramentas numa planilha que só guarda totais: quanto havia, quanto sobrou. Com ela, três perguntas ficam sem resposta:

- Em que máquina está a ferramenta que não está no almoxarifado?
- Por que ela acabou: desgaste, quebra ou sumiço?
- Quanto comprar, e como justificar esse número?

O app registra cada movimento com data, máquina, motivo e valor. Com isso, ele mostra onde cada ferramenta está, avisa o que vai faltar e gera relatórios que explicam o consumo.

## O que ele faz

**Mostra quanto há de cada item, onde está e quantos dias ainda deve durar.**

![Tela de estoque, com a quantidade no almoxarifado e em uso, o mínimo e a duração prevista de cada item](docs/imagens/estoque.png)

**Explica o consumo.** Os relatórios separam as baixas por motivo, máquina, item e mês. Ao clicar num número ou num gráfico, você vê os registros que foram somados ali. Todo relatório pode ser salvo em PDF.

![Relatório de ferramentas, com o valor das baixas por motivo e a evolução de cada mês](docs/imagens/relatorio.png)

**Funciona também no celular**, pelo mesmo link.

<img src="docs/imagens/celular.png" alt="Tela inicial no celular" width="280">

E ainda:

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

- **A base de dados fictícia vai sair do código do app.** Hoje o app traz um gerador de dados de exemplo, e isso pode confundir quem só quer usar o controle de estoque.
- **Pedidos vai ficar sempre ligado.** Hoje essa parte começa desligada e precisa ser ligada em **Cadastros > Configurações**.

## Encontrou um erro?
Conte em [Issues](https://github.com/Gabriel-Roledo-ds/estoque-usinagem/issues): o que você fez, o que esperava e o que aconteceu. Não inclua e-mails, links do seu app nem dados da sua empresa.

## Licença
[MIT](LICENSE). Você pode usar, copiar e adaptar o projeto, inclusive numa empresa, desde que mantenha o aviso de autoria. Ele é oferecido sem garantia.
