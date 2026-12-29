# Especificação

As regras, as tabelas e as telas do app. É a fonte da verdade: se o código discordar deste texto, um dos dois precisa ser corrigido. Os códigos entre parênteses (D26, por exemplo) levam ao motivo, em [`06-decisoes.md`](06-decisoes.md).

## 1. Fluxo
```
Pedido -> Aprovação -> Entregas (controle de pedidos, separado do estoque)

Entrada -> Em estoque -> Em uso (máquina ou uso comum) -> Baixa
                 Entrada direta ----^
```
- **Em estoque:** está no almoxarifado.
- **Em uso:** está numa máquina ou no **uso comum** (ferramentas que não ficam presas a uma máquina e são de acesso de todos).
- **Estoque total** = em estoque + em uso.
- O que foi para Em uso não volta para o estoque. Dentro de Em uso, o item pode mudar de lugar (transferência).
- O consumo é a **baixa**: a ferramenta acabou, quebrou ou sumiu, e sai do estoque total.
- **Entrada direta:** o item chegou e foi direto para Em uso, sem passar pelo estoque. É um registro só, que conta como chegada e como em uso.

## 2. Tabelas (uma aba para cada)

Todo `id` é gerado pelo sistema. Nada é apagado: cadastros são desativados (`ativo = não`).

| Aba | Colunas |
|---|---|
| categorias | id, nome, ativo, consumivel |
| itens | id, codigo, categoria_id, descricao, fornecedor, foto_id, estoque_minimo, margem_alerta, valor_unitario, ativo |
| maquinas | id, titulo, setor, ativo |
| usuarios | id, nome, email, ativo, admin |
| pedidos | id, numero_sc, data_pedido, comprador_id, usuario_id, observacao |
| pedido_itens | id, pedido_id, item_id, fornecedor, qtd_pedida, qtd_aprovada, data_aprovacao, status, observacao |
| entregas | id, pedido_item_id, data_entrega, quantidade, usuario_id, ativo |
| movimentos | id, data_hora, tipo, item_id, quantidade, maquina_id, maquina_destino_id, maquina_uso_id, procedencia, turno, motivo, valor_unitario, usuario_id, estorno_de_id, observacao, id_requisicao, origem |
| config | chave, valor |
| fechamentos | mes, item_id, codigo, descricao, em_estoque, em_uso, estoque_total, valor_unitario, valor_total, desgaste_qtd, desgaste_valor, quebra_qtd, quebra_valor, extravio_qtd, extravio_valor, ajustes_valor, gerado_em, consumo_qtd, consumo_valor |
| saldos | item_id, em_estoque, locais, baixas, primeiro_movimento, envios, atualizado_em |
| historico_cadastros | id, data_hora, usuario_id, tabela, registro_id, nome, acao, mudancas |

- `codigo`: o código interno. Texto. Pode ficar vazio (item a cadastrar); se preenchido, não se repete.
- `descricao`: a descrição padronizada (já inclui a medida, por exemplo "PASTILHA TNMG 160404").
- Também não se repetem: e-mail do usuário, título da máquina, nome da categoria (sem diferenciar maiúsculas).
- `pedidos.comprador_id`: sem uso (D32: não há cadastro de compradores). A coluna continua na planilha, vazia, para não desalinhar as planilhas que já existem; quem fez o pedido é o `usuario_id`.
- `foto_id`: arquivo no Drive, opcional.
- `valor_unitario`: em reais, com centavos, zero ou maior. Vazio = sem valor (conta como zero no R$).
- `margem_alerta`: inteiro, zero ou maior. Vazio = usa a `margem_alerta` do `config`.
- Categorias iniciais: Pastilha / Inserto, Broca / Ponta, Macho / Rosca, Fresa, Suporte / Cone, Fluido / Óleo, Outros.
- `consumivel` (D35): "sim" ou "não". Diz se os itens da categoria são consumíveis (óleo, fluido), que têm outros motivos de baixa. Vazio (planilha antiga) = "sim" só para "Fluido / Óleo". A quantidade do consumível é inteira, pela embalagem (balde, galão).
- `admin` (D48): "sim" em quem é o administrador, um por vez. Se ninguém ativo estiver marcado (planilha ou backup de antes da coluna), vale o usuário ativo mais antigo: o app nunca fica sem administrador.
- **maquinas** guarda também os locais de uso comum. Setores: Centro CNC, Torno CNC, Torno, Fresas, Radiais e Uso comum. A planilha nova já vem com um local "Uso comum".
- Não há cadastro de funcionários da produção: registrar quebra por funcionário é contra uma norma da empresa (D16). Toda baixa fica atrelada a uma máquina. Usuário (quem entra no app) não é dado da baixa, só de auditoria.
- `config`: prazo_entrega_dias (30), intervalo_pedidos_dias (15), janela_consumo_dias (90), estoque_minimo_padrao (10), margem_alerta (2), incluir_simulado (não), usar_compras (não).
- `incluir_simulado`: com "sim", os relatórios e a justificativa também usam os movimentos SIMULADO (só na planilha de teste). Na produção fica "não".
- `ativo`: gravado como "sim" ou "não".
- `origem` do movimento: NORMAL (uso do dia a dia), CARGA_INICIAL (saldo inicial) ou SIMULADO (dados de teste). Só NORMAL entra nos relatórios e na justificativa; SIMULADO aparece marcado na tela. Não confundir com a "Origem" que aparece na tela dos registros (ver seção 3).
- `estoque_minimo`: novo item já vem com `estoque_minimo_padrao` (10), editável em cada item.
- **fechamentos** (fotografia mensal, D24): uma linha por item ativo por mês fechado, gravada pelo sistema e nunca alterada. `mes` = "aaaa-mm". Os saldos são os do fim do mês (só movimentos até o último dia dele). As baixas por motivo e `ajustes_valor` (R$ dos ajustes, com sinal) são as do mês, pelas regras dos relatórios. `valor_unitario` e `valor_total` usam o valor do item no momento do fechamento. A aba é criada pelo próprio fechamento numa planilha que ainda não a tenha.
- **historico_cadastros** (D40, D49): uma linha por ação que não é um registro de estoque, gravada pelo sistema e nunca alterada. `nome` é o nome na época. `mudancas` tem uma linha de texto por informação ("Estoque mínimo: 5 → 8"; ao cadastrar, só os valores).
  - Cadastros e configurações: CADASTROU, EDITOU, DESATIVOU ou REATIVOU. Entram também a foto (sem o ID do arquivo) e o preço mudado por uma Entrada. Salvar sem mudar nada não gera linha.
  - Acessos (`tabela` = usuarios): as mesmas quatro, mais ADMINISTRADOR, ENTROU (com o código) e SAIU. Se a anotação de ENTROU ou SAIU falhar, a pessoa entra ou sai do mesmo jeito.
  - Pedidos (`tabela` = pedidos): PEDIU (uma linha por pedido), APROVOU, RECUSOU, CANCELOU, ENTREGOU e DESFEZ_ENTREGA (uma linha por item).
  - A aba é criada na primeira gravação numa planilha que ainda não a tenha. O que foi feito antes de cada ação passar a ser anotada não aparece.
