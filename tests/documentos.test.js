// Os documentos continuam de acordo com o código: lista de arquivos do guia, links, seções e imagens.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');

var RAIZ = path.join(__dirname, '..');
function ler(caminho) { return fs.readFileSync(path.join(RAIZ, caminho), 'utf8'); }

/** Os documentos do projeto (.md), a partir da raiz. */
function documentos() {
  return ['README.md', 'src/README.md', 'tests/README.md', 'datasinth/README.md', 'docs/tabelas/README.md']
    .concat(fs.readdirSync(path.join(RAIZ, 'docs')).filter(function (f) { return f.endsWith('.md'); }).map(function (f) { return 'docs/' + f; }));
}

/** O endereço que o GitHub dá a cada título: minúsculas, sem pontuação, com hífen no lugar do espaço. */
function secoes(documento) {
  return (ler(documento).match(/^#+ .+$/gm) || []).map(function (titulo) {
    return titulo.replace(/^#+ /, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-');
  });
}

test('o guia "Como reproduzir" lista todos os arquivos de src/ e funções que existem', function () {
  var guia = ler('docs/como-reproduzir.md');
  var naPasta = function (extensao) {
    return fs.readdirSync(path.join(RAIZ, 'src')).filter(function (f) { return f.endsWith(extensao); }).map(function (f) { return f.replace(extensao, ''); }).sort().join(', ');
  };
  assert.ok(guia.indexOf('   ' + naPasta('.js') + '.\n') >= 0, 'scripts: ' + naPasta('.js'));
  assert.ok(guia.indexOf('   ' + naPasta('.html') + '.\n') >= 0, 'telas: ' + naPasta('.html'));
  ['SETORES', 'CATEGORIAS_INICIAIS'].forEach(function (nome) { assert.ok(ler('src/Dados.js').indexOf('var ' + nome + ' =') >= 0, nome); });
});

test('toda função citada nos documentos existe em src/', function () {
  var codigo = fs.readdirSync(path.join(RAIZ, 'src')).filter(function (f) { return f.endsWith('.js'); }).map(function (f) { return ler('src/' + f); }).join('\n');
  documentos().forEach(function (documento) {
    (ler(documento).match(/`[a-z]+[A-Z]\w+`/g) || []).forEach(function (nome) {
      assert.ok(codigo.indexOf('function ' + nome.replace(/`/g, '') + '(') >= 0, documento + ': ' + nome + ' não existe em src/');
    });
  });
});

test('todo link e toda imagem dos documentos apontam para algo que existe', function () {
  documentos().forEach(function (documento) {
    var texto = ler(documento);
    var links = (texto.match(/\]\([^)\s]+\)/g) || []).map(function (l) { return l.slice(2, -1); })
      .concat((texto.match(/src="[^"]+"/g) || []).map(function (l) { return l.slice(5, -1); }));
    links.forEach(function (link) {
      if (/^https?:/.test(link)) return;
      var partes = link.split('#');
      var alvo = partes[0] ? path.join(path.dirname(documento), partes[0]) : documento;
      assert.ok(fs.existsSync(path.join(RAIZ, alvo)), documento + ' aponta para ' + link);
      if (partes[1]) assert.ok(secoes(alvo).indexOf(partes[1]) >= 0, documento + ' aponta para a seção ' + link + ', que não existe');
    });
  });
});

test('os textos não citam códigos nem documentos que não estão neste repositório', function () {
  var arquivos = documentos();
  ['src', 'tests'].forEach(function (pasta) {
    fs.readdirSync(path.join(RAIZ, pasta)).forEach(function (f) { if (/\.(js|html)$/.test(f) && f !== 'documentos.test.js') arquivos.push(pasta + '/' + f); });
  });
  arquivos.forEach(function (arquivo) {
    var achado = ler(arquivo).match(/\bD\d{2}\b|docs\/0\d-|0\d-(objetivo|especificacao|stack|testes|decisoes)|\b[Ee]specificação\b/);
    assert.ok(!achado, arquivo + ' tem "' + (achado || [''])[0] + '"');
  });
});
