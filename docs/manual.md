# Manual de uso

Para quem usa o app no dia a dia. Se você vai montar a sua própria cópia, comece por [Como reproduzir](como-reproduzir.md).

**Nesta página:** [Entrar](#entrar) · [Palavras do app](#palavras-do-app) · [Registrar](#registrar) · [Corrigir um erro](#corrigir-um-erro) · [Consultar o estoque](#consultar-o-estoque) · [Tela inicial](#tela-inicial) · [Pedidos](#pedidos) · [Relatórios](#relatórios) · [Histórico](#histórico) · [Cadastros](#cadastros) · [Usuários](#usuários) · [Para o dono da planilha](#para-o-dono-da-planilha)

## Entrar
1. Abra o link do app e guarde-o nos favoritos.
2. Digite o seu e-mail e clique em **Receber código**.
3. Digite o código de 8 dígitos que chegou por e-mail. Ele vale 10 minutos. Se não achar a mensagem, veja o spam.

Você continua conectado por 30 dias naquele aparelho. Para sair antes, clique em **Sair**, no alto da tela, e clique de novo para confirmar. No celular, **Sair** fica no fim do menu.

Se nenhum código chegar, talvez o seu e-mail ainda não tenha acesso: peça ao administrador do app.

**Para andar pelo app:** no computador, o menu fica no alto. No celular, toque em **☰**. O botão **← Voltar** leva à tela anterior, com os mesmos filtros. Se houver um formulário ou uma janela aberta, ele fecha isso primeiro, e o que não foi salvo se perde.

## Palavras do app
| Termo | Significado |
|---|---|
| **Em estoque** | O que está no almoxarifado |
| **Em uso** | O que está numa máquina ou no uso comum |
| **Uso comum** | Lugar das ferramentas que não têm máquina fixa e que todos podem pegar |
| **Estoque total** | Em estoque + em uso. É ele que o app compara com o estoque mínimo |
| **Baixa** | A ferramenta acabou, quebrou ou sumiu. As contas de consumo usam só as baixas |
| **Estornar** | Anular um registro feito por engano |

## Registrar
1. Abra **Registros** e escolha o tipo.
2. Escolha o item, pela categoria ou pela busca. Se ele não existir, clique em **+ Cadastrar novo item**.
3. Preencha os campos e clique em **Salvar**. O app mostra o saldo novo.

| O que aconteceu | Tipo de registro |
|---|---|
| Chegou material no almoxarifado | **Entrada** |
| A ferramenta foi para uma máquina ou para o uso comum | **Em uso** |
| A ferramenta passou de uma máquina para outra | **Transferência** |
| A ferramenta acabou, quebrou ou sumiu | **Baixa** |
| A contagem do almoxarifado não bate com o app | **Ajuste** |

**Entrada.** Se o preço mudou, informe o valor novo. Ele passa a valer também no cadastro do item.

**Em uso.** Em **Origem**, escolha **Estoque** se a ferramenta saiu do almoxarifado, ou **Entrada direta** se ela acabou de chegar e foi direto para a máquina.

**Baixa.** Informe de onde a ferramenta saiu, o turno e o motivo: desgaste, quebra ou extravio. Se ela saiu do estoque ou do uso comum, informe também em qual máquina era usada. Quando não souber a máquina ou o turno, escolha **Não identificada** ou **Não identificado**. O app não pergunta quem quebrou.

**Óleos, fluidos e outros consumíveis.** Os motivos da baixa são **Consumo**, quando foi usado até o fim, e **Extravio**, quando sumiu, vazou ou venceu. Registre por embalagem, como balde ou galão, porque o app só aceita quantidades inteiras.

**Ajuste.** Escolha **Somar ao estoque** ou **Tirar do estoque** e explique o motivo.

## Corrigir um erro
Nenhum registro é apagado. Você estorna o que está errado e registra de novo do jeito certo.

1. Se acabou de salvar, clique em **Foi engano? Estornar**. Se não, abra o item em **Estoque** e clique em **Estornar** no registro errado.
2. Explique o que houve e confirme. O saldo volta a ser o de antes.

O app recusa o estorno se as unidades daquele registro já foram usadas em outro. Nesse caso, estorne primeiro os registros mais novos.

## Consultar o estoque
A tela **Estoque** lista todos os itens. Use a busca e os filtros de local, mínimo, situação e categoria. **Situação** separa os itens parados e os que devem acabar antes da reposição. Os valores no alto acompanham o filtro.

- **Em uso** mostra onde o item está, por exemplo "CC-201, Uso comum".
- **Dura** estima por quantos dias o estoque total ainda atende, no ritmo de consumo dos últimos 90 dias. Fica em vermelho quando o item deve acabar antes de um novo pedido chegar.
- **Parado há 90 dias** são os itens com saldo que não tiveram baixa, envio nem transferência nesse tempo.

Clique num item para ver a quantidade em cada local, o último envio, os registros e os pedidos em aberto.

## Tela inicial
Mostra o valor do estoque total, as baixas do mês e do ano, os itens abaixo do mínimo, os itens que acabam primeiro e como as baixas evoluíram em 12 meses. O valor do mês é comparado com o mesmo dia do mês passado.

Clique num número ou num gráfico para ver de onde ele veio. **Atualizar números** refaz as contas na hora.

## Pedidos
Esta parte começa desligada. Para usar, ligue em **Cadastros > Configurações > Compras**. Desligar de novo não apaga nada.

**Montar um pedido**
1. Em **Pedidos > Lista de compras**, encontre os itens e clique em **+ Adicionar**. O app sugere a quantidade, e você pode trocá-la.
2. Clique em **Por quê?** para ver como o app chegou à quantidade e comparar com outra.
3. Use **Imprimir / salvar PDF** ou **Baixar Word** para enviar a lista ao setor de compras.
4. Clique em **Gerar pedido desta lista** e informe o número da solicitação de compra (SC) e a data.

Enquanto você não gera o pedido, a lista fica guardada só naquele aparelho.

**Acompanhar um pedido**, em **Pedidos > Controle de pedidos**
1. Quando a compra for aprovada, clique em **Aprovar todos** e corrija as quantidades que mudaram. Zero quer dizer recusado.
2. Quando o material chegar, clique em **Registrar entrega**. Pode ser só uma parte.
3. **Registre também a Entrada em Registros.** A entrega do pedido não aumenta o estoque.
4. Se o restante não vier mais, clique em **Cancelar o que falta**.

Uma entrega registrada por engano pode ser desfeita em **Entregas**.

## Relatórios
| Relatório | Responde |
|---|---|
| **Ferramentas e insumos** | O que foi baixado no período, por que motivo e quanto custou |
| **Máquinas** | Quais máquinas consomem ou perdem mais |
| **Entradas** | Quanto entrou, quanto saiu e quanto se perdeu no mesmo período |
| **Comparar anos** | Se o consumo aumentou ou diminuiu de um ano para o outro |

- **Perdas** é a soma de quebra e extravio, ou seja, o que não foi desgaste nem consumo normal.
- Em **Entradas**, o número principal é a **perda a cada R$ 100**: quanto se perdeu com quebra e extravio para cada R$ 100 que entraram. Em **Medida**, escolha **Unidades** para ver tudo em peças. A tabela por item mostra se o gasto subiu porque entrou mais ou porque o preço subiu.
- O relatório de Entradas conta o que foi registrado em **Entrada**, ou em **Em uso** com a origem **Entrada direta**. Uma entrega marcada só no pedido não aparece.
- Em **Comparar anos**, o quadro **Comprado** mostra quanto entrou em cada ano. Clique nele para ver as entradas.
- Em **Comparar anos**, o quadro **Meses fora do comum** aponta os meses longe da média do próprio ano. Nos dois gráficos menores, a linha tracejada é a média e a faixa azul é o que é normal em um mês. Fora do comum não quer dizer ruim: clique no mês para ver o que houve.
- Um asterisco no mês indica que ele está incompleto, como o mês atual.
- Os valores grandes aparecem sem centavos. Passe o mouse para ver o valor exato.
- Clique numa barra, num ponto ou numa linha para ver os registros somados ali. Clique num registro para ver todos os detalhes.
- **Imprimir / salvar PDF** gera o relatório com o período, os filtros e uma explicação para quem não conhece o app. No celular, escolha "Salvar como PDF" na janela de impressão.

**Exemplo: quantas fresas de topo de 12 mm acabaram nos últimos dois meses?**
1. Abra **Relatórios > Ferramentas e insumos**.
2. Em **De**, ponha a data de dois meses atrás. Em **Até**, deixe a de hoje.
3. Em **Categoria**, escolha Fresa. Em **Item**, escolha a fresa. Clique em **Gerar**.

## Histórico
Mostra o que foi feito no app, por quem e quando, separado por dia. O dia mais recente já vem aberto. Clique num dia para abrir ou fechar, e numa ação para ver os detalhes.

No alto, escolha o que quer ver: **Tudo**, **Registros**, **Cadastros**, **Pedidos** ou **Acessos**. As entradas e saídas das pessoas no app só aparecem em **Acessos**. Para mudar o período ou escolher uma pessoa, clique no texto azul à direita.

## Cadastros
Em **Itens**, **Máquinas e uso comum** e **Categorias**, você pode cadastrar, editar e desativar. O que foi desativado deixa de aparecer nas escolhas, mas continua nos relatórios antigos.

O app não deixa desativar um item com saldo ou com pedido em aberto, uma máquina com ferramentas nem uma categoria com itens ativos.

Em **Configurações** ficam o estoque mínimo sugerido para itens novos, a margem do aviso "perto do mínimo" e o botão que liga os pedidos.

**Se duas pessoas editarem o mesmo cadastro**, o app guarda as mudanças das duas. Se elas mudarem o mesmo campo, a segunda recebe um aviso com o valor atual e nada do que ela mudou é gravado. Basta abrir o cadastro de novo e refazer a mudança, se ainda for preciso.

**Base de exemplo.** Numa planilha com dados fictícios, o botão **Refazer base de exemplo**, no fim da lista de itens, apaga itens, máquinas, pedidos e registros e cria outros, fictícios.

## Usuários
Só o administrador pode mudar esta lista, e há um administrador por vez. As outras pessoas apenas consultam.

- **+ Conceder acesso:** informe o nome e o e-mail. A pessoa recebe uma mensagem com o link do app.
- **Retirar acesso:** a pessoa é desconectada na hora. **Devolver acesso** desfaz.
- **Tornar administrador:** passa a função para outra pessoa, e você deixa de ser administrador.

Os e-mails aparecem com asteriscos, para proteger o endereço de cada um. Para corrigir um e-mail, digite o endereço inteiro. Se deixar o campo vazio, o atual é mantido.

## Para o dono da planilha
Estas tarefas são feitas fora do app, na conta Google de quem o montou.

**Recuperar os dados de um backup**
1. Abra a planilha e vá em **Extensões > Apps Script**.
2. Escolha a função `restaurarUltimoBackup` e clique em **Executar**.

O app guarda uma cópia do estado atual e traz de volta os dados do backup mais recente. Ele mantém os 30 últimos na pasta **Usimetria - backups**, no Google Drive.

**Execute uma vez só.** A cópia do estado atual passa a ser o backup mais recente, então executar de novo desfaz a restauração.

**Voltar a um backup mais antigo**
1. No Drive, abra o backup que você quer e copie o ID dele: é o trecho do endereço entre `/d/` e `/edit`.
2. No editor do Apps Script, cole a função abaixo no fim de `Backup.js`, com o seu ID, salve e execute:
   ```js
   function restaurarEscolhido() { restaurarDoArquivo_('COLE_O_ID_AQUI'); }
   ```
3. Apague a função e salve.

**Se a própria planilha foi apagada**, recupere-a na lixeira do Google Drive, onde ela fica por 30 dias. O código do app volta junto.

**Consultar um mês fechado.** Todo dia 1º, o app grava na aba `fechamentos` da planilha como cada item terminou o mês anterior. Ele também guarda uma cópia da planilha inteira na pasta **Usimetria - fechamentos**. Não edite essa aba: use uma cópia para montar as suas análises.

As duas tarefas só acontecem se foram ligadas durante a [montagem](como-reproduzir.md#6-ligar-as-tarefas-automáticas).
