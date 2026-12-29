/**
 * carregar.js
 * Carrega todos os arquivos .js de src/ num mesmo "espaço" (como o Apps Script faz),
 * com os serviços falsos do Google. Cada chamada devolve um app novo, com planilha vazia.
 */
// Mesmo fuso do Apps Script (appsscript.json), para as datas baterem.
process.env.TZ = 'America/Sao_Paulo';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var criarGoogle = require('./google-falso').criarGoogle;

var PASTA_SRC = path.join(__dirname, '..', 'src');

// Relógio controlável pelos testes.
var agoraFixo = null;
global.__agora = function () { return agoraFixo === null ? Date.now() : agoraFixo; };

function definirAgora(data) { agoraFixo = data === null ? null : new Date(data).getTime(); }

function carregarApp(opcoes) {
  var google = criarGoogle(opcoes);
  var contexto = Object.assign({ console: console, __agora: global.__agora }, google);
  // Date que respeita o relógio dos testes quando chamado sem argumentos.
  var DataReal = Date;
  function DataFalsa() {
    if (arguments.length === 0) return new DataReal(global.__agora());
    var args = Array.prototype.slice.call(arguments);
    return new (Function.prototype.bind.apply(DataReal, [null].concat(args)))();
  }
  DataFalsa.prototype = DataReal.prototype;
  DataFalsa.now = function () { return global.__agora(); };
  DataFalsa.UTC = DataReal.UTC;
  DataFalsa.parse = DataReal.parse;
  contexto.Date = DataFalsa;
  vm.createContext(contexto);

  fs.readdirSync(PASTA_SRC).filter(function (f) { return f.endsWith('.js'); }).sort().forEach(function (arquivo) {
    var codigo = fs.readFileSync(path.join(PASTA_SRC, arquivo), 'utf8');
    vm.runInContext(codigo, contexto, { filename: arquivo });
  });
  contexto._google = google;
  return contexto;
}

/** App já montado (abas criadas, dono cadastrado). */
function appMontado(opcoes) {
  var app = carregarApp(opcoes);
  app.montarPlanilha();
  return app;
}

module.exports = { carregarApp: carregarApp, appMontado: appMontado, definirAgora: definirAgora };

/** App montado e já com a sessão do dono. Devolve {app, token}. */
function appComSessao(opcoes) {
  var app = appMontado(opcoes);
  app.pedirCodigo('dono@exemplo.com');
  var emails = app._google._emails;
  var codigo = emails[emails.length - 1].body.match(/é (\d{8})/)[1];
  var token = app.entrar('dono@exemplo.com', codigo).token;
  return { app: app, token: token };
}

module.exports.appComSessao = appComSessao;
