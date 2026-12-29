# Como reproduzir

Este guia monta uma cópia completa do app na sua conta Google, do zero até o primeiro registro. Não precisa de servidor nem de programa pago: o app roda no Google Apps Script e guarda tudo numa planilha sua.

Quem monta a cópia é o **administrador** dela: só essa pessoa concede e retira o acesso das outras, e pode passar a função adiante pela própria tela.

## O que é preciso
- Uma conta Google. A gratuita serve. Numa conta de empresa (Workspace), a política da empresa pode impedir a publicação para "Qualquer pessoa" (passo 3).
- Um computador com navegador.
- Só para o caminho com `clasp`: Node.js 20 ou mais novo.

## 1. Colocar o código no Google
Baixe o repositório (**Code > Download ZIP**, e descompacte, ou `git clone`). Depois escolha um caminho.

### Caminho A: com o `clasp` (mais rápido)
O `clasp` é o programa do Google que envia o código pelo terminal.

1. Em [script.google.com/home/usersettings](https://script.google.com/home/usersettings), ligue **API do Google Apps Script**.
2. Na pasta do repositório, entre com a sua conta:
   ```
   npx @google/clasp login
   ```
3. Crie a planilha e o projeto ligado a ela:
   ```
   npx @google/clasp create --type sheets --title "Estoque Usinagem" --rootDir src
   ```
4. **Não pule este passo.** O comando anterior troca o arquivo `src/appsscript.json` por um vazio. Traga o original de volta com `git restore src/appsscript.json` ou, se baixou o ZIP, copiando o arquivo de novo. Se apareceu um arquivo `src/Código.js`, apague.
5. Envie o código:
   ```
   npx @google/clasp push -f
   ```
6. No Google Drive, abra a planilha "Estoque Usinagem" e vá em **Extensões > Apps Script**.

O arquivo `.clasp.json`, criado no passo 3, guarda o ID do seu projeto. O Git já o ignora: não o publique.

### Caminho B: copiar e colar (só o navegador)
1. Em [sheets.google.com](https://sheets.google.com), crie uma planilha em branco e dê um nome a ela.
2. Na planilha, vá em **Extensões > Apps Script**.
3. Em **Configurações do projeto** (engrenagem), marque **Mostrar arquivo de manifesto "appsscript.json" no editor**.
4. De volta ao **Editor**, abra `appsscript.json` e troque todo o conteúdo pelo de `src/appsscript.json`.
5. Para cada arquivo abaixo, clique em **+ > Script**, dê o mesmo nome (sem `.js`) e cole o conteúdo do arquivo de `src/`:
   Auth, Backup, Cadastros, Calculos, Dados, Fechamento, Fotos, Historico, Main, Movimentos, Pedidos, Relatorios, Saldos, Setup, Simulacao.
6. Para cada arquivo abaixo, clique em **+ > HTML**, dê o mesmo nome (sem `.html`) e cole o conteúdo:
   App, Estilo, Graficos, Index, SeletorItem, TelaCadastros, TelaEstoque, TelaHistorico, TelaInicio, TelaLogin, TelaPedidos, TelaRegistrar, TelaRelatorios.
7. Apague o arquivo `Código.gs`, que vem por padrão, e salve.

## 2. Montar a planilha
1. No editor do Apps Script, escolha a função `montarPlanilha` na lista do alto e clique em **Executar**.
2. Autorize com a sua conta. Se aparecer "O Google não verificou este app", clique em **Avançado > Acessar**: o app é seu, e o código é o que você acabou de colar.
3. Confira na planilha: apareceram 12 abas, e a aba `usuarios` tem o seu e-mail, com `admin` = sim.

As permissões pedidas são estas: a planilha (dados), o Drive (fotos, backups e cópias mensais), o envio de e-mail (código de acesso e avisos) e os gatilhos (tarefas automáticas).

## 3. Publicar
1. No editor: **Implantar > Nova implantação > engrenagem > App da Web**.
2. **Executar como:** Eu. **Quem pode acessar:** Qualquer pessoa. Clique em **Implantar**.
3. Copie o **URL do app da Web** (termina em `/exec`). É o endereço do app: guarde nos favoritos.

"Qualquer pessoa" quer dizer que qualquer um abre a tela de entrada. Só passa dela quem está na aba `usuarios` e recebe o código por e-mail. A planilha não é compartilhada com ninguém.

## 4. Entrar e dar acesso
1. Abra o link, digite o seu e-mail e clique em **Receber código**. O código de 8 dígitos chega por e-mail (veja o spam) e vale 10 minutos. O acesso dura 30 dias em cada aparelho.
2. Em **Cadastros > Usuários**, clique em **Editar** e troque o seu nome: ele começa igual à primeira parte do e-mail.
3. Para cada pessoa, clique em **+ Conceder acesso**. Ela recebe um e-mail com o link.
4. Para deixar outra pessoa administrando, clique em **Tornar administrador** na linha dela. Há um administrador por vez.

## 5. Escolher por onde começar
**Para experimentar, com dados fictícios:** em **Cadastros > Itens**, clique em **Gerar base de exemplo** (dois cliques). São cerca de 2.700 registros, de janeiro de 2025 até ontem, e pode levar alguns minutos. Tudo fica marcado como simulado.

**Para usar de verdade:** use uma planilha nova, sem a base de exemplo.
1. Em **Cadastros > Máquinas e uso comum**, cadastre as máquinas.
2. Em **Cadastros > Itens**, cadastre os itens, com categoria, estoque mínimo e valor.
3. Conte o que existe no almoxarifado e registre em **Registros > Ajuste**, com a observação "contagem inicial".
4. O que já está nas máquinas entra em **Registros > Em uso**, com origem **Entrada direta**.

## 6. Ligar as tarefas automáticas
No editor do Apps Script, execute uma vez cada função:

| Função | O que passa a acontecer |
|---|---|
| `instalarBackupDiario` | Cópia da planilha toda madrugada, na pasta "Estoque Usinagem - backups" do Drive (ficam as 30 últimas). A primeira é feita na hora |
| `instalarFechamentoMensal` | Todo dia 1º, o retrato do mês anterior na aba `fechamentos` e uma cópia permanente no Drive |

## 7. Conferir
- [ ] Um e-mail que não está cadastrado vê a mesma mensagem e não recebe código.
- [ ] Uma Entrada, um Em uso e uma Baixa de teste mudam o saldo em **Estoque** e aparecem no **Histórico**. Depois, estorne os três.
- [ ] Em **Acionadores**, no editor, aparecem as duas tarefas automáticas.

O roteiro completo está em [`testes-no-google.md`](testes-no-google.md), e o uso do dia a dia em [`manual.md`](manual.md).

## Atualizar o código depois
1. Envie os arquivos novos (`npx @google/clasp push -f`, ou cole de novo os que mudaram).
2. No editor: **Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar**. O link continua o mesmo.

Sem o passo 2, o link continua mostrando a versão anterior. Para testar antes de publicar, use **Implantar > Testar implantações**: o link termina em `/dev` e só abre para você.

## O que dá para adaptar
| O quê | Onde |
|---|---|
| Estoque mínimo padrão, margem de alerta e compras (pedidos) ligadas ou desligadas | No app, em **Cadastros > Configurações** |
| Categorias, máquinas, itens e quem administra | No app, em **Cadastros** |
| Prazo de entrega, intervalo entre pedidos e dias analisados no consumo | Aba `config` da planilha: `prazo_entrega_dias`, `intervalo_pedidos_dias` e `janela_consumo_dias` |
| Setores das máquinas | `SETORES`, em `src/Dados.js` |
| Categorias criadas na montagem | `CATEGORIAS_INICIAIS`, em `src/Dados.js` (antes do passo 2) |
| Cores | Lista no começo de `src/Estilo.html` |
| Nome do app | Busque "Estoque Usinagem" em `src/` e troque em todos os lugares, antes do passo 2: ele também dá nome às pastas do Drive |

Mudou o código? Rode `npm test` antes de enviar (precisa só do Node.js). Os testes dizem se alguma regra quebrou.

## Se der erro
| O que aparece | O que fazer |
|---|---|
| "A aba ... não existe" | Execute `montarPlanilha` com a planilha vazia |
| "A planilha já tem dados" | `montarPlanilha` só roda uma vez. Para recomeçar, use uma planilha nova |
| "Só o dono do script pode executar esta função" | Execute pelo editor, com a conta que criou o projeto |
| O link pede login do Google ou diz que você não tem permissão | Na implantação, **Quem pode acessar** precisa ser "Qualquer pessoa". Confira também se o conteúdo de `appsscript.json` é o do repositório |
| O código não chega | Veja o spam e a aba `usuarios` (e-mail certo, `ativo` = sim). A conta gratuita envia cerca de 100 e-mails por dia |
| O administrador saiu sem passar a função | O dono da planilha escreve `sim` na coluna `admin` do novo administrador, na aba `usuarios`, e apaga o `sim` do antigo |
| Saldo estranho depois de editar a aba `movimentos` à mão | Execute `recalcularSaldos` no editor |
| Perdeu dados | Execute `restaurarUltimoBackup` no editor. Antes, ele guarda uma cópia do estado atual |
| Qualquer outro erro | **Execuções**, no editor, mostra cada chamada com o arquivo e a linha do erro |