- **saldos** (leitura rápida, D26): cópia pronta do saldo de cada item, refeita a partir de `movimentos` (que continua sendo a fonte). Uma linha por item com movimento.
  - `em_estoque`: quantidade em estoque;
  - `locais`: quantidade em cada local, em texto no formato `{"id do local": quantidade}`;
  - `baixas`: total de baixas desde o início;
  - `primeiro_movimento`: data do primeiro movimento válido, usada para "Parado";
  - `envios`: último Em uso ou transferência para cada local, com data e quem lançou, em texto no formato `{"id do local": {"data": ..., "usuario_id": ...}}`.

  Cada registro salvo atualiza a linha do item, e o config guarda `saldos_ate_id`, o último movimento que a cópia já conhece. A aba é criada e preenchida sozinha numa planilha que ainda não a tenha.

## 3. Tipos de movimento

| Tipo (na tela) | Efeito | Campos além de item e quantidade |
|---|---|---|
| ENTRADA (Entrada) | soma em estoque | valor_unitario (vem do cadastro, editável) |
| EM_USO (Em uso) | coloca no local escolhido; tira do estoque só se a procedência for ESTOQUE | maquina_id (máquina ou uso comum), procedencia |
| TRANSFERENCIA (Transferência) | muda de local dentro de Em uso | maquina_id (origem), maquina_destino_id (destino) |
| BAIXA (Baixa) | tira do estoque total em definitivo | origem (estoque ou um local), maquina_uso_id, turno, motivo |
| AJUSTE (Ajuste) | corrige o que está em estoque (+ ou -) | observacao |
| ESTORNO | anula um movimento errado | estorno_de_id, observacao (obrigatória) |

- **Em uso, "Origem" na tela** = `procedencia`: ESTOQUE ("Estoque") ou ENTRADA_DIRETA ("Entrada direta").
- **Transferência, "Origem" e "Destino" na tela** = `maquina_id` e `maquina_destino_id`. Vale entre quaisquer locais de Em uso (máquina ou uso comum).
- **Baixa, "Origem" na tela** = de onde a ferramenta sumiu ou acabou: Estoque (`maquina_id` vazio) ou um local de Em uso (`maquina_id` = a máquina ou o uso comum).
  - `maquina_uso_id` ("Máquina" na tela) é a máquina onde a ferramenta estava sendo usada. Origem numa máquina: é a própria máquina (preenchida pelo sistema). Origem no uso comum ou no estoque: obrigatória, pode ser "Não identificada" (gravado vazio).
  - `turno`: dia, noite ou "não identificado".
  - `motivo`: desgaste, quebra ou extravio. Item de categoria consumível (D35): consumo (usado até o fim) ou extravio (sumiu, vazou ou venceu). Na tela, a baixa de consumível já abre com consumo, máquina "Não identificada" e turno "não identificado".
- Em uso e Transferência não têm turno. Não há material usinado.
- `valor_unitario` é copiado do cadastro do item em todo movimento (o preço do dia). Na Entrada, se o usuário informar outro valor, o cadastro do item passa a ter esse valor.
- `data_hora`, `usuario_id` e `origem` (NORMAL): preenchidos pelo sistema.

## 4. Regras de cálculo
Movimentos estornados e os próprios estornos ficam fora de todas as contas. Os saldos usam todas as origens; relatórios e justificativa usam só `origem = NORMAL` (e SIMULADO com `incluir_simulado`).

- em estoque = entradas - em uso (procedência ESTOQUE) + ajustes - baixas com origem no estoque
- em uso no local L = em uso para L (qualquer procedência) + transferências para L - transferências de L - baixas em L
- em uso = soma de todos os locais
- estoque total = em estoque + em uso
- chegadas = entradas + em uso com procedência ENTRADA_DIRETA
- consumo = baixas
- valor = quantidade x `valor_unitario` do cadastro (valor em estoque, em uso e total). O valor de uma baixa usa o `valor_unitario` gravado no movimento.

