// Relatório de Entradas: o que entrou, o que saiu e o que se perdeu no mesmo período.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var ajuda = require('./ajuda');
var texto = ajuda.texto, comClasse = ajuda.comClasse;

function copia(x) { return JSON.parse(JSON.stringify(x)); }
function relatorio(s, filtro) { return copia(s.app.gerarRelatorioEntradas(s.token, Object.assign({ inicio: '2026-07-01', fim: '2026-12-16' }, filtro || {}))); }

/* ---------- Contas ---------- */

test('conta à mão: Entrada e Entrada direta contam; ajuste e estornado não', function () {
  carregar.definirAgora('2026-10-20T15:00:00Z');
  var s = ajuda.cenario();
  s.entrada(10);                                       // 10 × R$ 10,00
  var errada = s.entrada(50);                          // estornada: não conta
  s.app.estornarMovimento(s.token, errada.movimento.id, 'digitei errado', 'e1');
  s.registrar({ tipo: 'AJUSTE', quantidade: 3, observacao: 'contagem' });
  s.emUso(5, s.M1, 'ENTRADA_DIRETA');                  // 5 × R$ 10,00
  s.emUso(4);                                          // saiu do estoque: não é chegada
  s.baixa(2);                                          // desgaste
  carregar.definirAgora('2026-11-10T15:00:00Z');
  s.entrada(5, { valor_unitario: '12,00' });           // 5 × R$ 12,00; o preço subiu 20%
  s.baixa(1, s.M1, { motivo: 'quebra' });              // R$ 12,00
  s.baixa(1, s.M1, { motivo: 'extravio' });            // R$ 12,00
  var r = relatorio(s);
  assert.deepStrictEqual(r.total, {
    entradas: { quantidade: 20, valor: 210 }, baixas: { quantidade: 4, valor: 44 },
    diferenca: { quantidade: 16, valor: 166 }, perdas: { quantidade: 2, valor: 24 }, perda_por_100: { quantidade: 10, valor: 11.4 }
  });
  var item = r.por_item[0];
  assert.deepStrictEqual([item.preco_inicial, item.preco_final, item.preco_variacao], [10, 12, 20]);
  assert.deepStrictEqual(r.meses.map(function (m) { return [m.mes, m.entradas.valor, m.perdas.valor]; }),
    [['2026-07', 0, 0], ['2026-08', 0, 0], ['2026-09', 0, 0], ['2026-10', 150, 0], ['2026-11', 60, 24], ['2026-12', 0, 0]]);
  assert.strictEqual(r.unidades_sem_preco, 0);
  carregar.definirAgora(null);
});

test('carga inicial fica fora; perda sem entrada no período não tem conta', function () {
  carregar.definirAgora('2026-10-05T15:00:00Z');
  var s = ajuda.cenario();
  var movs = [
    { id: 1, tipo: 'ENTRADA', item_id: 1, quantidade: 30, valor_unitario: 10, origem: 'CARGA_INICIAL', data_hora: new Date() },
    { id: 2, tipo: 'BAIXA', item_id: 1, quantidade: 1, valor_unitario: 10, motivo: 'quebra', origem: 'NORMAL', data_hora: new Date() }
  ];
  var r = copia(s.app.calcularRelatorioEntradas_(movs, {}, {}, { 1: 2 }));
  assert.strictEqual(r.total.entradas.quantidade, 0);
  assert.strictEqual(r.total.perdas.valor, 10);
  assert.deepStrictEqual(r.total.perda_por_100, { quantidade: null, valor: null });
  assert.strictEqual(r.por_item[0].preco_final, null);
  carregar.definirAgora(null);
});

test('entrada sem preço conta nas unidades, vale zero e é avisada', function () {
  carregar.definirAgora('2026-10-05T15:00:00Z');
  var s = ajuda.cenario();
  s.app.salvarCadastro(s.token, 'itens', { codigo: '0002', categoria_id: 2, descricao: 'Bedame', fornecedor: '', valor_unitario: '' });
  s.registrar({ tipo: 'ENTRADA', item_id: 2, quantidade: 7 });
  var r = relatorio(s);
  assert.deepStrictEqual(r.total.entradas, { quantidade: 7, valor: 0 });
  assert.strictEqual(r.unidades_sem_preco, 7);
  carregar.definirAgora(null);
});

