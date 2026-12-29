// Cálculos puros (Calculos.js): saldos, estoque total, indicador, valores, justificativa e pedidos.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

var C = carregar.carregarApp(); // só as funções puras são usadas aqui
var DIA = 24 * 3600 * 1000;
var HOJE = new Date('2026-12-16T12:00:00Z');
function diasAtras(n) { return new Date(HOJE.getTime() - n * DIA); }

var id = 0;
function mov(tipo, q, extra) {
  id++;
  return Object.assign({ id: id, tipo: tipo, item_id: 1, quantidade: q, maquina_id: '', origem: 'NORMAL', data_hora: diasAtras(1) }, extra || {});
}
function saldo(movs) { return C.saldosPorItem_(movs)['1'] || C.saldoVazio_(); }

test('sequência: entrada, em uso, transferência, baixa, ajuste e estorno', function () {
  var movs = [mov('ENTRADA', 10), mov('EM_USO', 3, { maquina_id: 1, procedencia: 'ESTOQUE' })];
  assert.strictEqual(saldo(movs).estoque, 7);
  assert.strictEqual(saldo(movs).locais['1'], 3);
  assert.strictEqual(C.estoqueTotal_(saldo(movs)), 10); // em uso continua no estoque total

  movs.push(mov('TRANSFERENCIA', 1, { maquina_id: 1, maquina_destino_id: 2 }));
  assert.deepStrictEqual([saldo(movs).locais['1'], saldo(movs).locais['2'], saldo(movs).estoque], [2, 1, 7]);

  var baixa = mov('BAIXA', 2, { maquina_id: 1 });
  movs.push(baixa);
  assert.strictEqual(saldo(movs).locais['1'], undefined); // zerado some da lista
  assert.strictEqual(saldo(movs).baixas, 2);
  assert.strictEqual(C.estoqueTotal_(saldo(movs)), 8);

  movs.push(mov('AJUSTE', -1));
  assert.strictEqual(saldo(movs).estoque, 6);

  movs.push(mov('ESTORNO', 2, { estorno_de_id: baixa.id }));
  assert.strictEqual(saldo(movs).locais['1'], 2);
  assert.strictEqual(saldo(movs).baixas, 0);
});

test('entrada direta vai para Em uso sem passar pelo estoque e conta no total', function () {
  var movs = [mov('EM_USO', 4, { maquina_id: 2, procedencia: 'ENTRADA_DIRETA' })];
  assert.strictEqual(saldo(movs).estoque, 0);
  assert.strictEqual(C.totalEmUso_(saldo(movs)), 4);
  assert.strictEqual(C.estoqueTotal_(saldo(movs)), 4);
  assert.ok(C.conferirSaldos_([], { tipo: 'EM_USO', item_id: 1, quantidade: 4, maquina_id: 2, procedencia: 'ENTRADA_DIRETA' }));
});

test('baixa do estoque tira do que está em estoque; baixa de um local tira do local', function () {
  var movs = [mov('ENTRADA', 5), mov('EM_USO', 2, { maquina_id: 3, procedencia: 'ESTOQUE' }), mov('BAIXA', 1)];
  assert.strictEqual(saldo(movs).estoque, 2);
  movs.push(mov('BAIXA', 1, { maquina_id: 3 }));
  assert.strictEqual(saldo(movs).locais['3'], 1);
  assert.strictEqual(saldo(movs).baixas, 2);
});

test('indicador compara o estoque total com o mínimo e a margem', function () {
  assert.deepStrictEqual([9, 10, 12, 13].map(function (e) { return C.indicadorEstoque_(e, 10, 2).nivel; }),
    ['abaixo', 'perto', 'perto', 'acima']);
  assert.strictEqual(C.indicadorEstoque_(12, 10, 0).cor, 'azul');
  assert.strictEqual(C.indicadorEstoque_(0, '', 2).cor, 'cinza');
  assert.strictEqual(C.margemDoItem_({ margem_alerta: '' }, { margem_alerta: 2 }), 2);
  assert.strictEqual(C.margemDoItem_({ margem_alerta: 0 }, { margem_alerta: 2 }), 0);
});

