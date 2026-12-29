// D48: o e-mail completo não sai do servidor.
var test = require('node:test');
var assert = require('node:assert');
var cenario = require('./ajuda').cenario;

/** Nenhum e-mail completo dos usuários no que foi para a tela. */
function semEmailCompleto(resposta, onde) {
  var achado = JSON.stringify(resposta).match(/[^\s"@*]{3,}@exemplo\.com/);
  assert.strictEqual(achado, null, onde + ' mostra ' + achado);
}

test('mascarar: duas letras, asteriscos e o domínio; mascarar de novo não muda', function () {
  var a = cenario().app;
  assert.strictEqual(a.mascararEmail_('ana.silva@exemplo.com'), 'an****@exemplo.com');
  assert.strictEqual(a.mascararEmail_('an@exemplo.com'), 'a****@exemplo.com');
  assert.strictEqual(a.mascararEmail_('an****@exemplo.com'), 'an****@exemplo.com');
  assert.strictEqual(a.mascararEmail_('semarroba'), '****');
});

test('nenhuma resposta traz o e-mail completo, nem o histórico gravado antes da máscara', function () {
  var s = cenario(), a = s.app, t = s.token;
  semEmailCompleto(a.salvarCadastro(t, 'usuarios', { nome: 'Bia', email: 'beatriz@exemplo.com' }), 'conceder');
  semEmailCompleto(a.salvarCadastro(t, 'usuarios', { id: 2, nome: 'Bia', email: 'bianca@exemplo.com' }), 'editar');
  semEmailCompleto(a.desativarCadastro(t, 'usuarios', 2), 'retirar');
  semEmailCompleto(a.reativarCadastro(t, 'usuarios', 2), 'devolver');
  a.inserirLinha_('historico_cadastros', { data_hora: new Date(), usuario_id: 1, tabela: 'usuarios', registro_id: 2, nome: 'Bia',
    acao: 'EDITOU', mudancas: 'Nome: B → Bia\nE-mail: antigo@exemplo.com → beatriz@exemplo.com' });
  var historico = a.listarHistorico(t, {});
  semEmailCompleto(historico, 'histórico');
  assert.ok(historico.linhas.some(function (l) { return l.mudancas === 'Nome: B → Bia\nE-mail: an****@exemplo.com → be****@exemplo.com'; }));
  semEmailCompleto(a.carregarDados(t), 'carregar dados');
  semEmailCompleto(a.passarAdministracao(t, 2), 'passar administração');
  semEmailCompleto(a.sessaoAtual(t), 'sessão');
});

test('editar com o e-mail vazio mantém o atual; e-mail novo é gravado inteiro e anotado', function () {
  var s = cenario(), a = s.app, t = s.token;
  a.salvarCadastro(t, 'usuarios', { nome: 'Bia', email: 'beatriz@exemplo.com' });
  var aberto = { nome: 'Bia', email: '' }; // como o formulário abre
  a.salvarCadastro(t, 'usuarios', { id: 2, nome: 'Bia Souza', email: '' }, null, aberto);
  assert.strictEqual(a.buscarPorId_('usuarios', 2).email, 'beatriz@exemplo.com');
  a.salvarCadastro(t, 'usuarios', { id: 2, nome: 'Bia Souza', email: 'bento@exemplo.com' }, null, { nome: 'Bia Souza', email: '' });
  assert.strictEqual(a.buscarPorId_('usuarios', 2).email, 'bento@exemplo.com');
  // Máscaras iguais, e-mails diferentes: a troca ainda aparece no histórico.
  a.salvarCadastro(t, 'usuarios', { id: 2, nome: 'Bia Souza', email: 'berta@exemplo.com' }, null, { nome: 'Bia Souza', email: '' });
  assert.strictEqual(a.lerTabela_('historico_cadastros').pop().mudancas, 'E-mail: be****@exemplo.com → be****@exemplo.com');
  assert.throws(function () { a.salvarCadastro(t, 'usuarios', { id: 2, nome: 'Bia', email: 'dono@exemplo.com' }, null, aberto); }, /Já existe/);
  assert.throws(function () { a.salvarCadastro(t, 'usuarios', { nome: 'Sem e-mail', email: '' }); }, /e-mail válido/);
});
