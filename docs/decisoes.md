# Por que o app é assim

As escolhas que mais explicam o projeto, e o que cada uma custa. Quem for adaptar o app encontra aqui o motivo de coisas que, à primeira vista, parecem estranhas. As regras exatas estão em [Regras](regras.md).

## O nome
"Estoque" diria só quanto há de cada item. O app também mostra por que as ferramentas acabam, quanto isso custa, até quando duram e o que saiu do normal. Por isso, Usimetria: usinagem + medição.

## A base

### Google Apps Script e planilha, em vez de servidor e banco de dados
Um setor pequeno raramente tem servidor, orçamento ou alguém de TI por perto, mas quase sempre conhece planilhas. O app roda de graça numa conta Google, e o dono consegue abrir a planilha e ver os próprios dados.

**O custo:** cada consulta ao servidor leva alguns segundos. Boa parte do código existe para fazer menos consultas.

### Sem bibliotecas
Quem quiser adaptar o projeto só precisa conhecer JavaScript comum. Os gráficos são desenhados pelo próprio app em SVG, um formato de desenho que o navegador já entende: aparecem junto com a tela e saem nítidos no PDF.

**O custo:** manter os gráficos é trabalho do projeto.

### Computador primeiro, celular também
O registro costuma ser feito num computador do setor. Por isso as telas usam bem a largura, e dá para lançar uma baixa inteira pelo teclado. No celular, as mesmas telas viram uma coluna só.

## O estoque

### O mínimo vale para o estoque total
O estoque total soma o que está no almoxarifado e o que está nas máquinas, porque tudo isso ainda pertence à empresa. O aviso de "abaixo do mínimo" compara esse total.

**O custo:** uma ferramenta já gasta pela metade conta como disponível. Se isso atrapalhar num item, aumente o mínimo dele.

### Só a baixa conta como consumo
Levar uma ferramenta para a máquina não a consome: ela só muda de lugar. O consumo acontece quando ela acaba, quebra ou some. Os relatórios e a sugestão de compra usam apenas as baixas.

**O custo:** se as baixas não forem registradas, os números ficam errados. O relatório de Ferramentas mostra os ajustes de contagem de cada mês justamente para revelar isso.

### A baixa fica ligada à máquina, e não a uma pessoa
O app pede a máquina, o turno e o motivo, e nunca o nome de quem quebrou. Registrar quebras por funcionário pode contrariar normas da empresa. O turno indica quando a máquina estava em uso, e não quem trabalhava nela. O nome de quem fez o registro no app fica guardado só para conferência.

### Uso comum
Algumas ferramentas não têm máquina fixa: ficam num lugar onde todos pegam. O app trata esse lugar como mais um local, ao lado das máquinas.

### Nada é apagado
Um registro errado é anulado por outro registro, o estorno, que exige uma explicação. Um cadastro que não serve mais é desativado. Assim, um relatório antigo continua dando o mesmo resultado, e o erro e a correção ficam visíveis.

### O preço é copiado em cada registro
Cada movimento guarda o valor do item naquele dia. Mudar o preço no cadastro não altera o valor das baixas antigas.

### Óleos e fluidos têm motivos próprios
"Desgaste" e "quebra" não fazem sentido para um balde de óleo. Os itens das categorias marcadas como consumíveis usam os motivos "consumo" e "extravio". A quantidade é sempre inteira, então eles são cadastrados pela embalagem: balde, galão, pacote.

## As compras

### Pedidos separados do estoque
Registrar a entrega de um pedido não aumenta o estoque. Quem recebe precisa registrar também a Entrada. O pedido acompanha prazos e quantidades aprovadas; o estoque acompanha o que de fato foi guardado.

**O custo:** são dois registros quando a mercadoria chega.

### A sugestão de compra mostra a conta
Um número sozinho não convence quem aprova a compra. A tela começa pela resposta ("Comprar 10 unidades"), explica o motivo em uma frase e mostra a conta de somar e subtrair. Também dá para comparar com outra quantidade e ver quantos dias ela duraria.

## Os relatórios

### Todo número pode ser conferido
Ao clicar num número, numa barra ou numa linha, o app abre a lista de registros que foram somados. A lista usa as mesmas regras do relatório, então os totais são iguais.

### Perdas são separadas de desgaste
O desgaste é o fim esperado de uma ferramenta. Quebra e extravio são o que dá para evitar. O app soma esses dois como "perdas". Ele não mostra um "custo médio por baixa", porque o preço varia demais de um item para outro e a média não diria nada.

### A perda é comparada com o que foi comprado
Saber que se perderam R$ 5 mil não diz se isso é muito. O relatório de Entradas põe a perda ao lado do que entrou no mesmo período: de cada R$ 100, quanto virou quebra ou extravio. Ele abre nos últimos 6 meses, e não em 3, porque as compras são espaçadas.

**O custo:** a conta compara totais e não segue cada peça. A que quebrou neste mês pode ter sido comprada antes. Em períodos curtos, uma compra grande muda muito o resultado.

### Meses incompletos são marcados
O mês atual, ou um mês cortado pelo período escolhido, pareceria uma queda no gráfico. Ele aparece com um asterisco e, na média mensal, conta só pela parte dos dias que entrou.

### O mês fora do comum depende do próprio ano
Uma porcentagem fixa não serve: 25% de diferença é rotina numa categoria que varia muito e é um susto numa que quase não varia. Por isso, o app mede o quanto os meses daquele ano costumam variar e aponta só os que passam de 2 desvios padrão, como numa carta de controle. Mês apontado não quer dizer mês ruim: um valor baixo pode ser economia ou uma baixa que ninguém registrou.

## O acesso

### Código por e-mail, sem senha
Cada pessoa usa o e-mail que já tem. O app envia um código que vale 10 minutos e, depois, mantém a pessoa conectada por 30 dias naquele aparelho. Não há senha para criar, esquecer ou vazar, e a planilha não precisa ser compartilhada.

### Um administrador por vez
Conceder acesso é responsabilidade de uma pessoa só. Quem monta a planilha começa como administrador e pode passar a função pela própria tela, sem mexer no código.

### E-mails escondidos no servidor
As telas mostram `an****@exemplo.com`. O servidor troca as letras por asteriscos antes de enviar os dados: se isso fosse feito só na tela, o endereço completo ainda chegaria ao navegador.

**O custo:** para corrigir um e-mail, o administrador precisa digitar o endereço inteiro.

## Os dados

### Dois tipos de cópia
A cópia diária serve para recuperar a planilha depois de um problema, e só as 30 últimas são guardadas. O retrato mensal serve de histórico: no dia 1º, o app grava como o estoque estava no fim do mês anterior e guarda uma cópia que nunca é apagada.

### Duas pessoas no mesmo cadastro
Se duas pessoas editam o mesmo item, o app grava só os campos que cada uma mudou. Se as duas mudarem o mesmo campo, a segunda recebe um aviso com o valor atual, em vez de apagar sem querer a mudança da primeira.

### Colunas novas entram sempre no fim
O código grava as linhas na ordem das colunas. Uma coluna nova no meio desalinharia as planilhas que já estão em uso. Pelo mesmo motivo, a coluna `comprador_id`, da aba `pedidos`, continua lá mesmo sem uso.