test('quantidade: zero, negativa (fora do ajuste), decimal ou vazia são recusadas', function () {
  ['0', '-1', '1.5', '2,5', '', null, 'abc'].forEach(function (v) {
    assert.throws(function () { C.conferirQuantidade_('EM_USO', v); }, /./, String(v));
  });
  assert.strictEqual(C.conferirQuantidade_('AJUSTE', '-3'), -3);
  assert.throws(function () { C.conferirQuantidade_('AJUSTE', '0'); });
  assert.strictEqual(C.conferirQuantidade_('ENTRADA', ' 4 '), 4);
});

test('valor unitário aceita vírgula, ponto de milhar e R$; recusa 3 casas e negativo', function () {
  assert.strictEqual(C.conferirValor_('12,50'), 12.5);
  assert.strictEqual(C.conferirValor_('R$ 1.234,56'), 1234.56);
  assert.strictEqual(C.conferirValor_('7.5'), 7.5);
  assert.strictEqual(C.conferirValor_(''), '');
  assert.throws(function () { C.conferirValor_('1,234'); });
  assert.throws(function () { C.conferirValor_('-2'); });
  assert.strictEqual(C.valorDe_(3, 12.5), 37.5);
  assert.strictEqual(C.valorDe_(3, ''), 0);
});

test('bloqueios de saldo: em uso > estoque, baixa/transferência > local, mesmo local, ajuste negativo demais', function () {
  var movs = [mov('ENTRADA', 2), mov('EM_USO', 1, { maquina_id: 1, procedencia: 'ESTOQUE' })];
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'EM_USO', item_id: 1, quantidade: 2, maquina_id: 1, procedencia: 'ESTOQUE' }); }, /Entrada direta/);
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'BAIXA', item_id: 1, quantidade: 2, maquina_id: 1 }); }, /maior que o saldo/);
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'BAIXA', item_id: 1, quantidade: 2, maquina_id: '' }); }, /maior que o que está em estoque/);
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'TRANSFERENCIA', item_id: 1, quantidade: 2, maquina_id: 1, maquina_destino_id: 2 }); }, /maior que o saldo/);
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'TRANSFERENCIA', item_id: 1, quantidade: 1, maquina_id: 1, maquina_destino_id: 1 }); }, /diferente/);
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'AJUSTE', item_id: 1, quantidade: -2 }); }, /ficaria em -1/);
  assert.ok(C.conferirSaldos_(movs, { tipo: 'BAIXA', item_id: 1, quantidade: 1, maquina_id: 1 }));
});

test('estornar uma entrada cujas unidades já foram usadas é recusado; estornar duas vezes também', function () {
  var entrada = mov('ENTRADA', 3);
  var movs = [entrada, mov('EM_USO', 2, { maquina_id: 1, procedencia: 'ESTOQUE' })];
  assert.throws(function () { C.conferirSaldos_(movs, { tipo: 'ESTORNO', item_id: 1, quantidade: 3 }, entrada); }, /Não dá para estornar/);
  var outra = mov('ENTRADA', 1);
  movs.push(outra, mov('ESTORNO', 1, { estorno_de_id: outra.id }));
  assert.match(C.motivoParaNaoEstornar_(outra, movs), /já foi estornado/);
  assert.match(C.motivoParaNaoEstornar_(movs[3], movs), /estorno não pode/);
});

/* ---------- Pedidos ---------- */

test('status e pendente de uma linha de pedido: pendente = aprovado - entregue', function () {
  var linha = { status: 'APROVADO', qtd_pedida: 10, qtd_aprovada: 8, entregas: [{ quantidade: 3, data_entrega: diasAtras(5) }] };
  assert.strictEqual(C.resumoLinha_(linha).pendente, 5);
  assert.strictEqual(C.statusDaLinha_(linha, 3), 'PARCIAL');
  assert.strictEqual(C.statusDaLinha_(linha, 8), 'CONCLUIDO');
  assert.strictEqual(C.statusDaLinha_(linha, 0), 'APROVADO');
  assert.strictEqual(C.statusDaLinha_({ status: 'PEDIDO', qtd_aprovada: '' }, 0), 'PEDIDO');
  assert.strictEqual(C.statusDaLinha_({ status: 'CANCELADO', qtd_aprovada: 8 }, 3), 'CANCELADO');
  // Aguardando aprovação não conta como pendente (D09).
  assert.strictEqual(C.quantidadePendente_([{ status: 'PEDIDO', qtd_pedida: 6, entregas: [] }, linha]), 5);
});