### Indicador do mínimo
Compara o **estoque total** com o mínimo. Margem = `margem_alerta` do item, ou a do `config` se o item não tiver.
- vermelho "abaixo do mínimo": total < mínimo
- amarelo "perto do mínimo": do mínimo até mínimo + margem
- azul "acima do mínimo": acima disso
- cinza "sem mínimo": mínimo não definido

## 5. Validações (feitas no servidor)
1. Quantidade inteira. Maior que zero, exceto no ajuste, que aceita negativo e não aceita zero.
2. Em uso com procedência ESTOQUE não pode ser maior que o que está em estoque.
3. Baixa não pode ser maior que o saldo na origem (estoque ou local). Transferência não pode ser maior que o saldo no local de origem.
4. Origem e destino da transferência são diferentes.
5. Nenhum movimento, inclusive estorno, pode deixar saldo negativo.
6. Um movimento só pode ser estornado uma vez. Estorno não é estornado. Qualquer tipo pode ser estornado; o estorno copia item, quantidade, locais e procedência do original.
7. O mesmo `id_requisicao` não grava duas vezes (toque duplo).
8. Item desativado não aceita nenhum movimento novo, só estorno. Local (máquina ou uso comum) desativado não recebe Em uso nem transferência.
9. Item com estoque total diferente de zero, ou com pedido em aberto (PEDIDO, APROVADO ou PARCIAL), não pode ser desativado. Local com ferramentas não pode ser desativado. Categoria com itens ativos não pode ser desativada. O usuário não desativa a si mesmo. Usuários, só o administrador altera (seção 9).
10. Texto digitado nunca é gravado como fórmula.
11. O motivo da baixa precisa servir para o item: consumível não aceita desgaste nem quebra, e ferramenta não aceita consumo (D35).
12. Valor unitário: número com até 2 casas decimais, zero ou maior (aceita vírgula).
13. Gravação protegida por bloqueio (LockService), validando dentro do bloqueio.
14. Editar um cadastro ou as configurações grava só os campos que a pessoa mudou. Se outra pessoa mudou o mesmo campo, para outro valor, enquanto a tela estava aberta, nada é gravado e a mensagem diz o campo e o valor atual (D41).

## 6. Pedidos
**Desligado por padrão (D18).** Tudo desta seção, a Sugestão de compra (seção 8), os números do quadro "Pedidos em aberto" do Início, os pedidos em aberto no detalhe do item e os tempos dos pedidos no relatório de Ferramentas só aparecem com `usar_compras` = sim (Configurações > Compras: Ligadas). Desligado, nada é apagado: as telas somem do menu, as funções do servidor recusam e os dados ficam na planilha. O mínimo continua avisando (vermelho e amarelo) sem dizer quanto comprar.

O controle de pedidos é **separado do estoque**: registrar uma entrega no pedido não lança Entrada. A chegada no estoque é registrada na tela de Entrada (ou como Em uso com Entrada direta).

Um **pedido** é um grupo (Nº SC, data do pedido, observação e quem o fez no app; D32) com uma ou mais **linhas**, uma por item. Cada linha tem a sua aprovação, as suas entregas, o seu status e os seus tempos.

| Status da linha | Como chega nele |
|---|---|
| PEDIDO | criada com item e quantidade |
| APROVADO | informa quantidade aprovada (maior que zero e no máximo a pedida) e data |
| RECUSADO | quantidade aprovada igual a zero; grava a data |
| PARCIAL | entregue maior que zero e menor que o aprovado |
| CONCLUÍDO (CONCLUIDO) | entregue igual ao aprovado |
| CANCELADO | a partir de PEDIDO, APROVADO ou PARCIAL (desiste do que falta) |

- A aprovação pode ser feita de uma vez para todas as linhas em PEDIDO ("Aprovar todos"), com a mesma data, e cada linha pode ser corrigida.
- Cada entrega é uma linha em `entregas` (data e quantidade). A soma das entregas vai até a quantidade aprovada; o excedente não é aceito.
- Uma entrega registrada por engano é desfeita (`ativo = não`) e o status é recalculado.
- Datas não podem ser no futuro; a aprovação não pode ser antes do pedido, nem a entrega antes da aprovação.
- A aprovação acontece fora do sistema (comercial); o sistema só registra a quantidade e a data aprovadas.
- **Pendente** de uma linha = aprovado - entregue (só em APROVADO e PARCIAL).
- Tempos (por linha):
  - tempo de aprovação = data_aprovacao - data_pedido (inclui recusadas)
  - tempo até a primeira entrega = primeira entrega - data_aprovacao
  - tempo até o pedido completo = última entrega - data_pedido (só CONCLUÍDO)
- O status do pedido (grupo) é um resumo das linhas, por exemplo "5 itens: 3 concluídos, 1 parcial, 1 aguardando".

### Lista de compras
- Filtro: Abaixo do mínimo, Perto do mínimo, Todos (e categoria e busca). Cada item mostra estoque total, mínimo e o sugerido da sugestão de compra. O botão "Por quê?", nos itens para adicionar e na lista, abre a Sugestão de compra do item (seção 8), e "← Voltar" (D39) volta para a tela de onde a pessoa veio, com a lista e os filtros como estavam.
- O usuário adiciona itens à lista e ajusta a quantidade (o sugerido vem preenchido). A lista fica guardada no aparelho até virar pedido ou ser limpa.
- Sem comprador (D32): o pedido guarda quem o fez no app, que aparece no Controle de pedidos como "Feito por".
- Saídas: imprimir ou salvar em PDF (impressão do navegador) e baixar em Word (.doc).
- "Gerar pedido desta lista": cria o pedido (Nº SC, data, observação) com uma linha por item da lista, cada linha com o fornecedor do cadastro do item.

## 7. Telas
As telas são desenhadas primeiro para o computador e continuam funcionando no celular (D21).

