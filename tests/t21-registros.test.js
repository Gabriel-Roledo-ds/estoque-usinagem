// D25: lista de registros e ficha (tela "Registros feitos" e clique nos relatórios).
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

/** Item 1: entrada de 10, 4 em uso na M1, baixa de 1 (quebra, noite) e 1 (desgaste, sem máquina de uso), ajuste. */
function comRegistros() {
  var s = cenario();
  s.entrada(10, { observacao: 'nota 123' });
  s.emUso(4);
  s.baixa(1, s.M1, { motivo: 'quebra', turno: 'noite', observacao: 'bateu na peça' });
  s.baixa(1, s.M1);
  s.registrar({ tipo: 'AJUSTE', quantidade: -1, observacao: 'contagem' });
  return s;
}

test('a ficha traz quem lançou, a observação, os nomes e o valor', function () {
  var s = comRegistros();
  var r = s.app.listarRegistros(s.token, { tipo: 'BAIXA', motivo: 'quebra' });
  assert.strictEqual(r.total, 1);
  var f = r.registros[0];
  assert.strictEqual(f.usuario, 'dono');
  assert.strictEqual(f.observacao, 'bateu na peça');
  assert.strictEqual(f.item, 'Broca 8 mm');
  assert.strictEqual(f.codigo, '0001');
  assert.strictEqual(f.maquina, 'M1');
  assert.strictEqual(f.maquina_uso, 'M1');
  assert.strictEqual(f.turno, 'noite');
  assert.strictEqual(f.valor, 10);
  assert.ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(f.data_hora), f.data_hora);
  assert.strictEqual(f.estornado, false);
});

test('filtra por tipo, local (em qualquer coluna), quem lançou e categoria; do mais novo para o mais antigo', function () {
  var s = comRegistros();
  var todos = s.app.listarRegistros(s.token, {});
  assert.strictEqual(todos.total, 5);
  assert.strictEqual(todos.registros[0].tipo, 'AJUSTE'); // o último lançado vem primeiro
  // M1 aparece no Em uso (maquina_id) e nas duas baixas.
  assert.strictEqual(s.app.listarRegistros(s.token, { local_id: s.M1 }).total, 3);
  assert.strictEqual(s.app.listarRegistros(s.token, { usuario_id: 1 }).total, 5);
  assert.strictEqual(s.app.listarRegistros(s.token, { usuario_id: 99 }).total, 0);
  assert.strictEqual(s.app.listarRegistros(s.token, { categoria_id: 2 }).total, 5);
  assert.strictEqual(s.app.listarRegistros(s.token, { categoria_id: 3 }).total, 0);
  // '' não filtra; null quer dizer "vazio" (baixa sem turno).
  assert.strictEqual(s.app.listarRegistros(s.token, { tipo: 'BAIXA', turno: '' }).total, 2);
  assert.strictEqual(s.app.listarRegistros(s.token, { tipo: 'BAIXA', turno: 'dia' }).total, 1);
  assert.strictEqual(s.app.listarRegistros(s.token, { tipo: 'BAIXA', turno: 'noite' }).total, 1);
});

test('estornado aparece marcado; com as regras dos relatórios, sai da lista', function () {
  var s = comRegistros();
  var baixa = s.app.listarRegistros(s.token, { tipo: 'BAIXA', motivo: 'quebra' }).registros[0];
  s.app.estornarMovimento(s.token, baixa.id, 'lançado errado', 'est-1');
  var semRegras = s.app.listarRegistros(s.token, { tipo: 'BAIXA', motivo: 'quebra' });
  assert.strictEqual(semRegras.registros[0].estornado, true);
  assert.strictEqual(semRegras.registros[0].estorno.observacao, 'lançado errado');
  assert.strictEqual(s.app.listarRegistros(s.token, { tipo: 'ESTORNO' }).registros[0].estorno_de_id, baixa.id);
  assert.strictEqual(s.app.listarRegistros(s.token, { regras_de_relatorio: true, motivo: 'quebra' }).total, 0);
  // Com as regras, o tipo padrão é BAIXA: entrada, em uso e ajuste ficam fora.
  assert.strictEqual(s.app.listarRegistros(s.token, { regras_de_relatorio: true }).total, 1);
});

test('período e mês; data inicial depois da final dá erro', function () {
  var s = comRegistros();
  assert.strictEqual(s.app.listarRegistros(s.token, { inicio: '2000-01-01', fim: '2000-01-31' }).total, 0);
  assert.strictEqual(s.app.listarRegistros(s.token, { inicio: '2000-01-01', fim: '2099-12-31' }).total, 5);
  assert.throws(function () { s.app.listarRegistros(s.token, { inicio: '2026-12-10', fim: '2026-12-01' }); }, /depois da final/);
});

test('mostra no máximo 500, mas os totais contam todos', function () {
  var s = cenario();
  s.entrada(1000);
  for (var i = 0; i < 520; i++) s.emUso(1);
  var r = s.app.listarRegistros(s.token, { tipo: 'EM_USO' });
  assert.strictEqual(r.total, 520);
  assert.strictEqual(r.mostrando, 500);
  assert.strictEqual(r.registros.length, 500);
  assert.strictEqual(r.quantidade, 520);
});

test('com a base de exemplo, a soma da lista bate com cada número dos relatórios', function () {
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  var periodo = { inicio: '2000-01-01', fim: '2099-12-31' };
  var ferramentas = s.app.gerarRelatorioFerramentas(s.token, periodo);
  assert.ok(ferramentas.total_baixas > 0);
  ferramentas.meses.forEach(function (m) {
    ['desgaste', 'quebra', 'extravio', 'consumo'].forEach(function (motivo) {
      var lista = s.app.listarRegistros(s.token, Object.assign({ regras_de_relatorio: true, mes: m.mes, motivo: motivo }, periodo));
      assert.strictEqual(lista.quantidade, m[motivo], m.mes + ' ' + motivo);
    });
  });
  var maquinas = s.app.gerarRelatorioMaquinas(s.token, periodo);
  maquinas.por_maquina.forEach(function (l) {
    var id = l.maquina_uso_id === '' ? null : l.maquina_uso_id; // "Não identificada" = vazio
    var lista = s.app.listarRegistros(s.token, Object.assign({ regras_de_relatorio: true, maquina_uso_id: id }, periodo));
    assert.strictEqual(lista.quantidade, l.quantidade, l.maquina);
    assert.strictEqual(lista.valor, Math.round(l.valor * 100) / 100, l.maquina);
  });
});
