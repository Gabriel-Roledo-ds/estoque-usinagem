/**
 * gerar-exemplos.js
 * Preenche as linhas de exemplo de cada tabela no docs/tabelas/README.md.
 * Usa o mesmo código do app (src/) com a planilha falsa dos testes e a base de exemplo
 * (a mesma do botão "Gerar base de exemplo"). Dados 100% fictícios.
 *
 * Uso: node docs/tabelas/gerar-exemplos.js
 * Só muda o que fica entre <!-- exemplo:aba --> e <!-- /exemplo:aba -->. O resto do README é texto livre.
 */
var fs = require('fs');
var path = require('path');
var carregar = require('../../tests/carregar');

var ARQUIVO = path.join(__dirname, 'README.md');
var HOJE = '2026-12-16T15:00:00Z'; // data fixa: o exemplo só muda quando o código muda
var MES_FECHADO = '2026-11';
var LINHAS_POR_TABELA = 4;

/**
 * Monta a planilha falsa com a base de exemplo e o fechamento de novembro.
 * A base não tem estorno; o gerador estorna a primeira baixa para o exemplo mostrar o par
 * (a baixa e o ESTORNO que aponta para ela em estorno_de_id).
 */
function montarBase_() {
  carregar.definirAgora(HOJE);
  var sessao = carregar.appComSessao();
  var app = sessao.app;
  app.gerarDadosDeExemplo();
  var primeiraBaixa = app.lerTabela_('movimentos').filter(function (m) { return m.tipo === 'BAIXA'; })[0];
  app.estornarMovimento(sessao.token, primeiraBaixa.id, 'lançada no item errado', 'exemplo-estorno');
  app.fecharMes_(MES_FECHADO);
  // Dois cadastros mexidos, para a aba historico_cadastros ter o que mostrar.
  app.salvarCadastro(sessao.token, 'maquinas', { titulo: 'TC-104', setor: 'Torno CNC' });
  app.salvarCadastro(sessao.token, 'maquinas', { id: app.lerTabela_('maquinas').length, titulo: 'TC-104', setor: 'Centro CNC' });
  carregar.definirAgora(null);
  return app;
}

/** Escolhe as linhas que aparecem no exemplo de cada aba. */
function linhasDoExemplo_(app, aba) {
  var linhas = app.lerTabela_(aba);
  if (aba === 'movimentos') return umDeCadaTipo_(linhas);
  if (aba === 'categorias' || aba === 'maquinas' || aba === 'config') return linhas; // são poucas: todas
  return linhas.slice(0, LINHAS_POR_TABELA);
}

/** Um movimento de cada tipo (o primeiro que aparece), para mostrar como cada um preenche as colunas. */
function umDeCadaTipo_(linhas) {
  var vistos = {};
  return linhas.filter(function (l) {
    var chave = l.tipo + '/' + l.procedencia;
    if (vistos[chave]) return false;
    vistos[chave] = true;
    return true;
  });
}

/** Texto de uma célula: data no formato do Brasil, "|" escapado para não quebrar a tabela. */
function celula_(app, valor, coluna) {
  if (valor instanceof Date) {
    var comHora = coluna === 'data_hora' || coluna === 'gerado_em';
    return app.dataParaTexto_(valor, comHora);
  }
  var texto = valor === null || valor === undefined ? '' : String(valor);
  return texto.replace(/\|/g, '\\|').replace(/\n/g, '<br>');
}

/** Tabela em Markdown: cabeçalho com as colunas do ESQUEMA e as linhas de exemplo. */
function tabelaMarkdown_(app, aba) {
  var colunas = app.ESQUEMA[aba];
  var texto = '| ' + colunas.join(' | ') + ' |\n';
  texto += '|' + colunas.map(function () { return ' --- |'; }).join('') + '\n';
  linhasDoExemplo_(app, aba).forEach(function (linha) {
    texto += '| ' + colunas.map(function (c) { return celula_(app, linha[c], c); }).join(' | ') + ' |\n';
  });
  return texto;
}

/** Devolve o README com os exemplos novos. Erro se faltar o marcador de alguma aba. */
function atualizarTexto(textoAtual) {
  var app = montarBase_();
  var texto = textoAtual;
  Object.keys(app.ESQUEMA).forEach(function (aba) {
    var inicio = '<!-- exemplo:' + aba + ' -->';
    var fim = '<!-- /exemplo:' + aba + ' -->';
    var a = texto.indexOf(inicio);
    var b = texto.indexOf(fim);
    if (a < 0 || b < a) throw new Error('Faltam os marcadores da aba "' + aba + '" no README.');
    texto = texto.slice(0, a + inicio.length) + '\n' + tabelaMarkdown_(app, aba) + texto.slice(b);
  });
  return texto;
}

module.exports = { atualizarTexto: atualizarTexto };

if (require.main === module) {
  var atual = fs.readFileSync(ARQUIVO, 'utf8');
  var novo = atualizarTexto(atual);
  fs.writeFileSync(ARQUIVO, novo);
  console.log(novo === atual ? 'Nada mudou.' : 'Exemplos atualizados em docs/tabelas/README.md.');
}
