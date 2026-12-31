# As tabelas do app

O app guarda tudo numa planilha do Google, uma aba por tabela. Esta página mostra cada aba com algumas linhas de exemplo e um diagrama de como elas se ligam. Funciona como o modelo de um banco de dados: cada aba é uma tabela, e as colunas `..._id` são as chaves estrangeiras.

- **De onde vêm os exemplos:** da base de exemplo de 2025 e 2026 (o botão "Gerar base de exemplo"), com "hoje" = 16/12/2026 e novembro fechado. Dados 100% fictícios.
- **A base inteira, para abrir no Excel:** os CSV de [`datasinth/csv/`](../../datasinth/csv).
- **As fórmulas que usam estas colunas:** estão em [Regras](../regras.md).

## Diagrama

As linhas ligam a coluna `..._id` de uma tabela ao `id` da outra. O texto na linha é o nome da coluna (nas três linhas entre `maquinas` e `movimentos`, é o papel da máquina naquele registro).

```mermaid
erDiagram
  categorias ||--o{ itens : "categoria_id"
  itens ||--o{ movimentos : "item_id"
  maquinas |o--o{ movimentos : "de onde"
  maquinas |o--o{ movimentos : "para onde"
  maquinas |o--o{ movimentos : "usada em"
  usuarios ||--o{ movimentos : "usuario_id"
  movimentos |o--o| movimentos : "estorno_de_id"
  usuarios ||--o{ historico_cadastros : "usuario_id"
  itens ||--o{ fechamentos : "item_id"
  itens ||--o| saldos : "item_id"
  usuarios ||--o{ pedidos : "usuario_id"
  pedidos ||--|{ pedido_itens : "pedido_id"
  itens ||--o{ pedido_itens : "item_id"
  pedido_itens ||--o{ entregas : "pedido_item_id"
  usuarios ||--o{ entregas : "usuario_id"

  categorias {
    numero id PK
    texto nome
    simnao ativo
    simnao consumivel
  }
  itens {
    numero id PK
    texto codigo "texto, guarda o zero à esquerda"
    numero categoria_id FK
    texto descricao
    texto fornecedor
    texto foto_id "arquivo no Drive"
    numero estoque_minimo
    numero margem_alerta
    reais valor_unitario
    simnao ativo
  }
  maquinas {
    numero id PK
    texto titulo
    texto setor
    simnao ativo
  }
  usuarios {
    numero id PK
    texto nome
    texto email
    simnao ativo
    simnao admin
  }
  movimentos {
    numero id PK
    data data_hora
    texto tipo
    numero item_id FK
    numero quantidade
    numero maquina_id FK
    numero maquina_destino_id FK
    numero maquina_uso_id FK
    texto procedencia
    texto turno
    texto motivo
    reais valor_unitario
    numero usuario_id FK
    numero estorno_de_id FK
    texto observacao
    texto id_requisicao
    texto origem
  }
  fechamentos {
    texto mes "aaaa-mm"
    numero item_id FK
    texto codigo
    texto descricao
    numero em_estoque
    numero em_uso
    numero estoque_total
    reais valor_unitario
    reais valor_total
    numero desgaste_qtd
    reais desgaste_valor
    numero quebra_qtd
    reais quebra_valor
    numero extravio_qtd
    reais extravio_valor
    reais ajustes_valor
    data gerado_em
    numero consumo_qtd
    reais consumo_valor
  }
  saldos {
    numero item_id FK
    numero em_estoque
    texto locais
    numero baixas
    data primeiro_movimento
    texto envios
    data atualizado_em
  }
  historico_cadastros {
    numero id PK
    data data_hora
    numero usuario_id FK
    texto tabela "itens, maquinas, categorias, usuarios, configuracoes ou pedidos"
    numero registro_id "id na tabela acima; vazio nas configurações"
    texto nome "o nome na época"
    texto acao
    texto mudancas
  }
  pedidos {
    numero id PK
    texto numero_sc
    data data_pedido
    numero comprador_id "sem uso, fica vazia"
    numero usuario_id FK
    texto observacao
  }
  pedido_itens {
    numero id PK
    numero pedido_id FK
    numero item_id FK
    texto fornecedor
    numero qtd_pedida
    numero qtd_aprovada
    data data_aprovacao
    texto status
    texto observacao
  }
  entregas {
    numero id PK
    numero pedido_item_id FK
    data data_entrega
    numero quantidade
    numero usuario_id FK
    simnao ativo
  }
  config {
    texto chave PK
    texto valor
  }
```

