// O docs/tabelas/README.md acompanha o ESQUEMA: cada coluna está no diagrama e os exemplos estão em dia.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var carregar = require('./carregar');
var gerador = require('../docs/tabelas/gerar-exemplos');

var ARQUIVO = path.join(__dirname, '..', 'docs', 'tabelas', 'README.md');
var TEXTO = fs.readFileSync(ARQUIVO, 'utf8');
var ESQUEMA = carregar.carregarApp().ESQUEMA;

/** Lê as caixas do diagrama Mermaid: {tabela: [colunas]}. */
function caixasDoDiagrama_() {
  var bloco = TEXTO.split('```mermaid')[1].split('```')[0];
  var caixas = {};
  var re = /^\s*(\w+) \{\n([\s\S]*?)\n\s*\}/gm;
  var achou;
  while ((achou = re.exec(bloco))) {
    caixas[achou[1]] = achou[2].split('\n').map(function (linha) { return linha.trim().split(/\s+/)[1]; });
  }
  return caixas;
}

test('o diagrama tem cada tabela com as colunas do ESQUEMA, na mesma ordem', function () {
  var caixas = caixasDoDiagrama_();
  assert.deepStrictEqual(Object.keys(caixas).sort(), Object.keys(ESQUEMA).sort());
  Object.keys(ESQUEMA).forEach(function (aba) {
    assert.strictEqual(caixas[aba].join(','), ESQUEMA[aba].join(','), 'colunas de "' + aba + '" no diagrama');
  });
});

test('os exemplos estão em dia (senão: node docs/tabelas/gerar-exemplos.js)', function () {
  assert.ok(gerador.atualizarTexto(TEXTO) === TEXTO, 'rode: node docs/tabelas/gerar-exemplos.js');
});
