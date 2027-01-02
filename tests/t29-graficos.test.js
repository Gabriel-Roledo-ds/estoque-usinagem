// Gráficos próprios em SVG: as contas do desenho, sem navegador.
var test = require('node:test');
var assert = require('node:assert');
var appDaTela = require('./ajuda').appDaTela;

var CORES = ['#e39a1c', '#c8453b', '#1a9a8a', '#2f6db5'];
var t = appDaTela(['Graficos']);

function copia(x) { return JSON.parse(JSON.stringify(x)); }
function pedacos(svg) { return svg.match(/<path class="pedaco"[^>]*>/g) || []; }
function textos(svg, classe) {
  return (svg.match(/<text[^>]*>[^<]*<\/text>/g) || []).filter(function (x) { return !classe || x.indexOf('class="' + classe) >= 0; })
    .map(function (x) { return x.replace(/<[^>]*>/g, ''); });
}
/** Altura do pedaço: do "M x base" até o "V alto". */
function alturaDoPedaco(p) {
  var base = Number(p.match(/M[\d.]+ ([\d.]+)/)[1]), lado = Number(p.match(/V([\d.]+)/)[1]), canto = Number(p.match(/Q[\d.]+ ([\d.]+)/)[1]);
  return base - Math.min(lado, canto);
}
function meses(n, inicio) {
  var ano = Number((inicio || '2026-01').slice(0, 4)), mes = Number((inicio || '2026-01').slice(5));
  var lista = [];
  for (var i = 0; i < n; i++) { lista.push({ mes: ano + '-' + (mes < 10 ? '0' : '') + mes, parcial: i === n - 1 }); mes++; if (mes > 12) { mes = 1; ano++; } }
  return lista;
}
/** Colunas por motivo com n meses: desgaste i+1, quebra 2, extravio 0, consumo 1. */
function colunas(n, largura, opcoes) {
  var m = meses(n, '2025-01');
  var linhas = [['Mês', 'Desgaste', 'Quebra', 'Extravio', 'Consumo']].concat(m.map(function (x, i) { return [x.mes, i + 1, 2, 0, 1]; }));
  return t.montarGrafico('colunas', linhas, CORES, true, Object.assign({ numeros: true, total: true, meses: m }, opcoes), largura || 900);
}

test('eixo: marcas inteiras e redondas, acima do maior valor', function () {
  [[0, 1], [1, 1], [3, 1], [45, 20], [59, 20], [4986, 2000], [60530, 20000], [7, 2]].forEach(function (par) {
    assert.strictEqual(t.passoDoEixo(par[0]), par[1], 'maior ' + par[0]);
  });
  var g = t.montarGrafico('linha', [['Mês', 'A'], ['x', 45], ['y', 10]], CORES, false, {}, 900);
  assert.deepStrictEqual(textos(g.svg, 'eixo').slice(0, 4), ['0', '20', '40', '60']);
  assert.ok(g.pontos[0][0] >= 22 && g.pontos[0][0] < g.pontos[1][0]); // o maior fica mais alto e cabe no desenho
});

test('colunas: a altura de cada pedaço é proporcional ao valor, e o total fica em cima', function () {
  var g = t.montarGrafico('colunas', [['Mês', 'A', 'B'], ['x', 40, 20], ['y', 20, 0]], CORES, true, { total: true }, 900);
  var p = pedacos(g.svg);
  assert.strictEqual(p.length, 3); // zero não vira pedaço
  var por20 = alturaDoPedaco(p[2]);
  assert.ok(Math.abs(alturaDoPedaco(p[0]) - 2 * por20) < 0.5);
  assert.ok(Math.abs(alturaDoPedaco(p[1]) + 2 - por20) < 0.5); // 2 px de respiro entre os pedaços
  assert.deepStrictEqual(textos(g.svg, 'total'), ['60', '20']);
});

