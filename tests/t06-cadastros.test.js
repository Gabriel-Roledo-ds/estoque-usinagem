// Cadastros: máquinas e uso comum, compradores, categorias, usuários e configurações.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

test('inclui, edita, desativa e reativa uma máquina (sem operadores: D16)', function () {
  var s = carregar.appComSessao();
  var r = s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'D600', setor: 'Torno CNC', operadores_ids: '3' });
  assert.strictEqual(r.registro.ativo, 'sim');
  assert.strictEqual(r.registro.operadores_ids, undefined); // campo antigo é ignorado
  var id = r.registro.id;
  assert.strictEqual(id, 2); // o 1 é o "Uso comum"
  s.app.salvarCadastro(s.token, 'maquinas', { id: id, titulo: 'D600A', setor: 'Radiais' });
  var d = s.app.desativarCadastro(s.token, 'maquinas', id);
  assert.strictEqual(d.registro.ativo, 'não');
  assert.strictEqual(d.registro.titulo, 'D600A');
  assert.strictEqual(s.app.reativarCadastro(s.token, 'maquinas', id).registro.ativo, 'sim');
});

test('recusa repetidos sem diferenciar maiúsculas: e-mail, título e categoria', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Outro', email: 'DONO@exemplo.com' }); }, /e-mail/);
  s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'T1', setor: 'Torno' });
  assert.throws(function () { s.app.salvarCadastro(s.token, 'maquinas', { titulo: 't1', setor: 'Radiais' }); }, /máquina ou local com este título/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'uso comum', setor: 'Uso comum' }); }, /título/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'categorias', { nome: 'fresa' }); }, /categoria com este nome/);
});

test('editar mantendo o próprio nome não conta como repetido', function () {
  var s = carregar.appComSessao();
  var r = s.app.salvarCadastro(s.token, 'categorias', { nome: 'Serra Exemplo' });
  assert.ok(s.app.salvarCadastro(s.token, 'categorias', { id: r.registro.id, nome: 'serra exemplo' }).ok);
});

test('o cadastro de compradores não existe (D32)', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.salvarCadastro(s.token, 'compradores', { nome: 'Comprador' }); }, /Cadastro inválido/);
  assert.strictEqual(s.app.carregarDados(s.token).compradores, undefined);
  assert.strictEqual(s.app.ESQUEMA.compradores, undefined);
  assert.ok(s.app.ESQUEMA.pedidos.indexOf('comprador_id') >= 0, 'a coluna fica, vazia, para não desalinhar planilhas antigas');
});

test('setor precisa ser da lista; não existe cadastro de operadores; e-mail precisa ser válido', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.salvarCadastro(s.token, 'maquinas', { titulo: '9', setor: 'Fresadora' }); }, /setor/);
  assert.ok(s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'Armário 2', setor: 'Uso comum' }).ok);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'operadores', { nome: 'C', turno: 'dia' }); }, /Cadastro inválido/);
  assert.throws(function () { s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Ana', email: 'ana' }); }, /e-mail válido/);
});

test('não desativa o próprio usuário; desativar outro tira o acesso dele', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.desativarCadastro(s.token, 'usuarios', 1); }, /próprio usuário/);
  var ana = s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Ana', email: 'ana@exemplo.com' }).registro;
  s.app.desativarCadastro(s.token, 'usuarios', ana.id);
  var antes = s.app._google._emails.length;
  s.app.pedirCodigo('ana@exemplo.com');
  assert.strictEqual(s.app._google._emails.length, antes, 'usuária desativada não recebe código');
});

test('configurações: mínimo padrão e margem editáveis, só inteiros', function () {
  var s = carregar.appComSessao();
  var r = s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: '6', margem_alerta: '3' });
  assert.strictEqual(r.config.estoque_minimo_padrao, 6);
  assert.strictEqual(r.config.margem_alerta, 3);
  assert.strictEqual(s.app.salvarCadastro(s.token, 'itens', { categoria_id: 1, descricao: 'Pastilha' }).registro.estoque_minimo, 6);
  assert.throws(function () { s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: '2,5', margem_alerta: '1' }); }, /inteiros/);
  assert.throws(function () { s.app.salvarConfiguracoes('', {}); }, /SESSAO/);
});

