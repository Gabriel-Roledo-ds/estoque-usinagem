/**
 * gerar-csv.js
 * Gera a base sintética (de 01/01/2025 até a véspera do "hoje") em arquivos CSV (um por aba), usando o mesmo código do app
 * (src/Simulacao.js) com a planilha falsa dos testes. Dados 100% fictícios.
 *
 * Uso: node datasinth/gerar-csv.js [aaaa-mm-dd]
 * A data é o "hoje" da base (padrão: data de hoje). Os arquivos saem em datasinth/csv/.
 */
var fs = require('fs');
var path = require('path');
var carregar = require('../tests/carregar');

var hoje = process.argv[2] ? process.argv[2] + 'T15:00:00Z' : null;
if (hoje) carregar.definirAgora(hoje);

var app = carregar.appMontado();
var resumo = app.gerarDadosDeExemplo();
var pasta = path.join(__dirname, 'csv');
fs.mkdirSync(pasta, { recursive: true });

// Todas as abas menos "usuarios" (cada planilha tem o seu próprio dono).
var ABAS = ['config', 'categorias', 'maquinas', 'itens', 'pedidos', 'pedido_itens', 'entregas', 'movimentos'];

// Fica de fora do config: diz que a aba saldos está pronta, e ela não vem nos CSV (o app a refaz sozinho).
var CHAVE_SALDOS = 'saldos_ate_id';

function celula(valor, coluna) {
  // data_hora com hora; as datas dos pedidos e entregas só com o dia.
  if (valor instanceof Date) return coluna === 'data_hora' ? app.dataParaTexto_(valor, true) + ':00' : app.dataParaTexto_(valor, false);
  var texto = valor === null || valor === undefined ? '' : String(valor);
  return /[",;\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
}

ABAS.forEach(function (aba) {
  var colunas = app.ESQUEMA[aba];
  var linhas = [colunas.join(',')];
  app.lerTabela_(aba).forEach(function (registro) {
    if (registro.chave === CHAVE_SALDOS) return;
    linhas.push(colunas.map(function (c) { return celula(registro[c], c); }).join(','));
  });
  fs.writeFileSync(path.join(pasta, aba + '.csv'), linhas.join('\n') + '\n');
});

console.log('Base gerada em datasinth/csv/: ' + resumo.itens + ' itens, ' + resumo.movimentos +
  ' movimentos, ' + resumo.pedidos + ' pedidos.');