Números grandes (D29):
- **Quadros:** lado a lado numa faixa azul só (D46); no celular, dois por linha. Se o espaço for estreito, a letra do número diminui sozinha. A legenda tem uma linha, no máximo duas.
- **Separador de milhar** em todo número inteiro ("7.506").
- **Tabelas:** cabeçalho escuro e no máximo duas linhas de texto por célula.
- **Filtros dos relatórios** numa linha só no computador, com o botão Gerar no fim.

Encaixe (D33):
- **Sem buraco na faixa de quadros:** no computador, todos cabem numa linha; no celular, o último sozinho ocupa a linha inteira.
- **Cartões lado a lado nos relatórios:** sempre 2 colunas no computador e 1 no celular. Tabela com até 8 linhas fica ao lado de outra curta; tabela mais longa ocupa a largura toda; o cartão curto que sobrar sozinho também ocupa a linha inteira (D36).
- **Voltar (D39):** "← Voltar" no topo de todas as telas, menos o Início e a entrada. Leva para a tela de onde a pessoa veio (até 30 para trás), com os mesmos filtros; sem tela anterior, para o Início. O que abre dentro da tela conta como um passo (D42): o Voltar fecha primeiro o último que estiver aberto e só depois sai da tela. São passos: o item escolhido e o "Registro salvo" em Registrar, os formulários de cadastro, a caixa de estorno, os formulários de pedido e entrega e a comparação da Sugestão de compra. Abrir o Início recomeça a fila. As janelas por cima da tela também têm "← Voltar" no alto: da ficha para a lista, e da lista (ou da ficha aberta direto) para a tela.
- **Relatórios:** "Imprimir / salvar PDF" é um botão pequeno ao lado do título, junto do selo "dados simulados" quando houver. A dica de clique aparece uma vez, em letra menor, na mesma linha da explicação do relatório (D36).
- **Comparar anos:** o número do quadro "Variação" fica vermelho quando as baixas sobem e verde quando caem (como o selo do Início).
- **Estoque:** a Busca vem primeiro, na largura toda, e os quatro filtros embaixo, numa linha.
- **Início:** a busca e "Atualizar números" ficam ao lado do título (no celular, embaixo dele).

Menu numa barra no topo, com os grupos em listas que abrem ao clicar (D46). Até 900 px de largura, o menu abre pelo botão ☰, com os grupos em cascata, e fecha depois da escolha. O nome da pessoa e o botão **Sair** ficam no canto da barra (no celular, no fim do menu). Sair pede um segundo clique, porque voltar exige outro código por e-mail (D50).

```
Início
Registros: Entrada · Em uso · Baixa · Transferência · Ajuste
Estoque
Pedidos: Lista de compras · Controle de pedidos          (só com compras ligadas)
Relatórios: Ferramentas e insumos · Máquinas · Comparar anos
Histórico
Cadastros: Itens · Máquinas e uso comum · Categorias · Usuários · Configurações
Sair
```

Escolha de item, igual em todas as telas: caixa de categoria e um campo de busca (código ou descrição). A lista mostra foto, descrição, código e estoque total.

Toda lista de escolha de cadastro (item, categoria, máquina) tem a opção "Cadastrar novo", que abre um pequeno formulário na própria tela, grava o cadastro e já o deixa selecionado.

- **Início (painel, D47):** o título é "Visão geral". Ao lado dele, a busca rápida de qualquer item (abre o item, como no Estoque) e "Atualizar números". Tudo o que tem número pode ser clicado.
  - **Faixa de números:** Estoque total (R$, com Em estoque e Em uso; abre o Estoque) · Baixas do mês (R$, de 1º do mês até hoje, com o selo "+93%" contra o mesmo dia do mês passado: vermelho quando sobe, verde quando cai; se o mês passado for mais curto, até o último dia dele; abre o relatório do mês) · Baixas do ano atual (R$, com quebra + desgaste; abre o relatório do ano) · Abaixo do mínimo e Perto do mínimo ("de N itens"; abrem o Estoque filtrado) · Pedidos em aberto (quantos esperam aprovação e quantos esperam entrega; abre o Controle de pedidos). Com as compras desligadas, o último diz "Pedidos off".
  - **Baixas acumuladas no mês, em R$:** um ponto por dia, de 1º até hoje, cada um com o total desde o dia 1º (a linha só sobe e recomeça no mês seguinte); o mês passado inteiro ao fundo, tracejado (D23).
  - **Situação das baixas:** rosca com as unidades do ano por motivo, e a lista com a quantidade e a % de cada um. Clicar abre os registros daquele motivo no ano.
  - **Acabam primeiro:** até 6 itens cuja cobertura é menor que o prazo de entrega + o intervalo entre pedidos, do que dura menos para o que dura mais. Mostra quanto resta, o prazo de entrega e os dias que dura; em vermelho, os que duram menos que o prazo. Clicar abre o item.
  - **Tendência de cada motivo:** unidades por mês e motivo nos últimos 12 meses. Clicar num ponto abre os registros daquele motivo no mês.
  - Os números do ano chegam logo depois da tela, sem segurar o resto. Sem baixas no mês, no ano ou nos 12 meses, uma frase aparece no lugar do gráfico.
  - As baixas seguem as mesmas regras dos relatórios (sem estornos; carga inicial fora; simulado só com `incluir_simulado`). No computador, o cursor já abre na busca; no celular, os cartões ficam um embaixo do outro (D22).
