# Decisões

Por que o app é como é. Cada entrada traz o contexto, a decisão e a consequência, no estado de hoje. As regras completas estão em [`02-especificacao.md`](02-especificacao.md).

Os números são citados nos comentários do código e não mudam. Os que faltam na sequência eram de decisões que deixaram de valer.

**Para registrar uma decisão nova:** use o próximo número, na seção do tema, no mesmo formato. Se ela muda uma regra, atualize a especificação no mesmo PR. Se ela substitui outra, reescreva ou apague a antiga e ajuste as citações.

## Base técnica

### Google Apps Script e Google Sheets
**Contexto:** o setor não tem servidor nem orçamento, e já conhece planilha.
**Decisão:** o app roda no Apps Script, e os dados ficam numa planilha, uma aba por tabela.
**Consequência:** gratuito e sem instalação. Em troca, cada ida ao servidor custa de 1 a 3 segundos, e a velocidade vira uma preocupação de projeto (D13, D26, D44).

### D21 · Computador primeiro
**Contexto:** o uso principal é no computador, mas o celular também é usado.
**Decisão:** as telas são desenhadas para o computador e continuam funcionando no celular.
**Consequência:** toda mudança de tela é conferida nos dois tamanhos.

### D45 · Gráficos próprios, em SVG
**Contexto:** uma biblioteca de gráficos precisa ser baixada antes do primeiro gráfico, limita o desenho e não pode ser testada fora do navegador.
**Decisão:** o app desenha os próprios gráficos em SVG (`src/Graficos.html`): linha, área, colunas empilhadas, barras deitadas e rosca.
**Consequência:** o gráfico aparece junto com a tela, sai nítido no PDF e tem testes. Em troca, mantê-los é trabalho do projeto.

## Estoque e registros

### D03 · Em uso, com procedência e uso comum
**Contexto:** há itens que chegam e vão direto para a máquina, e ferramentas que ficam num lugar de acesso de todos.
**Decisão:** o registro Em uso tem procedência Estoque ou Entrada direta, e só a primeira tira do estoque. Os locais são as máquinas e o uso comum, que é um local na aba `maquinas`.
**Consequência:** a Entrada direta é um registro só, que conta como chegada e como em uso. O que foi para Em uso não volta para o estoque, só muda de local.

### D04 · Mínimo pelo estoque total
**Contexto:** o que está na máquina ainda faz parte do que a empresa tem.
**Decisão:** estoque total = em estoque + em uso, e o mínimo compara o total.
**Consequência:** uma ferramenta meio gasta conta como disponível. Se isso incomodar num item, o mínimo dele sobe.

### D06 · Baixa com origem, máquina, turno e motivo
**Contexto:** a baixa pode vir de uma máquina, do uso comum ou do estoque, e às vezes ninguém sabe o que houve.
**Decisão:** a baixa pede a origem, a máquina onde a ferramenta era usada, o turno e o motivo. Máquina e turno aceitam "Não identificado".
**Consequência:** nos relatórios, "Não identificado" é uma linha própria, e não some.

### D16 · Baixas atreladas à máquina, nunca à pessoa
**Contexto:** registrar quebras por funcionário pode contrariar normas internas da empresa.
**Decisão:** não há cadastro de operadores nem campo de pessoa na baixa. Toda baixa pede uma máquina.
**Consequência:** o turno é da máquina. O usuário que lançou o registro fica guardado só para auditoria.

### D07 · O que fica no cadastro do item
**Contexto:** fornecedor, mínimo e valor são do item, e não de cada chegada.
**Decisão:** ficam no cadastro, com a margem de alerta. O valor é copiado em cada movimento. Não há unidade de medida: tudo é contado em quantidades inteiras.
**Consequência:** mudar o preço não muda o histórico. A Entrada pede só item, quantidade e valor.

### D35 · Consumíveis, pela categoria
**Contexto:** para óleo e fluido, desgaste e quebra não fazem sentido: o produto acaba com o uso.
**Decisão:** a categoria diz se os itens são consumíveis. A baixa deles tem os motivos consumo ou extravio.
**Consequência:** o consumível é cadastrado pela embalagem (balde, galão), e não em litros. Mudar a marcação da categoria não altera as baixas já gravadas.

