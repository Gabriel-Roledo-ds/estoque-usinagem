// A estrutura carrega (todos os arquivos de src/ juntos, como no Apps Script).
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var carregar = require('./carregar');

test('o manifesto do Apps Script usa o fuso de São Paulo e o motor V8', function () {
  var manifesto = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'appsscript.json'), 'utf8'));
  assert.strictEqual(manifesto.timeZone, 'America/Sao_Paulo');
  assert.strictEqual(manifesto.runtimeVersion, 'V8');
});

test('os arquivos de src/ carregam sem erro', function () {
  assert.ok(carregar.carregarApp());
});
