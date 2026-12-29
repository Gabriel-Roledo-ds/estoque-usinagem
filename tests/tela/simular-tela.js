/**
 * simular-tela.js (opcional, para conferir as telas sem o Google)
 * Abre o app num navegador (Playwright) com o servidor rodando no Node.js e a planilha falsa.
 * google.script.run é trocado por uma ponte que chama as funções de src/*.js.
 *
 * Uso: node tests/tela/simular-tela.js  (precisa do Playwright instalado)
 * Exporta abrirTela() para os roteiros de teste da tela.
 */
var fs = require('fs');
var path = require('path');
var carregar = require('../carregar');

var SRC = path.join(__dirname, '..', '..', 'src');

/** Monta o HTML como o HtmlService faria: troca <?!= incluir_('X'); ?> pelo arquivo X.html. */
function montarHtml(ponte) {
  var html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
  html = html.replace(/<\?!=\s*incluir_\('([^']+)'\);?\s*\?>/g, function (_, nome) {
    return fs.readFileSync(path.join(SRC, nome + '.html'), 'utf8');
  });
  return html.replace('<head>', '<head><script>' + ponte + '</script>');
}

// Imita google.script.run: cada chamada vai para window.__servidor (ligada ao Node pelo Playwright).
var PONTE = [
  'window.google = window.google || {};',
  'google.script = { run: (function () {',
  '  function criar(ok, falha) {',
  '    return new Proxy({}, { get: function (_, nome) {',
  '      if (nome === "withSuccessHandler") return function (f) { return criar(f, falha); };',
  '      if (nome === "withFailureHandler") return function (f) { return criar(ok, f); };',
  '      return function () {',
  '        var args = JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments)));',
  '        window.__servidor(nome, args).then(function (r) {',
  '          if (r && r.erro) { if (falha) falha(new Error(r.erro)); } else if (ok) ok(r.valor); });',
  '      };',
  '    } });',
  '  }',
  '  return criar(null, null);',
  '})() };'
].join('\n');

async function abrirTela(opcoes) {
  opcoes = opcoes || {};
  var playwright = require('playwright');
  var s = carregar.appComSessao();
  if (opcoes.exemplo) s.app.gerarDadosDeExemplo();
  var navegador = await playwright.chromium.launch();
  var pagina = await navegador.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  var erros = [];
  pagina.on('pageerror', function (e) { erros.push(e.message); });
  await pagina.exposeFunction('__servidor', function (nome, args) {
    try {
      var valor = s.app[nome].apply(null, args);
      return { valor: JSON.parse(JSON.stringify(valor === undefined ? null : valor)) };
    } catch (e) {
      return { erro: e.message };
    }
  });
  // O app é servido num endereço falso.
  var html = montarHtml(PONTE);
  await pagina.route('**/*', function (rota) {
    if (rota.request().url().indexOf('http://app.teste/') === 0) {
      return rota.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    }
    return rota.abort();
  });
  if (opcoes.logado !== false) {
    await pagina.addInitScript(function (token) { localStorage.setItem('estoque_usinagem_token', token); }, s.token);
  }
  await pagina.goto('http://app.teste/');
  return { pagina: pagina, navegador: navegador, servidor: s, erros: erros };
}

module.exports = { abrirTela: abrirTela, montarHtml: montarHtml };
