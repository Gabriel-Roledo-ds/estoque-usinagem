// Dois usuários no app ao mesmo tempo (D41).
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;

/** O cenário com um segundo usuário. s.token é o do dono; s.outro, o da Bia. */
function comDoisUsuarios() {
  var s = cenario();
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  s.app.pedirCodigo('bia@exemplo.com');
  var emails = s.app._google._emails;
  s.outro = s.app.entrar('bia@exemplo.com', emails[emails.length - 1].body.match(/é (\d{8})/)[1]).token;
  return s;
}

/** Os campos como o formulário do item lê: tudo em texto, valor com vírgula. */
function formularioDoItem(app) {
  var i = app.lerTabela_('itens')[0];
  return { codigo: String(i.codigo), descricao: i.descricao, categoria_id: String(i.categoria_id), fornecedor: i.fornecedor,
    estoque_minimo: String(i.estoque_minimo), margem_alerta: String(i.margem_alerta), valor_unitario: Number(i.valor_unitario).toFixed(2).replace('.', ',') };
}

function editar(s, token, aberto, mudanca) {
  return s.app.salvarCadastro(token, 'itens', Object.assign({ id: 1 }, aberto, mudanca), null, aberto);
}

test('campos diferentes do mesmo item: ficam as mudanças dos dois, e o preço novo da Entrada', function () {
  var s = comDoisUsuarios();
  var aberto = formularioDoItem(s.app); // os dois abriram o formulário agora
  editar(s, s.token, aberto, { estoque_minimo: '25' });
  s.entrada(1, { valor_unitario: '20,00' });
  var r = editar(s, s.outro, aberto, { fornecedor: 'Beta' }).registro;
  assert.strictEqual([r.estoque_minimo, r.valor_unitario, r.fornecedor].join(), '25,20,Beta');
  var ultima = s.app.lerTabela_('historico_cadastros').pop();
  assert.strictEqual(ultima.mudancas, 'Fornecedor: Fornecedor Alfa → Beta'); // o Histórico não culpa quem não mexeu
});

test('mesmo campo: o segundo é recusado com o valor atual, e nada dele é gravado', function () {
  var s = comDoisUsuarios();
  var aberto = formularioDoItem(s.app);
  editar(s, s.token, aberto, { estoque_minimo: '25', valor_unitario: '12,50' });
  assert.throws(function () { editar(s, s.outro, aberto, { estoque_minimo: '30', valor_unitario: '13', fornecedor: 'Beta' }); },
    /^Error: MUDOU: .*Estoque mínimo agora é 25; Valor unitário agora é R\$ 12,50\. Nada foi gravado/);
  var i = s.app.lerTabela_('itens')[0];
  assert.strictEqual([i.estoque_minimo, i.valor_unitario, i.fornecedor].join(), '25,12.5,Fornecedor Alfa');
  // Abrindo de novo, a edição passa.
  assert.strictEqual(editar(s, s.outro, formularioDoItem(s.app), { estoque_minimo: '30' }).registro.estoque_minimo, 30);
});

test('os dois mudam o mesmo campo para o mesmo valor: não é conflito; limpar um campo também vale', function () {
  var s = comDoisUsuarios();
  var aberto = formularioDoItem(s.app);
  editar(s, s.token, aberto, { estoque_minimo: '25' });
  var r = editar(s, s.outro, aberto, { estoque_minimo: '25', fornecedor: '' }).registro;
  assert.strictEqual(r.estoque_minimo + '|' + r.fornecedor, '25|');
});

test('máquina, categoria, usuário e configurações seguem a mesma regra', function () {
  var s = comDoisUsuarios();
  var a = s.app;
  var maquina = { titulo: 'M1', setor: 'Torno' };
  a.salvarCadastro(s.token, 'maquinas', { id: 2, titulo: 'D600', setor: 'Torno' }, null, maquina);
  assert.strictEqual(a.salvarCadastro(s.outro, 'maquinas', { id: 2, titulo: 'M1', setor: 'Torno CNC' }, null, maquina).registro.titulo, 'D600');
  assert.throws(function () { a.salvarCadastro(s.outro, 'maquinas', { id: 2, titulo: 'D700', setor: 'Torno' }, null, maquina); }, /Título agora é D600/);

  var c = a.categoriaParaTela_(a.lerTabela_('categorias')[0]);
  var categoria = { nome: c.nome, consumivel: c.consumivel };
  a.salvarCadastro(s.token, 'categorias', { id: c.id, nome: 'Nome novo', consumivel: c.consumivel }, null, categoria);
  var virou = c.consumivel === 'sim' ? 'não' : 'sim';
  var salva = a.salvarCadastro(s.outro, 'categorias', { id: c.id, nome: c.nome, consumivel: virou }, null, categoria).registro;
  assert.strictEqual(salva.nome + ' ' + salva.consumivel, 'Nome novo ' + virou);

  var bia = { nome: 'Bia', email: 'bia@exemplo.com' };
  a.salvarCadastro(s.token, 'usuarios', { id: 2, nome: 'Beatriz', email: 'bia@exemplo.com' }, null, bia);
  assert.strictEqual(a.salvarCadastro(s.token, 'usuarios', { id: 2, nome: 'Bia', email: 'beatriz@exemplo.com' }, null, bia).registro.nome, 'Beatriz');

  var config = { estoque_minimo_padrao: '10', margem_alerta: '2', usar_compras: 'sim' };
  a.salvarConfiguracoes(s.token, Object.assign({}, config, { usar_compras: 'não' }), config);
  var nova = a.salvarConfiguracoes(s.outro, Object.assign({}, config, { margem_alerta: '4' }), config).config;
  assert.strictEqual([nova.estoque_minimo_padrao, nova.margem_alerta, nova.usar_compras].join(), '10,4,não');
  assert.throws(function () { a.salvarConfiguracoes(s.token, Object.assign({}, config, { margem_alerta: '5' }), config); }, /Margem de alerta agora é 4/);
});

test('um estorna o registro do outro, uma vez só; quem é desativado perde o acesso', function () {
  var s = comDoisUsuarios();
  s.entrada(1);
  var id = s.app.listarRegistros(s.token, {}).registros[0].id;
  s.app.estornarMovimento(s.outro, id, 'contagem errada');
  assert.strictEqual(Number(s.app.lerTabela_('movimentos').pop().usuario_id), 2);
  assert.throws(function () { s.app.estornarMovimento(s.token, id, 'de novo'); }, /já foi estornado/);
  s.app.desativarCadastro(s.token, 'usuarios', 2);
  assert.throws(function () { s.app.carregarDados(s.outro); }, /SESSAO/);
});

test('nenhuma função do servidor tem nome repetido (os arquivos de src/ dividem o mesmo espaço)', function () {
  var fs = require('fs'), pasta = require('path').join(__dirname, '..', 'src');
  var nomes = fs.readdirSync(pasta).filter(function (f) { return f.endsWith('.js'); }).reduce(function (lista, f) {
    return lista.concat((fs.readFileSync(pasta + '/' + f, 'utf8').match(/^function \w+/gm) || []));
  }, []);
  assert.strictEqual(nomes.filter(function (n, i) { return nomes.indexOf(n) !== i; }).join(), '');
});
