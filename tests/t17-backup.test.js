// Backup diário e restauração.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

test('mantém só as últimas 30 cópias', function () {
  var app = carregar.appMontado();
  for (var i = 0; i < 33; i++) app.copiarParaBackup_();
  var ativos = app._google._drive._arquivos.filter(function (a) { return a.pasta && !a.lixeira; });
  assert.strictEqual(ativos.length, 30);
});

test('instalarBackupDiario cria um gatilho só (mesmo rodando duas vezes) e só para o dono', function () {
  var app = carregar.appMontado();
  app.instalarBackupDiario();
  app.instalarBackupDiario();
  assert.strictEqual(app._google._gatilhos.length, 1);
  assert.strictEqual(app._google._gatilhos[0].funcao, 'fazerBackup');
  app._google._definirUsuarioAtivo('');
  assert.throws(function () { app.instalarBackupDiario(); }, /dono/);
});

test('restaurar o último backup devolve os dados daquele momento', function () {
  var s = cenario();
  s.registrar({ tipo: 'ENTRADA', quantidade: 7 });
  s.app.copiarParaBackup_();
  s.registrar({ tipo: 'ENTRADA', quantidade: 100 });
  assert.strictEqual(s.app.detalheItem(s.token, 1).saldo.estoque, 107);
  s.app.restaurarUltimoBackup();
  assert.strictEqual(s.app.detalheItem(s.token, 1).saldo.estoque, 7);
  assert.strictEqual(s.app.lerTabela_('itens')[0].codigo, '0001');
});

test('fazerBackup chamado várias vezes seguidas faz uma cópia só (6 horas entre cópias)', function () {
  carregar.definirAgora('2026-12-16T06:00:00Z');
  var app = carregar.appMontado();
  app.fazerBackup();
  app.fazerBackup();
  app.fazerBackup();
  var copias = function () { return app._google._drive._arquivos.filter(function (a) { return a.pasta && !a.lixeira; }).length; };
  assert.strictEqual(copias(), 1);
  carregar.definirAgora('2026-12-17T06:00:00Z');
  app.fazerBackup();
  assert.strictEqual(copias(), 2);
  carregar.definirAgora(null);
});