test('números: até 12 meses em tudo o que couber; com 25, só os totais; estreito, só último, maior e menor', function () {
  assert.strictEqual(textos(colunas(12).svg, 'total').length, 12);
  assert.ok(textos(colunas(12).svg, 'no-pedaco').length > 5);
  assert.strictEqual(textos(colunas(25, 1100).svg, 'total').length, 25);
  assert.strictEqual(textos(colunas(25, 1100).svg, 'no-pedaco').length, 0);
  assert.deepStrictEqual(textos(colunas(25, 330).svg, 'total'), ['4', '28']); // o último é também o maior
  var linha = function (n) {
    return t.montarGrafico('linha', [['Mês', 'A', 'B']].concat(meses(n).map(function (m, i) { return [m.mes, i === 3 ? 90 : 10 + i, 5]; })), CORES, false, { numeros: true, seriesComNumero: [1] }, 900);
  };
  assert.strictEqual(textos(linha(12).svg).filter(function (x) { return x === '90'; }).length, 1);
  assert.strictEqual(textos(linha(12).svg, '').length - textos(linha(12).svg, 'eixo').length, 12);
  assert.strictEqual(textos(linha(20).svg, '').length - textos(linha(20).svg, 'eixo').length, 3);
});

test('rótulos dos meses: todos os que cabem, com o ano só quando ele muda e "*" no incompleto', function () {
  var doEixo = function (g) { return textos(g.svg, 'eixo').filter(function (x) { return /[a-z]/.test(x); }); };
  assert.strictEqual(doEixo(colunas(12)).join(' '), 'jan fev mar abr mai jun jul ago set out nov dez*'); // um ano só: sem o ano
  assert.strictEqual(doEixo(colunas(14, 1000)).join(' '), 'jan/25 fev mar abr mai jun jul ago set out nov dez jan/26 fev*');
  var estreito = doEixo(colunas(25, 330));
  assert.ok(estreito.length * 46 <= 330, estreito.join(' '));
  assert.strictEqual(colunas(12).rotulos[1], 'fev/25'); // ao passar o mouse, sempre com o ano
});

test('linha: null corta a linha, zero não corta, e um mês só vira um ponto', function () {
  var desenhar = function (valores, series) {
    return t.montarGrafico('linha', [['Dia', 'A']].concat(valores.map(function (v, i) { return [String(i), v]; })), CORES, false, { series: series }, 900).svg;
  };
  var linhas = function (svg) { return (svg.match(/<polyline/g) || []).length; };
  assert.strictEqual(linhas(desenhar([1, 0, 3])), 1);
  assert.strictEqual(linhas(desenhar([1, 2, null, 3, 4])), 2);
  assert.strictEqual(linhas(desenhar([1, 2, null, null])), 1);
  assert.match(desenhar([5]), /<circle/);
  assert.strictEqual(linhas(desenhar([null, null])), 0);
  assert.match(desenhar([1, 2], { 0: { area: true, tracejada: true } }), /<polygon[\s\S]*stroke-dasharray/);
});

test('tudo zero ou sem linhas: desenha os eixos, sem erro e sem NaN', function () {
  [colunas(0), colunas(1),
    t.montarGrafico('colunas', [['Mês', 'A'], ['x', 0]], CORES, false, { numeros: true }, 900),
    t.montarGrafico('barras', [['Máquina', 'A'], ['x', 0]], CORES, false, {}, 900),
    t.montarGrafico('linha', [['Mês', 'A']], CORES, false, { numeros: true }, 900),
    t.montarGrafico('rosca', [['Motivo', 'Valor'], ['Desgaste', 0]], CORES, false, {}, 200)
  ].forEach(function (g) { assert.ok(g.svg.length > 50 && !/NaN|Infinity|undefined/.test(g.svg), g.tipo + ' ' + g.svg); });
});

