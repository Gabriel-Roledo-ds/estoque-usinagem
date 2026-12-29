# Como funciona

Esta página explica as partes do app, o caminho de um registro e os limites que vale conhecer antes de adotar ou adaptar o projeto. Para montar uma cópia, siga [Como reproduzir](como-reproduzir.md).

## As partes
```
Navegador           telas em HTML, CSS e JavaScript        src/*.html
    |  google.script.run
Google Apps Script  regras, contas e controle de acesso    src/*.js
    |  lê e grava
Planilha do Google  uma aba por tabela                     docs/tabelas
    |
Google Drive        fotos, cópias diárias e mensais
```

O **Google Apps Script** é o serviço do Google que executa código ligado a uma planilha. Ele publica o app num link e responde às telas. Ninguém acessa a planilha diretamente: quem lê e grava é o código, com a conta de quem montou o app.

O projeto não usa bibliotecas. Até os gráficos são desenhados pelo próprio código.

## O caminho de um registro
O que acontece quando alguém salva a baixa de uma ferramenta:

1. A tela (`TelaRegistrar.html`) envia os dados para a função `registrarMovimento`, em `Movimentos.js`.
2. `Auth.js` confere se a pessoa tem uma sessão válida.
3. O código reserva a planilha por um instante, para duas pessoas não gravarem ao mesmo tempo.
4. `Movimentos.js` confere os campos, e `Calculos.js` confere se há saldo para aquela baixa.
5. `Dados.js` grava uma linha na aba `movimentos`, e `Saldos.js` atualiza o saldo do item na aba `saldos`.
6. A tela recebe a confirmação e mostra o saldo novo.

O estoque não é um número digitado em algum lugar: ele é o resultado da soma de todos os movimentos. Por isso sempre dá para explicar de onde veio um saldo.

## Os arquivos de `src/`
| Arquivo | O que faz |
| :-- | :-- |
| `Main.js` | Abre o app no navegador |
| `Auth.js` | Código por e-mail, sessão e administrador |
| `Setup.js` | Monta as abas da planilha, uma única vez |
| `Dados.js` | Lê e grava nas abas; lista as tabelas e as configurações iniciais |
| `Calculos.js` | Todas as contas, sem acesso à planilha |
| `Saldos.js` | Mantém a aba `saldos` |
| `Cadastros.js`, `Movimentos.js`, `Pedidos.js` | Regras de cada área |
| `Relatorios.js`, `Historico.js` | Preparam os relatórios e a lista do Histórico |
| `Fotos.js` | Guarda a foto dos itens no Drive |
| `Backup.js`, `Fechamento.js` | Cópia diária e retrato de cada mês |
| `Simulacao.js` | Cria a base de dados fictícia |
| `Index.html`, `Estilo.html`, `App.html` | Página, aparência e funções comuns das telas |
| `Graficos.html`, `SeletorItem.html` | Gráficos e campo de escolha de item |
| `Tela*.html` | Uma tela por arquivo |

Uma função com `_` no fim do nome só pode ser chamada por outra função do código. As demais podem ser chamadas pelo navegador e, por isso, conferem a sessão antes de responder. As poucas exceções estão em [Regras](regras.md#acesso).

## A aba `saldos`
Somar todos os movimentos a cada clique ficaria mais lento a cada mês. Por isso o app guarda o resultado pronto na aba `saldos`, uma linha por item, e a atualiza a cada registro.

Essa aba é só uma cópia: a fonte continua sendo `movimentos`. O app a refaz sozinho no backup diário, ao restaurar um backup e quando encontra linhas novas no fim de `movimentos`. Se você alterar à mão uma linha antiga de `movimentos`, execute a função `recalcularSaldos` no editor do Apps Script.

## Velocidade
Tempo medido no servidor do Google, com uma base fictícia de teste maior que a do app: dois anos, 60 itens e cerca de 18.500 movimentos. O trajeto até o navegador acrescenta mais ou menos 1 segundo.

| Ação | Tempo |
|---|---|
| Abrir o app | 1,3 a 2,0 s |
| Salvar um registro | 1,6 a 2,5 s |
| Relatório de Ferramentas, 3 meses | 1,1 a 1,6 s |
| Relatório de Ferramentas, 12 meses | 2,4 a 2,7 s |
| Comparar anos | 2,4 a 3,3 s |
| Histórico, 30 dias | 0,7 a 1,0 s |

Abrir o app e salvar não ficam mais lentos com o passar dos anos, porque o código lê só os movimentos recentes. O tempo de um relatório depende do período escolhido.

Para trocar de tela sem espera, o navegador guarda os dados por alguns minutos e busca os novos em segundo plano. Por 1 ou 2 segundos, um número pode estar desatualizado. Isso não permite gravar errado, porque o servidor confere o saldo de novo na hora de salvar.

## Limites
**Da conta Google**
- A conta gratuita envia cerca de 100 e-mails por dia. Cada código de acesso e cada aviso gasta um.
- Cada execução pode durar até 6 minutos. Só a criação da base fictícia chega a levar minutos.
- Numa conta de empresa (Google Workspace), quem administra a conta pode proibir a publicação do app para qualquer pessoa.

**De segurança**
- Tudo fica na conta Google de quem montou: o app, a planilha e as cópias. Se essa conta for encerrada, o app para. Numa empresa, prefira uma conta que não dependa de uma pessoa só.
- Não há limite de pedidos de código. Quem tem o link e sabe um e-mail autorizado pode gerar muitos e-mails e esgotar a cota do dia.
- Quem tem acesso ao e-mail de um usuário consegue entrar no app como ele.
- O dono da planilha pode alterá-la diretamente, sem que isso apareça no Histórico.
- A foto de um item pode ser vista por quem tiver o link dela.

**Do que o app não faz**
- Devolver uma ferramenta ao almoxarifado depois de usada, nem controlar afiação.
- Dizer quanto tempo durou cada ferramenta. Ele conta quantidades, e não identifica cada unidade.
- Comparar o consumo com peças ou horas produzidas.
- Conversar com outros sistemas da empresa.
- Registrar quem quebrou uma ferramenta. Isso é proposital: veja [Decisões](decisoes.md#a-baixa-fica-ligada-à-máquina-e-não-a-uma-pessoa).

## Testes
Com o Node.js 20 ou mais novo, `npm test` confere as regras, as contas e as telas sem usar o Google. O que cada teste cobre está em [`tests/README.md`](../tests/README.md).
