// Pedidos (seção 6): pedido em grupo, aprovação por item, entregas parciais e cancelamento.
// O controle de pedidos é separado do estoque: entrega não lança Entrada.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

test.beforeEach(function () { carregar.definirAgora('2026-12-16T15:00:00Z'); });
test.afterEach(function () { carregar.definirAgora(null); });

/** Cenário com um segundo item (id 2) e um pedido com os dois itens. */
function comPedido(q1, q2) {
  var s = cenario();
  s.app.salvarCadastro(s.token, 'itens', { codigo: '0002', categoria_id: 1, descricao: 'Pastilha TNMG', fornecedor: 'Fornecedor Beta' });
  var r = s.app.criarPedido(s.token, {
    numero_sc: 'SC-1', data_pedido: '2026-12-01', observacao: 'urgente',
    itens: [{ item_id: 1, qtd_pedida: q1 || 10 }, { item_id: 2, qtd_pedida: q2 || 6, fornecedor: 'Fornecedor Gama' }]
  }, 'p' + Math.random());
  s.pedido = r;
  s.linhas = function () { return s.app.listarPedidos(s.token).pedidos[0].linhas; };
  return s;
}

test('cria o pedido em grupo, com quem fez e fornecedor por item; sem comprador (D32)', function () {
  var s = comPedido();
  assert.match(s.pedido.mensagem, /Pedido 1 criado com 2 itens/);
  var p = s.app.listarPedidos(s.token).pedidos[0];
  assert.strictEqual(p.numero_sc, 'SC-1');
  assert.strictEqual(p.feito_por, 'dono');
  assert.strictEqual(p.comprador, undefined);
  assert.strictEqual(s.app.lerTabela_('pedidos')[0].comprador_id, ''); // a coluna fica vazia
  assert.strictEqual(p.aberto, true);
  assert.strictEqual(p.linhas[0].fornecedor, 'Fornecedor Alfa'); // veio do cadastro
  assert.strictEqual(p.linhas[1].fornecedor, 'Fornecedor Gama'); // informado no pedido
  assert.strictEqual(p.linhas[0].status, 'PEDIDO');
  assert.match(p.resumo, /2 itens/);
});

test('pedido sem itens, item repetido ou quantidade zero são recusados', function () {
  var s = cenario();
  assert.throws(function () { s.app.criarPedido(s.token, { itens: [] }, 'a'); }, /pelo menos um item/);
  assert.throws(function () { s.app.criarPedido(s.token, { itens: [{ item_id: 1, qtd_pedida: 1 }, { item_id: 1, qtd_pedida: 2 }] }, 'b'); }, /duas vezes/);
  assert.throws(function () { s.app.criarPedido(s.token, { itens: [{ item_id: 1, qtd_pedida: 0 }] }, 'd'); }, /maior que zero/);
});

test('aprovar todos com a mesma data; 0 = recusado; não passa da quantidade pedida', function () {
  var s = comPedido();
  var l = s.linhas();
  assert.throws(function () {
    s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 11 }], '2026-12-03', 'x');
  }, /não pode passar da pedida \(10\)/);
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 8 }, { pedido_item_id: l[1].id, qtd_aprovada: 0 }], '2026-12-03', 'a1');
  l = s.linhas();
  assert.strictEqual(l[0].status, 'APROVADO');
  assert.strictEqual(l[0].pendente, 8);
  assert.strictEqual(l[1].status, 'RECUSADO');
  assert.throws(function () { s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 8 }], '2026-12-03', 'a2'); }, /aguardando aprovação/);
  assert.strictEqual(s.app.carregarDados(s.token).pedidos_aguardando, 1);
});

