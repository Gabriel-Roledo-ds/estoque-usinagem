// Base de exemplo: itens, máquinas, pedidos e movimentos simulados (planilha de teste).
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

test('gera itens, máquinas, pedidos e movimentos simulados sem saldo negativo', function () {
  carregar.definirAgora('2026-12-16T12:00:00Z');
  var s = carregar.appComSessao();
  s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 10, margem_alerta: 2, usar_compras: 'sim' });
  var r = s.app.gerarDadosDeExemplo();
  assert.strictEqual(r.itens, 21);
  assert.ok(r.movimentos >= 2500 && r.movimentos <= 3500, 'movimentos: ' + r.movimentos);
  assert.ok(r.pedidos >= 24, 'pedidos: ' + r.pedidos);
  var movs = s.app.lerTabela_('movimentos');
  var saldos = s.app.saldosAtuais_();
  Object.keys(saldos).forEach(function (k) {
    assert.ok(saldos[k].estoque >= 0);
    Object.keys(saldos[k].locais).forEach(function (m) { assert.ok(saldos[k].locais[m] >= 0); });
  });
  assert.ok(movs.every(function (m) { return m.origem === 'SIMULADO' || m.origem === 'CARGA_INICIAL'; }));
  assert.ok(movs.some(function (m) { return m.origem === 'CARGA_INICIAL' && m.observacao === 'contagem inicial'; }));
  assert.ok(movs.some(function (m) { return m.tipo === 'EM_USO' && m.procedencia === 'ENTRADA_DIRETA'; }), 'tem entrada direta');
  assert.ok(movs.some(function (m) { return m.tipo === 'BAIXA'; }));
  assert.ok(movs.every(function (m) { return m.tipo !== 'BAIXA' || m.motivo; }));
  assert.strictEqual(s.app.lerConfig_().incluir_simulado, 'sim');
  // Pedidos em grupo, de até 6 itens; algum ainda em aberto.
  var pedidos = s.app.listarPedidos(s.token).pedidos;
  assert.ok(pedidos.every(function (p) { return p.linhas.length >= 1 && p.linhas.length <= 6; }));
  assert.ok(pedidos.some(function (p) { return p.aberto; }));
  // O item do exemplo de docs/regras.md aparece com sugerido 10 e estoque total 4.
  var exemplo = s.app.justificativaCompra(s.token).itens.filter(function (i) { return i.codigo === '000999'; })[0];
  assert.strictEqual(exemplo.sugerido, 10);
  assert.strictEqual(exemplo.estoque_total, 4);
  var rel = s.app.gerarRelatorioFerramentas(s.token, {});
  assert.ok(rel.inclui_simulado);
  assert.ok(rel.por_maquina.length > 0);
  assert.ok(s.app.gerarRelatorioMaquinas(s.token, {}).valor_baixas > 0);
  carregar.definirAgora(null);
});

test('recusa rodar de novo com itens já cadastrados', function () {
  var app = carregar.appMontado();
  app.gerarDadosDeExemplo();
  assert.throws(function () { app.gerarDadosDeExemplo(); }, /já tem itens/);
});

test('pelo app: exige sessão, vai de 01/01/2025 até ontem e recusa com a planilha já em uso', function () {
  carregar.definirAgora('2026-12-16T12:00:00Z');
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.gerarDadosDeExemploPelaTela(''); }, /SESSAO/);
  assert.match(s.app.gerarDadosDeExemploPelaTela(s.token).mensagem, /01\/01\/2025/);
  var datas = s.app.lerTabela_('movimentos').map(function (m) { return new Date(m.data_hora).getTime(); });
  assert.strictEqual(s.app.dataParaTexto_(new Date(Math.min.apply(null, datas)), false), '2025-01-01');
  assert.ok(Math.max.apply(null, datas) <= Date.parse('2026-12-16T12:00:00Z'), 'nada no futuro');
  assert.throws(function () { s.app.gerarDadosDeExemploPelaTela(s.token); }, /já tem itens/);
  carregar.definirAgora(null);
});

test('a ordem dos registros nunca deixa um saldo negativo no meio do caminho', function () {
  var app = carregar.appMontado();
  app.gerarDadosDeExemplo();
  var saldos = {};
  var anterior = 0;
  app.lerTabela_('movimentos').forEach(function (m) {
    assert.ok(new Date(m.data_hora).getTime() >= anterior, 'em ordem de data');
    anterior = new Date(m.data_hora).getTime();
    saldos[m.item_id] = saldos[m.item_id] || app.saldoVazio_();
    assert.ok(app.moverSaldoSimulado_(saldos[m.item_id], m), 'sem saldo no registro ' + m.id);
  });
});

