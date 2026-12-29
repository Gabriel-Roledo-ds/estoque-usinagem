// Código por e-mail e sessão (seção 9 da especificação).
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');

function codigoEnviado(app) {
  var emails = app._google._emails;
  var ultimo = emails[emails.length - 1];
  return ultimo.body.match(/é (\d{8})/)[1];
}

function entrarComoDono(app) {
  app.pedirCodigo('Dono@Exemplo.com ');
  return app.entrar('dono@exemplo.com', codigoEnviado(app)).token;
}

test.afterEach(function () { carregar.definirAgora(null); });

test('e-mail autorizado recebe código de 8 dígitos; não autorizado vê a mesma mensagem', function () {
  var app = carregar.appMontado();
  var r1 = app.pedirCodigo('dono@exemplo.com');
  var r2 = app.pedirCodigo('estranho@exemplo.com');
  assert.strictEqual(r1.mensagem, r2.mensagem);
  assert.strictEqual(app._google._emails.length, 1);
  assert.match(codigoEnviado(app), /^\d{8}$/);
});

test('código correto cria sessão; código errado é recusado', function () {
  var app = carregar.appMontado();
  app.pedirCodigo('dono@exemplo.com');
  assert.throws(function () { app.entrar('dono@exemplo.com', '00000000x'); }, /incorreto ou vencido/);
  var r = app.entrar('dono@exemplo.com', codigoEnviado(app));
  assert.ok(r.token.length >= 32);
  assert.strictEqual(app.sessaoAtual(r.token).usuario.nome, 'dono');
});

test('código já usado é recusado', function () {
  var app = carregar.appMontado();
  app.pedirCodigo('dono@exemplo.com');
  var codigo = codigoEnviado(app);
  app.entrar('dono@exemplo.com', codigo);
  assert.throws(function () { app.entrar('dono@exemplo.com', codigo); }, /incorreto ou vencido/);
});

test('código vencido (mais de 10 minutos) é recusado', function () {
  var app = carregar.appMontado();
  carregar.definirAgora('2026-12-16T12:00:00Z');
  app.pedirCodigo('dono@exemplo.com');
  carregar.definirAgora('2026-12-16T12:10:01Z');
  assert.throws(function () { app.entrar('dono@exemplo.com', codigoEnviado(app)); }, /incorreto ou vencido/);
});

test('chamar o servidor sem sessão é recusado', function () {
  var app = carregar.appMontado();
  assert.throws(function () { app.sessaoAtual(''); }, /SESSAO/);
  assert.throws(function () { app.sessaoAtual('inventado'); }, /SESSAO/);
});

test('sessão vale no dia seguinte e vence depois de 30 dias', function () {
  var app = carregar.appMontado();
  carregar.definirAgora('2026-12-16T12:00:00Z');
  var token = entrarComoDono(app);
  carregar.definirAgora('2026-12-17T12:00:00Z');
  assert.ok(app.sessaoAtual(token).ok);
  carregar.definirAgora('2027-01-15T12:00:01Z');
  assert.throws(function () { app.sessaoAtual(token); }, /SESSAO/);
});

test('usuário desativado perde o acesso', function () {
  var app = carregar.appMontado();
  var token = entrarComoDono(app);
  app.atualizarLinha_('usuarios', 1, { ativo: 'não' });
  assert.throws(function () { app.sessaoAtual(token); }, /SESSAO/);
});

test('Sair encerra a sessão', function () {
  var app = carregar.appMontado();
  var token = entrarComoDono(app);
  app.sair(token);
  assert.throws(function () { app.sessaoAtual(token); }, /SESSAO/);
});
