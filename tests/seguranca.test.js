// Toda função que a tela pode chamar (nome sem "_" no fim) confere a sessão,
// menos as poucas exceções listadas abaixo. Este teste acha as funções sozinho.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var carregar = require('./carregar');

// Exceções: sem sessão (pedir o código, entrar e tarefas automáticas) ou só para o dono, pelo editor.
var SEM_SESSAO = ['doGet', 'pedirCodigo', 'entrar', 'sair', 'fazerBackup', 'fazerFechamentoMensal'];
var SO_DONO = ['montarPlanilha', 'instalarBackupDiario', 'restaurarUltimoBackup', 'gerarDadosDeExemplo', 'instalarFechamentoMensal', 'recalcularSaldos'];

function funcoesPublicas() {
  var pasta = path.join(__dirname, '..', 'src');
  var nomes = [];
  fs.readdirSync(pasta).filter(function (f) { return f.endsWith('.js'); }).forEach(function (f) {
    var codigo = fs.readFileSync(path.join(pasta, f), 'utf8');
    var achados = codigo.match(/^function ([A-Za-z0-9]+)\s*\(/gm) || [];
    achados.forEach(function (a) { nomes.push(a.match(/^function ([A-Za-z0-9]+)/)[1]); });
  });
  return nomes;
}

test('toda função pública sem sessão é recusada', function () {
  var app = carregar.appMontado();
  var publicas = funcoesPublicas();
  assert.ok(publicas.length > 5);
  publicas.filter(function (n) { return SEM_SESSAO.concat(SO_DONO).indexOf(n) < 0; }).forEach(function (nome) {
    assert.throws(function () { app[nome]('token-invalido', 1, 1, 1, 1); }, /SESSAO/, nome + ' não confere a sessão');
  });
});

test('funções do dono recusam quem chama pelo web app', function () {
  var app = carregar.carregarApp({ usuarioAtivo: '' });
  var publicas = funcoesPublicas();
  SO_DONO.filter(function (n) { return publicas.indexOf(n) >= 0; }).forEach(function (nome) {
    assert.throws(function () { app[nome](); }, /dono do script|já tem dados/, nome);
  });
});
