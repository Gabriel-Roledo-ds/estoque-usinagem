// Velocidade: poucas idas à planilha, painel do ano guardado e dados que se atualizam em segundo plano.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var ajuda = require('./ajuda');
var base = require('./base-dois-anos');

function copia(x) { return JSON.parse(JSON.stringify(x)); }

/** Roda a função e devolve {idas, resposta}. Cada ida é um pedido ao Google: última linha, ler ou gravar. */
function contarIdas(app, funcao) {
  var idas = app._google._planilha._leituras._idas;
  idas.length = 0;
  var resposta = funcao();
  return { idas: idas.slice(), resposta: resposta };
}
function limite(medida, maximo, nome) {
  assert.ok(medida.idas.length <= maximo, nome + ': ' + medida.idas.length + ' idas (limite ' + maximo + ')\n' + medida.idas.join('\n'));
}
function comBaseDeExemplo() {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  s.app.gravarConfig_('usar_compras', 'não');
  return s;
}
function baixaDoEstoque(s, id) {
  return s.app.registrarMovimento(s.token, { tipo: 'BAIXA', item_id: 2, quantidade: 1, maquina_id: 'ESTOQUE',
    maquina_uso_id: 'NAO_IDENTIFICADO', turno: 'dia', motivo: 'quebra', id_requisicao: id });
}

/* ---------- Servidor ---------- */

test('limite de idas à planilha em cada chamada', function () {
  var s = comBaseDeExemplo(), app = s.app, tk = s.token;
  limite(contarIdas(app, function () { return app.carregarDados(tk); }), 21, 'abrir');
  limite(contarIdas(app, function () { return app.gerarRelatorioFerramentas(tk, { inicio: '2026-01-01', fim: '2026-12-31' }); }), 14, 'Ferramentas');
  limite(contarIdas(app, function () { return app.gerarRelatorioMaquinas(tk, { inicio: '2026-01-01', fim: '2026-12-31' }); }), 14, 'Máquinas');
  limite(contarIdas(app, function () { return app.gerarRelatorioEntradas(tk, { inicio: '2026-01-01', fim: '2026-12-31' }); }), 14, 'Entradas');
  limite(contarIdas(app, function () { return app.compararAnos(tk, {}); }), 18, 'Comparar anos');
  limite(contarIdas(app, function () { return baixaDoEstoque(s, 'v1'); }), 19, 'salvar uma baixa');
  // Uma planilha sem nenhum pedido (compras nunca usadas) não lê pedidos nem entregas.
  var c = ajuda.cenario();
  limite(contarIdas(c.app, function () { return c.app.carregarDados(c.token); }), 17, 'abrir sem pedidos');
});

test('nenhuma aba é lida duas vezes ao abrir', function () {
  var s = comBaseDeExemplo();
  var vistas = {};
  contarIdas(s.app, function () { return s.app.carregarDados(s.token); }).idas.forEach(function (i) {
    if (/última linha/.test(i)) { assert.ok(!vistas[i], i + ' duas vezes'); vistas[i] = true; }
  });
});

test('2 anos de dados: ler tudo em blocos que dobram dá o mesmo que ler a aba inteira', function () {
  var m = base.montar({ itens: 15, porDia: 6 }), app = m.app;
  app.limparCache_();
  var medida = contarIdas(app, function () { return copia(app.lerMovimentosDesde_(new Date('2020-01-01T03:00:00Z'))); });
  app.limparCache_();
  assert.deepStrictEqual(medida.resposta, copia(app.lerTabela_('movimentos')));
  assert.ok(medida.idas.length <= 5, medida.idas.join());
});