### D41 · Dois usuários editando o mesmo cadastro
**Contexto:** gravar o formulário inteiro desfaria, sem aviso, a mudança que outra pessoa acabou de fazer.
**Decisão:** a tela manda também os valores de quando o formulário abriu, e o servidor grava só o que a pessoa mudou. Se os dois mudaram o mesmo campo para valores diferentes, nada é gravado e a mensagem diz o valor atual.
**Consequência:** depois do aviso, a pessoa refaz a edição.

### Regras menores
| Regra | Motivo |
|---|---|
| Estorno no lugar de editar ou apagar, com observação obrigatória | O erro e a correção ficam no histórico |
| Item com saldo ou pedido em aberto e local com ferramentas não são desativados | Não perder a localização |
| Item desativado só aceita estorno | Evita saldo em item desativado |
| Item, máquina, categoria e usuário repetidos são recusados, mesmo contra os desativados | Reativar não pode criar repetido |
| Cada gravação leva um `id_requisicao` | O toque duplo em Salvar grava uma vez |
| Ajuste com os botões Somar e Tirar | O teclado numérico do celular nem sempre tem o sinal de menos |
| Texto gravado com apóstrofo na frente | A planilha não o lê como fórmula e mantém o zero à esquerda |
| Mínimo padrão 10 e margem 2 | Ponto de partida, refinado com o uso |
| Alerta de mínimo só na tela | Simplicidade, e não gasta a cota de e-mails |

## Compras e pedidos

### D18 · Compras desligadas por padrão
**Contexto:** o controle de estoque funciona sozinho, e nem todo setor vai controlar pedidos no app.
**Decisão:** a chave `usar_compras`, em Configurações, liga e desliga pedidos, lista de compras e sugestão. Começa desligada.
**Consequência:** desligar esconde as telas e faz o servidor recusar as funções, sem apagar nada. Item com pedido em aberto continua sem poder ser desativado.

### D05 · Consumo é a baixa
**Contexto:** com o mínimo pelo estoque total (D04), mandar um item para a máquina não tira nada do total.
**Decisão:** a sugestão de compra calcula o ritmo pelas baixas dos últimos 90 dias.
**Consequência:** a sugestão depende de as baixas serem registradas. Item sem baixa aparece como "sem consumo registrado".

### D09 · Pedidos em grupo, separados do estoque
**Contexto:** um pedido tem vários itens, chega em partes, e os tempos de aprovação e entrega são argumento na negociação.
**Decisão:** o pedido tem uma linha por item, cada uma com aprovação, entregas, status e tempos. Registrar uma entrega não lança Entrada.
**Consequência:** a chegada ao estoque é registrada à parte. A aprovação acontece fora do sistema, que só guarda a quantidade e a data.

### D10 · Lista de compras em PDF e Word, gerada no aparelho
**Contexto:** a lista vai anexada ao e-mail do setor de compras.
**Decisão:** o PDF sai pela impressão do navegador, e o Word é um arquivo .doc montado na tela.
**Consequência:** nenhuma permissão a mais do Google e nenhum arquivo temporário no Drive.

### D17 · Sugestão de compra com explicação simples
**Contexto:** uma conta em passos técnicos é ignorada por quem só quer saber quanto pedir.
**Decisão:** a tela abre com a resposta, uma frase com o porquê e uma tabela de somar e subtrair. A conta detalhada fica recolhida.
**Consequência:** no código, os nomes são `justificativaCompra` e `calcularJustificativa_`.

### D30 · Sugestão dentro da Lista de compras
**Contexto:** a lista já separa os itens abaixo e perto do mínimo e mostra o sugerido de cada um.
**Decisão:** a sugestão abre pelo botão "Por quê?" de cada item da lista e não tem entrada no menu.
**Consequência:** uma lista só para manter.

### D32 · Sem cadastro de compradores
**Contexto:** o cadastro serviria só para escolher um nome, e o pedido já guarda quem o fez no app.
**Decisão:** o Controle de pedidos mostra "Feito por".
**Consequência:** a coluna `pedidos.comprador_id` continua na planilha, vazia: tirar uma coluna do meio desalinharia as planilhas que já existem.

### Regras menores
| Regra | Motivo |
|---|---|
| Prazo de entrega de 30 dias e 15 entre pedidos, no `config` | Ponto de partida. Depois de 3 linhas concluídas, vale o prazo real do item |
| Entrega maior que o aprovado é recusada | O excedente entra como Entrada avulsa |
| Datas não ficam no futuro nem fora de ordem | Evita tempos negativos |
| Os dias de histórico contam do primeiro movimento do item | Não subestima item novo |
| A cobertura desconta o mínimo | O mínimo é reserva: comprar o sugerido cobre o período inteiro |

