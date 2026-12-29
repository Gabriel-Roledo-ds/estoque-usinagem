/**
 * Backup.js
 * Cópia diária da planilha numa pasta do Drive, mantendo as últimas 30 (seção 10).
 *
 * Uma vez, no editor: execute instalarBackupDiario. Ele cria o gatilho que roda fazerBackup todo dia de madrugada.
 * Para restaurar: execute restaurarUltimoBackup no editor (ver docs/manual.md).
 */

var NOME_PASTA_BACKUP = 'Estoque Usinagem - backups';
var MANTER_BACKUPS = 30;

var INTERVALO_MINIMO_BACKUP_MS = 6 * 60 * 60 * 1000;

/**
 * Exceção à regra da sessão: roda pelo gatilho e não devolve dados.
 * Como qualquer pessoa com o link poderia chamá-la, ela não copia de novo se já houver
 * um backup das últimas 6 horas (senão alguém poderia empurrar os backups antigos para fora das 30 cópias).
 */
function fazerBackup() {
  var maisRecente = listarBackups_(pastaDeBackup_())[0];
  if (maisRecente && Date.now() - maisRecente.getDateCreated().getTime() < INTERVALO_MINIMO_BACKUP_MS) return;
  copiarParaBackup_();
  // Conferência diária da aba saldos (D26): refaz a partir de movimentos e anota o que estava diferente.
  var r = comBloqueio_(function () { return recalcularSaldos_(); });
  if (r.diferentes.length) Logger.log('Saldos conferidos: ' + r.diferentes.length + ' itens estavam diferentes (' + r.diferentes.join(', ') + ').');
}

/** Faz a cópia e apaga as que passarem de 30. */
function copiarParaBackup_() {
  var ss = planilha_();
  var pasta = pastaDeBackup_();
  var nome = 'Backup ' + ss.getName() + ' ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm');
  DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta);
  apagarBackupsAntigos_(pasta);
}

/** Só o dono, pelo editor. Cria (ou recria) o gatilho diário. */
function instalarBackupDiario() {
  conferirDonoDoScript_();
  ScriptApp.getProjectTriggers().forEach(function (g) {
    if (g.getHandlerFunction() === 'fazerBackup') ScriptApp.deleteTrigger(g);
  });
  ScriptApp.newTrigger('fazerBackup').timeBased().everyDays(1).atHour(3).create();
  copiarParaBackup_();
  Logger.log('Backup diário instalado (por volta das 3h). Primeira cópia feita agora.');
}

/**
 * Só o dono, pelo editor. Copia os dados do backup mais recente para a planilha do app.
 * Antes, faz um backup do estado atual (para poder voltar atrás).
 */
function restaurarUltimoBackup() {
  conferirDonoDoScript_();
  var pasta = pastaDeBackup_();
  var maisRecente = listarBackups_(pasta)[0];
  if (!maisRecente) throw new Error('Nenhum backup encontrado na pasta "' + NOME_PASTA_BACKUP + '".');
  restaurarDoArquivo_(maisRecente.getId());
  Logger.log('Restaurado a partir de: ' + maisRecente.getName());
}

/** Restaura um backup escolhido pelo ID do arquivo (copiado do endereço do arquivo no Drive). */
function restaurarDoArquivo_(idArquivo) {
  var origem = SpreadsheetApp.openById(idArquivo);
  comBloqueio_(function () {
    copiarParaBackup_(); // segurança: guarda o estado atual antes de sobrescrever
    var destino = planilha_();
    Object.keys(ESQUEMA).forEach(function (nome) {
      var abaOrigem = origem.getSheetByName(nome);
      // Backup antigo pode não ter "fechamentos" (D24) nem "historico_cadastros" (D40): mantém a aba atual, que só cresce.
      if (!abaOrigem && (nome === 'fechamentos' || nome === 'historico_cadastros')) return;
      if (nome === 'saldos') return; // é refeita no fim, a partir dos movimentos restaurados (D26)
      if (!abaOrigem) throw new Error('O backup não tem a aba ' + nome + '.');
      var colunas = ESQUEMA[nome].length;
      var linhas = Math.max(abaOrigem.getLastRow(), 1);
      var valores = abaOrigem.getRange(1, 1, linhas, colunas).getValues();
      var abaDestino = destino.getSheetByName(nome) || criarAba_(destino, nome, ESQUEMA[nome]);
      var linhasDestino = Math.max(abaDestino.getLastRow(), linhas);
      // Limpa o destino e grava os valores do backup (texto com apóstrofo, como em Dados.js).
      var vazio = [];
      for (var i = 0; i < linhasDestino; i++) vazio.push(new Array(colunas).fill(''));
      abaDestino.getRange(1, 1, linhasDestino, colunas).setValues(vazio);
      abaDestino.getRange(1, 1, linhas, colunas).setValues(valores.map(function (l) { return l.map(valorParaPlanilha_); }));
      completarCabecalho_(nome); // backup de antes de uma coluna nova (D35)
    });
    limparCache_();
    recalcularSaldos_();
  });
  limparCache_();
}

function pastaDeBackup_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ID_PASTA_BACKUP');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(NOME_PASTA_BACKUP);
  props.setProperty('ID_PASTA_BACKUP', pasta.getId());
  return pasta;
}

/** Backups da pasta, do mais novo para o mais antigo. */
function listarBackups_(pasta) {
  var lista = [];
  var arquivos = pasta.getFiles();
  while (arquivos.hasNext()) lista.push(arquivos.next());
  lista.sort(function (a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  return lista;
}

function apagarBackupsAntigos_(pasta) {
  listarBackups_(pasta).slice(MANTER_BACKUPS).forEach(function (arquivo) { arquivo.setTrashed(true); });
}