test('sem sessão, o relatório é recusado', function () {
  var s = ajuda.cenario();
  assert.throws(function () { s.app.gerarRelatorioEntradas('outro', {}); });
});

/* ---------- Base de exemplo: tudo soma ---------- */

/** Servidor com a base de exemplo e a tela ligada nele. */
function comTela(filtro) {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  var t = ajuda.appDaTela(['Graficos', 'TelaRelatorios', 'TelaEntradas', 'TelaInicio']);
  t.graficos = []; t.listas = [];
  t.el = ajuda.criarNo;
  t.desenharGrafico = function (_, tipo, linhas, cores, empilhado, opcoes) { t.graficos.push({ linhas: linhas, cores: cores, opcoes: opcoes }); };
  t.abrirListaDeRegistros = function (titulo, f) { t.listas.push({ titulo: titulo, filtro: f }); };
  t.App.dados = copia(s.app.carregarDados(s.token));
  t.filtroEntradas = Object.assign({ inicio: '2026-07-01', fim: '2026-12-16', medida: 'reais', categoria_id: '', item_id: '' }, filtro || {});
  t.r = copia(s.app.gerarRelatorioEntradas(s.token, t.filtroEntradas));
  t.area = ajuda.criarNo('div');
  t.mostrarEntradas(t.area, t.r);
  t.servidor = s;
  t.quadros = function () { return comClasse(t.area, 'quadro'); };
  t.lista = function () { return s.app.listarRegistros(s.token, copia(t.listas[t.listas.length - 1].filtro)); };
  return t;
}

test('baixas e perdas são as de Ferramentas, e as linhas de cada tabela somam os quadros', function () {
  var t = comTela(), r = t.r;
  var f = t.servidor.app.gerarRelatorioFerramentas(t.servidor.token, t.filtroEntradas);
  assert.ok(r.total.entradas.valor > 0);
  assert.deepStrictEqual(r.total.baixas, { quantidade: f.total_baixas, valor: f.valor_baixas });
  assert.strictEqual(r.total.perdas.valor, f.perdas.valor);
  [r.por_item, r.por_categoria, r.meses].forEach(function (linhas) {
    ['entradas', 'baixas', 'diferenca', 'perdas'].forEach(function (campo) {
      ['quantidade', 'valor'].forEach(function (medida) {
        var soma = linhas.reduce(function (s, l) { return s + l[campo][medida]; }, 0);
        assert.ok(Math.abs(soma - r.total[campo][medida]) < 0.01, campo + ' ' + medida);
      });
    });
  });
});

['reais', 'unidades'].forEach(function (medida) { test('em ' + medida + ', cada clique abre uma lista com o número clicado', function () {
  var campoDaMedida = medida === 'reais' ? 'valor' : 'quantidade';
  var t = comTela({ medida: medida }), r = t.r, grafico = t.graficos[0];
  var confere = function (esperado, onde) { var l = t.lista(); assert.deepStrictEqual([l.quantidade, l.valor], [esperado.quantidade, esperado.valor], onde); };
  ['entradas', 'baixas', null, 'perdas'].forEach(function (campo, i) {
    if (!campo) { assert.ok(!t.quadros()[i].atributos.onclick); return; }
    t.quadros()[i].atributos.onclick();
    confere(r.total[campo], 'quadro ' + campo);
  });
  t.quadros()[5].atributos.onclick();
  confere(r.por_item[0].entradas, 'item com mais gasto');
  ['entradas', 'baixas', 'perdas'].forEach(function (campo, i) {
    grafico.opcoes.aoClicar(3, i + 1);
    confere(r.meses[3][campo], 'gráfico ' + campo);
    assert.strictEqual(grafico.linhas[4][i + 1], r.meses[3][campo][campoDaMedida]);
  });
  var barra = comClasse(t.area, 'barra-linha')[0];
  barra.atributos.onclick();
  var maior = r.por_categoria.filter(function (l) { return l.perda_por_100[campoDaMedida] !== null; })
    .sort(function (a, b) { return b.perda_por_100[campoDaMedida] - a.perda_por_100[campoDaMedida]; })[0];
  assert.strictEqual(texto(barra.filhos[0]), maior.categoria);
  confere(maior.perdas, 'barra');
}); });

