# Regras

Referência das regras e das contas do app, para consultar quando surgir uma dúvida ou antes de adaptar o código. Para aprender a usar, veja o [Manual](manual.md). Para o motivo de cada escolha, veja [Decisões](decisoes.md).

**Nesta página:** [Conceitos](#conceitos) · [Registros](#registros) · [Saldos e mínimo](#saldos-e-mínimo) · [O que o app recusa](#o-que-o-app-recusa) · [Pedidos](#pedidos) · [Sugestão de compra](#sugestão-de-compra) · [Início e Estoque](#início-e-estoque) · [Relatórios](#relatórios) · [Histórico](#histórico) · [Acesso](#acesso) · [Cópias de segurança](#cópias-de-segurança) · [Base de dados fictícia](#base-de-dados-fictícia) · [Configurações](#configurações)

## Conceitos
```
Entrada -> Em estoque -> Em uso (máquina ou uso comum) -> Baixa
               Entrada direta ----^
```

| Termo | Significado |
|---|---|
| **Em estoque** | O que está no almoxarifado |
| **Em uso** | O que está numa máquina ou no uso comum |
| **Uso comum** | Lugar das ferramentas que não têm máquina fixa e que todos podem pegar |
| **Local** | Uma máquina ou um lugar de uso comum |
| **Estoque total** | Em estoque + em uso |
| **Baixa** | A ferramenta acabou, quebrou ou sumiu, e sai do estoque total |
| **Consumo** | A soma das baixas de um item, por qualquer motivo. Nos óleos e fluidos, é também o nome do motivo "usado até o fim" |
| **Entrada direta** | O item chegou e foi direto para uma máquina, sem passar pelo almoxarifado |
| **Estorno** | Registro que anula outro, feito por engano |

O que foi para uma máquina não volta para o almoxarifado. Pode apenas mudar de local.

## Registros
| Registro | O que muda | O que o app pede, além do item e da quantidade |
|---|---|---|
| **Entrada** | Aumenta o que está em estoque | Valor unitário (já vem do cadastro) |
| **Em uso** | Aumenta o que está no local escolhido. Diminui o estoque, a não ser que seja Entrada direta | Origem (Estoque ou Entrada direta) e o local |
| **Transferência** | Muda o item de um local para outro | Origem e destino |
| **Baixa** | Diminui o estoque total | De onde saiu, máquina em que era usada, turno e motivo |
| **Ajuste** | Corrige a contagem do almoxarifado, para mais ou para menos | Explicação |
| **Estorno** | Anula outro registro | Explicação |

**Baixa**
- Os motivos de uma ferramenta são desgaste, quebra e extravio. Os de um consumível são consumo (foi usado até o fim) e extravio (sumiu, vazou ou venceu).
- Consumível é todo item de uma categoria marcada como consumível, como óleos e fluidos.
- Se a ferramenta saiu do almoxarifado ou do uso comum, o app pergunta em qual máquina ela era usada. A máquina e o turno aceitam "Não identificado".

**Valor**
- Cada registro guarda o valor unitário do item naquele dia.
- Se uma Entrada for feita com outro valor, esse valor passa a ser o do cadastro.

**Tipos de dado**
- Cada movimento é marcado, na planilha, como `NORMAL` (tudo o que você registra pelas telas), `SIMULADO` (dado fictício) ou `CARGA_INICIAL` (o saldo com que a base fictícia começa).
- Todos contam para o saldo. Os relatórios e a sugestão de compra usam só os normais e, se `incluir_simulado` for "sim", também os fictícios.

## Saldos e mínimo
Registros estornados, e os próprios estornos, ficam fora de todas as contas.

- em estoque = entradas − enviados do estoque para uso + ajustes − baixas feitas direto do estoque
- em uso num local = enviados para o local + transferidos para ele − transferidos dele − baixas nele
- estoque total = em estoque + soma de todos os locais
- valor do estoque = quantidade × valor unitário do cadastro
- valor de uma baixa = quantidade × valor unitário guardado no registro

O aviso de mínimo compara o estoque total com o mínimo do item. A margem é a do item ou, se ele não tiver uma, a das Configurações.

| Cor | Situação |
|---|---|
| Vermelho | Abaixo do mínimo |
| Amarelo | Do mínimo até o mínimo + margem |
| Azul | Acima disso |
| Cinza | O item não tem mínimo definido |

## O que o app recusa
Toda conferência é feita no servidor, no momento de gravar.

**Nos registros**
- Quantidade zero, vazia ou com casas decimais. Também não se digita quantidade negativa: para diminuir a contagem, use o Ajuste com **Tirar do estoque**.
- Retirar de um lugar mais do que há nele.
- Transferir para o mesmo local.
- Motivo que não serve para o item, como "quebra" para um óleo.
- Registro novo com um item desativado, ou enviado para um local desativado.
- Estornar duas vezes o mesmo registro, estornar um estorno ou estornar algo que deixaria um saldo negativo.

**Nos cadastros**
- Código de item, nome de máquina, categoria ou e-mail já cadastrado, mesmo que esteja desativado.
- Desativar um item com saldo ou com pedido em aberto, um local com ferramentas, uma categoria com itens ativos ou retirar o próprio acesso.
- Mudar um campo que outra pessoa mudou enquanto a tela estava aberta. A mensagem diz o valor atual.

**Sempre**
- A mesma gravação duas vezes, como num toque duplo em Salvar.
- Texto que a planilha interpretaria como fórmula: ele é guardado como texto comum.

## Pedidos
Esta parte começa desligada. Para usar, ligue em **Cadastros > Configurações > Compras**. Desligar esconde as telas e não apaga nada.

Um pedido reúne vários itens. Cada item tem a própria aprovação, as próprias entregas e a própria situação:

| Situação | Quando |
|---|---|
| Pedido | O item foi pedido e espera aprovação |
| Aprovado | Foi informada uma quantidade aprovada, maior que zero e até a pedida |
| Recusado | A quantidade aprovada foi zero |
| Parcial | Chegou uma parte do que foi aprovado |
| Concluído | Chegou tudo o que foi aprovado |
| Cancelado | O restante não virá mais |

- A aprovação acontece fora do app. Ele só guarda a quantidade e a data.
- **Registrar uma entrega não aumenta o estoque.** Registre também a Entrada, ou Em uso com Entrada direta.
- Uma entrega pode ser desfeita, e a situação do item é recalculada.
- As datas não podem estar no futuro. A aprovação não pode ser anterior ao pedido, nem a entrega anterior à aprovação.
- **Em aberto** são os itens nas situações Pedido, Aprovado e Parcial.

O app mede três prazos, em dias: do pedido à aprovação, da aprovação à primeira entrega e do pedido à última entrega.

## Sugestão de compra
Faz parte de Pedidos. Abre pelo botão **Por quê?** de cada item da Lista de compras.

| Valor | Como é calculado |
|---|---|
| Dias analisados | Os últimos 90 dias ou, num item mais novo, os dias desde o primeiro registro |
| Consumo por dia | Unidades baixadas ÷ dias analisados, por qualquer motivo |
| Prazo de entrega | 30 dias. Quando o item já tem 3 pedidos concluídos, passa a ser a média deles, do pedido à última entrega |
| Período a cobrir | Prazo de entrega + intervalo entre pedidos (15 dias) |
| Previsto | Consumo por dia × período a cobrir, arredondado para cima |
| Já aprovado | Quantidade aprovada que ainda não chegou. O que espera aprovação não entra, então o app pode sugerir de novo algo que você já pediu |
| **Sugerido** | **Previsto + mínimo − estoque total − já aprovado**, nunca menos que zero |
| Duração da compra | (Estoque total + já aprovado + quantidade comprada − mínimo) ÷ consumo por dia. É o tempo até o estoque chegar ao mínimo |

**Exemplo.** Um item teve 8 baixas em 30 dias. O mínimo é 2, há 4 no estoque total e nada a receber. O período a cobrir é de 45 dias.
- Previsto: 8 ÷ 30 × 45 = 12.
- Sugerido: 12 + 2 − 4 − 0 = **10 unidades**. Com elas, o estoque chega ao mínimo em 45 dias, bem no fim do período.
- Comprando só 5, o estoque chegaria ao mínimo em cerca de 26 dias, antes da entrega seguinte.

Com menos de 30 dias de histórico, a tela avisa que a média é pouco confiável. Sem nenhuma baixa, ela diz que não há consumo registrado e não calcula a duração.

## Início e Estoque
| Número | Como é calculado |
|---|---|
| Baixas do mês | R$ das baixas de 1º até hoje, comparado com o mesmo dia do mês passado |
| Baixas do ano atual | R$ das baixas de 1º de janeiro até hoje |
| Dura | Estoque total ÷ consumo por dia. Fica vermelho quando é menor que o prazo de entrega |
| Acabam primeiro | Até 6 itens que duram menos que o prazo de entrega + o intervalo entre pedidos |
| Parado há 90 dias | Item com saldo, sem baixa, envio nem transferência nos últimos 90 dias |
| Tendência de cada motivo | Unidades baixadas por mês, nos últimos 12 meses |

Os números do ano são refeitos a cada registro novo ou ao clicar em **Atualizar números**.

## Relatórios
Os relatórios somam baixas, com três exceções: o relatório de Entradas, que também soma o que chegou; o quadro **Comprado**, em Comparar anos; e a tabela de ajustes de contagem, no relatório de Ferramentas. Ao clicar num gráfico ou numa linha, o app mostra os registros somados ali (até 500 por vez, do mais novo para o mais antigo).

| Relatório | Filtros | O que mostra |
|---|---|---|
| **Ferramentas e insumos** | Período, categoria e item | Valor por motivo, evolução mensal, gasto por máquina e tabelas por mês, máquina, item e turno |
| **Máquinas** | Período, setor e máquina | Baixas de cada máquina por motivo, por categoria e por turno |
| **Entradas** | Período, R$ ou unidades, categoria e item | Entradas, baixas e perdas de cada mês, a perda a cada R$ 100 que entraram e a mudança de preço de cada item |
| **Comparar anos** | Dois anos, unidades ou R$, categoria e item | Cada mês dos dois anos lado a lado, a diferença, quanto foi comprado, a média de cada ano, os meses fora do comum e o que mudou por motivo e por categoria |

- **Perdas** = quebra + extravio.
- **Entradas** = o que chegou: o registro Entrada e o Em uso com a origem Entrada direta. Ajustes de contagem, carga inicial e registros anulados ficam fora. O quadro **Comprado** usa a mesma regra.
- **R$ das entradas** = quantidade × o preço gravado em cada entrada. Uma entrada sem preço conta nas unidades e vale R$ 0; o relatório avisa quantas são.
- **Diferença** = entradas − baixas. Não é a variação exata do estoque, porque os ajustes ficam fora.
- **Perda a cada R$ 100** = perdas ÷ entradas × 100, no mesmo período. Em unidades, é a perda a cada 100 peças. Sem entrada no período, aparece "—".
- **Custo por desgaste** = R$ das baixas por desgaste.
- **A máquina de uma baixa** é aquela em que a ferramenta era usada, e não o lugar de onde saiu.
- **Mês incompleto** é o mês atual ou um mês cortado pelo período. Aparece com um asterisco.
- **Média por mês** = baixas ÷ meses do período. Um mês incompleto conta pela parte dos dias: 15 de 30 dias valem meio mês.
- **Comparar anos** usa o mesmo período nos dois anos. Se hoje é 10 de março, compara de 1º de janeiro a 10 de março de cada um.
- **Mês fora do comum** = longe da média do próprio ano. O normal vai de 2 desvios padrão abaixo da média (nunca menos que zero) até 2 acima. Só contam os meses completos; com menos de 6, o app não aponta nenhum.
- **Ajustes de contagem:** muitos ajustes para menos indicam baixas que não foram registradas.

## Histórico
Mostra tudo o que foi feito, separado por dia, com quem fez e quando: registros de estoque, mudanças de cadastro (com o valor antes e depois), pedidos e acessos.

- As entradas e saídas do app aparecem só na escolha **Acessos**.
- O app mostra até 500 ações por vez. Um dia que não veio completo é buscado quando você o abre.
- O Histórico não pode ser alterado pelas telas.

## Acesso
1. A pessoa informa o e-mail. A resposta da tela é a mesma para um e-mail autorizado ou não.
2. Se o e-mail estiver autorizado, chega um código de 8 dígitos, que vale 10 minutos e só pode ser usado uma vez.
3. O código abre uma sessão de 30 dias naquele aparelho. Depois disso, a pessoa pede outro código.

**Administrador**
- Há um por vez. Só ele concede, edita, retira e devolve o acesso das pessoas, e só ele passa a função para outra.
- Quem monta a planilha é o primeiro administrador.
- Os outros cadastros e as Configurações podem ser alterados por qualquer usuário.
- Quem recebe acesso é avisado por e-mail, com o link do app.
- Retirar o acesso encerra na hora as sessões da pessoa.
- Se ninguém ativo estiver marcado como administrador na planilha, vale o usuário ativo mais antigo.

**Quem pode chamar cada função**
- As telas só recebem dados com uma sessão válida. As exceções são pedir o código e entrar, que acontecem antes de existir uma sessão, e as duas tarefas automáticas, que não devolvem dados.
- As funções de instalação e manutenção só funcionam no editor do Apps Script, com a conta do dono.
- O servidor nunca envia um e-mail completo para o navegador.

## Cópias de segurança
| | Backup diário | Retrato mensal |
|---|---|---|
| Quando | Toda madrugada, por volta das 3h | Dia 1º, por volta das 4h |
| O que guarda | Uma cópia da planilha | Uma linha por item ativo na aba `fechamentos` e uma cópia da planilha |
| Por quanto tempo | As 30 últimas cópias | Para sempre |
| Pasta no Drive | Usimetria - backups | Usimetria - fechamentos |
| Função que liga | `instalarBackupDiario` | `instalarFechamentoMensal` |

A função `restaurarUltimoBackup` guarda primeiro uma cópia do estado atual e depois traz de volta os dados do backup mais recente.

No retrato mensal, um mês já fechado não é gravado de novo.

## Base de dados fictícia
Serve para experimentar o app. Cobre de 1º de janeiro de 2025 até ontem.

No app, chama-se "base de exemplo", e os relatórios a marcam como "dados simulados".

- **Gerar base de exemplo (desde 2025)** só aparece numa planilha sem itens e sem movimentos.
- **Refazer base de exemplo** apaga itens, máquinas, pedidos e registros, inclusive os feitos à mão, e cria tudo de novo. Mantém usuários, configurações e categorias. Faz um backup antes.
- Refazer só funciona numa planilha que já tenha dados fictícios. Isso protege uma planilha de uso real.

## Configurações
Ficam na aba `config`. As três marcadas com * também podem ser alteradas em **Cadastros > Configurações**.

| Chave | Valor inicial | Para quê |
|---|---|---|
| `estoque_minimo_padrao` * | 10 | Mínimo sugerido num item novo |
| `margem_alerta` * | 2 | Quantas unidades acima do mínimo ainda são "perto do mínimo" |
| `usar_compras` * | não | Liga Pedidos, a Lista de compras e a Sugestão de compra |
| `prazo_entrega_dias` | 30 | Prazo usado enquanto o item não tem 3 pedidos concluídos |
| `intervalo_pedidos_dias` | 15 | Tempo entre um pedido e o seguinte |
| `janela_consumo_dias` | 90 | Quantos dias de baixas entram no cálculo do consumo |
| `incluir_simulado` | não | Mostra os dados fictícios nos relatórios |
| `saldos_ate_id` | (automático) | Controle interno da aba `saldos`. Não altere |