- **Números grandes (D47):** nos quadros, os valores em R$ aparecem sem centavos; o valor exato aparece ao passar o mouse. As tabelas continuam com centavos.
- **Registros:** um formulário por tipo, na ordem Item → Quantidade → Onde → (na baixa: máquina, turno e motivo) → Salvar. O saldo do item (em estoque e em cada local) aparece assim que ele é escolhido. Baixa e Transferência só oferecem os lugares onde o item tem saldo; com um lugar só, ele já vem marcado. A lista de itens da Transferência só mostra os itens que estão em uso, com a quantidade em uso, e não tem "Cadastrar novo item". O aparelho lembra o último local e turno. No computador, a escolha do item fica à esquerda e o saldo e o formulário à direita (D22).
- **Cadastros:** incluir, editar, desativar e reativar. Itens (com foto), Máquinas e uso comum, Categorias, Usuários (só o administrador altera; seção 9) e Configurações (estoque mínimo padrão, margem de alerta padrão e compras ligadas ou desligadas).
- **Estoque:** filtros em caixas de seleção: Local (Todos, Em estoque, Em uso), Mínimo (Todos, Abaixo, Perto, Acima, Sem mínimo), Situação (Todos, Acabam antes da reposição, Parados há 90 dias; D23) e Categoria, mais a busca. Quadro com o valor do estoque total em R$, e embaixo o valor em estoque e o valor em uso. Ao lado, quadro com o valor (R$) das baixas dos últimos 90 dias (todos os motivos; mesmas regras dos relatórios). Mais um quadro, que liga o filtro Situação ao ser clicado: "Parado há 90 dias" (R$ do estoque total desses itens e quantos são). Os quadros somam só os itens do filtro. Colunas: Descrição padronizada (com o código interno embaixo, em cinza; D29), Categoria (com o fornecedor embaixo, em cinza; D29), Em estoque, Em uso (a quantidade, com os locais embaixo numa linha curta, por exemplo "T-101 +5"; a lista inteira com as quantidades aparece ao passar o mouse e no item; D29), Estoque total, Valor total (estoque total x valor unitário), o selo do mínimo e Dura (cobertura em dias, ou "—"; D23). No computador, o cabeçalho da tabela fica fixo ao rolar (D22). No celular, cada item vira um cartão. O item abre com em estoque, quantidade em cada local, data e responsável do último envio, pedidos em aberto, histórico dos últimos 12 meses (com o botão "Ver registros mais antigos", que abre a lista de registros do item anteriores a esse período, a mesma lista que os relatórios abrem; D26) e botão de estornar.
- **Cobertura (D23):** quantos dias o estoque total dura no ritmo atual = estoque total ÷ consumo_diario, com o consumo_diario da Sugestão de compra (seção 8; também com as compras desligadas). Sem consumo no período, a cobertura fica em branco. Prazo de entrega = o da Sugestão de compra.
- **Parado (D23):** item com estoque total maior que 0, sem baixa, Em uso ou transferência nos últimos 90 dias, cujo primeiro movimento tem mais de 90 dias.
- **Números do ano (D43):** baixas de 1º de janeiro até agora, em unidades e R$, no total e por motivo; e as unidades por motivo de cada um dos últimos 12 meses, contando o atual. Mesmas regras dos relatórios.
- **Perdas (D43):** quebra + extravio, em unidades e R$ (preço do dia de cada baixa). A categoria com maior perda é a que soma mais R$ de perdas.
- **Pedidos em aberto (D43):** linhas de pedido em PEDIDO (esperam aprovação) mais as em APROVADO e PARCIAL (esperam entrega).
- **Histórico (D49):** tudo o que foi feito no app, separado por dia, do mais novo para o mais antigo.
  - **Escolha no topo:** Tudo, Registros, Cadastros, Pedidos (só com compras ligadas) e Acessos (acesso concedido, editado, retirado ou devolvido, administração passada, entradas e saídas do app). As entradas e saídas do app só aparecem em Acessos.
  - **Dias:** cada dia é uma linha com o nome ("Hoje", "Ontem" ou o dia da semana), a data e quantas ações de cada tipo houve. O mais recente vem aberto; os outros abrem com um clique.
  - **Cada ação:** hora, selo do tipo, frase curta, detalhe (item, local, o que mudou), quem fez e, nos registros, o R$. Os estornados aparecem marcados. Clicar abre a ficha: a do registro, ou o antes e o depois de cada campo.
  - **Filtros:** recolhidos num botão que diz o período (padrão: últimos 30 dias) e a pessoa. Em Registros, também tipo, item e local (de onde, para onde ou máquina de uso); em Cadastros, cadastro e ação; em Pedidos e Acessos, ação. Com um tipo de registro escolhido, mostra a soma de unidades e R$.
  - A contagem de cada dia é sempre completa. O servidor manda até 500 ações por vez; um dia que não veio inteiro é buscado ao abrir.
- **Ficha do registro (D25):** janela por cima da tela com tudo o que foi gravado: data e hora, tipo, item e código, quantidade, valor unitário e R$, de onde, para onde, máquina de uso, procedência, turno, motivo, quem lançou, observação, origem (normal, simulado, carga inicial), se foi estornado (ou, num estorno, qual registro ele desfaz) e o número do registro. Tem o botão "Abrir o item".
- **Pedidos:** lista de compras e controle de pedidos (seção 6; só com compras ligadas).
- **Relatórios:** ver seção 8.
- **Sair:** encerra a sessão naquele aparelho.

**Teclado (computador, D22):** ao abrir um registro, o cursor vai para a busca do item. As setas ↑ e ↓ andam pela lista e Enter escolhe o item. Depois, o cursor vai para o primeiro campo; Enter num campo de digitação passa para o próximo e, no último, grava. Os quadros do Início abrem com Tab e Enter. Os botões que pedem confirmação dizem "Clique de novo para ...", que vale no computador e no celular.