**Como ler as pontas das linhas:**

| Ponta | Quer dizer |
| --- | --- |
| `\|\|` (duas barras) | exatamente um |
| `\|o` (barra e bolinha) | nenhum ou um: a coluna pode ficar vazia |
| `o{` (bolinha e pé de galinha) | nenhum, um ou vários |
| `\|{` (barra e pé de galinha) | um ou vários |

Por exemplo, `categorias ||--o{ itens` quer dizer que cada item tem exatamente uma categoria, e uma categoria pode ter nenhum, um ou vários itens. Em SQL, é o `JOIN itens.categoria_id = categorias.id`.

**O que o diagrama não mostra:**
- **O centro é `movimentos`.** O estoque é a soma dos movimentos de cada item, em cada local. Por isso `itens` não tem coluna "quantidade".
- **`saldos` guarda essa soma pronta**, para o app não reler o histórico inteiro a cada tela. Ela pode ser refeita a qualquer momento a partir de `movimentos`.
- **`maquinas` guarda também os locais de uso comum** (setor "Uso comum"). As três ligações com `movimentos` são três papéis diferentes da mesma tabela: "de onde" é `maquina_id`, "para onde" é `maquina_destino_id` (só na transferência) e "usada em" é `maquina_uso_id` (só na baixa). O `usuario_id` é quem lançou o registro.
- **`config` fica solta:** é uma lista de chave e valor, lida pelo app inteiro.
- **`fechamentos` copia** o código, a descrição e o valor do item no dia do fechamento. Assim, mudar o item depois não altera um mês já fechado. A aba não tem `id`: a chave é o par `mes` + `item_id`.
- **Nada é apagado:** cadastro desativado fica com `ativo` = não, e registro errado recebe um ESTORNO.
- **Pedidos, pedido_itens e entregas** só são usados com as compras ligadas (`usar_compras` = sim).
- **`pedidos.comprador_id` não é usada.** A coluna continua ali, vazia, para não desalinhar planilhas que já existem. Quem fez o pedido está em `usuario_id`.

## As tabelas

Os exemplos abaixo são gerados por `node docs/tabelas/gerar-exemplos.js`. Não edite o que fica entre os marcadores `<!-- exemplo -->`: o gerador reescreve. O texto fora deles é livre.

### categorias
Os grupos de itens. A planilha nova já vem com estas 7. `consumivel` = sim indica óleos, fluidos e outros itens que têm motivos de baixa próprios.

<!-- exemplo:categorias -->
| id | nome | ativo | consumivel |
| --- | --- | --- | --- |
| 1 | Pastilha / Inserto | sim | não |
| 2 | Broca / Ponta | sim | não |
| 3 | Macho / Rosca | sim | não |
| 4 | Fresa | sim | não |
| 5 | Suporte / Cone | sim | não |
| 6 | Fluido / Óleo | sim | sim |
| 7 | Outros | sim | não |
<!-- /exemplo:categorias -->

### itens
O cadastro de cada ferramenta ou insumo. `codigo` é texto (guarda `000101` com os zeros) e pode ficar vazio. `margem_alerta` vazia usa a do `config`, e `valor_unitario` vazio conta como zero. `foto_id` é o arquivo da foto no Google Drive.

<!-- exemplo:itens -->
| id | codigo | categoria_id | descricao | fornecedor | foto_id | estoque_minimo | margem_alerta | valor_unitario | ativo |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 000101 | 1 | PASTILHA CNMG 120408 CLASSE P | Fornecedor Alfa |  | 9 |  | 38.5 | sim |
| 2 | 000102 | 1 | PASTILHA DNMG 150608 CLASSE M | Fornecedor Alfa |  | 14 |  | 42.9 | sim |
| 3 | 000103 | 1 | PASTILHA VBMT 160404 ALUMINIO | Fornecedor Beta |  | 5 |  | 35 | sim |
| 4 | 000104 | 1 | PASTILHA ROSCA 16ER 1.5 ISO | Fornecedor Beta |  | 3 |  | 51.2 | sim |
<!-- /exemplo:itens -->