test('rosca: as fatias fecham o círculo, na ordem, e uma fatia só é o anel inteiro', function () {
  var rosca = function (valores) {
    return t.montarGrafico('rosca', [['Motivo', 'Valor']].concat(valores.map(function (v, i) { return ['m' + i, v]; })), CORES, false, { centro: ['607', 'unidades'] }, 400);
  };
  var fatias = function (g) { return g.svg.match(/<path class="fatia"[^>]*>/g); };
  var g = rosca([50, 25, 0, 25]);
  assert.strictEqual(fatias(g).length, 3);
  // Metade: vai de cima (105, 3) até embaixo (105, 207).
  assert.match(fatias(g)[0], /d="M105\.00 3\.00A102 102 0 0 1 105\.00 207\.00/);
  assert.match(fatias(g)[2], /1 105\.00 3\.00L/); // a última termina onde a primeira começou
  assert.match(fatias(g)[2], /data-linha="3"/);   // o clique sabe qual é, mesmo com um zero no meio
  var inteira = fatias(rosca([0, 9]));
  assert.strictEqual(inteira.length, 1);
  assert.strictEqual(inteira[0].match(/M/g).length, 2); // duas metades
  assert.deepStrictEqual(textos(g.svg), ['607', 'unidades']);
  var partes = [0, 1, 3].map(function (i) { return Number(t.valoresDaDica(g, i)[0].valor.match(/(\d+)%/)[1]); });
  assert.strictEqual(partes[0] + partes[1] + partes[2], 100);
});

test('barras deitadas: comprimento proporcional, altura pelo número de barras e nome comprido encurtado', function () {
  var g = t.montarGrafico('barras', [['Máquina', 'A', 'B'], ['TC-102', 30, 10], ['Um nome de máquina comprido demais para caber', 20, 0]], CORES, true, { total: true, numeros: true }, 700);
  // Do menor ao maior x do caminho (os números logo depois de M, H e o par final de cada Q).
  var comprimento = function (p) {
    var xs = p.match(/ d="([^"]*)"/)[1].match(/[MH][\d.]+|Q[\d.]+ [\d.]+ [\d.]+/g).map(function (c) { return Number(c.replace(/[A-Z]/, '').split(' ').pop()); });
    return Math.max.apply(null, xs) - Math.min.apply(null, xs);
  };
  var p = pedacos(g.svg);
  assert.ok(Math.abs(comprimento(p[0]) + 2 - 1.5 * comprimento(p[2])) < 1);
  assert.strictEqual(g.altura, 2 * 34 + 8);
  assert.ok(textos(g.svg).some(function (x) { return /…$/.test(x); }));
  assert.deepStrictEqual(textos(g.svg, 'total'), ['40', '20']);
});

/** Um elemento de mentira, só com os atributos que o clique lê. */
function alvo(atributos) { return { getAttribute: function (n) { return atributos[n] === undefined ? null : atributos[n]; } }; }

test('clique: no pedaço, no total e perto da linha certa', function () {
  var g = colunas(12);
  assert.match(pedacos(g.svg)[1], /data-linha="0" data-coluna="2"/); // quebra de janeiro
  assert.match(g.svg, /class="total"[^>]*data-linha="0" data-coluna="5"/); // o total: a coluna depois da última série
  assert.deepStrictEqual(copia(t.lugarDoClique(g, alvo({ 'data-linha': '3', 'data-coluna': '2' }), 0)), { linha: 3, coluna: 2 });
  assert.strictEqual(t.lugarDoClique(g, alvo({ 'data-linha': '3' }), 0), null); // vazio ao lado da coluna
  assert.strictEqual(t.lugarDoClique(g, alvo({}), 0), null);
  var l = t.montarGrafico('linha', [['Mês', 'A', 'B'], ['x', 100, 10], ['y', 100, null]], CORES, false, {}, 900);
  assert.deepStrictEqual(copia(t.lugarDoClique(l, alvo({ 'data-linha': '0' }), l.pontos[0][1] - 8)), { linha: 0, coluna: 2 });
  assert.deepStrictEqual(copia(t.lugarDoClique(l, alvo({ 'data-linha': '0' }), l.pontos[0][0] + 8)), { linha: 0, coluna: 1 });
  assert.strictEqual(t.lugarDoClique(l, alvo({ 'data-linha': '1' }), l.pontos[0][1]), null); // série sem valor naquele mês
});

test('valor ao passar o mouse: todas as séries do mês e o total, no formato pedido', function () {
  var g = colunas(12, 900, { formatarDica: t.dinheiro });
  assert.deepStrictEqual(copia(t.valoresDaDica(g, 1)).map(function (l) { return l.nome + ' ' + l.valor; }),
    ['Desgaste R$ 2,00', 'Quebra R$ 2,00', 'Extravio R$ 0,00', 'Consumo R$ 1,00', 'Total R$ 5,00']);
});