test('a memória do último movimento não fica para trás', function () {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = ajuda.cenario(), app = s.app;
  assert.strictEqual(app.ultimoIdDeMovimento_(), 0);
  var primeiro = s.entrada(5).movimento.id;
  assert.strictEqual(app.ultimoIdDeMovimento_(), primeiro);
  // Linha antiga colada no fim: conta como a última, mesmo fora do período lido.
  app.inserirLinhas_('movimentos', [{ data_hora: new Date('2020-01-01T12:00:00Z'), tipo: 'ENTRADA', item_id: 1, quantidade: 7, valor_unitario: 1, usuario_id: 1, origem: 'NORMAL' }]);
  assert.strictEqual(app.ultimoIdDeMovimento_(), primeiro + 1);
  app.limparCache_();
  assert.strictEqual(app.lerMovimentosDesde_(new Date('2026-12-01T03:00:00Z')).length, 1);
  assert.strictEqual(app.ultimoIdDeMovimento_(), primeiro + 1);
  assert.strictEqual(app.carregarDados(s.token).itens[0].estoque, 12); // o saldo percebeu a linha e se refez
  app.regravarAba_('movimentos', []);
  assert.strictEqual(app.ultimoIdDeMovimento_(), 0);
});

test('config gravado e lido na mesma chamada vem com o valor novo, igual ao da planilha', function () {
  var app = carregar.appMontado();
  app.lerConfig_();
  app.gravarConfig_('margem_alerta', 7);   // já existia
  app.gravarConfig_('chave_nova', 'texto'); // não existia
  var daMemoria = copia(app.lerConfig_());
  app.limparCache_();
  assert.deepStrictEqual(daMemoria, copia(app.lerConfig_()));
  assert.strictEqual(daMemoria.margem_alerta + daMemoria.chave_nova, '7texto');
});

test('painel do ano: guardado por 10 minutos, refeito com registro novo, outro dia, simulados ou "Atualizar números"', function () {
  var s = comBaseDeExemplo(), app = s.app, tk = s.token;
  var pedir = function (refazer) { return contarIdas(app, function () { return copia(app.painelDoAno(tk, refazer)); }); };
  var leuMovimentos = function (m) { return m.idas.filter(function (i) { return i === 'movimentos: ler'; }).length > 2; };
  var primeiro = pedir();
  assert.ok(leuMovimentos(primeiro));
  var segundo = pedir();
  assert.ok(!leuMovimentos(segundo)); // só conferiu o último registro
  assert.deepStrictEqual(segundo.resposta, primeiro.resposta);
  baixaDoEstoque(s, 'v2');
  var terceiro = pedir();
  assert.strictEqual(terceiro.resposta.total.quantidade, primeiro.resposta.total.quantidade + 1);
  assert.ok(leuMovimentos(pedir(true))); // "Atualizar números"
  carregar.definirAgora('2026-12-16T15:11:00Z');
  assert.ok(leuMovimentos(pedir()));      // passaram os 10 minutos
  carregar.definirAgora('2026-12-17T03:05:00Z');
  assert.strictEqual(pedir().resposta.meses[11].parcial_ate, '2026-12-17');
  app.gravarConfig_('incluir_simulado', 'não');
  assert.strictEqual(pedir().resposta.total.quantidade, 1); // só a baixa de verdade
});

/* ---------- Tela ---------- */

/** A tela com um servidor de mentira: cada pedido de carregarDados fica em "pedidos" até o teste responder. */
function telaComServidor() {
  var t = ajuda.appDaTela();
  t.pedidos = [];
  t.desenhos = [];
  t.desenharMenu = function () {};
  t.window.scrollTo = function () {};
  t.document = { activeElement: null, getElementById: function (id) { return id === 'conteudo' || id === 'topo-direita' ? { contains: function (e) { return !!e; } } : t.janela || null; } };
  t.chamar = function () { return new Promise(function (ok, falhou) { t.pedidos.push({ responder: ok, falhar: falhou }); }); };
  t.App.telas = { inicio: { redesenhar: function () { t.desenhos.push('inicio com saldo ' + t.App.dados.itens[0].total); } }, registrar: {} };
  t.abrirEm = function (tela, idadeEmMinutos) {
    t.mostrarTela(tela);
    t.App.telaAtual = tela;
    t.App.dados = { itens: [{ id: 1, total: 10 }], recebido_em: Date.now() - idadeEmMinutos * 60000 };
  };
  return t;
}
function dadosCom(total) { return { itens: [{ id: 1, total: total }] }; }
function esperar() { return new Promise(function (ok) { setTimeout(ok, 5); }); }

