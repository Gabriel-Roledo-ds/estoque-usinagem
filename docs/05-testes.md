# Testes

Os testes automáticos rodam com `npm test` (Node.js, planilha falsa em `tests/google-falso.js`).
Cada linha abaixo tem um teste em `tests/`.

## Cálculos (automáticos)
| Caso | Esperado |
|---|---|
| Entrada 10, Em uso 3 para M1 (origem Estoque) | em estoque 7, M1 3, estoque total 10 |
| Transferir 1 de M1 para M2 | M1 2, M2 1, em estoque 7 |
| Baixa 2 em M1 | M1 0, total de baixas 2, estoque total 8 |
| Ajuste -1 | em estoque 6 |
| Estornar a baixa | M1 2, total de baixas 0 |
| Em uso 4 com origem Entrada direta | em estoque 0, em uso 4, estoque total 4 |
| Baixa do estoque (extravio no almoxarifado) | tira do que está em estoque |
| Exemplo da justificativa (8 baixas em 30 dias, total 4, mínimo 2) | previsto 12, sugerido 10 |
| Comprar 10 no mesmo exemplo | cobertura de 45 dias |
| Comprar 5 no mesmo exemplo | cobertura de cerca de 26 dias |
| Só Em uso, sem baixas | "sem consumo registrado", sem divisão por zero |
| Pendente (aprovado - entregue) maior que a necessidade | sugerido 0 |
| Item aguardando aprovação | não conta como pendente |
| Menos de 3 itens de pedido concluídos | usa prazo_entrega_dias do config |
| 3 itens concluídos em 20, 30 e 40 dias | prazo de entrega 30 |
| Menos de 30 dias de histórico | aviso "média pouco confiável" |
| Mínimo 10, margem 2: estoque total 9, 10, 12 e 13 | abaixo, perto, perto, acima |
| Margem do item preenchida | vale no lugar da margem padrão |
| Valor "12,50", "R$ 1.234,56" | 12,5 e 1234,56; "1,234" recusado |
| Baixas com origem CARGA_INICIAL ou SIMULADO | fora da justificativa e dos relatórios, dentro do saldo |

## Bloqueios (devem recusar)
- Em uso (origem Estoque) maior que o que está em estoque
- Baixa ou transferência maior que o saldo no local
- Baixa do estoque maior que o que está em estoque
- Quantidade zero, negativa (fora do ajuste), decimal ou vazia
- Transferência para o mesmo local
- Baixa sem origem, máquina de uso, turno ou motivo (máquina e turno aceitam "Não identificado")
- Estornar duas vezes; estornar um estorno
- Estornar uma entrada cujas unidades já foram usadas
- Aprovar mais do que foi pedido; entrega maior do que falta
- Aprovação antes do pedido, entrega antes da aprovação, data no futuro
- Cancelar item CONCLUIDO
- Registro com item ou local desativado
- E-mail, título de máquina ou categoria repetido
- Cadastro de compradores (D32): recusado pelo servidor; a coluna `pedidos.comprador_id` continua no esquema
- Código de item repetido
- Desativar item com estoque total diferente de zero ou com pedido em aberto
- Desativar local com ferramentas

## Acesso
- E-mail não autorizado não recebe código e vê a mesma mensagem
- Código errado, vencido ou já usado é recusado
- Chamar uma função do servidor sem sessão é recusado (o teste acha as funções sozinho)
- Usuário desativado perde o acesso
- Só o administrador concede, edita, retira e devolve acesso; a função passa para outro usuário e o app nunca fica sem administrador (D48)
- Nenhuma resposta do servidor traz um e-mail completo; campo de e-mail vazio na edição mantém o atual (D48)
- Sair encerra a sessão e pede novo código
- A sessão continua válida no dia seguinte
- A função que monta as abas cadastra o e-mail do dono, as 7 categorias e o local "Uso comum", e recusa rodar de novo

