// D48: só o administrador concede, edita, retira e devolve acesso; a função passa de um usuário para outro.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

var SO_O_ADMINISTRADOR = /Só o administrador/;

function entrar(app, email) {
  app.pedirCodigo(email);
  var emails = app._google._emails;
  return app.entrar(email, emails[emails.length - 1].body.match(/é (\d{8})/)[1]).token;
}

/** Dono (administrador, id 1), Bia (id 2) e Caio (id 3). s.bia é a sessão da Bia. */
function comTresUsuarios(opcoes) {
  var s = carregar.appComSessao(opcoes);
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Caio', email: 'caio@exemplo.com' });
  s.bia = entrar(s.app, 'bia@exemplo.com');
  return s;
}

/** Tudo o que só o administrador faz. Cada uma precisa recusar os outros. */
function acoesDeAdministrador(app, token) {
  return {
    conceder: function () { app.salvarCadastro(token, 'usuarios', { nome: 'Davi', email: 'davi@exemplo.com' }); },
    editar: function () { app.salvarCadastro(token, 'usuarios', { id: 3, nome: 'Caio B.' }); },
    retirar: function () { app.desativarCadastro(token, 'usuarios', 3); },
    devolver: function () { app.reativarCadastro(token, 'usuarios', 3); },
    passar: function () { app.passarAdministracao(token, 3); }
  };
}

function administradores(app) {
  return app.lerTabela_('usuarios').filter(function (u) { return app.ehAdministrador_(u.id); }).map(function (u) { return u.nome; }).join();
}

test('quem monta a planilha é o administrador; os outros não mexem em usuários, mas mexem no resto', function () {
  var s = comTresUsuarios();
  assert.strictEqual(administradores(s.app), 'dono');
  assert.strictEqual(s.app.carregarDados(s.token).usuario.admin, true);
  assert.strictEqual(s.app.carregarDados(s.bia).usuario.admin, false);
  var acoes = acoesDeAdministrador(s.app, s.bia);
  Object.keys(acoes).forEach(function (nome) { assert.throws(acoes[nome], SO_O_ADMINISTRADOR, nome); });
  assert.strictEqual(s.app.lerTabela_('usuarios').length, 3);
  s.app.salvarCadastro(s.bia, 'maquinas', { titulo: 'D600', setor: 'Torno' });
  s.app.salvarConfiguracoes(s.bia, { estoque_minimo_padrao: 7, margem_alerta: 2 });
});

test('passar a administração vale na hora, nos dois sentidos, e fica no histórico', function () {
  var s = comTresUsuarios();
  var r = s.app.passarAdministracao(s.token, 2);
  assert.strictEqual(r.usuarios.map(function (u) { return u.nome + ':' + u.admin; }).join(), 'dono:não,Bia:sim,Caio:não');
  assert.strictEqual(administradores(s.app), 'Bia');
  // As duas sessões já estavam na cópia rápida de 5 minutos: a troca vale mesmo assim.
  var acoes = acoesDeAdministrador(s.app, s.token);
  Object.keys(acoes).forEach(function (nome) { assert.throws(acoes[nome], SO_O_ADMINISTRADOR, nome); });
  s.app.desativarCadastro(s.bia, 'usuarios', 1);
  assert.throws(function () { s.app.carregarDados(s.token); }, /SESSAO/);
  var linha = s.app.lerTabela_('historico_cadastros').filter(function (l) { return l.acao === 'ADMINISTRADOR'; });
  assert.strictEqual(linha.map(function (l) { return l.nome + ' ' + l.mudancas; }).join(), 'Bia Administrador: dono → Bia');
});

test('não passa para quem não tem acesso, para quem não existe nem para si', function () {
  var s = comTresUsuarios();
  s.app.desativarCadastro(s.token, 'usuarios', 3);
  assert.throws(function () { s.app.passarAdministracao(s.token, 3); }, /com acesso/);
  assert.throws(function () { s.app.passarAdministracao(s.token, 99); }, /com acesso/);
  assert.throws(function () { s.app.passarAdministracao(s.token, 1); }, /já é o administrador/);
  assert.throws(function () { s.app.desativarCadastro(s.token, 'usuarios', 1); }, /próprio usuário/);
  assert.strictEqual(administradores(s.app), 'dono');
});

test('planilha de antes da coluna: vale o ativo mais antigo, e a primeira mudança escreve o título', function () {
  var s = comTresUsuarios();
  var aba = s.app.planilha_().getSheetByName('usuarios');
  aba.getRange(1, 5, 4, 1).setValues([[''], [''], [''], ['']]);
  s.app.limparCache_();
  assert.strictEqual(administradores(s.app), 'dono');
  assert.strictEqual(s.app.carregarDados(s.bia).usuario.admin, false);
  s.app.passarAdministracao(s.token, 3);
  assert.strictEqual(aba.getRange(1, 5, 4, 1).getValues().join(), 'admin,,,sim');
  assert.strictEqual(administradores(s.app), 'Caio');
});

test('nunca fica sem administrador: marcado sem acesso, ou dois marcados à mão na planilha', function () {
  var s = comTresUsuarios();
  s.app.atualizarLinha_('usuarios', 1, { ativo: 'não' });
  assert.strictEqual(administradores(s.app), 'Bia');
  s.app.atualizarLinha_('usuarios', 1, { ativo: 'sim' });
  s.app.atualizarLinha_('usuarios', 2, { admin: 'sim' });
  assert.strictEqual(administradores(s.app), 'dono');
});

test('conceder e devolver acesso avisam por e-mail, com o link; editar e retirar, não', function () {
  var s = carregar.appComSessao();
  var emails = s.app._google._emails;
  emails.length = 0;
  var r = s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' }, 'req-1');
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' }, 'req-1'); // toque duplo
  assert.strictEqual(emails.length, 1);
  assert.strictEqual(emails[0].to, 'bia@exemplo.com');
  assert.match(emails[0].body, /Olá, Bia[\s\S]*https:\/\/exemplo\.com\/app/);
  assert.match(r.mensagem, /Acesso concedido.*recebeu um e-mail/);
  s.app.salvarCadastro(s.token, 'usuarios', { id: 2, nome: 'Beatriz' });
  s.app.desativarCadastro(s.token, 'usuarios', 2);
  assert.strictEqual(emails.length, 1);
  assert.match(s.app.reativarCadastro(s.token, 'usuarios', 2).mensagem, /Acesso devolvido/);
  assert.strictEqual(emails.length, 2);
});

test('sem conseguir enviar o e-mail, o acesso vale e a mensagem avisa', function () {
  var opcoes = {};
  var s = carregar.appComSessao(opcoes);
  opcoes.semEmail = true;
  var r = s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  assert.match(r.mensagem, /Acesso concedido.*não foi enviado/);
  opcoes.semEmail = false;
  assert.ok(entrar(s.app, 'bia@exemplo.com'));
});
