// Ler e gravar dados (Dados.js).
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

test('inclui e lê uma linha com o código preservado como texto', function () {
  var app = carregar.appMontado();
  var gravado = app.inserirLinha_('itens', { codigo: '00123', categoria_id: 1, descricao: 'Pastilha CNMG', fornecedor: '007', estoque_minimo: 10, ativo: 'sim' });
  assert.strictEqual(gravado.id, 1);
  app.CACHE_TABELAS_ = {};
  var lido = app.buscarPorId_('itens', 1);
  assert.strictEqual(lido.codigo, '00123');
  assert.strictEqual(typeof lido.codigo, 'string');
  assert.strictEqual(lido.fornecedor, '007');
  assert.strictEqual(lido.estoque_minimo, 10);
});

test('texto começando com "=" é gravado como texto, não como fórmula', function () {
  var app = carregar.appMontado();
  app.inserirLinha_('categorias', { nome: '=SOMA(A1:A2)', ativo: 'sim' });
  app.CACHE_TABELAS_ = {};
  var lidas = app.lerTabela_('categorias');
  assert.strictEqual(lidas[lidas.length - 1].nome, '=SOMA(A1:A2)');
});

test('ids são gerados em sequência e atualizar muda só as colunas pedidas', function () {
  var app = carregar.appMontado();
  // A linha 1 é o "Uso comum" criado pelo montarPlanilha.
  app.inserirLinha_('maquinas', { titulo: '10', setor: 'Torno', ativo: 'sim' });
  var m3 = app.inserirLinha_('maquinas', { titulo: '20', setor: 'Radiais', ativo: 'sim' });
  assert.strictEqual(m3.id, 3);
  app.atualizarLinha_('maquinas', 3, { ativo: 'não' });
  app.CACHE_TABELAS_ = {};
  var lido = app.buscarPorId_('maquinas', 3);
  assert.strictEqual(lido.ativo, 'não');
  assert.strictEqual(lido.titulo, '20');
  assert.strictEqual(lido.setor, 'Radiais');
});

test('lerConfig_ devolve números', function () {
  var app = carregar.appMontado();
  var c = app.lerConfig_();
  assert.strictEqual(c.janela_consumo_dias, 90);
  assert.strictEqual(c.estoque_minimo_padrao, 10);
});
