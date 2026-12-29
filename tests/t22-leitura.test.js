// Leitura rápida (D26): aba "saldos" e leitura só do período, com 2 anos de dados.
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;
var base = require('./base-dois-anos');

// 15 itens, ~6 registros por dia, 730 dias: cerca de 4.300 movimentos.
var ESCALA = { itens: 15, porDia: 6 };

function perto(a, b) { return Math.abs(a - b) < 0.011; }
function r2(x) { return Math.round(x * 100) / 100; }

/** A aba saldos, linha por linha, comparada com a conta feita do histórico inteiro. */
function conferirAbaSaldos(app) {
  app.limparCache_();
  var daAba = app.lerSaldos_();
  var doHistorico = app.saldosPorItem_(app.lerTabela_('movimentos'));
  assert.deepStrictEqual(Object.keys(daAba).sort(), Object.keys(doHistorico).sort());
  Object.keys(doHistorico).forEach(function (k) {
    var esperado = app.linhaDoSaldo_(Number(k), doHistorico[k]);
    var obtido = app.linhaDoSaldo_(Number(k), daAba[k]);
    assert.ok(app.mesmaLinha_(esperado, obtido), 'item ' + k + ': ' + JSON.stringify(obtido) + ' != ' + JSON.stringify(esperado));
  });
}

/** Roda fn como uma chamada nova da tela e devolve quantas células de "movimentos" ela leu. */
function celulasLidas(app, fn) {
  app.limparCache_();
  var leituras = app._google._planilha._leituras;
  Object.keys(leituras).forEach(function (k) { delete leituras[k]; });
  var resposta = fn();
  return { resposta: resposta, celulas: leituras.movimentos || 0 };
}

test('a aba saldos acompanha entrada, em uso, transferência, baixa, ajuste e estorno', function () {
  var s = cenario();
  s.entrada(10);
  s.emUso(4);
  s.emUso(1, s.USO_COMUM, 'ENTRADA_DIRETA');
  var transf = s.registrar({ tipo: 'TRANSFERENCIA', quantidade: 1, maquina_id: s.M1, maquina_destino_id: s.M2 });
  var baixa = s.baixa(1);
  s.registrar({ tipo: 'AJUSTE', quantidade: -1, observacao: 'contagem' });
  conferirAbaSaldos(s.app);
  s.app.estornarMovimento(s.token, baixa.movimento.id, 'lançado errado', 'e1');
  s.app.estornarMovimento(s.token, transf.movimento.id, 'máquina errada', 'e2');
  conferirAbaSaldos(s.app);
  var linha = s.app.lerTabela_('saldos')[0];
  assert.strictEqual(linha.em_estoque, 5); // 10 - 4 (em uso) - 1 (ajuste)
  assert.strictEqual(linha.locais, '{"1":1,"2":4}'); // estornos devolveram a baixa e a transferência; M2 zerou e saiu
  assert.strictEqual(s.app.lerConfig_().saldos_ate_id, s.app.ultimoIdDeMovimento_());
});

test('o recálculo dá o mesmo resultado se rodar duas vezes', function () {
  var m = base.montar(ESCALA);
  var app = m.app;
  app.limparCache_();
  var primeira = app.recalcularSaldos_();
  assert.strictEqual(primeira.itens, ESCALA.itens);
  var antes = app.lerTabela_('saldos').map(function (l) { return app.linhaDoSaldo_(l.item_id, app.saldoDaLinha_(l)); });
  var segunda = app.recalcularSaldos_();
  assert.strictEqual(segunda.diferentes.length, 0);
  var depois = app.lerTabela_('saldos').map(function (l) { return app.linhaDoSaldo_(l.item_id, app.saldoDaLinha_(l)); });
  assert.strictEqual(depois.length, antes.length);
  antes.forEach(function (l, i) { assert.ok(app.mesmaLinha_(l, depois[i]), 'item ' + l.item_id); });
});

test('registro colado direto na aba movimentos: a aba saldos se refaz sozinha', function () {
  var m = base.montar(ESCALA);
  var app = m.app;
  conferirAbaSaldos(app); // a base entrou direto na aba, sem passar pelos saldos
  var itemId = m.g.itens[0].id;
  var antes = app.saldoDoItem_(itemId).estoque;
  app.inserirLinhas_('movimentos', [{ data_hora: new Date(), tipo: 'ENTRADA', item_id: itemId, quantidade: 7, valor_unitario: 1, usuario_id: 1, origem: 'NORMAL' }]);
  app.limparCache_();
  assert.strictEqual(app.saldoDoItem_(itemId).estoque, antes + 7);
  conferirAbaSaldos(app);
});