### maquinas
As máquinas e os locais de uso comum. É a tabela dos "locais" que aparecem nos registros.

<!-- exemplo:maquinas -->
| id | titulo | setor | ativo |
| --- | --- | --- | --- |
| 1 | Uso comum | Uso comum | sim |
| 2 | T-101 | Torno | sim |
| 3 | TC-102 | Torno CNC | sim |
| 4 | TC-103 | Torno CNC | sim |
| 5 | CC-201 | Centro CNC | sim |
| 6 | CC-202 | Centro CNC | sim |
| 7 | FR-301 | Fresas | sim |
| 8 | RD-401 | Radiais | sim |
| 9 | TC-104 | Centro CNC | sim |
<!-- /exemplo:maquinas -->

### usuarios
Quem pode entrar no app. O usuário é quem fez o registro, e não quem usava a ferramenta: não há cadastro de operadores das máquinas. `admin` = sim marca o administrador, um por vez. O e-mail do exemplo é fictício.

<!-- exemplo:usuarios -->
| id | nome | email | ativo | admin |
| --- | --- | --- | --- | --- |
| 1 | dono | dono@exemplo.com | sim | sim |
<!-- /exemplo:usuarios -->

### movimentos
Cada registro feito no app, um por linha. Um de cada tipo:
- **AJUSTE:** contagem (a carga inicial também é um ajuste);
- **ENTRADA:** chegou ao estoque;
- **EM_USO:** foi para uma máquina, saindo do estoque (`procedencia` ESTOQUE) ou vindo direto da compra (ENTRADA_DIRETA);
- **TRANSFERENCIA:** de um local para outro;
- **BAIXA:** a ferramenta acabou, com o motivo;
- **ESTORNO:** desfaz o registro de `estorno_de_id`. No exemplo, ele desfaz a primeira baixa.

As colunas de local vazias dependem do tipo: a ENTRADA não tem local, e a TRANSFERENCIA usa `maquina_id` e `maquina_destino_id`. `valor_unitario` é o valor do item no dia do registro, para o R$ não mudar quando o preço mudar.

`origem` separa o uso normal (NORMAL) dos dados fictícios (SIMULADO e, para o saldo com que a base fictícia começa, CARGA_INICIAL). `id_requisicao` impede que um toque duplo grave duas vezes.

<!-- exemplo:movimentos -->
| id | data_hora | tipo | item_id | quantidade | maquina_id | maquina_destino_id | maquina_uso_id | procedencia | turno | motivo | valor_unitario | usuario_id | estorno_de_id | observacao | id_requisicao | origem |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2025-01-01 07:00 | AJUSTE | 1 | 27 |  |  |  |  |  |  | 35.65 | 1 |  | contagem inicial |  | CARGA_INICIAL |
| 2 | 2025-01-01 07:00 | EM_USO | 1 | 1 | 8 |  |  | ENTRADA_DIRETA |  |  | 35.65 | 1 |  |  |  | CARGA_INICIAL |
| 66 | 2025-01-02 07:40 | TRANSFERENCIA | 16 | 1 | 1 | 5 |  |  |  |  | 379.63 | 1 |  |  |  | SIMULADO |
| 67 | 2025-01-02 08:12 | BAIXA | 8 | 1 | 7 |  | 7 |  | dia | desgaste | 25.37 | 1 |  |  |  | SIMULADO |
| 68 | 2025-01-02 08:50 | EM_USO | 8 | 1 | 1 |  |  | ESTOQUE |  |  | 25.37 | 1 |  |  |  | SIMULADO |
| 87 | 2025-01-10 07:05 | ENTRADA | 19 | 5 |  |  |  |  |  |  | 288.89 | 1 |  | Chegada de pedido |  | SIMULADO |
| 2715 | 2026-12-16 12:00 | ESTORNO | 8 | 1 | 7 |  | 7 |  | dia | desgaste | 25.37 | 1 | 67 | lançada no item errado | exemplo-estorno | NORMAL |
<!-- /exemplo:movimentos -->