test('tempos médios: pedido até aprovação, aprovação até 1ª entrega e pedido até completo', function () {
  var linhas = [
    { status: 'CONCLUIDO', qtd_aprovada: 4, data_pedido: diasAtras(40), data_aprovacao: diasAtras(36),
      entregas: [{ quantidade: 2, data_entrega: diasAtras(26) }, { quantidade: 2, data_entrega: diasAtras(20) }] },
    { status: 'PARCIAL', qtd_aprovada: 4, data_pedido: diasAtras(30), data_aprovacao: diasAtras(28), entregas: [{ quantidade: 1, data_entrega: diasAtras(20) }] },
    { status: 'CANCELADO', qtd_aprovada: 4, data_pedido: diasAtras(30), data_aprovacao: diasAtras(10), entregas: [] }
  ];
  var t = C.temposMedios_(linhas);
  assert.strictEqual(t.aprovacao_media_dias, 3);
  assert.strictEqual(t.primeira_entrega_media_dias, 9);
  assert.strictEqual(t.completo_media_dias, 20);
  assert.strictEqual(t.linhas_completo, 1);
});

test('prazo: menos de 3 itens concluídos usa o config; 3 concluídos em 20, 30 e 40 dias dão 30', function () {
  var concluida = function (dias) {
    return { status: 'CONCLUIDO', qtd_aprovada: 1, data_pedido: diasAtras(100), entregas: [{ quantidade: 1, data_entrega: diasAtras(100 - dias) }] };
  };
  assert.strictEqual(C.prazoEntrega_([concluida(20), concluida(40)], 30).fonte, 'config');
  var p = C.prazoEntrega_([concluida(20), concluida(30), concluida(40)], 99);
  assert.strictEqual(p.dias, 30);
  assert.strictEqual(p.fonte, 'media');
});

/* ---------- Justificativa (seção 8) ---------- */

var CONFIG = { janela_consumo_dias: 90, prazo_entrega_dias: 30, intervalo_pedidos_dias: 15, incluir_simulado: 'não' };

function exemploSecao8(extra) {
  // 8 baixas em 30 dias, período de 45 dias, mínimo 2, estoque total 4, nada pendente.
  var movs = [mov('ENTRADA', 12, { data_hora: diasAtras(30) })];
  for (var i = 0; i < 8; i++) movs.push(mov('BAIXA', 1, { data_hora: diasAtras(28 - i * 3) }));
  return Object.assign({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 4, estoque_minimo: 2, config: CONFIG }, extra || {});
}

test('exemplo da seção 8: previsto 12, sugerido 10; cobertura 45 dias com 10 e cerca de 26 com 5', function () {
  var conta = C.calcularJustificativa_(exemploSecao8());
  assert.strictEqual(conta.dias_historico, 30);
  assert.strictEqual(conta.baixas, 8);
  assert.strictEqual(conta.periodo, 45);
  assert.strictEqual(conta.previsto, 12);
  assert.strictEqual(conta.sugerido, 10);
  assert.ok(Math.abs(C.coberturaDias_(conta, 10) - 45) < 1e-9);
  assert.strictEqual(Math.round(C.coberturaDias_(conta, 5)), 26);
  assert.strictEqual(conta.avisos.length, 0);
});

test('Em uso não é consumo: só a baixa entra na justificativa (D05)', function () {
  var movs = [mov('ENTRADA', 10, { data_hora: diasAtras(60) }), mov('EM_USO', 6, { maquina_id: 1, procedencia: 'ESTOQUE', data_hora: diasAtras(20) })];
  var conta = C.calcularJustificativa_({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 10, estoque_minimo: 2, config: CONFIG });
  assert.strictEqual(conta.baixas, 0);
  assert.strictEqual(C.coberturaDias_(conta, 10), null);
  assert.ok(conta.avisos.indexOf('sem consumo registrado') >= 0);
});

