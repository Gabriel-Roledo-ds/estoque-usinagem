// D24: fotografia mensal (aba fechamentos, cópia congelada e gatilho do dia 1º).
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

/** Novembro: entrada de 10, 3 em uso na M1, 1 quebra e 1 desgaste (R$ 10 cada). Em 01/12, 2h: entrada de 5. */
function novembroComMovimentos() {
  carregar.definirAgora('2026-11-10T15:00:00Z');
  var s = cenario();
  s.entrada(10);
  s.emUso(3);
  s.baixa(1, s.M1, { motivo: 'quebra' });
  s.baixa(1, s.M1, { motivo: 'desgaste' });
  carregar.definirAgora('2026-12-01T05:00:00Z'); // 01/12 às 2h em São Paulo: já é dezembro
  s.entrada(5);
  carregar.definirAgora('2026-12-01T07:00:00Z');
  return s;
}

test('fecha o mês anterior com os saldos do fim do mês, as baixas por motivo e o valor', function () {
  var s = novembroComMovimentos();
  s.app.fazerFechamentoMensal();
  var linhas = s.app.lerTabela_('fechamentos');
  assert.strictEqual(linhas.length, 1); // um item ativo
  var l = linhas[0];
  assert.strictEqual(l.mes, '2026-11');
  // A entrada de 01/12 não entra no retrato de novembro.
  assert.deepStrictEqual([l.em_estoque, l.em_uso, l.estoque_total, l.valor_total], [7, 1, 8, 80]);
  assert.deepStrictEqual([l.quebra_qtd, l.quebra_valor, l.desgaste_qtd, l.desgaste_valor, l.extravio_qtd], [1, 10, 1, 10, 0]);
  assert.strictEqual(l.codigo, '0001');
  carregar.definirAgora(null);
});

test('chamar de novo não duplica nem muda o fechamento; a cópia vai para a pasta de fechamentos', function () {
  var s = novembroComMovimentos();
  s.app.fazerFechamentoMensal();
  s.app.fazerFechamentoMensal();
  assert.strictEqual(s.app.lerTabela_('fechamentos').length, 1);
  var idPasta = s.app._google._props.getProperty('ID_PASTA_FECHAMENTOS');
  var copias = s.app._google._drive._arquivos.filter(function (a) { return a.pasta === idPasta; });
  assert.strictEqual(copias.length, 1);
  assert.ok(/^Fechamento 2026-11 /.test(copias[0].nome), copias[0].nome);
  carregar.definirAgora(null);
});

test('planilha montada antes da D24 (sem a aba) ganha a aba no primeiro fechamento', function () {
  var s = novembroComMovimentos();
  var ss = s.app._google._planilha;
  ss.deleteSheet(ss.getSheetByName('fechamentos'));
  s.app.fazerFechamentoMensal();
  assert.ok(ss.getSheetByName('fechamentos'));
  assert.strictEqual(s.app.lerTabela_('fechamentos').length, 1);
  carregar.definirAgora(null);
});

test('instalarFechamentoMensal cria um gatilho só, no dia 1º, e só para o dono', function () {
  var app = carregar.appMontado();
  app.instalarFechamentoMensal();
  app.instalarFechamentoMensal();
  var gatilhos = app._google._gatilhos.filter(function (g) { return g.funcao === 'fazerFechamentoMensal'; });
  assert.strictEqual(gatilhos.length, 1);
  assert.strictEqual(gatilhos[0].diaDoMes, 1);
  app._google._definirUsuarioAtivo('');
  assert.throws(function () { app.instalarFechamentoMensal(); }, /dono/);
});

test('restaurar um backup de antes da D24 (sem a aba fechamentos) mantém os fechamentos atuais', function () {
  var s = novembroComMovimentos();
  var ss = s.app._google._planilha;
  ss.deleteSheet(ss.getSheetByName('fechamentos'));
  s.app.copiarParaBackup_();          // backup "antigo", sem a aba
  s.app.fazerFechamentoMensal();       // cria a aba e fecha novembro
  s.app.restaurarUltimoBackup();
  assert.strictEqual(s.app.lerTabela_('fechamentos').length, 1);
  carregar.definirAgora(null);
});

test('ajustes do mês entram em R$ com sinal; a carga inicial e os outros meses ficam fora', function () {
  var C = carregar.carregarApp();
  var CONFIG = { incluir_simulado: 'não' };
  var m = function (id, tipo, q, data, extra) {
    return Object.assign({ id: id, tipo: tipo, item_id: 1, quantidade: q, maquina_id: '', origem: 'NORMAL', valor_unitario: 5, data_hora: new Date(data) }, extra || {});
  };
  var movs = [
    m(1, 'AJUSTE', 10, '2026-10-05T15:00:00Z', { origem: 'CARGA_INICIAL' }),
    m(2, 'AJUSTE', -2, '2026-11-12T15:00:00Z'),
    m(3, 'AJUSTE', 1, '2026-11-20T15:00:00Z'),
    m(4, 'AJUSTE', -1, '2026-12-02T15:00:00Z')
  ];
  var l = C.calcularFechamento_(movs, [{ id: 1, codigo: 'X', descricao: 'Item', valor_unitario: 5 }], CONFIG, '2026-11')[0];
  assert.strictEqual(l.ajustes_valor, -5);
  assert.strictEqual(l.em_estoque, 9); // a carga inicial conta no saldo, só não entra nos ajustes do mês
});