## Integridade
- Toque duplo em Salvar grava uma vez (movimentos, cadastros, pedidos e entregas)
- Dois aparelhos tirando a última unidade: só um consegue
- Dois usuários editando o mesmo cadastro: ficam as mudanças dos dois; no mesmo campo, o segundo é recusado com o valor atual (D41)
- Texto começando com "=" é gravado como texto
- Código com zero à esquerda é preservado
- O valor unitário é copiado em cada movimento; Entrada com outro valor atualiza o cadastro

## Pedidos
- Pedido em grupo com quem fez ("Feito por") e fornecedor por item; `comprador_id` vazio (D32)
- Aprovar todos com a mesma data; 0 = recusado
- Entregas parciais até concluir; desfazer entrega volta o status
- Entrega não mexe no estoque
- Cancelar a partir de PEDIDO e de PARCIAL
- Tempos médios: pedido até aprovação, aprovação até a 1ª entrega, pedido até o completo

## Histórico
- Cada mudança de cadastro guarda o antes e o depois; salvar sem mudar nada não gera linha (D40)
- Pedidos, acessos, entradas e saídas do app são anotados; uma falha ao anotar não impede entrar nem sair (D49)
- A contagem de cada dia é completa, mesmo com mais de 500 ações

## Painel do Início
- Valor das baixas de 90 dias por item (quadro do Estoque)
- Baixas do mês em R$ (zera no dia 1º), acumulado do mês dia a dia (de 1º até hoje) e baixas por motivo nos últimos 90 dias
- Estornos e carga inicial ficam fora

## Relatórios
- Ferramentas e insumos: baixas por mês e motivo, por item, por motivo e máquina, por turno
- Máquinas: baixas e R$ por máquina de uso, motivo, categoria e turno; filtros de setor e máquina
- "Não identificado" aparece como linha própria

## Gráficos de período longo (D27)
- O mês cortado pelo período e o mês atual saem como incompletos, com os dias que entram; mês inteiro e passado sai completo

## Média de baixas por mês e % por motivo (D31)
- Mês inteiro conta 1, mês incompleto conta a fração dos dias (meio mês = 0,5); sem data inicial, conta do mês da primeira baixa até hoje
- Valor, média (unidades e R$), média por item e % de cada motivo em Ferramentas; % por motivo em Máquinas; sem baixas, média 0

## Comparar anos (D28)
- Cada mês e o acumulado batem com o relatório de Ferramentas do mesmo período; em R$, com a lista que o clique abre
- Filtros de categoria e item; estornos fora; o ano atual para no mês de hoje; sem % quando o comparado é zero
- Corte em 29/02 vai até 28/02 no ano sem esse dia; anos iguais ou sem dados são recusados

## Sugestão de compra na Lista de compras (D30)
- O menu não tem a Sugestão de compra; a Lista de compras tem o "Por quê?" que abre o item, e a volta leva à Lista

## Telas (D46, D47 e D50)
- Menu: todas as opções; Pedidos só com as compras ligadas; Sair pede um segundo clique; uma lista aberta por vez
- Nenhuma tela tem erro de sintaxe nem chama uma função que não existe
- Início: os seis quadros e seus textos; meses, ano e 12 meses sem baixas; janeiro; falta de internet; os números do ano se renovam depois de salvar
- Relatórios: a rosca, a tendência e as colunas somam o total; cada clique abre uma lista com o número clicado; as tabelas continuam com todas as linhas

## Backup
- Mantém só as últimas 30 cópias; restaurar devolve os dados daquele momento

## Leitura rápida (D26)
- A aba `saldos` fica igual à conta do histórico inteiro depois de entrada, Em uso, transferência, baixa, ajuste e estorno
- Recalcular duas vezes dá o mesmo resultado
- Linha colada direto em `movimentos`: a aba `saldos` se refaz sozinha; o backup diário corrige linha errada
- Com 2 anos de dados: saldos, painel, relatórios de 3, 12 e 24 meses, máquinas, registros e fechamento batem com o gabarito
- Abrir o app lê menos de 25% da aba `movimentos`, salvar menos de 5%; o item mostra 12 meses de histórico e avisa que há mais antigos

## Documentos
- O guia "Como reproduzir" lista todos os arquivos de `src/`; os links abrem e as decisões citadas existem

## No Google (manual)
Ver [`testes-no-google.md`](testes-no-google.md).