test('item sem nenhum movimento não quebra (dias_historico mínimo 1)', function () {
  var conta = C.calcularJustificativa_({ hoje: HOJE, movimentos: [], linhas: [], estoque_total: 0, estoque_minimo: 10, config: CONFIG });
  assert.strictEqual(conta.dias_historico, 1);
  assert.strictEqual(conta.sugerido, 10);
});

test('pendente maior que a necessidade: sugerido 0', function () {
  var conta = C.calcularJustificativa_(exemploSecao8({ linhas: [
    { status: 'PEDIDO', qtd_pedida: 6, entregas: [] },
    { status: 'APROVADO', qtd_pedida: 20, qtd_aprovada: 16, entregas: [{ quantidade: 2, data_entrega: diasAtras(2) }] },
    { status: 'CANCELADO', qtd_pedida: 50, qtd_aprovada: 50, entregas: [] }
  ] }));
  assert.strictEqual(conta.pendente, 14);
  assert.strictEqual(conta.sugerido, 0);
});

test('menos de 30 dias de histórico: aviso "média pouco confiável"', function () {
  var movs = [mov('ENTRADA', 5, { data_hora: diasAtras(10) }), mov('BAIXA', 2, { data_hora: diasAtras(5) })];
  var conta = C.calcularJustificativa_({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 3, estoque_minimo: 2, config: CONFIG });
  assert.strictEqual(conta.dias_historico, 10);
  assert.ok(conta.avisos[0].indexOf('média pouco confiável') === 0);
});

test('histórico limitado pela janela de 90 dias', function () {
  var movs = [mov('ENTRADA', 50, { data_hora: diasAtras(200) }), mov('BAIXA', 9, { data_hora: diasAtras(150) }), mov('BAIXA', 3, { data_hora: diasAtras(60) })];
  var conta = C.calcularJustificativa_({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 38, estoque_minimo: 2, config: CONFIG });
  assert.strictEqual(conta.dias_historico, 90);
  assert.strictEqual(conta.baixas, 3);
});

test('baixas CARGA_INICIAL e SIMULADO ficam fora da justificativa e dos relatórios, mas dentro do saldo', function () {
  var movs = [
    mov('AJUSTE', 10, { origem: 'CARGA_INICIAL', data_hora: diasAtras(40) }),
    mov('BAIXA', 2, { motivo: 'desgaste', origem: 'CARGA_INICIAL', data_hora: diasAtras(40) }),
    mov('BAIXA', 3, { motivo: 'quebra', origem: 'SIMULADO', data_hora: diasAtras(20) }),
    mov('BAIXA', 1, { motivo: 'desgaste', origem: 'NORMAL', data_hora: diasAtras(5) })
  ];
  assert.strictEqual(saldo(movs).estoque, 4);
  var conta = C.calcularJustificativa_({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 4, estoque_minimo: 2, config: CONFIG });
  assert.strictEqual(conta.baixas, 1);
  var r = C.calcularRelatorioFerramentas_(movs, [], {}, CONFIG);
  assert.strictEqual(r.total_baixas, 1);
  // Com incluir_simulado = sim (só na planilha de teste), o SIMULADO entra; CARGA_INICIAL nunca.
  var comSimulado = Object.assign({}, CONFIG, { incluir_simulado: 'sim' });
  assert.strictEqual(C.calcularJustificativa_({ hoje: HOJE, movimentos: movs, linhas: [], estoque_total: 4, estoque_minimo: 2, config: comSimulado }).baixas, 4);
});

/* ---------- Painel do Início (D15) ---------- */

