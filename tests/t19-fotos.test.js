// Fotos dos itens.
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;

var FOTO = Buffer.from('foto de teste').toString('base64');

test('salva a foto no Drive, compartilhada por link, e grava o foto_id', function () {
  var s = cenario();
  var r = s.app.salvarFotoItem(s.token, 1, FOTO, 'image/jpeg');
  assert.ok(r.registro.foto_id);
  var arquivo = s.app._google._drive._arquivos.filter(function (a) { return a.id === r.registro.foto_id; })[0];
  assert.strictEqual(arquivo.compartilhamento, 'ANYONE_WITH_LINK:VIEW');
  var segunda = s.app.salvarFotoItem(s.token, 1, FOTO, 'image/png');
  assert.notStrictEqual(segunda.registro.foto_id, r.registro.foto_id);
  assert.strictEqual(arquivo.lixeira, true, 'a foto antiga vai para a lixeira');
});

test('recusa outro tipo de arquivo, foto vazia e chamada sem sessão', function () {
  var s = cenario();
  assert.throws(function () { s.app.salvarFotoItem(s.token, 1, FOTO, 'application/pdf'); }, /JPG ou PNG/);
  assert.throws(function () { s.app.salvarFotoItem(s.token, 1, '', 'image/jpeg'); }, /vazia/);
  assert.throws(function () { s.app.salvarFotoItem('', 1, FOTO, 'image/jpeg'); }, /SESSAO/);
});
