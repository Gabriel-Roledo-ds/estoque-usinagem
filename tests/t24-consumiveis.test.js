// Consumíveis (óleo, fluido) têm os motivos Consumo e Extravio, definidos pela categoria.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

var FLUIDO = 6; // "Fluido / Óleo", das categorias iniciais

/** Cenário com o item 2 = óleo (consumível), com 10 baldes em estoque. */
function comOleo() {
  var s = cenario();
  s.app.salvarCadastro(s.token, 'itens', { codigo: '0002', categoria_id: FLUIDO, descricao: 'Óleo solúvel balde 20 L', valor_unitario: '200,00' });
  s.entrada(10, { item_id: 2 });
  s.consumir = function (q, extra) {
    return s.registrar(Object.assign({ tipo: 'BAIXA', item_id: 2, quantidade: q, maquina_id: 'ESTOQUE', maquina_uso_id: 'NAO_IDENTIFICADO',
      turno: 'não identificado', motivo: 'consumo' }, extra || {}));
  };
  return s;
}

/** Deixa a planilha como uma antiga: sem as colunas de consumíveis. */
function planilhaAntiga(app) {
  var ss = app._google._planilha;
  var categorias = ss.getSheetByName('categorias');
  for (var i = 1; i <= categorias.getLastRow(); i++) categorias.getRange(i, 4, 1, 1).setValues([['']]);
  ss.getSheetByName('fechamentos').getRange(1, 18, 1, 2).setValues([['', '']]);
  app.limparCache_();
}

test('consumível aceita consumo e extravio; ferramenta aceita desgaste, quebra e extravio', function () {
  var s = comOleo();
  assert.ok(s.consumir(1).ok);
  assert.ok(s.consumir(1, { motivo: 'extravio' }).ok);
  assert.throws(function () { s.consumir(1, { motivo: 'desgaste' }); }, /consumo ou extravio/);
  assert.throws(function () { s.consumir(1, { motivo: 'quebra' }); }, /consumo ou extravio/);
  s.entrada(5); s.emUso(2);
  assert.throws(function () { s.baixa(1, s.M1, { motivo: 'consumo' }); }, /desgaste, quebra ou extravio/);
  assert.ok(s.baixa(1).ok);
});

test('consumo tira do estoque e o estorno devolve', function () {
  var s = comOleo();
  var r = s.consumir(3);
  assert.strictEqual(r.saldo.estoque, 7);
  assert.strictEqual(s.app.estornarMovimento(s.token, r.movimento.id, 'engano', 'e1').saldo.estoque, 10);
});

test('a categoria marcada passa a valer para os itens dela', function () {
  var s = cenario();
  s.entrada(5); s.emUso(3);
  var r = s.app.salvarCadastro(s.token, 'categorias', { id: 2, nome: 'Broca / Ponta', consumivel: 'sim' });
  assert.strictEqual(r.registro.consumivel, 'sim');
  assert.ok(s.baixa(1, s.M1, { motivo: 'consumo' }).ok);
  assert.throws(function () { s.baixa(1); }, /consumo ou extravio/);
  assert.strictEqual(s.app.salvarCadastro(s.token, 'categorias', { nome: 'Estopa' }).registro.consumivel, 'não');
});

test('planilha antiga, sem a coluna consumivel: só "Fluido / Óleo" é consumível, e o cabeçalho se completa ao salvar uma categoria', function () {
  var s = comOleo();
  planilhaAntiga(s.app);
  var marcadas = s.app.carregarDados(s.token).categorias.filter(function (c) { return c.consumivel === 'sim'; });
  assert.strictEqual(marcadas.map(function (c) { return c.nome; }).join(), 'Fluido / Óleo');
  assert.ok(s.consumir(1).ok);
  s.app.salvarCadastro(s.token, 'categorias', { id: 7, nome: 'Outros', consumivel: 'sim' });
  var ss = s.app._google._planilha;
  assert.strictEqual(ss.getSheetByName('categorias').getRange(1, 4, 1, 1).getValues()[0][0], 'consumivel');
  assert.strictEqual(s.app.carregarDados(s.token).categorias.filter(function (c) { return c.consumivel === 'sim'; }).length, 2);
});

test('backup antigo restaura e ganha os títulos das colunas novas', function () {
  var s = comOleo();
  planilhaAntiga(s.app);
  s.app.copiarParaBackup_();
  s.app.restaurarUltimoBackup();
  var ss = s.app._google._planilha;
  assert.strictEqual(ss.getSheetByName('categorias').getRange(1, 4, 1, 1).getValues()[0][0], 'consumivel');
  assert.ok(s.consumir(1).ok);
});

test('o consumo entra no fechamento do mês, nos relatórios e na sugestão de compra', function () {
  carregar.definirAgora('2026-11-10T15:00:00Z');
  var s = comOleo();
  s.consumir(2);
  s.consumir(1, { motivo: 'extravio' });
  carregar.definirAgora('2026-12-01T15:00:00Z');
  planilhaAntiga(s.app);
  s.app.fazerFechamentoMensal();
  var l = s.app.lerTabela_('fechamentos').filter(function (x) { return Number(x.item_id) === 2; })[0];
  assert.deepStrictEqual([l.consumo_qtd, l.consumo_valor, l.extravio_qtd, l.desgaste_qtd], [2, 400, 1, 0]);
  var r = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-11-01', fim: '2026-11-30' });
  assert.deepStrictEqual([r.meses[0].consumo, r.meses[0].extravio, r.meses[0].baixas], [2, 1, 3]);
  var sugestao = s.app.justificativaCompra(s.token).itens.filter(function (i) { return i.codigo === '0002'; })[0];
  assert.strictEqual(sugestao.baixas, 3);
  carregar.definirAgora(null);
});