test('painel: baixas do mês (zera no dia 1º), acumulado por dia no mês e motivos de 90 dias; estornos e carga inicial fora', function () {
  var hoje = new Date('2026-12-16T15:00:00Z');
  var dia = function (n) { return new Date(hoje.getTime() - n * DIA); };
  var estornada = mov('BAIXA', 5, { motivo: 'quebra', valor_unitario: 10, data_hora: dia(1) });
  var movs = [
    mov('BAIXA', 2, { motivo: 'desgaste', valor_unitario: 10, data_hora: dia(3) }),    // dezembro, último período
    mov('BAIXA', 1, { motivo: 'quebra', valor_unitario: 12.5, data_hora: dia(14) }),   // 02/12: dezembro
    mov('BAIXA', 3, { motivo: 'extravio', valor_unitario: 10, data_hora: dia(20) }),   // novembro
    mov('BAIXA', 4, { motivo: 'desgaste', valor_unitario: 10, data_hora: dia(89) }),   // primeiro período
    mov('BAIXA', 9, { motivo: 'desgaste', valor_unitario: 10, data_hora: dia(95) }),   // fora dos 90 dias
    mov('BAIXA', 7, { motivo: 'quebra', origem: 'CARGA_INICIAL', data_hora: dia(2) }), // carga inicial: fora
    mov('EM_USO', 6, { maquina_id: 1, procedencia: 'ESTOQUE', data_hora: dia(2) }),    // não é baixa
    estornada, mov('ESTORNO', 5, { estorno_de_id: estornada.id, data_hora: dia(1) })
  ];
  var p = C.calcularPainel_(movs, CONFIG, hoje);
  assert.strictEqual(p.baixas_mes.quantidade, 3);
  assert.strictEqual(p.baixas_mes.valor, 32.5);
  // Acumulado: 1 baixa em 02/12 e 2 em 13/12; um ponto por dia de 01/12 a 16/12.
  assert.strictEqual(p.acumulado_mes.length, 16);
  assert.strictEqual(p.acumulado_mes[0].data, '2026-12-01');
  assert.strictEqual(JSON.stringify(p.acumulado_mes.map(function (x) { return x.quantidade; })), "[0,1,1,1,1,1,1,1,1,1,1,1,3,3,3,3]");
  var motivos = {};
  p.por_motivo.forEach(function (m) { motivos[m.motivo] = m.quantidade; });
  assert.deepStrictEqual(motivos, { desgaste: 6, quebra: 1, extravio: 3, consumo: 0 });
  // Valor das baixas de 90 dias por item (quadro do Estoque): 20 + 12,50 + 30 + 40.
  assert.strictEqual(p.baixas_90_por_item[1], 102.5);
  // Dia 1º do mês seguinte: o valor do mês volta a zero.
  var janeiro = C.calcularPainel_(movs, CONFIG, new Date('2027-01-01T12:00:00Z'));
  assert.strictEqual(janeiro.baixas_mes.valor, 0);
  assert.strictEqual(JSON.stringify(janeiro.acumulado_mes), '[{"data":"2027-01-01","quantidade":0,"valor":0}]');
});

test('painel: R$ acumulado no mês e o mês anterior inteiro, para comparar no mesmo dia (D23)', function () {
  var hoje = new Date('2026-12-10T15:00:00Z');
  var movs = [
    mov('BAIXA', 2, { motivo: 'desgaste', valor_unitario: 10, data_hora: new Date('2026-12-02T15:00:00Z') }),
    mov('BAIXA', 1, { motivo: 'quebra', valor_unitario: 5, data_hora: new Date('2026-12-09T15:00:00Z') }),
    mov('BAIXA', 1, { motivo: 'desgaste', valor_unitario: 8, data_hora: new Date('2026-11-05T15:00:00Z') }),
    mov('BAIXA', 3, { motivo: 'desgaste', valor_unitario: 4, data_hora: new Date('2026-11-25T15:00:00Z') }),
    mov('BAIXA', 9, { motivo: 'desgaste', valor_unitario: 1, data_hora: new Date('2026-12-12T15:00:00Z') }) // depois de hoje: fora
  ];
  var p = C.calcularPainel_(movs, CONFIG, hoje);
  assert.strictEqual(p.baixas_mes.valor, 25);
  assert.strictEqual(p.acumulado_mes[1].valor, 20);   // 02/12
  assert.strictEqual(p.acumulado_mes[9].valor, 25);   // 10/12 (hoje)
  assert.strictEqual(p.acumulado_mes_anterior.length, 30); // novembro inteiro
  assert.strictEqual(p.acumulado_mes_anterior[0].data, '2026-11-01');
  assert.strictEqual(p.acumulado_mes_anterior[29].valor, 20);
  // Mesmo dia do mês passado: só a baixa de 05/11 (R$ 8) conta até 10/11.
  assert.strictEqual(p.baixas_mes.valor_anterior_mesmo_dia, 8);
});