## Início e relatórios

### D12 · Dois relatórios principais
**Contexto:** as perguntas são sobre as ferramentas (o que se gasta) e sobre as máquinas (onde se gasta).
**Decisão:** um relatório para cada, com período e filtros. Não há "total em estoque por mês", porque somar itens diferentes não diz nada.
**Consequência:** estornos e carga inicial ficam fora das contas. Dados simulados só entram com `incluir_simulado`.

### D15 · Início como painel
**Contexto:** quem abre o app quer saber como está o mês e achar um item.
**Decisão:** o Início mostra números, gráficos e a busca. O gráfico do mês é acumulado: a linha só sobe e recomeça no dia 1º.
**Consequência:** os números vêm junto com os dados de abertura, sem outra chamada.

### D19 · Valor das baixas no Estoque
**Contexto:** o valor parado diz mais ao lado do valor perdido.
**Decisão:** o Estoque mostra o R$ das baixas de 90 dias, somando os mesmos itens do filtro.
**Consequência:** o quadro muda junto com os filtros.

### D23 · Comparação, cobertura e estoque parado
**Contexto:** o total sozinho não diz se o mês está melhor nem o que vai faltar.
**Decisão:** as baixas do mês são comparadas com o mesmo dia do mês passado. O app calcula quantos dias o estoque dura e marca o que está parado há 90 dias. Ferramentas mostra os ajustes de contagem por mês.
**Consequência:** a cobertura usa a conta da sugestão de compra e funciona com as compras desligadas. O prazo de 90 dias é fixo em `src/Calculos.js`.

### D25 · Do gráfico ao registro, e PDF que se explica
**Contexto:** um número só convence quando dá para ver o que está por trás dele, e o PDF é lido por quem não usa o app.
**Decisão:** clicar em qualquer barra, ponto ou linha abre os registros que formam aquele número, e cada um abre a sua ficha. O PDF traz período, filtros, quem gerou e "Como ler este relatório".
**Consequência:** a lista usa as mesmas regras do relatório, e a soma bate com o número clicado. São até 500 registros por vez.

### D27 · Gráficos de período longo
**Contexto:** com 12 ou 24 meses, os números se sobrepõem e um mês incompleto parece uma queda.
**Decisão:** rótulos curtos calculados pela largura, só os números que cabem, "*" no mês incompleto e linhas retas.
**Consequência:** a tabela traz todos os números. Com mais de 12 linhas, fica recolhida na tela e aberta no PDF.

### D28 · Comparar anos
**Contexto:** comparar janeiro com janeiro num gráfico de meses em sequência exige contar de cabeça.
**Decisão:** um relatório põe dois anos no mesmo eixo, em unidades ou R$, com a diferença de cada mês.
**Consequência:** cada mês bate com o relatório de Ferramentas. Se os registros começam no meio de um dos anos, a tela avisa.

### D31 · Tendência por motivo e média mensal
**Contexto:** a quebra pode subir enquanto o total cai.
**Decisão:** Ferramentas tem um gráfico de linhas por motivo e a coluna Média/mês em cada item.
**Consequência:** o mês incompleto conta pela fração dos dias: 10 baixas em 15 dias dão 20 por mês.

### D36 · Uma tabela por motivo, igual em todo lugar
**Contexto:** mostrar só a quebra, ou uma linha por combinação de motivo e máquina, torna a leitura confusa.
**Decisão:** uma linha por máquina (ou item) e uma coluna por motivo, com total e R$.
**Consequência:** o motivo Consumo só aparece quando houve consumo no período.

### D38 · Média de baixas, e não tempo de uso
**Contexto:** contar os dias desde o último envio engana: um envio novo zera a conta das peças antigas do mesmo local.
**Decisão:** o app não mostra tempo de uso, e a média é sempre chamada de média de baixas.
**Consequência:** saber quanto cada ferramenta dura exigiria identificar cada unidade, o que está fora do escopo.

### D43 · Números do ano, perdas e pedidos em aberto
**Contexto:** desgaste é o uso esperado, e quebra e extravio são o que dá para evitar.
**Decisão:** perdas = quebra + extravio. O ano conta de 1º de janeiro até hoje, e a tendência usa os últimos 12 meses, para não começar o ano com um ponto só. Não há "custo por baixa", porque o preço varia demais entre os itens.
**Consequência:** esses números vêm numa chamada separada (`painelDoAno`), para não atrasar a abertura.