test('a base conta a história da apresentação: 24 meses, menos quebra e preço maior em 2026', function () {
  carregar.definirAgora('2026-12-27T12:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemplo();
  var r = s.app.compararAnos(s.token, {});
  assert.strictEqual(r.anos.join(), '2026,2025');
  assert.strictEqual(r.dados_desde, '2025-01-01'); // sem o aviso de ano incompleto
  assert.ok(r.meses.every(function (m) { return m.a > 0 && m.b > 0; }), '12 meses com baixas nos dois anos');
  var quebra = r.por_motivo.filter(function (m) { return m.motivo === 'quebra'; })[0];
  assert.ok(quebra.variacao < -20, 'quebra: ' + quebra.variacao);
  var precos = s.app.lerTabela_('movimentos').filter(function (m) { return Number(m.item_id) === 1; }).map(function (m) { return m.valor_unitario; });
  assert.ok(precos[0] < precos[precos.length - 1]);
  var porMaquina = s.app.gerarRelatorioMaquinas(s.token, { inicio: '2025-01-01', fim: '2026-12-31' }).por_maquina;
  var maisQuebra = porMaquina.sort(function (a, b) { return b.motivos.quebra - a.motivos.quebra; })[0];
  assert.strictEqual(maisQuebra.maquina, 'TC-102');
  carregar.definirAgora(null);
});

test('refazer: troca os dados, guarda backup e mantém usuários, categorias, configurações e Uso comum', function () {
  var s = carregar.appComSessao();
  var app = s.app;
  app.gerarDadosDeExemplo();
  app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 7, margem_alerta: 3, usar_compras: 'sim' });
  app.salvarCadastro(s.token, 'categorias', { nome: 'Minha categoria' }, 'req-cat');
  app.fecharMes_('2026-01');
  var antes = app.lerTabela_('movimentos').length;
  app.registrarMovimento(s.token, { tipo: 'ENTRADA', item_id: 1, quantidade: 999 }, 'req-teste');
  var backups = app.listarBackups_(app.pastaDeBackup_()).length;

  assert.strictEqual(app.refazerBaseDeExemplo(s.token).ok, true);

  assert.strictEqual(app.listarBackups_(app.pastaDeBackup_()).length, backups + 1);
  assert.strictEqual(app.lerTabela_('movimentos').length, antes);
  assert.ok(app.lerTabela_('movimentos').every(function (m) { return m.origem !== 'NORMAL'; }));
  assert.strictEqual(app.lerTabela_('itens').length, 21);
  assert.strictEqual(app.lerTabela_('maquinas').filter(function (m) { return m.setor === 'Uso comum'; }).length, 1);
  assert.strictEqual(app.lerTabela_('maquinas').length, 8);
  assert.strictEqual(app.lerTabela_('fechamentos').length, 0);
  assert.strictEqual(Number(app.lerConfig_().estoque_minimo_padrao), 7);
  assert.ok(app.lerTabela_('categorias').some(function (c) { return c.nome === 'Minha categoria'; }));
  // Cada linha de pedido continua ligada ao seu pedido, e cada entrega à sua linha.
  assert.ok(app.listarPedidos(s.token).pedidos.every(function (p) { return p.linhas.length > 0; }));
  assert.strictEqual(app.recalcularSaldos_().diferentes.length, 0);
});

test('refazer: recusa sem sessão, em planilha sem dados simulados e com o backup falhando', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.refazerBaseDeExemplo(''); }, /SESSAO/);
  assert.throws(function () { s.app.refazerBaseDeExemplo(s.token); }, /não é de teste/);
  s.app.gerarDadosDeExemplo();
  s.app.gravarConfig_('incluir_simulado', 'não');
  assert.throws(function () { s.app.refazerBaseDeExemplo(s.token); }, /não é de teste/);
  s.app.gravarConfig_('incluir_simulado', 'sim');
  var antes = s.app.lerTabela_('movimentos').length;
  s.app.copiarParaBackup_ = function () { throw new Error('Drive fora do ar'); };
  assert.throws(function () { s.app.refazerBaseDeExemplo(s.token); }, /Drive fora do ar/);
  assert.strictEqual(s.app.lerTabela_('movimentos').length, antes);
  assert.strictEqual(s.app.lerTabela_('itens').length, 21);
});
