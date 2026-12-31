/**
 * Fechamento.js
 * Fotografia mensal: todo dia 1º, fecha o mês anterior.
 * - grava uma linha por item ativo na aba "fechamentos" (saldos do fim do mês, valor, baixas por motivo, ajustes);
 * - guarda uma cópia da planilha na pasta "Estoque Usinagem - fechamentos", que nunca é apagada.
 *
 * Uma vez, no editor: execute instalarFechamentoMensal (cria o gatilho do dia 1º, por volta das 4h).
 * Para fechar o mês anterior na hora (teste): execute fazerFechamentoMensal no editor.
 */

var NOME_PASTA_FECHAMENTOS = 'Estoque Usinagem - fechamentos';

/**
 * Exceção à regra da sessão: roda pelo gatilho e não devolve dados.
 * Qualquer pessoa com o link poderia chamá-la, mas ela só fecha o mês anterior, e não faz nada
 * se esse mês já estiver na aba. Então não dá para duplicar nem mudar um fechamento.
 */
function fazerFechamentoMensal() {
  var mes = ultimosMeses_(new Date(), 2)[0]; // o mês anterior, "aaaa-mm"
  if (fecharMes_(mes)) Logger.log('Mês ' + mes + ' fechado.');
  else Logger.log('O mês ' + mes + ' já estava fechado. Nada mudou.');
}

/** Só o dono, pelo editor. Cria (ou recria) o gatilho do dia 1º de cada mês. */
function instalarFechamentoMensal() {
  conferirDonoDoScript_();
  ScriptApp.getProjectTriggers().forEach(function (g) {
    if (g.getHandlerFunction() === 'fazerFechamentoMensal') ScriptApp.deleteTrigger(g);
  });
  ScriptApp.newTrigger('fazerFechamentoMensal').timeBased().onMonthDay(1).atHour(4).create();
  Logger.log('Fechamento mensal instalado (dia 1º, por volta das 4h).');
}

/** Grava o fechamento de "aaaa-mm" e copia a planilha. Devolve false se o mês já estava fechado. */
function fecharMes_(mes) {
  var gravou = comBloqueio_(function () {
    garantirAbaFechamentos_();
    var jaFechado = lerTabela_('fechamentos').some(function (l) { return texto_(l.mes) === mes; });
    if (jaFechado) return false;
    var itens = lerTabela_('itens').filter(function (i) { return i.ativo === SIM; });
    var linhas = calcularFechamento_(lerTabela_('movimentos'), itens, lerConfig_(), mes);
    var agora = new Date();
    linhas.forEach(function (l) { l.gerado_em = agora; });
    inserirLinhas_('fechamentos', linhas);
    return true;
  });
  if (gravou) copiarParaFechamentos_(mes); // a cópia já leva as linhas do fechamento
  return gravou;
}

/** Uma planilha antiga pode não ter a aba: cria com o cabeçalho. */
function garantirAbaFechamentos_() {
  var ss = planilha_();
  if (!ss.getSheetByName('fechamentos')) criarAba_(ss, 'fechamentos', ESQUEMA.fechamentos);
  else completarCabecalho_('fechamentos'); // uma planilha antiga pode não ter as colunas mais novas
}

function copiarParaFechamentos_(mes) {
  var ss = planilha_();
  DriveApp.getFileById(ss.getId()).makeCopy('Fechamento ' + mes + ' ' + ss.getName(), pastaDeFechamentos_());
}

function pastaDeFechamentos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ID_PASTA_FECHAMENTOS');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(NOME_PASTA_FECHAMENTOS);
  props.setProperty('ID_PASTA_FECHAMENTOS', pasta.getId());
  return pasta;
}
