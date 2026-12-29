// Números do ano, perdas e pedidos em aberto (D43): as mesmas contas dos relatórios, em outra chamada.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;
var base = require('./base-dois-anos');

function copia(x) { return JSON.parse(JSON.stringify(x)); }
function perto(a, b) { return Math.abs(a - b) < 0.011; }
function doMotivo(lista, motivo) { return lista.filter(function (l) { return l.motivo === motivo; })[0]; }

/** App com a base de exemplo, "hoje" = 16/12/2026. */
function comBaseDeExemplo() {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  return s;
}

/** O painel do ano tem de bater com o relatório de Ferramentas de 1º de janeiro até hoje. */
function conferirComRelatorio(app, tk) {
  app.limparCache_();
  var p = copia(app.painelDoAno(tk));
  app.limparCache_();
  var r = copia(app.gerarRelatorioFerramentas(tk, { inicio: '2026-01-01', fim: '2026-12-31' }));
  assert.strictEqual(p.ano, 2026);
  assert.strictEqual(p.total.quantidade, r.total_baixas);
  assert.strictEqual(p.total.valor, r.valor_baixas);
  p.por_motivo.forEach(function (l) {
    var igual = doMotivo(r.por_motivo, l.motivo) || { quantidade: 0, valor: 0, pct: 0 };
    assert.strictEqual(l.quantidade, igual.quantidade, l.motivo);
    assert.ok(perto(l.valor, igual.valor), l.motivo);
    assert.strictEqual(l.pct, igual.pct, l.motivo);
  });
  assert.ok(perto(p.quebra_desgaste.valor, doMotivo(p.por_motivo, 'quebra').valor + doMotivo(p.por_motivo, 'desgaste').valor));
  assert.strictEqual(p.quebra_desgaste.quantidade, doMotivo(p.por_motivo, 'quebra').quantidade + doMotivo(p.por_motivo, 'desgaste').quantidade);
  assert.deepStrictEqual(p.meses, r.meses); // em dezembro, os 12 meses são o próprio ano
  // Perdas e custo por desgaste do relatório.
  assert.ok(perto(r.perdas.valor, doMotivo(p.por_motivo, 'quebra').valor + doMotivo(p.por_motivo, 'extravio').valor));
  assert.strictEqual(r.perdas.quantidade, doMotivo(p.por_motivo, 'quebra').quantidade + doMotivo(p.por_motivo, 'extravio').quantidade);
  assert.strictEqual(r.perdas.pct, Math.round(r.perdas.valor / r.valor_baixas * 100));
  return r;
}

test('o painel do ano bate com o relatório de Ferramentas, na base de exemplo e na de 2 anos', function () {
  var s = comBaseDeExemplo();
  conferirComRelatorio(s.app, s.token);
  var m = base.montar({ itens: 15, porDia: 6 });
  var r = conferirComRelatorio(m.app, m.token);
  assert.strictEqual(r.meses[10].baixas, m.g.porMes['2026-11'].baixas); // e com o gabarito, feito por fora
});

test('a categoria com maior perda bate com a soma dos registros, baixa por baixa', function () {
  var s = comBaseDeExemplo();
  var r = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2025-01-01', fim: '2026-12-31' });
  var melhor = { valor: -1 };
  s.app.lerTabela_('categorias').forEach(function (c) {
    var soma = 0, quantidade = 0;
    ['quebra', 'extravio'].forEach(function (motivo) {
      var l = s.app.listarRegistros(s.token, { inicio: '2025-01-01', fim: '2026-12-31', categoria_id: c.id, motivo: motivo, regras_de_relatorio: true });
      soma += l.valor; quantidade += l.quantidade;
    });
    if (soma > melhor.valor) melhor = { categoria: c.nome, valor: soma, quantidade: quantidade };
  });
  assert.strictEqual(r.categoria_maior_perda.categoria, melhor.categoria);
  assert.strictEqual(r.categoria_maior_perda.quantidade, melhor.quantidade);
  assert.ok(perto(r.categoria_maior_perda.valor, melhor.valor));
});

test('preço que mudou no meio do ano: cada baixa vale o preço do seu dia', function () {
  carregar.definirAgora('2026-03-10T15:00:00Z');
  var s = cenario();
  s.entrada(10); s.emUso(6);
  s.baixa(2, s.M1, { motivo: 'quebra' });              // 2 x 10,00
  carregar.definirAgora('2026-03-20T15:00:00Z');
  s.entrada(1, { valor_unitario: '15,00' });
  s.baixa(1, s.M1, { motivo: 'extravio' });            // 1 x 15,00
  s.baixa(1, s.M1, { motivo: 'desgaste' });            // 1 x 15,00
  var p = s.app.painelDoAno(s.token);
  assert.deepStrictEqual(copia(p.total), { quantidade: 4, valor: 50 });
  assert.deepStrictEqual(copia(p.quebra_desgaste), { quantidade: 3, valor: 35 });
  var r = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-01-01', fim: '2026-12-31' });
  assert.deepStrictEqual(copia(r.perdas), { quantidade: 3, valor: 35, pct: 70 });
  assert.strictEqual(r.categoria_maior_perda.valor, 35);
  assert.strictEqual(r.categoria_maior_perda.categoria, 'Broca / Ponta');
});

