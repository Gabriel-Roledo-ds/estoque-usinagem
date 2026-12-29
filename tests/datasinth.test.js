// A base sintética em datasinth/csv/ tem as colunas da especificação e é gerada pelo mesmo código do app.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var carregar = require('./carregar');

var PASTA = path.join(__dirname, '..', 'datasinth', 'csv');

test('cada CSV tem o cabeçalho igual ao ESQUEMA da aba', function () {
  var app = carregar.carregarApp();
  ['config', 'categorias', 'maquinas', 'itens', 'pedidos', 'pedido_itens', 'entregas', 'movimentos'].forEach(function (aba) {
    var primeira = fs.readFileSync(path.join(PASTA, aba + '.csv'), 'utf8').split('\n')[0];
    assert.strictEqual(primeira, app.ESQUEMA[aba].join(','), aba);
  });
});

test('movimentos cobrem 2025 e 2026 e só têm origens de teste', function () {
  var linhas = fs.readFileSync(path.join(PASTA, 'movimentos.csv'), 'utf8').trim().split('\n').slice(1);
  var origens = {};
  linhas.forEach(function (l) { origens[l.split(',').pop()] = true; });
  assert.deepStrictEqual(Object.keys(origens).sort(), ['CARGA_INICIAL', 'SIMULADO']);
  var datas = linhas.map(function (l) { return l.split(',')[1]; }).sort();
  assert.strictEqual(datas[0].slice(0, 10), '2025-01-01');
  assert.strictEqual(datas[datas.length - 1].slice(0, 7), '2026-12');
});