Após salvar, a tela mostra a confirmação, o novo saldo e os botões "Registrar outro" e "Foi engano? Estornar". O botão fica desativado durante a gravação. Erros aparecem em português, dizendo o que corrigir.

## 8. Relatórios
Os gráficos são desenhados pelo próprio app, em SVG (D45). Passar o mouse mostra os valores daquele mês ou daquela barra. Cada gráfico vem com a tabela junto. Saída em PDF pela impressão do navegador. No computador, as tabelas curtas ficam lado a lado (D22).

Ficha e PDF (D25):
- Clicar numa barra, coluna, ponto ou linha de tabela abre uma janela com a lista daqueles registros, com o total no rodapé (mesmas regras do relatório: a soma bate com o número clicado). Cada registro abre a ficha (seção 7).
- Os gráficos mostram o número de cada barra, coluna e ponto (zero fica sem número; na coluna empilhada, o pedaço pequeno demais para o número caber também). Em "Baixas por mês e motivo", só o total em cima da coluna (D47). Com mais de 12 meses, ou quando as colunas ficam estreitas demais (no celular), só os números que cabem (D27): na coluna empilhada, só o total de cada mês, ou, se nem ele couber, o total do último mês, do maior e do menor; na linha, o último ponto, o maior e o menor. A tabela traz todos.
- Gráficos de meses (D27): rótulos curtos ("jan", "fev"; o ano só quando o período passa de um ano para outro, em janeiro e no primeiro mês, "jan/25"; D45), todos os meses que couberem na largura, linhas retas. O mês cortado pelo período ou o mês atual, ainda em andamento, ganha "*" no rótulo, e embaixo do gráfico aparece "* mês incompleto: dd/mm a dd/mm".
- Tabelas de meses com mais de 12 linhas ficam recolhidas em "Ver os números de cada mês" na tela; no PDF, saem sempre abertas (D27).
- Abaixo do título, a linha "Filtros: ..." com os filtros escolhidos, por nome.
- No PDF: cabeçalho com o nome do relatório, período, filtros e "Gerado em dd/mm/aaaa hh:mm por <nome>"; no fim, o quadro "Como ler este relatório" (o que é baixa, como se calcula o R$, estornos fora, % de cada motivo, "Não identificada", ajustes). Os cartões com gráficos saem lado a lado, menores que na tela, e as tabelas inteiras, uma embaixo da outra. Em Ferramentas, a faixa de números e os quatro gráficos cabem na primeira folha (D47).

Motivos nos relatórios (D36): Desgaste, Quebra e Extravio sempre; Consumo só quando há consumo no período; se só houver consumíveis, Desgaste e Quebra somem.

### Ferramentas e insumos
Filtro por período, categoria e item (opcional):
- **faixa de números (D47):** Baixas (unidades) · Valor (R$) · Custo por desgaste (R$ das baixas por desgaste e a % do valor) · Perdas (R$ de quebra + extravio e a % do valor; D43) · Categoria com maior perda (com o R$) · Máquina com mais gasto (com o R$; "Não identificada" não conta);
- **valor por motivo (D47):** rosca com o R$ do período por motivo, e a lista com o valor e a % de cada um. Clicar abre os registros do motivo;
- **tendência de cada motivo:** gráfico de linhas, uma por motivo, com as cores e os rótulos dos meses da D27, sem números nos pontos (as linhas andam juntas e eles se sobrepõem; aparecem ao passar o mouse e na tabela de meses); clicar num ponto abre as baixas daquele motivo no mês (D31);
- **baixas por mês e motivo:** colunas empilhadas (uma cor por motivo), com o total em cima de cada uma; clicar num pedaço abre as baixas daquele motivo no mês, clicar no total abre as do mês (D27);
- **gasto por máquina (D47):** barras com as 8 máquinas de maior R$ e a % do valor do período; clicar abre os registros;
- sem baixa no período, uma frase aparece no lugar dos gráficos;
- embaixo, as tabelas. **Baixas por mês:** Mês, uma coluna por motivo e o Total;
- baixas por máquina: a mesma tabela do relatório de Máquinas (D36);
- baixas por item: Item, uma coluna por motivo, Total, Média/mês (unidades por mês; D31) e R$. Média/mês = baixas do período ÷ meses do período: mês inteiro conta 1; mês incompleto conta a fração dos dias que entram (15 de 30 dias = 0,5). O período vai da data inicial (ou do mês da primeira baixa, sem data inicial) até a data final ou hoje, o que vier antes (D38);
- tempos médios dos pedidos feitos no período: aprovação, até a primeira entrega e até o pedido completo;
- baixas por turno: Turno, Qtd e R$;
- ajustes de contagem por mês, só quando há ajuste no período: quantidade e R$ dos ajustes para mais e para menos (carga inicial fora). Muitos ajustes para menos indicam baixa sem registro (D23).

### Máquinas
Filtro por período, setor e máquina (opcional). Baixas contadas pela máquina onde a ferramenta estava sendo usada (`maquina_uso_id`; sem ela, "Não identificada"):
- baixas no período, por máquina: barras deitadas empilhadas, uma cor por motivo, com o nome da máquina à esquerda (D22) e o total no fim; clicar num pedaço abre as baixas daquele motivo naquela máquina. Embaixo, a tabela com uma linha por máquina, uma coluna por motivo (quantidade e % das baixas da máquina), Total e R$ (D36);
- baixas por categoria;
- faixa de números no topo: Baixas, Valor e um quadro por motivo, com o R$, as unidades e a % das unidades do período (D22, D31, D47);
- baixas por turno.