### fechamentos
O retrato de cada mês, com uma linha por item ativo. O app grava no dia 1º e nunca altera. Os saldos são os do último dia do mês, e as baixas e os ajustes são os do mês. `ajustes_valor` é negativo quando saiu mais do que entrou.

<!-- exemplo:fechamentos -->
| mes | item_id | codigo | descricao | em_estoque | em_uso | estoque_total | valor_unitario | valor_total | desgaste_qtd | desgaste_valor | quebra_qtd | quebra_valor | extravio_qtd | extravio_valor | ajustes_valor | gerado_em | consumo_qtd | consumo_valor |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11 | 1 | 000101 | PASTILHA CNMG 120408 CLASSE P | 14 | 6 | 20 | 38.5 | 770 | 8 | 308 | 1 | 38.5 | 0 | 0 | 0 | 2026-12-16 12:00 | 0 | 0 |
| 2026-11 | 2 | 000102 | PASTILHA DNMG 150608 CLASSE M | 10 | 4 | 14 | 42.9 | 600.6 | 4 | 171.6 | 0 | 0 | 1 | 42.9 | 0 | 2026-12-16 12:00 | 0 | 0 |
| 2026-11 | 3 | 000103 | PASTILHA VBMT 160404 ALUMINIO | 7 | 4 | 11 | 35 | 385 | 1 | 35 | 0 | 0 | 3 | 105 | 0 | 2026-12-16 12:00 | 0 | 0 |
| 2026-11 | 4 | 000104 | PASTILHA ROSCA 16ER 1.5 ISO | 1 | 2 | 3 | 51.2 | 153.6 | 3 | 153.6 | 0 | 0 | 0 | 0 | 51.2 | 2026-12-16 12:00 | 0 | 0 |
<!-- /exemplo:fechamentos -->

### saldos
O saldo pronto de cada item que já teve registro. `baixas` é o total desde o início. `locais` e `envios` são textos no formato JSON: `locais` diz quanto há em cada máquina (`{"id da máquina": quantidade}`), e `envios` diz quando e por quem foi o último envio para cada máquina. Não edite à mão: o app regrava a linha a cada registro e refaz a aba toda quando precisa.

<!-- exemplo:saldos -->
| item_id | em_estoque | locais | baixas | primeiro_movimento | envios | atualizado_em |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 11 | {"1":1,"3":3,"4":1,"7":1} | 219 | 2025-01-01 | {"1":{"data":"2026-12-15T22:50:00.000Z","usuario_id":1},"3":{"data":"2026-11-27T23:50:00.000Z","usuario_id":1},"4":{"data":"2026-11-30T23:50:00.000Z","usuario_id":1},"7":{"data":"2026-12-04T13:50:00.000Z","usuario_id":1}} | 2026-12-16 |
| 2 | 7 | {"2":1,"4":2,"6":1} | 122 | 2025-01-01 | {"2":{"data":"2026-12-03T22:50:00.000Z","usuario_id":1},"4":{"data":"2026-11-20T17:50:00.000Z","usuario_id":1},"6":{"data":"2026-12-16T00:50:00.000Z","usuario_id":1}} | 2026-12-16 |
| 3 | 5 | {"2":3,"8":1} | 97 | 2025-01-01 | {"2":{"data":"2026-12-07T14:50:00.000Z","usuario_id":1},"8":{"data":"2026-10-14T14:50:00.000Z","usuario_id":1}} | 2026-12-16 |
| 4 | 0 | {"3":1,"5":1} | 71 | 2025-01-01 | {"3":{"data":"2026-12-12T00:50:00.000Z","usuario_id":1},"5":{"data":"2026-12-02T13:50:00.000Z","usuario_id":1}} | 2026-12-16 |
<!-- /exemplo:saldos -->

### historico_cadastros
Quem mudou cadastros, pedidos e acessos, e quando. `nome` é o nome que o cadastro tinha na época. `mudancas` tem uma linha por informação, com o antes e o depois. `registro_id` aponta para a tabela dita em `tabela`, por isso não vira uma linha no diagrama.