### D47 · Início e relatórios em faixa e cartões
**Contexto:** cada tela precisa mostrar primeiro os números que levam a uma ação.
**Decisão:** uma faixa de números no topo e cartões com gráficos embaixo. Nos quadros, o R$ aparece sem centavos, e o valor exato ao passar o mouse.
**Consequência:** cada quadro abre a tela ou o relatório já no período do número clicado.

## Telas

### D22 · Uso pelo teclado e em duas colunas
**Contexto:** quem lança vários registros no computador perde tempo com o mouse.
**Decisão:** o item fica à esquerda e o formulário à direita. Setas e Enter escolhem o item, passam de campo e gravam.
**Consequência:** no celular, o cursor não vai sozinho para a busca, para o teclado do aparelho não abrir sem pedir.

### D29 · Números grandes
**Contexto:** valores de milhões e listas de locais alargavam os quadros e as tabelas.
**Decisão:** a letra diminui quando o quadro é estreito, todo inteiro tem separador de milhar e a tabela do Estoque resume os locais ("T-101 +5").
**Consequência:** a lista inteira de locais fica no item e aparece ao passar o mouse.

### D33 · Encaixe dos quadros e cartões
**Contexto:** cartões de tamanhos muito diferentes lado a lado deixam buracos.
**Decisão:** nenhum quadro ou cartão fica sozinho numa fileira sem ocupar a largura toda.
**Consequência:** a posição de um cartão depende do tamanho da tabela dele.

### D39 · Voltar em todas as telas
**Contexto:** um Voltar que leva sempre ao mesmo lugar faz a pessoa perder o caminho.
**Decisão:** "← Voltar" leva à tela de onde a pessoa veio, com os mesmos filtros.
**Consequência:** abrir o Início recomeça a fila. O botão de voltar do próprio celular sai do app.

### D42 · Voltar fecha primeiro o que está aberto
**Contexto:** com um formulário aberto, voltar direto para a tela anterior pula um passo.
**Decisão:** o que abre dentro da tela (item escolhido, formulário, caixa de estorno) conta como um passo.
**Consequência:** o que foi digitado e não foi salvo se perde, como em Cancelar. O que já foi salvo nunca é desfeito.

### D46 · Menu no topo
**Contexto:** um menu lateral tirava 250 px de largura de todas as telas.
**Decisão:** barra azul no topo, com listas que abrem ao clicar. Até 900 px, o menu abre pelo ☰. Cada motivo de baixa tem uma cor fixa, conferida para daltonismo.
**Consequência:** a barra fica sempre à vista, e o título da tela rola com a página.

### D50 · Histórico como aba e Sair na barra
**Contexto:** o Histórico mostra todas as ações, e não só os registros de estoque.
**Decisão:** ele é uma aba própria. O nome da pessoa e o botão Sair ficam no canto da barra, e Sair pede um segundo clique, porque voltar exige outro código.
**Consequência:** em janelas estreitas (até 1100 px), com as compras ligadas, o nome da pessoa não aparece.

## Acesso e auditoria

### Código por e-mail
**Contexto:** as pessoas usam contas de e-mail diferentes, e a planilha não pode ser compartilhada com todas.
**Decisão:** o app manda um código de 8 dígitos, que vale 10 minutos, a quem está cadastrado. A sessão dura 30 dias em cada aparelho.
**Consequência:** não há senha para guardar nem conta para criar. A resposta da tela é a mesma para um e-mail cadastrado ou não.

### D48 · Um administrador, e e-mails com asteriscos
**Contexto:** conceder acesso é responsabilidade de uma pessoa, e o e-mail de cada um é um dado pessoal.
**Decisão:** só o administrador concede, edita, retira e devolve acesso, e passa a função pela própria tela. Quem monta a planilha nasce administrador. O servidor mascara os e-mails antes de responder: esconder só na tela ainda mandaria o endereço ao navegador.
**Consequência:** para corrigir um e-mail é preciso digitá-lo inteiro. Se o administrador sair sem passar a função, o dono da planilha muda a coluna `admin` à mão.

### D40 · Quem mudou cada cadastro
**Contexto:** os movimentos guardam quem os fez, mas uma mudança de cadastro não deixava rastro.
**Decisão:** a aba `historico_cadastros`, gravada só pelo sistema, guarda quem, quando e o antes e o depois de cada campo.
**Consequência:** restaurar um backup que não tem essa aba mantém o histórico atual.

