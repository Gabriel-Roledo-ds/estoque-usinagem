/**
 * Setup.js
 * Monta as abas da planilha e cadastra o primeiro usuário, que é quem executa a função.
 *
 * Como usar: no editor do Apps Script, escolha "montarPlanilha" e clique em Executar.
 * Só funciona com a planilha vazia e para o dono do script.
 */

function montarPlanilha() {
  var email = conferirDonoDoScript_();
  var ss = planilha_();
  if (!planilhaVazia_(ss)) {
    throw new Error('A planilha já tem dados. montarPlanilha só roda com a planilha vazia.');
  }

  var abasAntigas = ss.getSheets();
  Object.keys(ESQUEMA).forEach(function (nome) {
    criarAba_(ss, nome, ESQUEMA[nome]);
  });
  // Remove a aba vazia que vem em toda planilha nova ("Página1").
  abasAntigas.forEach(function (aba) { ss.deleteSheet(aba); });

  gravarLinhasIniciais_('config', CONFIG_PADRAO);
  gravarLinhasIniciais_('categorias', CATEGORIAS_INICIAIS.map(function (nome, i) {
    return [i + 1, nome, SIM, nome === CATEGORIA_CONSUMIVEL_INICIAL ? SIM : NAO];
  }));
  gravarLinhasIniciais_('usuarios', [[1, nomeDoEmail_(email), email.toLowerCase(), SIM, SIM]]); // quem monta a planilha é o administrador
  // Local de uso comum (ferramentas de acesso de todos), já pronto para usar.
  gravarLinhasIniciais_('maquinas', [[1, 'Uso comum', SETOR_USO_COMUM, SIM]]);

  if (ss.setSpreadsheetTimeZone) ss.setSpreadsheetTimeZone('America/Sao_Paulo');
  limparCache_();
  Logger.log('Planilha montada. Primeiro usuário: ' + email);
  return 'ok';
}

/**
 * Só o dono do script, executando pelo editor, passa por aqui.
 * Quem chega pelo link do app não é identificado pelo Google, então a função é recusada.
 */
function conferirDonoDoScript_() {
  var dono = (Session.getEffectiveUser().getEmail() || '').toLowerCase();
  var quemExecuta = (Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!dono || quemExecuta !== dono) {
    throw new Error('Só o dono do script pode executar esta função, pelo editor do Apps Script.');
  }
  return dono;
}

function planilhaVazia_(ss) {
  return ss.getSheets().every(function (aba) { return aba.getLastRow() === 0; });
}

function criarAba_(ss, nome, colunas) {
  var aba = ss.insertSheet(nome);
  aba.getRange(1, 1, 1, colunas.length).setValues([colunas]);
  aba.setFrozenRows(1);
  return aba;
}

function gravarLinhasIniciais_(nome, linhas) {
  if (!linhas.length) return;
  var aba = aba_(nome);
  var valores = linhas.map(function (linha) { return linha.map(valorParaPlanilha_); });
  aba.getRange(2, 1, valores.length, valores[0].length).setValues(valores);
}

function nomeDoEmail_(email) {
  return String(email).split('@')[0];
}
