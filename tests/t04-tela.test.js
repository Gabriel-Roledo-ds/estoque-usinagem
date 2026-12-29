// O web app abre (doGet devolve a página).
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var carregar = require('./carregar');
var appDaTela = require('./ajuda').appDaTela;

test('doGet devolve a página do app', function () {
  var app = carregar.carregarApp();
  assert.ok(app.doGet());
});

test('todo arquivo incluído no Index existe em src/', function () {
  var pasta = path.join(__dirname, '..', 'src');
  var index = fs.readFileSync(path.join(pasta, 'Index.html'), 'utf8');
  var incluidos = index.match(/incluir_\('([^']+)'\)/g) || [];
  incluidos.forEach(function (trecho) {
    var nome = trecho.match(/'([^']+)'/)[1];
    assert.ok(fs.existsSync(path.join(pasta, nome + '.html')), nome + '.html não existe');
  });
});

test('os scripts de todas as telas não têm erro de sintaxe', function () {
  var pasta = path.join(__dirname, '..', 'src');
  fs.readdirSync(pasta).filter(function (nome) { return /\.html$/.test(nome); }).forEach(function (nome) {
    var codigo = fs.readFileSync(path.join(pasta, nome), 'utf8');
    (codigo.match(/<script>[\s\S]*?<\/script>/g) || []).forEach(function (trecho) {
      assert.doesNotThrow(function () { new vm.Script(trecho.replace(/<\/?script>/g, '')); }, nome + ' tem erro de sintaxe');
    });
  });
});

test('nenhuma tela chama uma função que não existe', function () {
  var pasta = path.join(__dirname, '..', 'src');
  var codigo = fs.readdirSync(pasta).filter(function (nome) { return /\.html$/.test(nome); }).map(function (nome) {
    return (fs.readFileSync(path.join(pasta, nome), 'utf8').match(/<script>[\s\S]*?<\/script>/g) || []).join('\n');
  }).join('\n')
    .replace(/<\/?script>/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1')     // sem comentários
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/"(?:[^"\\\n]|\\.)*"/g, '""');                        // sem textos
  var conhecidos = {};
  var guardar = function (nomes) { nomes.split(',').forEach(function (n) { conhecidos[n.trim()] = true; }); };
  (codigo.match(/function\s*\w*\s*\([^)]*\)/g) || []).forEach(function (f) {
    var partes = f.match(/function\s*(\w*)\s*\(([^)]*)\)/);
    guardar(partes[1]); guardar(partes[2]);
  });
  (codigo.match(/\w+\s*=[^=]/g) || []).forEach(function (v) { guardar(v.split('=')[0]); });
  guardar('if,for,while,switch,catch,return,function,typeof,Number,String,Boolean,Date,Promise,Error,Image,FileReader,Blob,isNaN,parseInt,setTimeout,clearTimeout,encodeURIComponent');
  var chamadas = (codigo.match(/(^|[^.\w\\])[A-Za-z_]\w*\s*\(/g) || []).map(function (c) { return c.match(/([A-Za-z_]\w*)\s*\($/)[1]; });
  var desconhecidas = chamadas.filter(function (c, i) { return !conhecidos[c] && chamadas.indexOf(c) === i; });
  assert.deepStrictEqual(desconhecidas, []);
});

test('D30: a Sugestão de compra sai do menu e abre pelo "Por quê?" da Lista de compras', function () {
  var pasta = path.join(__dirname, '..', 'src');
  var ler = function (nome) { return fs.readFileSync(path.join(pasta, nome), 'utf8'); };
  var app = ler('App.html');
  var menu = app.slice(app.indexOf('var MENU'), app.indexOf('function chaveDaTela'));
  assert.ok(menu.indexOf('Sugestão de compra') < 0, 'o MENU ainda tem a Sugestão de compra');
  assert.ok(menu.indexOf("'justificativa'") < 0, 'o MENU ainda aponta para a aba justificativa');
  assert.ok(ler('TelaRelatorios.html').indexOf('function listarJustificativa') < 0, 'a lista da Sugestão ainda existe');
  // O botão da Lista abre o item e a volta leva à Lista.
  assert.match(ler('TelaPedidos.html'), /function botaoPorque[\s\S]*mostrarTela\('relatorios', \{ itemId: itemId \}\)/);
});

test('a Transferência só lista os itens que estão em uso', function () {
  var ler = function (nome) { return fs.readFileSync(path.join(__dirname, '..', 'src', nome), 'utf8'); };
  var registrar = ler('TelaRegistrar.html');
  var trecho = registrar.slice(registrar.indexOf("if (tipo === 'TRANSFERENCIA') {"), registrar.indexOf('criarSeletorItem(opcoesDoSeletor)'));
  var filtro = eval('(' + trecho.match(/filtro: (function \(item\) \{[^}]*\})/)[1] + ')');
  assert.deepStrictEqual([{ em_uso: 2 }, { em_uso: 0 }].map(filtro), [true, false]);
  assert.match(trecho, /semNovo: true/);
  assert.match(ler('SeletorItem.html'), /ativos\('itens'\)\.filter\(opcoes\.filtro/); // o seletor usa o filtro
});

