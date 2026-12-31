/**
 * Saldos.js
 * Leitura rápida: a aba "saldos" guarda o saldo pronto de cada item, para o app não precisar
 * ler o histórico inteiro de "movimentos" a cada chamada. A fonte dos dados continua sendo "movimentos": esta aba é só uma cópia do resultado.
 *
 * Uma linha por item: em estoque, quantidade em cada local, total de baixas, primeiro movimento
 * e último envio para cada local (texto JSON nas colunas locais e envios).
 *
 * Quando a cópia é refeita a partir de "movimentos" (recalcularSaldos_):
 * - na montagem da planilha e na base de exemplo;
 * - ao restaurar um backup e no backup diário (que também confere);
 * - sempre que o último movimento da aba não for o último que a cópia conhece (config "saldos_ate_id"):
 *   cobre CSV importado e linha colada à mão no fim.
 * Para refazer na hora: execute recalcularSaldos no editor (só o dono).
 */

var CHAVE_SALDOS_ATE = 'saldos_ate_id';
var DENTRO_DO_BLOQUEIO_ = false; // comBloqueio_ liga; evita pedir o bloqueio duas vezes

/** Só o dono, pelo editor. Refaz a aba saldos a partir de movimentos e conta o que estava diferente. */
function recalcularSaldos() {
  conferirDonoDoScript_();
  var r = comBloqueio_(function () { return recalcularSaldos_(); });
  Logger.log('Saldos refeitos: ' + r.itens + ' itens; ' + r.diferentes.length + ' estavam diferentes' +
    (r.diferentes.length ? ' (itens ' + r.diferentes.join(', ') + ')' : '') + '.');
  return r;
}

/**
 * Saldo de todos os itens, da aba saldos: {item_id: saldo} (o mesmo formato de saldosPorItem_).
 * Se a aba não existir ou estiver atrás de movimentos, refaz antes.
 */
function lerSaldos_() {
  if (CACHE_TABELAS_._saldos) return CACHE_TABELAS_._saldos;
  if (!saldosEmDia_()) {
    if (DENTRO_DO_BLOQUEIO_) recalcularSaldos_();
    else comBloqueio_(function () { if (!saldosEmDia_()) recalcularSaldos_(); });
  }
  var saldos = {};
  lerTabela_('saldos').forEach(function (l) {
    saldos[String(Number(l.item_id))] = saldoDaLinha_(l);
  });
  CACHE_TABELAS_._saldos = saldos;
  return saldos;
}

/** Saldo de um item (vazio se ele ainda não tem movimento). */
function saldoDoItem_(itemId) {
  return lerSaldos_()[String(Number(itemId))] || saldoVazio_();
}

/** A aba existe e conhece o último movimento? */
function saldosEmDia_() {
  if (!planilha_().getSheetByName('saldos')) return false;
  var conhecido = Number(lerConfig_()[CHAVE_SALDOS_ATE]) || 0;
  return conhecido === ultimoIdDeMovimento_();
}

/**
 * Refaz a aba saldos inteira a partir de movimentos. Chamar dentro do bloqueio.
 * Devolve {itens, diferentes: [ids dos itens que estavam diferentes]}.
 */
function recalcularSaldos_() {
  garantirAbaSaldos_();
  var anteriores = {};
  lerTabela_('saldos').forEach(function (l) { anteriores[String(Number(l.item_id))] = linhaDoSaldo_(l.item_id, saldoDaLinha_(l)); });
  var movimentos = lerTabela_('movimentos');
  var saldos = saldosPorItem_(movimentos);
  var agora = new Date();
  var linhas = [];
  var diferentes = [];
  Object.keys(saldos).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (k) {
    var linha = linhaDoSaldo_(Number(k), saldos[k]);
    if (!anteriores[k] || !mesmaLinha_(anteriores[k], linha)) diferentes.push(Number(k));
    delete anteriores[k];
    linha.atualizado_em = agora;
    linhas.push(linha);
  });
  Object.keys(anteriores).forEach(function (k) { diferentes.push(Number(k)); }); // item que sumiu
  regravarAba_('saldos', linhas);
  var ultimo = movimentos.length ? Number(movimentos[movimentos.length - 1].id) || 0 : 0;
  gravarConfig_(CHAVE_SALDOS_ATE, ultimo);
  delete CACHE_TABELAS_._saldos;
  return { itens: linhas.length, diferentes: diferentes };
}