test('dados de até 1 minuto não pedem nada; de 1 a 10 abrem na hora e se atualizam em segundo plano; mais velhos esperam', async function () {
  var t = telaComServidor();
  t.abrirEm('inicio', 0.5);
  assert.strictEqual((await t.garantirDadosRecentes()).itens[0].total, 10);
  assert.strictEqual(t.pedidos.length, 0);

  t.abrirEm('inicio', 5);
  assert.strictEqual((await t.garantirDadosRecentes()).itens[0].total, 10); // na hora, com os de antes
  await t.garantirDadosRecentes();
  assert.strictEqual(t.pedidos.length, 1); // uma busca por vez
  t.pedidos[0].responder(dadosCom(8));
  await esperar();
  assert.deepStrictEqual(t.desenhos, ['inicio com saldo 8']);

  t.abrirEm('inicio', 11);
  var chegou = false;
  t.garantirDadosRecentes().then(function () { chegou = true; });
  await esperar();
  assert.strictEqual(chegou, false);
  t.pedidos[1].responder(dadosCom(7));
  await esperar();
  assert.strictEqual(chegou, true);
});

test('uma resposta pedida antes de um registro salvo não traz o saldo velho de volta', async function () {
  var t = telaComServidor();
  t.abrirEm('inicio', 5);
  await t.garantirDadosRecentes();
  t.atualizarNaLista('itens', { id: 1, total: 9 }); // salvou uma baixa enquanto a resposta vinha
  t.pedidos[0].responder(dadosCom(10));             // a resposta é de antes da baixa
  await esperar();
  assert.strictEqual(t.App.dados.itens[0].total, 9);
  assert.strictEqual(t.pedidos.length, 2);          // pediu outra
  t.pedidos[1].responder(dadosCom(9));
  await esperar();
  assert.deepStrictEqual(t.desenhos, ['inicio com saldo 9']);
});

test('depois de salvar, a próxima tela abre na hora e busca os totais novos em segundo plano', async function () {
  var t = telaComServidor();
  t.abrirEm('inicio', 0);
  t.atualizarNaLista('itens', { id: 1, total: 9 });
  assert.strictEqual((await t.garantirDadosRecentes()).itens[0].total, 9);
  assert.strictEqual(t.pedidos.length, 1);
});

test('não redesenha com alguém digitando, com janela ou passo aberto, nem fora das telas de consulta', async function () {
  var situacoes = {
    'digitando': function (t) { t.document.activeElement = { tagName: 'INPUT', value: 'broca' }; },
    'lista aberta': function (t) { t.document.activeElement = { tagName: 'SELECT', value: '' }; },
    'janela': function (t) { t.janela = {}; },
    'passo': function (t) { t.abrirPasso({ offsetParent: {} }, function () {}); },
    'outra tela': function (t) { t.App.telaAtual = 'registrar'; }
  };
  for (var nome of Object.keys(situacoes)) {
    var t = telaComServidor();
    t.abrirEm('inicio', 5);
    await t.garantirDadosRecentes();
    situacoes[nome](t);
    t.pedidos[0].responder(dadosCom(8));
    await esperar();
    assert.strictEqual(t.desenhos.length, 0, nome);
    assert.strictEqual(t.App.dados.itens[0].total, 8, nome); // mas os dados novos já valem
  }
  // Com a busca vazia (o cursor vai sozinho para ela), redesenha.
  var livre = telaComServidor();
  livre.abrirEm('inicio', 5);
  await livre.garantirDadosRecentes();
  livre.document.activeElement = { tagName: 'INPUT', value: '' };
  livre.pedidos[0].responder(dadosCom(8));
  await esperar();
  assert.strictEqual(livre.desenhos.length, 1);
});

test('sem internet na busca em segundo plano, a tela continua com os dados que tem e tenta de novo depois', async function () {
  var t = telaComServidor();
  t.abrirEm('inicio', 5);
  await t.garantirDadosRecentes();
  t.pedidos[0].falhar(new Error('Sem conexão'));
  await esperar();
  assert.strictEqual(t.App.dados.itens[0].total, 10);
  await t.garantirDadosRecentes();
  assert.strictEqual(t.pedidos.length, 2);
});
