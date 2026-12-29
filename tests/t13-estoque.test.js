// Tela de estoque: estoque total, coluna Em uso, localização e histórico ("onde está a broca X?").
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;

test('detalhe responde onde está a broca, com data e responsável do último envio', function () {
  var s = cenario();
  s.entrada(5);
  s.emUso(1, s.M1);
  s.emUso(2, s.M2);
  var d = s.app.detalheItem(s.token, 1);
  assert.strictEqual(d.saldo.estoque, 2);
  assert.strictEqual(d.saldo.total, 5);
  var m2 = d.saldo.locais.filter(function (l) { return l.titulo === 'M2'; })[0];
  assert.strictEqual(m2.quantidade, 2);
  assert.strictEqual(m2.setor, 'Torno CNC');
  assert.strictEqual(m2.responsavel, 'dono');
  assert.match(m2.ultimo_envio, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.strictEqual(d.historico.length, 3);
  assert.strictEqual(d.historico[0].maquina, 'M2'); // mais novo primeiro
  assert.strictEqual(d.item.indicador.cor, 'vermelho'); // total 5 < mínimo 10
  assert.strictEqual(d.item.categoria, 'Broca / Ponta');
  var item = s.app.carregarDados(s.token).itens[0];
  assert.strictEqual(item.locais_texto, 'M1, M2'); // só os títulos (D04)
  assert.strictEqual(item.em_uso, 3);
  assert.strictEqual(item.valor_total, 50);
  assert.strictEqual(item.valor_em_uso, 30);
});

test('histórico da baixa mostra máquina de uso, sem operador; marca estornados', function () {
  var s = cenario();
  var e = s.entrada(5);
  s.emUso(1);
  s.baixa(1);
  var h = s.app.detalheItem(s.token, 1).historico;
  assert.strictEqual(h[0].tipo, 'BAIXA');
  assert.strictEqual(h[0].maquina_uso, 'M1');
  assert.strictEqual(h[0].operador, undefined);
  var s2 = cenario();
  e = s2.entrada(5);
  s2.app.estornarMovimento(s2.token, e.movimento.id, 'teste', 'x1');
  var h2 = s2.app.detalheItem(s2.token, 1).historico;
  assert.strictEqual(h2[0].tipo, 'ESTORNO');
  assert.strictEqual(h2[0].pode_estornar, false);
  assert.strictEqual(h2[1].estornado, true);
  assert.strictEqual(h2[1].pode_estornar, false);
});

test('detalhe mostra os itens de pedido em aberto', function () {
  var s = cenario();
  s.app.criarPedido(s.token, { itens: [{ item_id: 1, qtd_pedida: 4 }] }, 'p1');
  var d = s.app.detalheItem(s.token, 1);
  assert.strictEqual(d.pedidos_abertos.length, 1);
  assert.strictEqual(d.pedidos_abertos[0].status, 'PEDIDO');
});