/** Depois de gravar um movimento: grava o saldo novo do item e avisa que a cópia conhece este id. */
function gravarSaldoDoItem_(itemId, saldo, idMovimento) {
  garantirAbaSaldos_();
  var linha = linhaDoSaldo_(itemId, saldo);
  linha.atualizado_em = new Date();
  var existente = lerTabela_('saldos').filter(function (l) { return Number(l.item_id) === Number(itemId); })[0];
  var colunas = ESQUEMA.saldos;
  if (existente) {
    var valores = colunas.map(function (c) { return valorParaPlanilha_(linha[c]); });
    aba_('saldos').getRange(existente._linha, 1, 1, colunas.length).setValues([valores]);
    delete CACHE_TABELAS_.saldos;
  } else {
    inserirLinha_('saldos', linha);
  }
  gravarConfig_(CHAVE_SALDOS_ATE, idMovimento);
  if (CACHE_TABELAS_._saldos) CACHE_TABELAS_._saldos[String(Number(itemId))] = saldo;
}

/** Cria a aba saldos numa planilha que ainda não a tenha. */
function garantirAbaSaldos_() {
  var ss = planilha_();
  if (!ss.getSheetByName('saldos')) criarAba_(ss, 'saldos', ESQUEMA.saldos);
}

/** Saldo (objeto) -> linha da aba. As datas dos envios viram texto ISO, para caber numa célula. */
function linhaDoSaldo_(itemId, saldo) {
  var envios = {};
  Object.keys(saldo.envios || {}).forEach(function (k) {
    var e = saldo.envios[k];
    envios[k] = { data: new Date(e.data_hora).toISOString(), usuario_id: e.usuario_id };
  });
  return {
    item_id: Number(itemId),
    em_estoque: saldo.estoque,
    locais: JSON.stringify(saldo.locais),
    baixas: saldo.baixas,
    primeiro_movimento: saldo.primeiro === null || saldo.primeiro === undefined ? '' : new Date(saldo.primeiro),
    envios: JSON.stringify(envios)
  };
}

/** Linha da aba -> saldo (objeto), no formato de saldosPorItem_. */
function saldoDaLinha_(l) {
  var envios = {};
  var brutos = lerJson_(l.envios);
  Object.keys(brutos).forEach(function (k) {
    envios[k] = { data_hora: new Date(brutos[k].data), usuario_id: brutos[k].usuario_id };
  });
  var locais = lerJson_(l.locais);
  Object.keys(locais).forEach(function (k) { locais[k] = Number(locais[k]); });
  var primeiro = l.primeiro_movimento === '' || l.primeiro_movimento === null ? null : new Date(l.primeiro_movimento).getTime();
  return { estoque: Number(l.em_estoque) || 0, locais: locais, baixas: Number(l.baixas) || 0, primeiro: primeiro, envios: envios };
}

function lerJson_(texto) {
  if (texto === '' || texto === null || texto === undefined) return {};
  try {
    return JSON.parse(String(texto));
  } catch (e) {
    return {};
  }
}

/** Compara duas linhas pelo conteúdo (sem atualizado_em). */
function mesmaLinha_(a, b) {
  var chave = function (l) {
    return [l.item_id, l.em_estoque, l.locais, l.baixas, l.primeiro_movimento === '' ? '' : new Date(l.primeiro_movimento).getTime(), l.envios].join('|');
  };
  return chave(a) === chave(b);
}

/** Apaga as linhas de dados de uma aba e grava as novas (o cabeçalho fica). */
function regravarAba_(nome, registros) {
  var colunas = ESQUEMA[nome];
  var aba = aba_(nome);
  var antigas = aba.getLastRow() - 1;
  if (antigas > 0) {
    var vazio = [];
    for (var i = 0; i < antigas; i++) vazio.push(colunas.map(function () { return ''; }));
    aba.getRange(2, 1, antigas, colunas.length).setValues(vazio);
  }
  if (registros.length) {
    var valores = registros.map(function (r) { return colunas.map(function (c) { return valorParaPlanilha_(r[c] === undefined ? '' : r[c]); }); });
    aba.getRange(2, 1, valores.length, colunas.length).setValues(valores);
  }
  esquecerTabela_(nome);
}
