# Testes no Google

Os testes automáticos (`npm test`) cobrem as regras, as contas e as telas com uma planilha falsa. Este roteiro cobre o que depende do Google de verdade ou de um celular. Use uma **planilha de teste** com a base de exemplo e anote cada falha com o que fez, o que esperava e o que aconteceu.

## 1. Preparar
- [ ] [`como-reproduzir.md`](como-reproduzir.md) seguido até o passo 6, com a base de exemplo.
- [ ] As 12 abas existem. Rodar `montarPlanilha` de novo dá "A planilha já tem dados".
- [ ] Um item cadastrado com código `00123` aparece na planilha como `00123`, com os zeros.
- [ ] No Drive, a pasta "Estoque Usinagem - backups" tem uma cópia. Em **Acionadores**, aparecem as duas tarefas automáticas.
- [ ] `fazerFechamentoMensal` grava uma linha por item ativo na aba `fechamentos` e uma cópia na pasta "Estoque Usinagem - fechamentos". Rodar de novo não acrescenta linhas.

## 2. Acesso e administrador
- [ ] O código chega por e-mail. Um e-mail não cadastrado vê a mesma mensagem e não recebe nada.
- [ ] Código errado, já usado ou com mais de 10 minutos é recusado.
- [ ] Fechar o navegador e abrir no dia seguinte: continua dentro.
- [ ] **Sair** pede um segundo clique e, para voltar, um código novo.
- [ ] **Conceder acesso** a um segundo e-mail: o aviso chega com o link, e a pessoa entra.
- [ ] O segundo usuário vê a lista de usuários com asteriscos nos e-mails e sem botões.
- [ ] **Tornar administrador**: os botões passam para a outra pessoa. Ela devolve a função.
- [ ] **Retirar acesso**: a pessoa sai do app na próxima ação que depender do servidor.

## 3. Registros
- [ ] Em uso com origem **Estoque** diminui o estoque. Com **Entrada direta**, o estoque não muda e o total aumenta.
- [ ] Transferência só lista itens em uso, e o estoque total não muda.
- [ ] Baixa aceita "Não identificada" na máquina e no turno. Num óleo, os motivos são Consumo e Extravio.
- [ ] Entrada com outro valor unitário muda o preço no cadastro do item.
- [ ] Toque duplo rápido em Salvar grava uma vez só.
- [ ] Estornar pelo "Foi engano?" e pelo histórico do item.
- [ ] No computador, escolher o item com as setas e o Enter e gravar sem usar o mouse.
- [ ] Com a internet caindo ao salvar: erro em português, e tentar de novo não duplica.

## 4. Início e Estoque
- [ ] Os valores da faixa azul aparecem inteiros. Passar o mouse mostra o valor exato.
- [ ] Clicar em "Baixas do mês" e em "Baixas do ano atual" abre o relatório com o mesmo valor.
- [ ] Salvar uma baixa e voltar ao Início: a tela abre na hora, e os números mudam sozinhos em alguns segundos.
- [ ] Estoque: filtros, busca e "Parado há 90 dias". A tabela cabe sem rolagem lateral.
- [ ] Abrir um item mostra a quantidade em cada local e o último envio.

## 5. Relatórios e PDF
- [ ] Clicar numa coluna, fatia, ponto ou linha abre registros que somam o número clicado, e cada registro abre a ficha.
- [ ] Ferramentas com 12 e com 24 meses: rótulos inteiros, sem números sobrepostos e com "*" no mês incompleto.
- [ ] Máquinas: a tabela mostra todos os motivos, e os totais batem com a soma das linhas.
- [ ] Comparar anos: os quadros "Até dd/mm" batem com o relatório de Ferramentas do mesmo período.
- [ ] **Imprimir / salvar PDF**, no computador e no celular: cabeçalho com período e filtros, tabelas inteiras e "Como ler este relatório".

## 6. Pedidos
- [ ] Com as compras desligadas (padrão), o menu não mostra Pedidos, e o Início diz "Pedidos off".
- [ ] **Cadastros > Configurações > Compras > Ligadas**: tudo aparece.
- [ ] Lista de compras: adicionar itens, fechar o app e abrir de novo. A lista continua.
- [ ] "Por quê?" no item "Broca exemplo da sugestao 6 mm" mostra "Comprar 10 unidades". Comparando com 5, dura cerca de 26 dias.
- [ ] O PDF sai só com a lista, e o Word (.doc) abre, também no celular.
- [ ] Gerar o pedido, aprovar todos (com um 0), receber em partes, desfazer uma entrega e cancelar o que falta.

## 7. Histórico e cadastros
- [ ] Editar o mínimo de um item: o Histórico mostra "Editou item", com o antes e o depois.
- [ ] Só o dia mais recente vem aberto. Entradas e saídas do app aparecem só em Acessos.
- [ ] Desativar um local com ferramenta é recusado.
- [ ] A foto de um item, tirada pelo celular, aparece na lista e na escolha de item.
- [ ] "← Voltar" leva à tela anterior com os mesmos filtros e, com um formulário aberto, fecha o formulário primeiro.

## 8. Dois usuários ao mesmo tempo
- [ ] Um item com 1 em estoque: os dois salvam um Em uso quase juntos. Só um consegue.
- [ ] Os dois editam o mesmo item, em campos diferentes: ficam as duas mudanças.
- [ ] Os dois editam o mesmo campo: o segundo vê um aviso com o valor atual.
- [ ] Sem ajuda, uma pessoa nova registra um Em uso, acha uma ferramenta e abre um relatório. Anote onde travou.

## 9. Celular
- [ ] O ☰ abre o menu, e tocar numa opção o fecha.
- [ ] Nenhum número cortado e nenhuma rolagem lateral. O teclado não abre sozinho.

## 10. Backup e velocidade
- [ ] `restaurarUltimoBackup` devolve os dados da cópia.
- [ ] Apagar uma linha da aba `saldos` e executar `recalcularSaldos`: os saldos voltam certos.
- [ ] No console do navegador (F12), as linhas `[tempo]` mostram quanto cada chamada levou. Salvar deve ficar abaixo de 5 segundos.
- [ ] **Refazer base de exemplo** termina antes de 6 minutos.