test('painel: em 31 de março o mês passado (fevereiro, 28 dias) conta inteiro', function () {
  var movs = [mov('BAIXA', 1, { motivo: 'desgaste', valor_unitario: 7, data_hora: new Date('2027-02-28T15:00:00Z') })];
  var p = C.calcularPainel_(movs, CONFIG, new Date('2027-03-31T15:00:00Z'));
  assert.strictEqual(p.acumulado_mes_anterior.length, 28);
  assert.strictEqual(p.baixas_mes.valor_anterior_mesmo_dia, 7);
  // Em janeiro, o mês passado é dezembro do ano anterior.
  var jan = C.calcularPainel_([mov('BAIXA', 1, { motivo: 'quebra', valor_unitario: 3, data_hora: new Date('2026-12-01T15:00:00Z') })], CONFIG, new Date('2027-01-05T15:00:00Z'));
  assert.strictEqual(jan.acumulado_mes_anterior[0].data, '2026-12-01');
  assert.strictEqual(jan.baixas_mes.valor_anterior_mesmo_dia, 3);
});

/* ---------- Situação do item e relatórios (D23) ---------- */

test('parado: com estoque, sem baixa, Em uso nem transferência em 90 dias; item novo não conta', function () {
  var entrada = mov('ENTRADA', 5, { data_hora: diasAtras(200) });
  assert.strictEqual(C.situacaoDoItem_([entrada], saldo([entrada]), HOJE).parado, true);
  // Uma baixa há 30 dias tira o item da lista.
  var comBaixa = [entrada, mov('BAIXA', 1, { motivo: 'desgaste', data_hora: diasAtras(30) })];
  assert.strictEqual(C.situacaoDoItem_(comBaixa, saldo(comBaixa), HOJE).parado, false);
  // Uma baixa estornada não conta como uso.
  var estornada = mov('BAIXA', 1, { motivo: 'desgaste', data_hora: diasAtras(30) });
  var comEstorno = [entrada, estornada, mov('ESTORNO', 1, { estorno_de_id: estornada.id, data_hora: diasAtras(29) })];
  assert.strictEqual(C.situacaoDoItem_(comEstorno, saldo(comEstorno), HOJE).parado, true);
  // Item que entrou há 20 dias ainda não pode ser chamado de parado.
  var novo = mov('ENTRADA', 5, { data_hora: diasAtras(20) });
  assert.strictEqual(C.situacaoDoItem_([novo], saldo([novo]), HOJE).parado, false);
  // Sem estoque total, não há dinheiro parado.
  var zerado = [entrada, mov('AJUSTE', -5, { data_hora: diasAtras(150) })];
  assert.strictEqual(C.situacaoDoItem_(zerado, saldo(zerado), HOJE).parado, false);
});

test('último envio ao local: transferência renova a data; envio estornado não conta', function () {
  var dataDoEnvio = function (movs, local) { return new Date(saldo(movs).envios[local].data_hora).getTime(); };
  var transferencia = mov('TRANSFERENCIA', 1, { maquina_id: 1, maquina_destino_id: 2, data_hora: diasAtras(10) });
  var primeiro = mov('EM_USO', 2, { maquina_id: 1, procedencia: 'ESTOQUE', data_hora: diasAtras(80) });
  var movs = [mov('ENTRADA', 10, { data_hora: diasAtras(100) }), primeiro,
    mov('EM_USO', 1, { maquina_id: 2, procedencia: 'ESTOQUE', data_hora: diasAtras(70) }), transferencia];
  assert.strictEqual(dataDoEnvio(movs, '1'), primeiro.data_hora.getTime());
  assert.strictEqual(dataDoEnvio(movs, '2'), transferencia.data_hora.getTime());
  var recente = mov('EM_USO', 1, { maquina_id: 1, procedencia: 'ESTOQUE', data_hora: diasAtras(5) });
  var comEstorno = movs.concat([recente, mov('ESTORNO', 1, { estorno_de_id: recente.id, data_hora: diasAtras(4) })]);
  assert.strictEqual(dataDoEnvio(comEstorno, '1'), primeiro.data_hora.getTime());
});