### D49 · Histórico de todas as ações, por dia
**Contexto:** uma tabela única com centenas de linhas é difícil de ler.
**Decisão:** a tela junta registros, cadastros, pedidos e acessos por dia. Só o dia mais recente vem aberto, e entradas e saídas do app ficam só em Acessos.
**Consequência:** cada ação num pedido e cada entrada no app grava uma linha. Um dia que não veio inteiro é buscado ao abrir.

## Desempenho e segurança dos dados

### D13 · Poucas idas ao servidor
**Contexto:** cada chamada custa de 1 a 3 segundos, mesmo sem fazer nada.
**Decisão:** uma chamada ao abrir traz os cadastros e os saldos. Trocar de tela e escolher um item usam o que já foi carregado, e a sessão conferida fica 5 minutos em cache.
**Consequência:** a tela pode mostrar um saldo de instantes atrás, mas quem confere o saldo ao gravar é o servidor.

### D26 · Aba de saldos e leitura só do período
**Contexto:** ler o histórico inteiro a cada chamada fica mais lento a cada mês. Com 2 anos de dados (18.504 movimentos), só essa leitura levava 1,7 s.
**Decisão:** a aba `saldos` guarda o saldo pronto de cada item, e `movimentos` é lida de baixo para cima, só até a data necessária.
**Consequência:** `movimentos` continua sendo a fonte. A cópia se refaz sozinha no backup diário, na restauração e quando há linhas novas que ela não conhece. Depois de editar uma linha do meio à mão, execute `recalcularSaldos`.

### D44 · Cada coisa lida uma vez, e tela que abre na hora
**Contexto:** uma mesma chamada relia o que já tinha lido, e trocar de tela esperava a planilha.
**Decisão:** o servidor lê cada aba uma vez por chamada, menos dentro do bloqueio de gravação, em que tudo é relido. Na tela, dados de 1 a 10 minutos aparecem na hora e se atualizam por trás.
**Consequência:** por 1 ou 2 segundos, um número pode estar atrasado. A atualização nunca redesenha a tela com alguém digitando.

### D24 · Fotografia mensal
**Contexto:** o backup diário guarda só 30 cópias, então não serve de histórico.
**Decisão:** todo dia 1º, o app grava uma linha por item na aba `fechamentos` e guarda uma cópia permanente da planilha no Drive.
**Consequência:** fechar de novo um mês não muda nada. O dono liga a tarefa uma vez, com `instalarFechamentoMensal`.

### D37 · Base de exemplo de dois anos
**Contexto:** comparar anos e ver tendências só faz sentido com histórico, e dados reais não podem ir para o repositório.
**Decisão:** o app gera dados fictícios de janeiro de 2025 até ontem, com diferenças de propósito entre os anos e uma máquina que quebra mais.
**Consequência:** "Refazer base de exemplo" apaga também os registros feitos à mão. Só funciona numa planilha com dados simulados e faz um backup antes.

### Regras menores
| Regra | Motivo |
|---|---|
| `fazerBackup` não copia de novo em menos de 6 horas | Ela pode ser chamada por quem tem o link, e 30 chamadas seguidas apagariam os backups antigos |
| Restaurar guarda antes uma cópia do estado atual | Nada se perde se o backup escolhido for o errado |
| Foto reduzida no aparelho e visível a quem tem o link dela | Quem usa o app não tem acesso ao Drive do dono, e foto de ferramenta não é dado sensível |
| O script fica ligado à planilha | Nenhum ID de planilha no código |
| Colunas novas entram sempre no fim da aba | As planilhas que já existem continuam alinhadas, sem migração |

## Riscos conhecidos
- Não há limite de pedidos de código: quem tem o link e sabe um e-mail cadastrado pode gerar muitos e-mails e esgotar a cota diária da conta.
- Quem tem acesso ao e-mail de um usuário entra no app.
- O dono da planilha pode editá-la diretamente, sem deixar registro no app.
- Os números dependem de toda baixa ser registrada.

## Antes de usar numa empresa
- Confirme se a empresa autoriza guardar esses dados no Google.
- Publique numa conta do setor, e não na de uma pessoa: quem é dono da conta é dono dos dados.
- Defina o mínimo de cada item, o prazo de entrega e o intervalo entre pedidos.