test('estorno sai do ano, das perdas e da tendência', function () {
  carregar.definirAgora('2026-05-10T15:00:00Z');
  var s = cenario();
  s.entrada(10); s.emUso(5);
  s.baixa(1, s.M1, { motivo: 'desgaste' });
  var quebra = s.baixa(2, s.M1, { motivo: 'quebra' });
  s.app.estornarMovimento(s.token, quebra.movimento.id, 'engano', 'estorno-1');
  var p = s.app.painelDoAno(s.token);
  assert.deepStrictEqual(copia(p.total), { quantidade: 1, valor: 10 });
  assert.strictEqual(p.meses[11].quebra, 0);
  var r = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-01-01', fim: '2026-12-31' });
  assert.deepStrictEqual(copia(r.perdas), { quantidade: 0, valor: 0, pct: 0 });
  assert.strictEqual(r.categoria_maior_perda, null);
});

test('virada do ano, no horário de São Paulo: o ano recomeça e a tendência continua com 12 meses', function () {
  carregar.definirAgora('2027-01-01T02:59:00Z'); // 31/12/2026, 23h59
  var s = cenario();
  s.entrada(10); s.emUso(5);
  s.baixa(2);
  var antes = s.app.painelDoAno(s.token);
  assert.strictEqual(antes.ano, 2026);
  assert.strictEqual(antes.total.quantidade, 2);
  carregar.definirAgora('2027-01-01T03:01:00Z'); // 01/01/2027, 0h01
  var depois = s.app.painelDoAno(s.token);
  assert.strictEqual(depois.ano, 2027);
  assert.deepStrictEqual(copia(depois.total), { quantidade: 0, valor: 0 });
  assert.strictEqual(depois.meses.length, 12);
  assert.strictEqual(depois.meses[0].mes, '2026-02');
  assert.strictEqual(depois.meses[10].desgaste, 2); // dezembro continua na tendência
  assert.strictEqual(depois.meses[11].mes, '2027-01');
  assert.strictEqual(depois.meses[11].parcial, true);
  s.baixa(1);
  assert.strictEqual(s.app.painelDoAno(s.token).total.quantidade, 1);
});

test('planilha vazia: zeros nos quatro motivos e nos 12 meses, sem erro', function () {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  var p = s.app.painelDoAno(s.token);
  assert.deepStrictEqual(copia(p.total), { quantidade: 0, valor: 0 });
  assert.strictEqual(p.por_motivo.length, 4);
  p.por_motivo.forEach(function (l) { assert.deepStrictEqual([l.quantidade, l.valor, l.pct], [0, 0, 0]); });
  assert.strictEqual(p.meses.length, 12);
  p.meses.forEach(function (l) { assert.strictEqual(l.baixas, 0); });
  assert.deepStrictEqual(copia(s.app.carregarDados(s.token).pedidos_abertos), { total: 0, aprovacao: 0, entrega: 0 });
});

test('pedidos em aberto: conta quem espera aprovação e quem espera entrega', function () {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = cenario();
  var abertos = function () { return copia(s.app.carregarDados(s.token).pedidos_abertos); };
  s.app.criarPedido(s.token, { numero_sc: '1', data_pedido: '2026-12-01', itens: [{ item_id: 1, qtd_pedida: 10 }] }, 'p1');
  s.app.criarPedido(s.token, { numero_sc: '2', data_pedido: '2026-12-01', itens: [{ item_id: 1, qtd_pedida: 5 }] }, 'p2');
  assert.deepStrictEqual(abertos(), { total: 2, aprovacao: 2, entrega: 0 });
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: 1, qtd_aprovada: 10 }], '2026-12-02', 'a1');
  assert.deepStrictEqual(abertos(), { total: 2, aprovacao: 1, entrega: 1 });
  s.app.registrarEntrega(s.token, 1, 4, '2026-12-03', 'e1'); // parcial continua em aberto
  assert.deepStrictEqual(abertos(), { total: 2, aprovacao: 1, entrega: 1 });
  s.app.registrarEntrega(s.token, 1, 6, '2026-12-04', 'e2'); // concluído sai
  s.app.cancelarLinha(s.token, 2);
  assert.deepStrictEqual(abertos(), { total: 0, aprovacao: 0, entrega: 0 });
});

test('sem sessão, o painel do ano é recusado', function () {
  assert.throws(function () { carregar.appMontado().painelDoAno('token-errado'); }, /SESSAO/);
});