### Comparar anos
As baixas de um ano contra as de outro, mês a mês (D28). Mesmas regras dos relatórios: estornos fora, carga inicial fora, simulado só com `incluir_simulado`.

Filtros:
- Ano (padrão: o atual) e Comparar com (padrão: o anterior). Só aparecem os anos com dados, do ano do primeiro movimento até o atual. Os dois anos precisam ser diferentes.
- Medida: unidades ou R$ (quantidade × valor unitário do dia da baixa).
- Categoria e Item, opcionais.

O que mostra:
- **Quadros:** "Até dd/mm de AAAA" (de 1º de janeiro até hoje; o ano inteiro se ele já acabou), o mesmo período do ano comparado, e a variação em %. Sem % quando o comparado é zero. Se o corte for 29/02 e o ano comparado não tiver esse dia, vai até 28/02.
- **Gráfico de linha** com os 12 meses, de jan a dez: o ano em azul e o comparado em cinza, no mesmo eixo. O ano atual para no mês de hoje. Números só na linha do ano, pela regra da D27. O mês atual ganha "*" (incompleto), e o ano comparado conta o mês inteiro.
- **Tabela:** Mês, o ano, o comparado, Diferença e %.
- **O que mudou** (D36): duas tabelas, por motivo e por categoria, com o ano, o comparado e a %, no mesmo período dos quadros.
- **Clique:** num ponto, abre os registros daquele mês daquele ano; numa linha da tabela, os do mês no ano escolhido; num quadro, os do período do quadro (D25).
- **Aviso:** se os registros começam no meio de um dos dois anos (o primeiro ano de uso do app), a tela avisa que a variação não vale para o ano inteiro.
- **PDF:** cabeçalho de impressão e "Como ler este relatório", como os outros relatórios.

### Sugestão de compra (por item)
Só com compras ligadas (D18).
No código, o nome é "justificativa de compra" (D17).
Usa sempre a janela de consumo do `config` (90 dias). Não tem entrada no menu: abre pelo botão "Por quê?" de cada item da Lista de compras (seção 6), que já lista os itens com o sugerido e os filtros (D30). Abre com a conta completa do item.
- dias_historico = menor valor entre a janela de consumo e os dias desde o primeiro movimento do item, de qualquer origem (mínimo 1)
- baixas = baixas do item nesse período (o consumo; Em uso não conta, porque não tira nada do estoque total)
- consumo_diario = baixas / dias_historico
- prazo_entrega = `prazo_entrega_dias` do config enquanto o item tiver menos de 3 linhas de pedido CONCLUÍDO; depois, a média de (última entrega - data_pedido) dessas linhas
- periodo = prazo_entrega + intervalo_pedidos_dias
- previsto = arredondar para cima (baixas x periodo / dias_historico)
- pendente = soma de (aprovado - entregue) das linhas APROVADO e PARCIAL do item
- sugerido = maior valor entre 0 e (previsto + estoque_minimo - estoque total - pendente); item sem mínimo usa 0
- cobertura em dias ao comprar Q = (estoque total + pendente + Q - estoque_minimo) / consumo_diario (o mínimo é reserva, não entra na conta)

Exemplo: 8 baixas em 30 dias, período de 45 dias, mínimo 2, estoque total 4, nada pendente. Previsto 12, sugerido 10. Comprando 10, a cobertura é de 45 dias. Comprando 5, a cobertura é de cerca de 26 dias, menor que os 45 necessários.

A tela do item mostra primeiro a resposta ("Comprar N unidades"), depois o porquê em uma frase sem fórmula (quantas saíram, o ritmo em palavras, quantos dias a compra precisa durar e quantas devem sair nesse tempo) e a conta como soma e subtração simples: vai sair até a próxima compra (+ previsto), reserva (+ mínimo), já tem (− estoque total), já pedido (− pendente) = comprar. Depois vêm o gráfico mensal de baixas (últimos 6 meses), quanto tempo dura a compra (sugerido e quantidade informada pelo usuário) e, recolhida em "Ver a conta detalhada", a conta passo a passo acima. Avisos: "média pouco confiável" com menos de 30 dias de histórico; "sem consumo registrado" quando baixas = 0 (sem cobertura calculada).

## 9. Acesso
1. A pessoa abre o link e informa o e-mail.
2. Se estiver em `usuarios` e ativo, recebe um código de 8 dígitos, válido por 10 minutos e de uso único.
3. A tela responde a mesma coisa para e-mail autorizado ou não.
4. Código correto cria uma sessão de 30 dias naquele aparelho. Depois disso, a pessoa pede outro código.
5. Toda função do servidor confere a sessão. Desativar o usuário encerra o acesso na hora.
6. O botão Sair apaga a sessão do aparelho e do servidor.
7. A sessão fica guardada no servidor no PropertiesService (o CacheService dura no máximo 6 horas); o código de 10 minutos pode ficar no CacheService. Para responder mais rápido, a sessão já conferida fica no CacheService por até 5 minutos; Sair e desativar o usuário apagam essa cópia.

### Administrador (D48)
- Um usuário por vez é o administrador. Só ele concede acesso (cadastra), edita, retira (desativa) e devolve (reativa) o acesso dos outros, em Cadastros > Usuários. O servidor confere isso na planilha a cada pedido, sem usar a cópia de 5 minutos da sessão.
- Os demais usuários veem a lista de quem tem acesso e quem é o administrador, sem os botões. Os outros cadastros e as Configurações continuam abertos a todos.
- "Tornar administrador", na mesma tela, passa a função para outro usuário ativo. Quem passou deixa de ser administrador.
- Conceder ou devolver o acesso manda um e-mail para a pessoa, com o link do app. Se o envio falhar, o acesso vale do mesmo jeito e a tela avisa.
- Retirar o acesso e passar a administração pedem confirmação numa janela.

