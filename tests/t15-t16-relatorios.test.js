// Relatórios (seção 8): Ferramentas e insumos, Máquinas e justificativa de compra.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;

test.afterEach(function () { carregar.definirAgora(null); });

/** Baixas em novembro e dezembro, em máquinas, turnos e motivos diferentes. */
function comBaixas() {
  carregar.definirAgora('2026-11-10T13:00:00Z');
  var s = cenario();
  s.entrada(20);
  s.emUso(6, s.M1);
  s.baixa(1, s.M1);
  carregar.definirAgora('2026-12-10T13:00:00Z');
  s.emUso(4, s.USO_COMUM);
  s.baixa(2, s.M1, { motivo: 'quebra', turno: 'noite' });
  s.baixa(1, s.USO_COMUM, { maquina_uso_id: s.M2, motivo: 'quebra', turno: 'noite' });
  s.baixa(1, s.USO_COMUM, { maquina_uso_id: 'NAO_IDENTIFICADO', turno: 'não identificado', motivo: 'extravio' });
  var e = s.baixa(1, s.M1);
  s.app.estornarMovimento(s.token, e.movimento.id, 'erro', 'x'); // estornado fica fora
  return s;
}

test('Ferramentas: baixas por mês e motivo, por item, por motivo e máquina, por turno; números batem', function () {
  var s = comBaixas();
  var r = s.app.gerarRelatorioFerramentas(s.token, {});
  assert.strictEqual(r.total_baixas, 5);
  // Só as contagens: o "parcial" de cada mês depende de hoje e é testado no t08 (D27).
  var meses = JSON.parse(JSON.stringify(r.meses.map(function (m) { return { mes: m.mes, baixas: m.baixas, desgaste: m.desgaste, quebra: m.quebra, extravio: m.extravio }; })));
  assert.deepStrictEqual(meses, [
    { mes: '2026-11', baixas: 1, desgaste: 1, quebra: 0, extravio: 0 },
    { mes: '2026-12', baixas: 4, desgaste: 0, quebra: 3, extravio: 1 }
  ]);
  assert.strictEqual(r.baixas_por_item[0].item, 'Broca 8 mm');
  assert.strictEqual(r.baixas_por_item[0].valor, 50);
  var m1 = r.por_maquina.filter(function (l) { return l.maquina === 'M1'; })[0];
  assert.strictEqual(m1.motivos.quebra, 2);
  var semMaquina = r.por_maquina.filter(function (l) { return l.maquina === 'Não identificada'; })[0];
  assert.strictEqual(semMaquina.quantidade, 1);
  var noite = r.baixas_por_turno.filter(function (l) { return l.turno === 'noite'; })[0];
  assert.strictEqual(noite.quantidade, 3);
  assert.strictEqual(noite.turno_texto, 'Noite');

  var dezembro = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-12-01', fim: '2026-12-31' });
  assert.strictEqual(dezembro.total_baixas, 4);
  assert.strictEqual(s.app.gerarRelatorioFerramentas(s.token, { categoria_id: 1 }).total_baixas, 0);
  assert.strictEqual(s.app.gerarRelatorioFerramentas(s.token, { item_id: 1 }).total_baixas, 5);
  assert.throws(function () { s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-12-10', fim: '2026-12-01' }); }, /depois da final/);
});

test('Máquinas: baixas e R$ por máquina de uso, motivo, categoria e turno, sem operador; filtros de setor e máquina', function () {
  var s = comBaixas();
  var r = s.app.gerarRelatorioMaquinas(s.token, {});
  assert.strictEqual(r.total_baixas, 5);
  assert.strictEqual(r.valor_baixas, 50);
  var porMaquina = {};
  r.por_maquina.forEach(function (l) { porMaquina[l.maquina] = l.quantidade; });
  assert.deepStrictEqual(porMaquina, { M1: 3, M2: 1, 'Não identificada': 1 });
  assert.strictEqual(r.por_categoria[0].categoria, 'Broca / Ponta');
  assert.strictEqual(r.por_operador, undefined); // registrar por funcionário é contra a norma (D16)
  assert.strictEqual(r.por_motivo[0].motivo, 'quebra');

  assert.strictEqual(s.app.gerarRelatorioMaquinas(s.token, { setor: 'Torno CNC' }).total_baixas, 1);
  assert.strictEqual(s.app.gerarRelatorioMaquinas(s.token, { maquina_id: s.M1 }).total_baixas, 3);
});

test('tempos médios dos pedidos feitos no período', function () {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = cenario();
  s.app.criarPedido(s.token, { data_pedido: '2026-11-01', itens: [{ item_id: 1, qtd_pedida: 5 }] }, 'p1');
  s.app.criarPedido(s.token, { data_pedido: '2026-11-10', itens: [{ item_id: 1, qtd_pedida: 5 }] }, 'p2');
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: 1, qtd_aprovada: 5 }], '2026-11-05', 'a1');
  s.app.aprovarLinhas(s.token, [{ pedido_item_id: 2, qtd_aprovada: 5 }], '2026-11-20', 'a2');
  s.app.registrarEntrega(s.token, 1, 2, '2026-11-15', 'e1');
  s.app.registrarEntrega(s.token, 1, 3, '2026-11-25', 'e2');
  var t = s.app.gerarRelatorioFerramentas(s.token, {}).tempos;
  assert.strictEqual(t.aprovacao_media_dias, 7);          // (4 + 10) / 2
  assert.strictEqual(t.primeira_entrega_media_dias, 10);  // só a linha que já recebeu
  assert.strictEqual(t.completo_media_dias, 24);          // 01/11 até 25/11
});

