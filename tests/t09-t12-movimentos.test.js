// Registros (seção 3 e 5): entrada, em uso, transferência, baixa, ajuste e estorno.
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;

test('entrada e ajuste mostram o novo saldo; ajuste exige observação', function () {
  var s = cenario();
  var r = s.entrada('10');
  assert.strictEqual(r.saldo.estoque, 10);
  assert.strictEqual(r.saldo.total, 10);
  assert.strictEqual(r.movimento.origem, 'NORMAL');
  assert.strictEqual(r.movimento.usuario_id, 1);
  assert.strictEqual(r.item.total, 10); // item completo para a tela trocar na lista
  assert.throws(function () { s.registrar({ tipo: 'AJUSTE', quantidade: -1 }); }, /observação/);
  assert.strictEqual(s.registrar({ tipo: 'AJUSTE', quantidade: -1, observacao: 'contagem' }).saldo.estoque, 9);
  assert.throws(function () { s.registrar({ tipo: 'AJUSTE', quantidade: -10, observacao: 'x' }); }, /ficaria em -1/);
});

test('o valor unitário do cadastro é copiado no movimento; entrada com outro valor atualiza o cadastro', function () {
  var s = cenario();
  assert.strictEqual(s.entrada(2).movimento.valor_unitario, 10);
  var r = s.entrada(3, { valor_unitario: '12,50' });
  assert.strictEqual(r.movimento.valor_unitario, 12.5);
  assert.strictEqual(r.item.valor_unitario, 12.5);
  assert.strictEqual(r.item.valor_total, 62.5);
  assert.strictEqual(s.emUso(1).movimento.valor_unitario, 12.5);
  assert.throws(function () { s.entrada(1, { valor_unitario: 'abc' }); }, /valor unitário/);
});

test('em uso tira do estoque e coloca no local; exige local e origem', function () {
  var s = cenario();
  s.entrada(10);
  var r = s.emUso(3);
  assert.strictEqual(r.saldo.estoque, 7);
  assert.strictEqual(r.saldo.em_uso, 3);
  assert.strictEqual(r.saldo.total, 10);
  assert.strictEqual(r.saldo.locais[0].titulo, 'M1');
  assert.strictEqual(r.item.locais_texto, 'M1');
  assert.throws(function () { s.registrar({ tipo: 'EM_USO', quantidade: 1, maquina_id: s.M1 }); }, /Estoque ou Entrada direta/);
  assert.throws(function () { s.registrar({ tipo: 'EM_USO', quantidade: 1, procedencia: 'ESTOQUE' }); }, /máquina ou o uso comum/);
  assert.throws(function () { s.emUso(8); }, /maior que o que está em estoque \(7\)/);
});

test('entrada direta: chegou e foi direto para Em uso, sem tirar do estoque', function () {
  var s = cenario();
  var r = s.emUso(4, s.USO_COMUM, 'ENTRADA_DIRETA');
  assert.strictEqual(r.saldo.estoque, 0);
  assert.strictEqual(r.saldo.em_uso, 4);
  assert.strictEqual(r.item.locais_texto, 'Uso comum');
  assert.strictEqual(r.movimento.procedencia, 'ENTRADA_DIRETA');
});

test('transferência entre quaisquer locais (máquina e uso comum) não mexe no estoque', function () {
  var s = cenario();
  s.entrada(5);
  s.emUso(3, s.USO_COMUM);
  var t = s.registrar({ tipo: 'TRANSFERENCIA', quantidade: 2, maquina_id: s.USO_COMUM, maquina_destino_id: s.M2 });
  assert.strictEqual(t.saldo.estoque, 2);
  assert.strictEqual(t.saldo.em_uso, 3);
  assert.strictEqual(t.movimento.turno, ''); // transferência não tem turno
  assert.throws(function () { s.registrar({ tipo: 'TRANSFERENCIA', quantidade: 1, maquina_id: s.M2, maquina_destino_id: s.M2 }); }, /diferente/);
  assert.throws(function () { s.registrar({ tipo: 'TRANSFERENCIA', quantidade: 3, maquina_id: s.M2, maquina_destino_id: s.M1 }); }, /maior que o saldo em M2 \(2\)/);
});

test('baixa de uma máquina: a máquina de uso é a própria origem; pede turno e motivo, sem operador', function () {
  var s = cenario();
  s.entrada(10);
  s.emUso(3);
  assert.throws(function () { s.baixa(1, s.M1, { motivo: '' }); }, /motivo/);
  assert.throws(function () { s.baixa(1, s.M1, { turno: '' }); }, /turno/);
  assert.throws(function () { s.baixa(4); }, /maior que o saldo em M1 \(3\)/);
  var b = s.baixa(2, s.M1, { motivo: 'Desgaste' });
  assert.strictEqual(b.saldo.baixas, 2);
  assert.strictEqual(b.saldo.estoque, 7);
  assert.strictEqual(b.saldo.total, 8);
  assert.strictEqual(b.movimento.motivo, 'desgaste');
  assert.strictEqual(b.movimento.maquina_uso_id, s.M1);
  assert.strictEqual(b.movimento.operador_id, undefined); // não existe mais (D16)
});