test('cobertura: dias inteiros que o estoque total dura; vazia sem consumo', function () {
  assert.strictEqual(C.coberturaAtual_({ estoque_total: 7, consumo_diario: 0.25 }), 28);
  assert.strictEqual(C.coberturaAtual_({ estoque_total: 7, consumo_diario: 0.26 }), 26);
  assert.strictEqual(C.coberturaAtual_({ estoque_total: 7, consumo_diario: 0 }), null);
});

test('Máquinas: quantidade de cada motivo por máquina (D36); Ferramentas: ajustes por mês sem a carga inicial', function () {
  var movs = [
    mov('BAIXA', 3, { motivo: 'quebra', maquina_uso_id: 1, data_hora: diasAtras(5) }),
    mov('BAIXA', 1, { motivo: 'desgaste', maquina_uso_id: 1, data_hora: diasAtras(5) }),
    mov('BAIXA', 2, { motivo: 'desgaste', maquina_uso_id: 2, data_hora: diasAtras(5) }),
    mov('BAIXA', 1, { motivo: 'quebra', maquina_uso_id: '', data_hora: diasAtras(5) })
  ];
  var r = C.calcularRelatorioMaquinas_(movs, {}, CONFIG, {});
  var porMaquina = {};
  r.por_maquina.forEach(function (l) { porMaquina[l.maquina_uso_id] = [l.quantidade, l.motivos.desgaste, l.motivos.quebra, l.motivos.extravio, l.motivos.consumo].join(); });
  assert.deepStrictEqual(porMaquina, { 1: '4,1,3,0,0', 2: '2,2,0,0,0', '': '1,0,1,0,0' });

  var ajustes = [
    mov('AJUSTE', 10, { origem: 'CARGA_INICIAL', valor_unitario: 5, data_hora: new Date('2026-10-01T15:00:00Z') }),
    mov('AJUSTE', -2, { valor_unitario: 5, observacao: 'contagem', data_hora: new Date('2026-11-10T15:00:00Z') }),
    mov('AJUSTE', 1, { valor_unitario: 5, observacao: 'contagem', data_hora: new Date('2026-11-20T15:00:00Z') }),
    mov('AJUSTE', -1, { valor_unitario: 4, observacao: 'contagem', data_hora: new Date('2026-12-02T15:00:00Z') })
  ];
  var f = C.calcularRelatorioFerramentas_(ajustes, [], {}, CONFIG);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(f.ajustes)), [
    { mes: '2026-11', mais_qtd: 1, mais_valor: 5, menos_qtd: 2, menos_valor: 10 },
    { mes: '2026-12', mais_qtd: 0, mais_valor: 0, menos_qtd: 1, menos_valor: 4 }
  ]);
});

/* ---------- Gráficos de período longo (D27) ---------- */

test('relatório de ferramentas marca o mês incompleto: cortado pelo período ou ainda em andamento', function () {
  // Período de 17/12/2024 a 31/12/2026, com hoje = 16/12/2026 (datas como o servidor as lê, no fuso de São Paulo).
  var filtro = { inicio: new Date(2024, 11, 17), fim: new Date(2026, 11, 31, 23, 59, 59, 999), hoje: new Date('2026-12-16T15:00:00Z') };
  var r = C.calcularRelatorioFerramentas_([], [], filtro, CONFIG);
  assert.strictEqual(r.meses.length, 25);
  var primeiro = r.meses[0], meio = r.meses[12], ultimo = r.meses[24];
  assert.strictEqual(primeiro.mes, '2024-12');
  assert.strictEqual(primeiro.parcial, true);
  assert.strictEqual(primeiro.parcial_de, '2024-12-17');
  assert.strictEqual(primeiro.parcial_ate, '2024-12-31');
  assert.strictEqual(meio.parcial, false);
  assert.strictEqual(meio.parcial_de, '');
  assert.strictEqual(ultimo.mes, '2026-12');
  assert.strictEqual(ultimo.parcial, true); // o mês de hoje ainda não acabou
  assert.strictEqual(ultimo.parcial_de, '2026-12-01');
  assert.strictEqual(ultimo.parcial_ate, '2026-12-16');
  // Mês inteiro e já passado: completo.
  var novembro = C.calcularRelatorioFerramentas_([], [], { inicio: new Date(2026, 10, 1), fim: new Date(2026, 10, 30, 23, 59, 59, 999), hoje: filtro.hoje }, CONFIG);
  assert.strictEqual(novembro.meses[0].parcial, false);
});

