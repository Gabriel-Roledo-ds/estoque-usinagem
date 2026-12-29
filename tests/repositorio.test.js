// Nenhum arquivo proibido entra no Git (CONTRIBUTING.md).
// O .gitignore evita o acidente; este teste pega o "git add -f" e a extensão inesperada.
// Roda no `npm test` e no CI de cada PR.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var execFileSync = require('child_process').execFileSync;

var RAIZ = path.join(__dirname, '..');
var LIMITE_MB = 5;

// Planilhas e arquivos de dados: podem ser da empresa.
var EXTENSOES_PROIBIDAS = ['.ods', '.xlsx', '.xls', '.xlsm', '.tsv', '.zip'];
// Arquivos com IDs de script ou tokens.
var NOMES_PROIBIDOS = ['.clasp.json', '.clasprc.json', '.env'];
// Única pasta onde .csv é aceito: base sintética, dados fictícios.
var PASTA_CSV_PERMITIDA = 'datasinth/csv/';

/** Lista os arquivos que o Git guarda. Devolve null fora de um repositório Git. */
function arquivosVersionados_() {
  try {
    var saida = execFileSync('git', ['ls-files', '-z'], { cwd: RAIZ, encoding: 'utf8' });
    return saida.split('\0').filter(function (p) { return p; });
  } catch (e) {
    return null;
  }
}

/** Devolve o motivo pelo qual o arquivo não pode estar no Git, ou '' se ele pode. */
function problemaDoArquivo_(caminho) {
  var nome = path.basename(caminho);
  var extensao = path.extname(caminho).toLowerCase();
  if (NOMES_PROIBIDOS.indexOf(nome) >= 0 || nome.indexOf('.env.') === 0) {
    return 'guarda IDs ou senhas';
  }
  if (EXTENSOES_PROIBIDAS.indexOf(extensao) >= 0) {
    return 'planilha ou arquivo de dados (' + extensao + ')';
  }
  if (extensao === '.csv' && caminho.indexOf(PASTA_CSV_PERMITIDA) !== 0) {
    return '.csv só é aceito em ' + PASTA_CSV_PERMITIDA;
  }
  var completo = path.join(RAIZ, caminho);
  if (fs.existsSync(completo) && fs.statSync(completo).size > LIMITE_MB * 1024 * 1024) {
    return 'maior que ' + LIMITE_MB + ' MB';
  }
  return '';
}

test('a regra reconhece os arquivos proibidos', function () {
  assert.ok(problemaDoArquivo_('.clasp.json'));
  assert.ok(problemaDoArquivo_('src/.clasprc.json'));
  assert.ok(problemaDoArquivo_('.env.local'));
  assert.ok(problemaDoArquivo_('estoque.xlsx'));
  assert.ok(problemaDoArquivo_('docs/planilha.ODS'));
  assert.ok(problemaDoArquivo_('itens.csv'));
  assert.strictEqual(problemaDoArquivo_('datasinth/csv/itens.csv'), '');
  assert.strictEqual(problemaDoArquivo_('.clasp.json.exemplo'), '');
  assert.strictEqual(problemaDoArquivo_('src/Main.js'), '');
});

test('nenhum arquivo proibido está no Git', function (t) {
  var arquivos = arquivosVersionados_();
  if (!arquivos) {
    t.skip('fora de um repositório Git');
    return;
  }
  var achados = arquivos
    .map(function (a) { var p = problemaDoArquivo_(a); return p ? a + ': ' + p : ''; })
    .filter(function (a) { return a; });
  assert.deepStrictEqual(achados, [],
    'Tire estes arquivos do commit. Se já entraram no histórico, apagar no commit seguinte não basta: avise antes de seguir.');
});