<!-- exemplo:historico_cadastros -->
| id | data_hora | usuario_id | tabela | registro_id | nome | acao | mudancas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-16 12:00 | 1 | usuarios | 1 | dono | ENTROU |  |
| 2 | 2026-12-16 12:00 | 1 | maquinas | 9 | TC-104 | CADASTROU | Título: TC-104<br>Setor: Torno CNC |
| 3 | 2026-12-16 12:00 | 1 | maquinas | 9 | TC-104 | EDITOU | Setor: Torno CNC → Centro CNC |
<!-- /exemplo:historico_cadastros -->

### pedidos
Um pedido feito a partir da lista de compras. `numero_sc` é o número da solicitação de compra (SC).

<!-- exemplo:pedidos -->
| id | numero_sc | data_pedido | comprador_id | usuario_id | observacao |
| --- | --- | --- | --- | --- | --- |
| 1 | SC-EX-101 | 2025-01-01 |  | 1 | Pedido de exemplo |
| 2 | SC-EX-102 | 2025-02-03 |  | 1 | Pedido de exemplo |
| 3 | SC-EX-103 | 2025-03-03 |  | 1 | Pedido de exemplo |
| 4 | SC-EX-104 | 2025-04-01 |  | 1 | Pedido de exemplo |
<!-- /exemplo:pedidos -->

### pedido_itens
Os itens de cada pedido. `status` é a situação: PEDIDO, APROVADO, RECUSADO, PARCIAL, CONCLUIDO ou CANCELADO.

<!-- exemplo:pedido_itens -->
| id | pedido_id | item_id | fornecedor | qtd_pedida | qtd_aprovada | data_aprovacao | status | observacao |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 18 | Fornecedor Epsilon | 8 | 8 | 2025-01-04 | CONCLUIDO |  |
| 2 | 1 | 20 | Fornecedor Epsilon | 6 | 6 | 2025-01-05 | CONCLUIDO |  |
| 3 | 1 | 19 | Fornecedor Epsilon | 5 | 5 | 2025-01-03 | CONCLUIDO |  |
| 4 | 2 | 9 | Fornecedor Gama | 4 | 4 | 2025-02-05 | CONCLUIDO |  |
<!-- /exemplo:pedido_itens -->

### entregas
Cada entrega recebida de um item do pedido. Pode chegar em partes. Desfazer uma entrega deixa `ativo` = não.

<!-- exemplo:entregas -->
| id | pedido_item_id | data_entrega | quantidade | usuario_id | ativo |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2025-01-17 | 8 | 1 | sim |
| 2 | 2 | 2025-01-13 | 6 | 1 | sim |
| 3 | 3 | 2025-01-10 | 5 | 1 | sim |
| 4 | 4 | 2025-02-18 | 4 | 1 | sim |
<!-- /exemplo:entregas -->

### config
As configurações do app. O que cada chave faz está em [Regras](../regras.md#configurações). Na base de exemplo, `incluir_simulado` = sim.

<!-- exemplo:config -->
| chave | valor |
| --- | --- |
| prazo_entrega_dias | 30 |
| intervalo_pedidos_dias | 15 |
| janela_consumo_dias | 90 |
| estoque_minimo_padrao | 10 |
| margem_alerta | 2 |
| incluir_simulado | sim |
| usar_compras | não |
| saldos_ate_id | 2715 |
<!-- /exemplo:config -->

## Mudou uma coluna?
1. Mude o `ESQUEMA` em `src/Dados.js`. Uma coluna nova entra sempre no fim da lista. Nas planilhas que já estão em uso, o app reconhece a coluna sozinho, e as linhas antigas ficam com ela vazia.
2. Acerte o diagrama acima: a coluna dentro da caixa da tabela e, se for uma chave, a linha.
3. Rode `node docs/tabelas/gerar-exemplos.js`.

O `npm test` avisa se algo ficar para trás: o teste [`tests/tabelas.test.js`](../../tests/tabelas.test.js) confere que cada coluna está no diagrama e que os exemplos estão em dia.

Para ver o diagrama desenhado no VS Code, instale a extensão "Markdown Preview Mermaid Support" e abra a pré-visualização (Ctrl+Shift+V). No GitHub, ele já aparece desenhado.