test('Voltar leva para a tela de onde a pessoa veio, na ordem, e acaba no Início (D39)', function () {
  var t = appDaTela();
  t.mostrarTela('inicio');
  t.mostrarTela('relatorios', { aba: 'maquinas' });
  t.mostrarTela('relatorios', { aba: 'maquinas' }); // a mesma tela não conta duas vezes
  t.mostrarTela('estoque', { itemId: 7 });
  t.mostrarTela('estoque', { itemId: 8 });
  var caminho = [];
  for (var i = 0; i < 5; i++) { t.voltarTela(); caminho.push(t.onde()); }
  assert.strictEqual(caminho.join(' '), 'estoque:7 relatorios:maquinas inicio: inicio: inicio:');
});

test('Voltar: o Início e a entrada recomeçam a fila, que tem no máximo 30 telas (D39)', function () {
  var t = appDaTela();
  t.mostrarTela('estoque', {});
  t.mostrarTela('cadastros', {});
  t.mostrarTela('inicio');
  assert.strictEqual(t.App.visitadas.length, 0);
  for (var i = 1; i <= 40; i++) t.mostrarTela('estoque', { itemId: i });
  assert.strictEqual(t.App.visitadas.length, 30);
  t.mostrarTela('login');
  assert.strictEqual(t.App.visitadas.length + t.onde(), '0');
});

test('Voltar fecha o que está aberto dentro da tela, do último para o primeiro, e só depois sai dela (D42)', function () {
  var t = appDaTela();
  t.esconderAviso = function () {};
  t.mostrarTela('historico', {});
  t.mostrarTela('registrar', { aba: 'EM_USO' });
  var visivel = { offsetParent: {} }, escondido = { offsetParent: null };
  var fechados = [];
  t.abrirPasso(visivel, function () { fechados.push('item'); });
  t.abrirPasso(visivel, function () { fechados.push('cadastro'); });
  t.abrirPasso(escondido, function () { fechados.push('já fechado por outro botão'); });
  t.voltarTela();
  t.voltarTela();
  assert.strictEqual(fechados.join() + ' ' + t.onde(), 'cadastro,item registrar:EM_USO');
  t.voltarTela();
  assert.strictEqual(fechados.length + ' ' + t.onde(), '2 historico:');
});

/** Desenha o menu sem navegador: cada elemento vira {classe, filhos, texto}. Devolve os textos por grupo. */
function menuDesenhado(comprasLigadas) {
  var t = appDaTela();
  var areas = {};
  var no = function (classe) { return { classe: classe, filhos: [], appendChild: function (f) { this.filhos.push(f); }, addEventListener: function () {} }; };
  t.document = { getElementById: function (id) { return areas[id] = areas[id] || no(id); } };
  t.el = function (tag, atributos, filhos) {
    var novo = no(atributos.class);
    novo.filhos = [].concat(filhos || []);
    return novo;
  };
  t.comprasLigadas = function () { return comprasLigadas; };
  t.desenharMenu();
  var texto = function (n) { return typeof n === 'string' ? n : texto(n.filhos[0]); };
  var grupo = function (n) { return n.classe === 'menu-caixa' ? texto(n) + ': ' + n.filhos[1].filhos.map(texto).join(', ') : texto(n); };
  return areas['menu-itens'].filhos.map(grupo);
}

test('D46: o menu do topo tem todas as telas de antes, e Pedidos só com as compras ligadas', function () {
  var semCompras = [
    'Início',
    'Registros: Entrada, Em uso, Baixa, Transferência, Ajuste',
    'Estoque',
    'Relatórios: Ferramentas e insumos, Máquinas, Comparar anos',
    'Histórico',
    'Cadastros: Itens, Máquinas e uso comum, Categorias, Usuários, Configurações'
  ];
  assert.deepStrictEqual(menuDesenhado(false), semCompras);
  var comCompras = menuDesenhado(true);
  assert.strictEqual(comCompras.length, 7);
  assert.match(comCompras[3], /^Pedidos: /);
  assert.deepStrictEqual(comCompras.filter(function (g) { return !/^Pedidos/.test(g); }), semCompras);
});

test('D50: Sair só sai no segundo clique', function () {
  var t = appDaTela();
  var saiu = 0, clicar;
  t.setTimeout = function () {};
  t.gravarComBotao = function (botao, acao) { return acao(); };
  t.el = function () { return { addEventListener: function (_, f) { clicar = f; } }; };
  t.botaoConfirmar('Sair', 'Sair mesmo?', 'sair', function () { saiu++; return Promise.resolve(); });
  clicar();
  assert.strictEqual(saiu, 0);
  clicar();
  assert.strictEqual(saiu, 1);
});

test('D46: só uma lista do menu fica aberta por vez, e o mesmo botão fecha', function () {
  var t = appDaTela();
  var botao = function () {
    return { aberto: 'false', getAttribute: function () { return this.aberto; }, setAttribute: function (_, v) { this.aberto = v; } };
  };
  var a = botao(), b = botao();
  t.document = { querySelector: function () { return [a, b].filter(function (x) { return x.aberto === 'true'; })[0] || null; } };
  t.alternarLista(a);
  t.alternarLista(b);
  assert.strictEqual(a.aberto + ' ' + b.aberto, 'false true');
  t.alternarLista(b);
  assert.strictEqual(a.aberto + ' ' + b.aberto, 'false false');
});