test('entregas parciais até concluir; não passa do que falta; não mexe no estoque', function () {
  var s = comPedido();
  var l = s.linhas();
  assert.throws(function () { s.app.registrarEntrega(s.token, l[0].id, 1, '2026-12-05', 'x'); }, /aprovado ou parcial/);
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 8 }], '2026-12-03', 'a');
  var r = s.app.registrarEntrega(s.token, l[0].id, 3, '2026-12-05', 'e1');
  assert.match(r.mensagem, /parcial/);
  assert.strictEqual(s.linhas()[0].status, 'PARCIAL');
  assert.strictEqual(s.linhas()[0].pendente, 5);
  assert.throws(function () { s.app.registrarEntrega(s.token, l[0].id, 6, '2026-12-06', 'e2'); }, /falta entregar \(5\)/);
  s.app.registrarEntrega(s.token, l[0].id, 5, '2026-12-08', 'e3');
  assert.strictEqual(s.linhas()[0].status, 'CONCLUIDO');
  assert.strictEqual(s.linhas()[0].entregas.length, 2);
  assert.strictEqual(s.app.carregarDados(s.token).itens[0].total, 0); // separado do estoque
  assert.strictEqual(s.app.lerTabela_('movimentos').length, 0);
});

test('desfazer entrega volta o status; toque duplo não grava duas entregas', function () {
  var s = comPedido();
  var l = s.linhas();
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 4 }], '2026-12-03', 'a');
  s.app.registrarEntrega(s.token, l[0].id, 4, '2026-12-05', 'igual');
  s.app.registrarEntrega(s.token, l[0].id, 4, '2026-12-05', 'igual');
  var linha = s.linhas()[0];
  assert.strictEqual(linha.status, 'CONCLUIDO');
  assert.strictEqual(linha.entregas.length, 1);
  s.app.desfazerEntrega(s.token, linha.entregas[0].id);
  assert.strictEqual(s.linhas()[0].status, 'APROVADO');
  assert.throws(function () { s.app.desfazerEntrega(s.token, linha.entregas[0].id); }, /não encontrada/);
});

test('cancelar a partir de PEDIDO e de PARCIAL; CONCLUIDO não cancela', function () {
  var s = comPedido();
  var l = s.linhas();
  s.app.cancelarLinha(s.token, l[1].id);
  assert.strictEqual(s.linhas()[1].status, 'CANCELADO');
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 4 }], '2026-12-03', 'a');
  s.app.registrarEntrega(s.token, l[0].id, 1, '2026-12-05', 'e');
  s.app.cancelarLinha(s.token, l[0].id);
  assert.strictEqual(s.linhas()[0].status, 'CANCELADO');
  assert.strictEqual(s.linhas()[0].pendente, 0);
  assert.strictEqual(s.app.listarPedidos(s.token).pedidos[0].aberto, false);

  var s2 = comPedido();
  var l2 = s2.linhas();
  s2.app.aprovarLinhas(s2.token, [{ pedido_item_id: l2[0].id, qtd_aprovada: 2 }], '2026-12-03', 'a');
  s2.app.registrarEntrega(s2.token, l2[0].id, 2, '2026-12-05', 'e');
  assert.throws(function () { s2.app.cancelarLinha(s2.token, l2[0].id); }, /em aberto/);
});

test('datas: aprovação antes do pedido, entrega antes da aprovação e data no futuro são recusadas', function () {
  var s = comPedido();
  var l = s.linhas();
  assert.throws(function () { s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 1 }], '2026-11-30', 'a'); }, /antes da data do pedido/);
  assert.throws(function () { s.app.criarPedido(s.token, { data_pedido: '2027-01-01', itens: [{ item_id: 1, qtd_pedida: 1 }] }, 'f'); }, /futuro/);
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: l[0].id, qtd_aprovada: 1 }], '2026-12-03', 'b');
  assert.throws(function () { s.app.registrarEntrega(s.token, l[0].id, 1, '2026-12-02', 'c'); }, /antes da aprovação/);
});

test('item com pedido em aberto não é desativado', function () {
  var s = comPedido();
  assert.throws(function () { s.app.desativarCadastro(s.token, 'itens', 2); }, /pedido em aberto/);
});

test('pedidos exigem sessão', function () {
  var s = cenario();
  assert.throws(function () { s.app.listarPedidos(''); }, /SESSAO/);
  assert.throws(function () { s.app.criarPedido('', {}); }, /SESSAO/);
});
