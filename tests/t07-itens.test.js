// Itens: código, descrição padronizada, categoria, fornecedor, mínimo, margem e valor unitário.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

test('item novo vem com o mínimo padrão 10, código preservado e valor com vírgula', function () {
  var s = carregar.appComSessao();
  var r = s.app.salvarCadastro(s.token, 'itens', { codigo: '0042', categoria_id: 2, descricao: 'Broca 8 mm', fornecedor: 'Fornecedor Alfa', valor_unitario: '12,50' });
  assert.strictEqual(r.registro.estoque_minimo, 10);
  assert.strictEqual(r.registro.codigo, '0042');
  assert.strictEqual(r.registro.valor_unitario, 12.5);
  assert.strictEqual(r.registro.margem_alerta, '');
  var item = s.app.carregarDados(s.token).itens[0];
  assert.strictEqual(item.total, 0);
  assert.strictEqual(item.indicador.cor, 'vermelho');
  assert.strictEqual(item.locais_texto, '');
});

test('código repetido é recusado; item sem código é aceito (mais de um)', function () {
  var s = carregar.appComSessao();
  s.app.salvarCadastro(s.token, 'itens', { codigo: 'A1', categoria_id: 1, descricao: 'Pastilha' });
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { codigo: 'a1', categoria_id: 1, descricao: 'Outra' }); }, /código/);
  s.app.salvarCadastro(s.token, 'itens', { codigo: '', categoria_id: 1, descricao: 'Sem código 1' });
  assert.ok(s.app.salvarCadastro(s.token, 'itens', { codigo: '', categoria_id: 1, descricao: 'Sem código 2' }).ok);
});

test('mínimo vazio na edição = sem mínimo (cinza); mínimo, margem e valor são conferidos', function () {
  var s = carregar.appComSessao();
  var r = s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'X' });
  s.app.salvarCadastro(s.token, 'itens', { id: r.registro.id, categoria_id: 1, descricao: 'X', estoque_minimo: '' });
  assert.strictEqual(s.app.carregarDados(s.token).itens[0].indicador.cor, 'cinza');
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Y', estoque_minimo: '2,5' }); }, /inteiro/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Y', margem_alerta: '-1' }); }, /margem/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Y', valor_unitario: '12,555' }); }, /valor unitário/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: '' }); }, /descrição/);
});

test('margem do item vale no lugar da margem padrão', function () {
  var s = carregar.appComSessao();
  s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Pastilha', estoque_minimo: '5', margem_alerta: '10' });
  s.app.registrarMovimento(s.token, { tipo: 'ENTRADA', item_id: 1, quantidade: 12 });
  assert.strictEqual(s.app.carregarDados(s.token).itens[0].indicador.nivel, 'perto'); // 12 <= 5 + 10
});

test('categoria desativada não recebe item; categoria com itens ativos não é desativada', function () {
  var s = carregar.appComSessao();
  s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Pastilha' });
  assert.throws(function () { s.app.desativarCadastro(s.token, 'categorias', 1); }, /itens ativos/);
  s.app.desativarCadastro(s.token, 'categorias', 3);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'itens', { categoria_id: 3, descricao: 'Macho' }); }, /desativada/);
});