test('justificativa reproduz o exemplo da seção 8 (pedir 10, e não 5), com estoque total', function () {
  carregar.definirAgora('2026-11-16T12:00:00Z');
  var s = cenario();
  s.app.salvarCadastro(s.token, 'itens', { id: 1, codigo: '0001', categoria_id: 2, descricao: 'Broca 8 mm', fornecedor: 'Fornecedor Alfa', valor_unitario: 10, estoque_minimo: 2 });
  s.entrada(12);
  s.emUso(8);
  [2, 5, 9, 12, 16, 20, 24, 28].forEach(function (d) {
    carregar.definirAgora(new Date(Date.parse('2026-11-16T12:00:00Z') + d * 86400000));
    s.baixa(1);
  });
  carregar.definirAgora('2026-12-16T12:00:00Z');
  var lista = s.app.justificativaCompra(s.token);
  assert.strictEqual(lista.itens[0].sugerido, 10);
  assert.strictEqual(lista.itens[0].estoque_total, 4);
  assert.strictEqual(lista.itens[0].fornecedor, 'Fornecedor Alfa');
  assert.strictEqual(lista.itens[0].indicador.nivel, 'perto'); // 4 <= 2 + 2
  var d = s.app.detalheJustificativa(s.token, 1, 5);
  assert.strictEqual(d.conta.previsto, 12);
  assert.strictEqual(d.conta.sugerido, 10);
  assert.strictEqual(Math.round(d.conta.cobertura_sugerido), 45);
  assert.strictEqual(Math.round(d.comparacao.cobertura_dias), 26);
  assert.strictEqual(d.meses.length, 6);
  assert.strictEqual(d.meses[5].mes, '2026-12');
  assert.strictEqual(d.meses[4].baixas + d.meses[5].baixas, 8);
});

test('relatórios exigem sessão', function () {
  var s = cenario();
  assert.throws(function () { s.app.gerarRelatorioFerramentas('', {}); }, /SESSAO/);
  assert.throws(function () { s.app.gerarRelatorioMaquinas('', {}); }, /SESSAO/);
  assert.throws(function () { s.app.justificativaCompra(''); }, /SESSAO/);
  assert.throws(function () { s.app.detalheJustificativa('', 1); }, /SESSAO/);
});