test('2 anos de dados: as contas batem com o gabarito', function () {
  var m = base.montar(ESCALA);
  var app = m.app, tk = m.token, g = m.g;
  // Saldos de cada item e painel do Início
  var dados = app.carregarDados(tk);
  dados.itens.forEach(function (it) {
    var sd = g.saldo[it.id];
    var emUso = 0;
    Object.keys(sd.locais).forEach(function (k) { emUso += sd.locais[k]; });
    assert.strictEqual(it.estoque, sd.estoque, 'estoque do item ' + it.id);
    assert.strictEqual(it.em_uso, emUso, 'em uso do item ' + it.id);
    it.locais.forEach(function (l) { assert.strictEqual(l.quantidade, sd.locais[l.maquina_id], 'item ' + it.id + ' local ' + l.maquina_id); });
  });
  assert.strictEqual(dados.painel.baixas_mes.quantidade, g.porMes['2026-12'].baixas);
  assert.ok(perto(dados.painel.baixas_mes.valor, r2(g.porMes['2026-12'].valor)));
  // Relatório de ferramentas: 3, 12 e 24 meses, mês a mês
  [['2026-10-01', '2026-12-31'], ['2025-01-01', '2025-12-31'], ['2024-12-01', '2026-12-31']].forEach(function (p) {
    app.limparCache_();
    var r = app.gerarRelatorioFerramentas(tk, { inicio: p[0], fim: p[1] });
    r.meses.forEach(function (lm) {
      var e = g.porMes[lm.mes] || { baixas: 0, desgaste: 0, quebra: 0, extravio: 0 };
      assert.deepStrictEqual([lm.baixas, lm.desgaste, lm.quebra, lm.extravio], [e.baixas, e.desgaste, e.quebra, e.extravio], p[0] + ' ' + lm.mes);
    });
  });
  // Relatório de máquinas, 24 meses
  app.limparCache_();
  var rm = app.gerarRelatorioMaquinas(tk, { inicio: '2024-12-01', fim: '2026-12-31' });
  assert.strictEqual(rm.total_baixas, g.total.qtd);
  assert.ok(perto(rm.valor_baixas, r2(g.total.valor)));
  // Registros de um mês
  app.limparCache_();
  var lr = app.listarRegistros(tk, { inicio: '2026-11-01', fim: '2026-11-30', regras_de_relatorio: true });
  assert.strictEqual(lr.total, g.porMes['2026-11'].baixas);
  // Fechamento de um mês antigo: estoque de fim de mês de cada item
  app.limparCache_();
  app.fecharMes_('2025-06');
  app.limparCache_();
  app.lerTabela_('fechamentos').forEach(function (l) {
    assert.strictEqual(l.estoque_total, g.fimDoMes['2025-06'][l.item_id], 'fechamento 2025-06 item ' + l.item_id);
  });
});

test('abrir o app e salvar leem só o fim da aba movimentos', function () {
  var m = base.montar(ESCALA);
  var app = m.app, tk = m.token, g = m.g;
  var colunas = app.ESQUEMA.movimentos.length;
  var tudo = (g.linhas + 1) * colunas; // a aba inteira, com o cabeçalho
  app.limparCache_();
  app.lerSaldos_(); // primeira leitura depois da base colada: refaz os saldos (lê tudo, uma vez só)

  var abrir = celulasLidas(app, function () { return app.carregarDados(tk); });
  // Abrir lê os últimos ~3 meses (90 dias de 730 = 12%), em blocos de 1.000 linhas.
  assert.ok(abrir.celulas < tudo * 0.25, 'abrir leu ' + abrir.celulas + ' de ' + tudo + ' células');

  var item = abrir.resposta.itens.filter(function (it) { return it.locais.length; })[0];
  var local = item.locais[0].maquina_id;
  var salvar = celulasLidas(app, function () {
    return app.registrarMovimento(tk, { tipo: 'BAIXA', item_id: item.id, quantidade: 1, maquina_id: local,
      maquina_uso_id: local === g.usoComum ? g.maquinas[0] : local, turno: 'dia', motivo: 'desgaste', id_requisicao: 't22-1' });
  });
  // Salvar lê só as últimas 200 linhas (registro repetido) e a última (próximo id).
  assert.ok(salvar.celulas < tudo * 0.05, 'salvar leu ' + salvar.celulas + ' de ' + tudo + ' células');
  assert.strictEqual(salvar.resposta.saldo.em_uso, item.em_uso - 1);
  conferirAbaSaldos(app);

  var detalhe = celulasLidas(app, function () { return app.detalheItem(tk, item.id); });
  assert.ok(detalhe.celulas < tudo * 0.75, 'abrir um item leu ' + detalhe.celulas + ' de ' + tudo + ' células');
  assert.strictEqual(detalhe.resposta.tem_mais_antigos, true);
  assert.strictEqual(detalhe.resposta.historico_desde, '2025-12-16');
  detalhe.resposta.historico.forEach(function (h) { assert.ok(String(h.data_hora) >= '2025-12-16', h.data_hora); });
});

test('o backup diário confere a aba saldos e corrige linha errada', function () {
  var s = cenario();
  s.entrada(10);
  s.emUso(3);
  var linha = s.app.lerTabela_('saldos')[0];
  s.app.aba_('saldos').getRange(linha._linha, 2, 1, 1).setValues([[999]]); // em_estoque errado, mexido à mão
  s.app.limparCache_();
  assert.strictEqual(s.app.saldoDoItem_(1).estoque, 999); // a aba está "em dia" pelo id: o app confia nela
  s.app.fazerBackup();
  s.app.limparCache_();
  assert.strictEqual(s.app.saldoDoItem_(1).estoque, 7);
  conferirAbaSaldos(s.app);
});