### E-mails na tela (D48)
O servidor nunca manda um e-mail completo para o navegador: mostra as duas primeiras letras, quatro asteriscos e o domínio ("an****@exemplo.com"), também no Histórico. Ao editar um usuário, o campo do e-mail vem vazio, e deixá-lo vazio mantém o atual. O e-mail completo fica só na planilha.

### Primeiro usuário
A função que monta as abas, executada pelo dono no editor do Apps Script, cadastra o e-mail da conta que a executa como primeiro usuário, já administrador. Ela só funciona com a planilha vazia e para o dono do script. Os demais usuários entram pela tela de Cadastros.

Exceções que não exigem sessão: pedir código e entrar (a sessão ainda não existe), o backup diário e o fechamento mensal (executados pelo gatilho, sem retornar dados; o fechamento não faz nada se o mês já estiver fechado).

A planilha não é compartilhada com os usuários.

## 10. Backup
Cópia diária da planilha em uma pasta do Drive, mantendo as últimas 30.

Restauração: a função `restaurarUltimoBackup`, executada pelo dono no editor, guarda uma cópia do estado atual e copia os dados do backup mais recente para a planilha do app. Um backup antigo, sem a aba `fechamentos`, restaura as outras abas e mantém a aba `fechamentos` atual. Depois de restaurar, a aba `saldos` é refeita a partir de `movimentos` (D26).

O backup diário também confere a aba `saldos`: ele a refaz a partir de `movimentos` e anota no registro de execução os itens que estavam diferentes. Para refazer na hora (por exemplo, depois de editar `movimentos` à mão), o dono executa `recalcularSaldos` no editor.

### Fotografia mensal (D24)
Todo dia 1º, por volta das 4h, um gatilho fecha o mês anterior: grava as linhas do mês na aba `fechamentos` (seção 2) e guarda uma cópia da planilha na pasta "Estoque Usinagem - fechamentos" do Drive, com o nome "Fechamento aaaa-mm". Essas cópias nunca são apagadas pelo app. O gatilho é criado uma vez pelo dono no editor, com `instalarFechamentoMensal`. Para fechar um mês na hora (teste), o dono executa `fazerFechamentoMensal` no editor.

## 11. Carga inicial
- A carga real segue esta especificação. Planilhas atuais servem só de exemplo de formato.
- Origem: Código interno vira `codigo`, Descrição padronizada vira `descricao`; Categoria, Fornecedor e Estoque mínimo vêm junto.
- Antes de importar: contar fisicamente, revisar a categoria de cada item e tratar itens sem código ou sem descrição. Ignorar linhas vazias.
- Os movimentos da carga inicial têm `origem = CARGA_INICIAL`.
- Saldo inicial = AJUSTE com observação "contagem inicial" do que está em estoque, e um EM_USO com procedência ENTRADA_DIRETA para cada ferramenta que já está num local de Em uso (assim ela não precisa passar pelo estoque).

### Base de exemplo (só na planilha de teste, D37)
- Dados fictícios de 01/01/2025 até ontem, só em dias úteis: cerca de 20 itens (3 consumíveis), 7 máquinas, pedidos mensais com entregas e contagens. Nunca cria registro no futuro.
- `origem`: CARGA_INICIAL no que já existia em 01/01/2025 e SIMULADO no resto. Liga `incluir_simulado`.
- **Gerar** (Cadastros > Itens): só com a planilha sem itens nem movimentos.
- **Refazer** (mesmo lugar): apaga itens, máquinas, pedidos, entregas, movimentos e fechamentos, e gera de novo. Mantém usuários, configurações, categorias e "Uso comum". Só funciona com `incluir_simulado` = sim e algum movimento SIMULADO na planilha, o que protege a planilha real. Limpa também o histórico dos cadastros e anota quem refez. Guarda um backup antes; se o backup falhar, nada é apagado.

## 12. Desempenho
- Cada ida ao servidor custa de 1 a 3 segundos. A tela evita idas desnecessárias:
  - ao abrir, uma chamada só confere a sessão e traz os cadastros com os saldos; os números do ano (D43) vêm em outra, logo depois, sem segurar a tela;
  - escolher um item mostra o saldo na hora, com os dados já carregados;
  - as telas usam os dados carregados. Até 1 minuto, como estão; de 1 a 10 minutos, a tela abre na hora e busca os novos por trás; acima de 10 minutos, ou ao tocar em "Atualizar", espera os novos (D44). A busca por trás redesenha só o Início e a lista do Estoque, se ninguém estiver digitando ou com algo aberto;
  - depois de gravar, o servidor calcula o novo saldo sem ler a planilha de novo.
- Leitura rápida (D26): o saldo vem pronto da aba `saldos`, e a aba `movimentos` é lida de baixo para cima só até a data necessária.
  - Abrir o app: o mais antigo entre 90 dias, a janela de consumo e o início do mês anterior.
  - Sugestão de compra: o mais antigo entre a janela de consumo e os últimos 6 meses (gráfico).
  - Relatórios e Histórico: desde o início do período.
  - Salvar: só as últimas 200 linhas (para o `id_requisicao` repetido).
  - Abrir um item: os últimos 12 meses.
  - Estorno e fechamento mensal continuam lendo a aba inteira.
- Cada aba é lida no máximo uma vez por chamada; dentro do bloqueio de gravação, tudo é relido (D44). Os números do ano (D43) ficam guardados por até 10 minutos, ou até o próximo registro.
- Os gráficos não dependem de biblioteca (D45). Fotos carregam só quando aparecem na tela.
