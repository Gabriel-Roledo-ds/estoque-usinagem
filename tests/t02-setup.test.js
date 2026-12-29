// Montar as abas e cadastrar o primeiro usuário.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

test('montarPlanilha cria as abas e colunas da especificação', function () {
  var app = carregar.carregarApp();
  app.montarPlanilha();
  var ss = app._google._planilha;
  var nomes = ss.getSheets().map(function (a) { return a.getName(); });
  assert.deepStrictEqual(nomes, ['categorias', 'itens', 'maquinas', 'usuarios', // sem compradores (D32)
    'pedidos', 'pedido_itens', 'entregas', 'movimentos', 'config', 'fechamentos', 'saldos', 'historico_cadastros']);
  assert.deepStrictEqual(ss.getSheetByName('movimentos').getRange(1, 1, 1, 17).getValues()[0], [
    'id', 'data_hora', 'tipo', 'item_id', 'quantidade', 'maquina_id', 'maquina_destino_id', 'maquina_uso_id',
    'procedencia', 'turno', 'motivo', 'valor_unitario', 'usuario_id', 'estorno_de_id', 'observacao',
    'id_requisicao', 'origem']);
  assert.deepStrictEqual(ss.getSheetByName('itens').getRange(1, 1, 1, 10).getValues()[0], [
    'id', 'codigo', 'categoria_id', 'descricao', 'fornecedor', 'foto_id', 'estoque_minimo', 'margem_alerta', 'valor_unitario', 'ativo']);
});

test('cadastra o e-mail do dono, o config, as 7 categorias e o local "Uso comum"', function () {
  var app = carregar.appMontado();
  var ss = app._google._planilha;
  assert.deepStrictEqual(ss.getSheetByName('usuarios').getRange(2, 1, 1, 4).getValues()[0], [1, 'dono', 'dono@exemplo.com', 'sim']);
  var config = ss.getSheetByName('config').getRange(2, 1, 6, 2).getValues();
  assert.deepStrictEqual(config[2], ['janela_consumo_dias', 90]);
  assert.deepStrictEqual(config[3], ['estoque_minimo_padrao', 10]);
  assert.deepStrictEqual(config[4], ['margem_alerta', 2]);
  var cats = ss.getSheetByName('categorias').getRange(2, 2, 7, 1).getValues().map(function (l) { return l[0]; });
  assert.deepStrictEqual(cats, ['Pastilha / Inserto', 'Broca / Ponta', 'Macho / Rosca', 'Fresa', 'Suporte / Cone', 'Fluido / Óleo', 'Outros']);
  assert.deepStrictEqual(ss.getSheetByName('maquinas').getRange(2, 1, 1, 4).getValues()[0], [1, 'Uso comum', 'Uso comum', 'sim']);
});

test('recusa rodar de novo com a planilha preenchida', function () {
  var app = carregar.appMontado();
  assert.throws(function () { app.montarPlanilha(); }, /já tem dados/);
});

test('recusa quem não é o dono (por exemplo, chamada pelo web app)', function () {
  var app = carregar.carregarApp({ usuarioAtivo: '' });
  assert.throws(function () { app.montarPlanilha(); }, /dono do script/);
  var app2 = carregar.carregarApp({ usuarioAtivo: 'outro@exemplo.com' });
  assert.throws(function () { app2.montarPlanilha(); }, /dono do script/);
});
