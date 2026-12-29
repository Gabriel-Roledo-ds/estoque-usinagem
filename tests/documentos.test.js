// Os documentos continuam de acordo com o código: listas de arquivos, links e decisões citadas.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');

var RAIZ = path.join(__dirname, '..');
function ler(caminho) { return fs.readFileSync(path.join(RAIZ, caminho), 'utf8'); }

/** Todos os arquivos com a extensão, a partir da raiz (sem node_modules e pastas ocultas). */
function arquivos(extensao, pasta) {
  return fs.readdirSync(path.join(RAIZ, pasta || '.'), { withFileTypes: true }).reduce(function (lista, e) {
    var caminho = path.join(pasta || '', e.name);
    if (e.name === 'node_modules' || (e.name[0] === '.' && e.name !== '.github')) return lista;
    if (e.isDirectory()) return lista.concat(arquivos(extensao, caminho));
    return e.name.endsWith(extensao) ? lista.concat(caminho) : lista;
  }, []);
}

test('o guia "Como reproduzir" lista todos os arquivos de src/ e funções que existem', function () {
  var guia = ler('docs/como-reproduzir.md');
  var naPasta = function (extensao) {
    return fs.readdirSync(path.join(RAIZ, 'src')).filter(function (f) { return f.endsWith(extensao); }).map(function (f) { return f.replace(extensao, ''); }).sort().join(', ');
  };
  assert.ok(guia.indexOf('   ' + naPasta('.js') + '.\n') >= 0, 'scripts: ' + naPasta('.js'));
  assert.ok(guia.indexOf('   ' + naPasta('.html') + '.\n') >= 0, 'telas: ' + naPasta('.html'));
  var codigo = arquivos('.js', 'src').map(ler).join('\n');
  (guia.match(/`[a-z]+[A-Z]\w+`/g) || []).forEach(function (nome) {
    assert.ok(codigo.indexOf('function ' + nome.replace(/`/g, '') + '(') >= 0, nome + ' não existe em src/');
  });
  ['SETORES', 'CATEGORIAS_INICIAIS'].forEach(function (nome) { assert.ok(ler('src/Dados.js').indexOf('var ' + nome + ' =') >= 0, nome); });
});

test('todo link entre documentos abre um arquivo que existe', function () {
  arquivos('.md').forEach(function (documento) {
    (ler(documento).match(/\]\([^)\s]+\)/g) || []).forEach(function (link) {
      var alvo = link.slice(2, -1).split('#')[0];
      if (!alvo || /^https?:/.test(alvo)) return;
      assert.ok(fs.existsSync(path.join(RAIZ, path.dirname(documento), alvo)), documento + ' aponta para ' + alvo);
    });
  });
});

test('toda decisão citada existe em docs/06-decisoes.md', function () {
  var existentes = ler('docs/06-decisoes.md').match(/^### D\d{2} /gm).map(function (t) { return t.slice(4, 7); });
  assert.strictEqual(new Set(existentes).size, existentes.length, 'número repetido');
  ['.md', '.js', '.html'].forEach(function (extensao) {
    arquivos(extensao).forEach(function (arquivo) {
      (ler(arquivo).match(/\bD\d{2}\b/g) || []).forEach(function (numero) {
        assert.ok(existentes.indexOf(numero) >= 0, arquivo + ' cita ' + numero + ', que não existe');
      });
    });
  });
});

test('os textos descrevem a regra, sem dizer quem pediu', function () {
  var proibido = /\bGabe\b|\bClaude\b|[Qq]uem decidiu|04-plano|docs\/revisao/;
  ['.md', '.js', '.html'].forEach(function (extensao) {
    arquivos(extensao).forEach(function (arquivo) {
      if (arquivo === path.join('tests', 'documentos.test.js')) return;
      var achado = ler(arquivo).match(proibido);
      assert.ok(!achado, arquivo + ' tem "' + (achado || [''])[0] + '"');
    });
  });
});