test('baixa do uso comum pede a máquina onde estava sendo usada (ou "Não identificada")', function () {
  var s = cenario();
  s.emUso(3, s.USO_COMUM, 'ENTRADA_DIRETA');
  assert.throws(function () { s.baixa(1, s.USO_COMUM); }, /máquina onde a ferramenta estava/);
  assert.throws(function () { s.baixa(1, s.USO_COMUM, { maquina_uso_id: s.USO_COMUM }); }, /não um local de uso comum/);
  assert.strictEqual(s.baixa(1, s.USO_COMUM, { maquina_uso_id: s.M2 }).movimento.maquina_uso_id, s.M2);
  var ni = s.baixa(1, s.USO_COMUM, { maquina_uso_id: 'NAO_IDENTIFICADO', turno: 'NAO_IDENTIFICADO', motivo: 'extravio' });
  assert.strictEqual(ni.movimento.maquina_uso_id, '');
  assert.strictEqual(ni.movimento.turno, 'não identificado');
});

test('baixa do estoque (extravio no almoxarifado) tira do que está em estoque e também pede a máquina', function () {
  var s = cenario();
  s.entrada(2);
  assert.throws(function () { s.baixa(1, 'ESTOQUE', { motivo: 'extravio' }); }, /máquina onde a ferramenta estava/);
  var b = s.baixa(1, 'ESTOQUE', { motivo: 'extravio', maquina_uso_id: 'NAO_IDENTIFICADO', turno: 'não identificado' });
  assert.strictEqual(b.saldo.estoque, 1);
  assert.strictEqual(b.movimento.maquina_id, '');
  assert.strictEqual(b.movimento.maquina_uso_id, '');
  assert.strictEqual(s.baixa(1, 'ESTOQUE', { maquina_uso_id: s.M2 }).movimento.maquina_uso_id, s.M2);
  assert.throws(function () { s.baixa(1, 'ESTOQUE', { maquina_uso_id: s.M1 }); }, /maior que o que está em estoque \(0\)/);
  assert.throws(function () { s.registrar({ tipo: 'BAIXA', quantidade: 1, turno: 'dia', motivo: 'quebra' }); }, /origem da baixa/);
});

test('item ou local desativado são recusados', function () {
  var s = cenario();
  s.entrada(5);
  s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'M3', setor: 'Radiais' });
  s.app.desativarCadastro(s.token, 'maquinas', 4);
  assert.throws(function () { s.emUso(1, 4); }, /M3 está desativado/);
  s.emUso(1);
  s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Pastilha velha' });
  s.app.desativarCadastro(s.token, 'itens', 2);
  assert.throws(function () { s.registrar({ item_id: 2, tipo: 'ENTRADA', quantidade: 1 }); }, /desativado/);
});

test('local com ferramenta não é desativado; item só é desativado com estoque total zero', function () {
  var s = cenario();
  s.entrada(2);
  assert.throws(function () { s.app.desativarCadastro(s.token, 'itens', 1); }, /2 em estoque e 0 em uso/);
  s.emUso(1);
  assert.throws(function () { s.app.desativarCadastro(s.token, 'maquinas', s.M1); }, /1 ferramenta/);
  s.baixa(1);
  s.baixa(1, 'ESTOQUE', { maquina_uso_id: 'NAO_IDENTIFICADO' });
  assert.ok(s.app.desativarCadastro(s.token, 'itens', 1).ok);
});

test('estorno copia o original, volta o saldo e não estorna duas vezes nem estorno', function () {
  var s = cenario();
  s.entrada(5);
  var uso = s.emUso(2);
  var est = s.app.estornarMovimento(s.token, uso.movimento.id, 'máquina errada', 'e1');
  assert.strictEqual(est.saldo.estoque, 5);
  assert.strictEqual(est.saldo.locais.length, 0);
  assert.strictEqual(est.movimento.maquina_id, s.M1);
  assert.strictEqual(est.movimento.procedencia, 'ESTOQUE');
  assert.strictEqual(est.movimento.quantidade, 2);
  assert.throws(function () { s.app.estornarMovimento(s.token, uso.movimento.id, 'de novo', 'e2'); }, /já foi estornado/);
  assert.throws(function () { s.app.estornarMovimento(s.token, est.movimento.id, 'x', 'e3'); }, /estorno não pode/);
  assert.throws(function () { s.app.estornarMovimento(s.token, 1, '', 'e4'); }, /observação/);
});

test('estornar uma entrada cujas unidades já foram usadas é recusado', function () {
  var s = cenario();
  var entrada = s.entrada(3);
  s.emUso(2);
  assert.throws(function () { s.app.estornarMovimento(s.token, entrada.movimento.id, 'erro', 'e1'); }, /Não dá para estornar/);
});

test('toque duplo em Salvar (mesmo id_requisicao) grava uma vez', function () {
  var s = cenario();
  s.registrar({ tipo: 'ENTRADA', quantidade: 3, id_requisicao: 'igual' });
  var r = s.registrar({ tipo: 'ENTRADA', quantidade: 3, id_requisicao: 'igual' });
  assert.match(r.mensagem, /já estava salvo/);
  assert.strictEqual(r.saldo.estoque, 3);
});

test('dois aparelhos tirando a última unidade: só um consegue', function () {
  var s = cenario();
  s.entrada(1);
  s.emUso(1);
  assert.throws(function () { s.emUso(1, s.M2); }, /maior que o que está em estoque \(0\)/);
});

test('observação começando com "=" é gravada como texto', function () {
  var s = cenario();
  s.entrada(1, { observacao: '=HYPERLINK("x")' });
  s.app.CACHE_TABELAS_ = {};
  assert.strictEqual(s.app.lerTabela_('movimentos')[0].observacao, '=HYPERLINK("x")');
});

test('registrar exige sessão', function () {
  var s = cenario();
  assert.throws(function () { s.app.registrarMovimento('', { tipo: 'ENTRADA', item_id: 1, quantidade: 1 }); }, /SESSAO/);
  assert.throws(function () { s.app.estornarMovimento('', 1, 'x'); }, /SESSAO/);
});