test('compras começam desligadas: pedidos e sugestão são recusados até ligar (D18)', function () {
  var s = carregar.appComSessao();
  var d = s.app.carregarDados(s.token);
  assert.strictEqual(d.config.usar_compras, 'não');
  var recusadas = [
    function () { s.app.listarPedidos(s.token); },
    function () { s.app.criarPedido(s.token, { itens: [] }, 'r1'); },
    function () { s.app.aprovarLinhas(s.token, [], '2026-12-01', 'r2'); },
    function () { s.app.registrarEntrega(s.token, 1, 1, '2026-12-01', 'r3'); },
    function () { s.app.desfazerEntrega(s.token, 1); },
    function () { s.app.cancelarLinha(s.token, 1); },
    function () { s.app.justificativaCompra(s.token); },
    function () { s.app.detalheJustificativa(s.token, 1); }
  ];
  recusadas.forEach(function (f) { assert.throws(f, /compras estão desligadas/); });
  // Estoque, registros e relatórios de baixas continuam funcionando.
  assert.ok(s.app.gerarRelatorioFerramentas(s.token, {}).meses);
  assert.ok(s.app.gerarRelatorioMaquinas(s.token, {}).por_maquina);
  assert.throws(function () { s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 1, margem_alerta: 1, usar_compras: 'talvez' }); }, /sim ou não/);
  s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 1, margem_alerta: 1, usar_compras: 'Sim' });
  assert.strictEqual(s.app.carregarDados(s.token).config.usar_compras, 'sim');
  assert.ok(Array.isArray(s.app.justificativaCompra(s.token).itens));
});

test('carregarDados traz cadastros, setores e config numa chamada só', function () {
  var s = carregar.appComSessao();
  var d = s.app.carregarDados(s.token);
  ['categorias', 'itens', 'maquinas', 'usuarios'].forEach(function (t) { assert.ok(Array.isArray(d[t]), t); });
  assert.strictEqual(d.usuario.nome, 'dono');
  assert.ok(d.setores.indexOf('Uso comum') >= 0);
  assert.strictEqual(d.maquinas[0].titulo, 'Uso comum');
  assert.strictEqual(d.config.margem_alerta, 2);
  assert.strictEqual(d.pedidos_aguardando, 0);
  assert.ok(Array.isArray(d.painel.acumulado_mes)); // painel do Início vem junto (D15)
  assert.strictEqual(d.painel.baixas_mes.valor, 0);
});

test('cadastros exigem sessão', function () {
  var s = carregar.appComSessao();
  assert.throws(function () { s.app.salvarCadastro('', 'maquinas', { titulo: '1', setor: 'Torno' }); }, /SESSAO/);
  assert.throws(function () { s.app.carregarDados('x'); }, /SESSAO/);
});

test('toque duplo com o mesmo id de requisição grava uma vez', function () {
  var s = carregar.appComSessao();
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' }, 'req-1');
  var r = s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' }, 'req-1');
  assert.ok(r.ok);
  assert.strictEqual(s.app.carregarDados(s.token).usuarios.length, 2);
});

test('carregarDados: cada item traz cobertura, prazo e parado, também com as compras desligadas (D23, D38)', function () {
  var s = require('./ajuda').cenario();
  s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 10, margem_alerta: 2, usar_compras: 'não' });
  s.entrada(10);
  s.emUso(3);
  s.baixa(3);
  var item = s.app.carregarDados(s.token).itens[0];
  // 3 baixas no primeiro dia de histórico (mínimo 1 dia): 3 por dia; 7 no estoque total duram 2 dias.
  assert.strictEqual(item.cobertura_dias, 2);
  assert.strictEqual(item.prazo_dias, 30);
  assert.strictEqual(item.periodo_dias, 45);
  assert.strictEqual(item.parado, false);
  assert.strictEqual(item.em_uso_antigo, undefined);
});