test('texto de um cadastro nunca vira código dentro do desenho', function () {
  var ruim = '<img src=x onerror="alert(1)">';
  ['barras', 'colunas', 'linha', 'rosca'].forEach(function (tipo) {
    var g = t.montarGrafico(tipo, [['Mês', ruim, 'B'], [ruim, 3, 1]], CORES, true, { centro: [ruim, ruim], descricao: ruim, numeros: true, total: true }, 2000);
    assert.ok((g.svg + g.legenda).indexOf('<img') < 0, tipo);
  });
});

test('rosca: o texto do centro diminui para caber, e no papel o desenho fica menor', function () {
  var app = appDaTela(['Graficos']);
  var montar = function (centro, noPapel) { return app.montarGrafico('rosca', [['M', 'V'], ['A', 1]], ['#e39a1c'], false, { centro: [centro, 'em baixas'], noPapel: noPapel }, 400); };
  var letra = function (g) { return Number(g.svg.match(/font-size:(\d+)px/)[1]); };
  assert.strictEqual(letra(montar('607')), 20);
  assert.ok(letra(montar('R$ 12.345,6 mil')) < 20);
  assert.ok(montar('607', true).altura < montar('607').altura);
});

test('no celular, o número do primeiro mês não cobre o eixo nem a linha que sobe', function () {
  var desenhar = function (valores) {
    var linhas = [['Mês', '2026']].concat(valores.map(function (v, i) { return [t.NOMES_MES_CURTO[i], v]; }));
    var g = t.montarGrafico('linha', linhas, ['#2f6db5'], false, { numeros: true, formatarNumero: function (v) { return 'R$ ' + v + ' mil'; } }, 320);
    var texto = g.svg.match(new RegExp('<text x="([\\d.]+)" y="([\\d.]+)" class="" text-anchor="middle">R\\$ ' + valores[0] + ' mil<'));
    return { comeco: Number(texto[1]) - t.larguraDoTexto('R$ ' + valores[0] + ' mil') / 2, y: Number(texto[2]), ponto: g.pontos[0][0], esquerda: g.esquerda };
  };
  var sobe = desenhar([34, 53, 47, 53, 55, 62, 58, 51, 65, 42, 50, 46]);
  var desce = desenhar([65, 53, 47, 53, 55, 62, 58, 51, 60, 42, 50, 46]);
  assert.ok(sobe.comeco >= sobe.esquerda - 0.1 && desce.comeco >= desce.esquerda - 0.1);
  assert.ok(sobe.y > sobe.ponto);
  assert.ok(desce.y < desce.ponto);
});

test('colunas lado a lado: uma por série em cada mês, e as perdas dentro da coluna das baixas', function () {
  var desenhar = function (largura, meses) {
    var linhas = [['Mês', 'Entradas', 'Baixas', 'Perdas']];
    for (var i = 0; i < meses; i++) linhas.push(['m' + i, 100, 80, i ? 20 : 0]);
    return t.montarGrafico('colunas', linhas, ['#111111', '#222222', '#333333'], false, { ladoALado: true, dentroDe: { 2: 1 } }, largura);
  };
  [[750, 6], [580, 24], [330, 24]].forEach(function (caso) {
    var lista = pedacos(desenhar(caso[0], caso[1]).svg).map(function (p) {
      var d = p.match(/ d="M([\d.]+) ([\d.]+)V([\d.]+)/), direita = Number(p.match(/ d=".*V[\d.]+/)[0].match(/Q([\d.]+) [\d.]+ [\d.]+ [\d.]+V[\d.]+$/)[1]);
      return { mes: Number(p.match(/data-linha="(\d+)"/)[1]), serie: Number(p.match(/data-coluna="(\d+)"/)[1]), x: Number(d[1]), base: Number(d[2]), direita: direita };
    });
    assert.strictEqual(lista.length, caso[1] * 3 - 1); // mês sem perda não ganha pedaço
    var de = function (mes, serie) { return lista.filter(function (p) { return p.mes === mes && p.serie === serie; })[0]; };
    for (var m = 1; m < caso[1]; m++) {
      assert.strictEqual(de(m, 3).x, de(m, 2).x);               // a perda sai na coluna da baixa
      assert.strictEqual(de(m, 3).base, de(m, 2).base);         // e começa do zero
      assert.ok(de(m, 1).direita < de(m, 2).x, 'entrada e baixa não se cobrem');
      assert.ok(de(m - 1, 2).direita < de(m, 1).x, 'um mês não encosta no outro');
    }
  });
});