/* ---------- Média de baixas por mês e % por motivo (D31) ---------- */

test('média de baixas por mês: mês inteiro conta 1, mês incompleto conta a fração dos dias', function () {
  var hoje = new Date('2026-12-16T15:00:00Z');
  var baixa = function (q, motivo, dia, valor) {
    return mov('BAIXA', q, { motivo: motivo, valor_unitario: valor || 2, data_hora: new Date(dia + 'T15:00:00Z') });
  };
  var movs = [baixa(6, 'quebra', '2026-10-05'), baixa(2, 'desgaste', '2026-11-10'), baixa(2, 'extravio', '2026-12-10', 5)];
  // 01/10 a 31/12, com hoje = 16/12: outubro 1 + novembro 1 + dezembro 16/31.
  var r = C.calcularRelatorioFerramentas_(movs, [], { inicio: new Date(2026, 9, 1), fim: new Date(2026, 11, 31, 23, 59, 59, 999), hoje: hoje }, CONFIG);
  assert.strictEqual(r.meses_no_periodo, 2.52);
  assert.strictEqual(r.total_baixas, 10);
  assert.strictEqual(r.valor_baixas, 26);                 // 6×2 + 2×2 + 2×5
  assert.strictEqual(r.media_mensal.quantidade, 4);       // 10 ÷ 2,516 = 3,97
  assert.strictEqual(r.media_mensal.valor, 10.33);        // 26 ÷ 2,516
  var item = r.baixas_por_item[0];
  assert.strictEqual(item.media_mes, 4);
  // % das unidades de cada motivo.
  var pct = {};
  r.por_motivo.forEach(function (l) { pct[l.motivo] = [l.quantidade, l.valor, l.pct]; });
  assert.deepStrictEqual(pct, { quebra: [6, 12, 60], desgaste: [2, 4, 20], extravio: [2, 10, 20] });

  // Meio mês (16 a 30/11, 15 de 30 dias): 2 baixas dão 4 por mês, e não 2.
  var meio = C.calcularRelatorioFerramentas_(movs, [], { inicio: new Date(2026, 10, 16), fim: new Date(2026, 10, 30, 23, 59, 59, 999), hoje: hoje }, CONFIG);
  assert.strictEqual(meio.total_baixas, 0); // a baixa de 10/11 fica fora
  assert.strictEqual(meio.meses_no_periodo, 0.5);
  assert.strictEqual(meio.media_mensal.quantidade, 0);

  // Sem data inicial: do mês da primeira baixa até hoje (outubro a 16/12).
  var semInicio = C.calcularRelatorioFerramentas_(movs, [], { hoje: hoje }, CONFIG);
  assert.strictEqual(semInicio.meses_no_periodo, 2.52);
  // Período sem baixas: média 0, sem dividir por zero.
  var vazio = C.calcularRelatorioFerramentas_([], [], { hoje: hoje }, CONFIG);
  assert.strictEqual(vazio.media_mensal.quantidade, 0);
  assert.strictEqual(vazio.por_motivo.length, 0);
});

test('Máquinas: % de cada motivo nas unidades do período (D31)', function () {
  var movs = [
    mov('BAIXA', 3, { motivo: 'quebra', maquina_uso_id: 1, data_hora: diasAtras(5) }),
    mov('BAIXA', 1, { motivo: 'desgaste', maquina_uso_id: 1, data_hora: diasAtras(5) })
  ];
  var r = C.calcularRelatorioMaquinas_(movs, {}, CONFIG, {});
  var pct = {};
  r.por_motivo.forEach(function (l) { pct[l.motivo] = l.pct; });
  assert.deepStrictEqual(pct, { quebra: 75, desgaste: 25 });
});