test('em unidades, os quadros, os títulos e as tabelas mudam juntos, e o aviso de preço some', function () {
  var t = comTela({ medida: 'unidades' }), r = t.r;
  assert.deepStrictEqual(t.quadros().map(function (q) { return texto(q.filhos[0]); }),
    ['Entradas', 'Baixas', 'Diferença', 'Perdas', 'Perda a cada 100 unidades', 'Item com mais entradas']);
  assert.strictEqual(texto(t.quadros()[0].filhos[1]), t.numeroBR(r.total.entradas.quantidade));
  assert.strictEqual(texto(t.quadros()[5].filhos[1]), t.numeroBR(Math.max.apply(null, r.por_item.map(function (l) { return l.entradas.quantidade; }))));
  assert.ok(r.unidades_sem_preco > 0 && texto(t.area).indexOf('sem preço') < 0);
  assert.ok(texto(comTela().area).indexOf('sem preço') > 0);
  assert.ok(texto(t.area).indexOf('por mês (unidades)') > 0 && texto(t.area).indexOf('a cada R$ 100') < 0);
  // Na tabela por item, as perdas também passam a unidades: um item sem preço não mostra "R$ 0,00" de perda.
  assert.ok(texto(t.area).indexOf('Perdas (R$)') < 0 && texto(comTela().area).indexOf('Perdas (R$)') > 0);
});

test('quadros na ordem, com os valores do servidor; filtro de categoria vale para tudo', function () {
  var t = comTela();
  assert.deepStrictEqual(t.quadros().map(function (q) { return texto(q.filhos[0]); }),
    ['Entradas', 'Baixas', 'Diferença', 'Perdas', 'Perda a cada R$ 100', 'Item com mais gasto']);
  assert.strictEqual(texto(t.quadros()[0].filhos[1]), t.dinheiroInteiro(t.r.total.entradas.valor));
  assert.strictEqual(texto(t.quadros()[4].filhos[1]), t.perdaPor100(t.r.total, t.medidaDasEntradas(true)));
  var fresas = comTela({ categoria_id: 4 });
  assert.strictEqual(fresas.r.por_categoria.length, 1);
  fresas.quadros()[0].atributos.onclick();
  assert.strictEqual(fresas.lista().quantidade, fresas.r.total.entradas.quantidade);
});

test('período vazio mostra uma frase, sem gráfico nem conta', function () {
  var t = comTela({ inicio: '2020-01-01', fim: '2020-02-01' });
  assert.strictEqual(t.graficos.length, 0);
  assert.match(texto(t.area), /Nenhuma entrada nem baixa no período/);
  assert.strictEqual(texto(t.quadros()[4].filhos[1]) + texto(t.quadros()[5].filhos[1]), '——');
});

test('textos: valor pequeno com uma casa, sinal da diferença, preço com a mudança e aviso no singular', function () {
  var t = comTela();
  var mostrar = function (emReais) { return function (v) { return t.perdaPor100({ perda_por_100: { valor: v, quantidade: v } }, t.medidaDasEntradas(emReais)); }; };
  assert.deepStrictEqual([null, 0, 4.5, 14.2, 340.6].map(mostrar(true)), ['—', 'R$ 0', 'R$ 4,5', 'R$ 14', 'R$ 341']);
  assert.deepStrictEqual([null, 0, 4.5, 14.2].map(mostrar(false)), ['—', '0', '4,5', '14']);
  assert.strictEqual(t.comSinal(-1200, t.dinheiroInteiro), '−R$ 1.200');
  assert.strictEqual(texto(t.precoComVariacao({ preco_inicial: 10, preco_final: 12, preco_variacao: 20 })), 'R$ 12,00  +20%');
  assert.strictEqual(t.precoComVariacao({ preco_inicial: 10, preco_final: 10, preco_variacao: 0 }), 'R$ 10,00');
  assert.strictEqual(t.avisoSemPreco(0), null);
  assert.match(texto(t.avisoSemPreco(1)), /^1 unidade entrou/);
  carregar.definirAgora(null);
});
