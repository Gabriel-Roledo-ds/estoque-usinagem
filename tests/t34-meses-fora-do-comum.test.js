// Comparar anos: média, mediana e meses fora do comum de cada ano.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var ajuda = require('./ajuda');
var app = carregar.carregarApp ? carregar.carregarApp() : carregar.appComSessao().app;

function copia(x) { return JSON.parse(JSON.stringify(x)); }
function resumo(valores, desde, mesHoje, reais) { return copia(app.resumoDoAno_(2026, valores, desde || '', mesHoje || '2027-01', !!reais)); }

test('média, mediana e faixa conferidas à mão, e o mês que dispara é apontado', function () {
  // Dez meses de 10, um de 12 e um de 40: soma 152, média 12,67; desvio padrão amostral 8,63.
  var r = resumo([10, 10, 10, 10, 10, 40, 10, 10, 10, 12, 10, 10]);
  assert.strictEqual(r.meses_completos, 12);
  assert.strictEqual(r.media, 12.7);
  assert.strictEqual(r.mediana, 10);
  assert.strictEqual(r.maximo, 29.9);
  assert.strictEqual(r.minimo, 0); // a conta daria negativo: nunca menos que zero
  assert.deepStrictEqual(r.fora, [{ mes: '06', lado: 'acima' }]);
});

test('mês muito baixo também é apontado; meses iguais não apontam nada', function () {
  assert.deepStrictEqual(resumo([100, 104, 96, 101, 99, 100, 20, 103, 97, 100, 102, 98]).fora, [{ mes: '07', lado: 'abaixo' }]);
  assert.deepStrictEqual(resumo([7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7]).fora, []);
});

test('mês de hoje e meses antes do primeiro registro ficam fora da conta', function () {
  // O app começou em 10/03 e hoje é outubro: completos são abril a setembro.
  var r = resumo([0, 0, 3, 10, 12, 10, 12, 10, 12, 1, null, null], '2026-03-10', '2026-10');
  assert.strictEqual(r.meses_completos, 6);
  assert.strictEqual(r.media, 11);
  assert.deepStrictEqual(r.meses.map(function (m) { return m.valor; }), [null, null, 3, 10, 12, 10, 12, 10, 12, 1, null, null]);
  assert.deepStrictEqual(r.fora, []); // outubro, com 1, ainda não acabou
  assert.strictEqual(resumo([5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5], '2026-01-01').meses_completos, 12); // começou no dia 1º: janeiro vale
});

test('poucos meses, nenhum mês e ano sem baixas: não aponta nada', function () {
  var poucos = resumo([10, 10, 10, 10, 90, null, null, null, null, null, null, null], '', '2026-06');
  assert.strictEqual(poucos.media, 26);
  assert.strictEqual(poucos.maximo, null);
  assert.deepStrictEqual(poucos.fora, []);
  assert.strictEqual(resumo([4, null, null, null, null, null, null, null, null, null, null, null], '', '2026-01').media, null);
  var zerado = resumo([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.strictEqual(zerado.media, 0);
  assert.strictEqual(zerado.maximo, null);
});

test('na base de exemplo, a média é a soma dos meses completos do relatório de Ferramentas', function () {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  var r = copia(s.app.compararAnos(s.token, { medida: 'reais' }));
  var f = s.app.gerarRelatorioFerramentas(s.token, { inicio: '2026-01-01', fim: '2026-11-30' });
  assert.strictEqual(r.resumo.a.meses_completos, 11);
  assert.strictEqual(r.resumo.b.meses_completos, 12);
  assert.ok(Math.abs(r.resumo.a.media - f.valor_baixas / 11) < 0.006);
  // Trocar os anos de lado não muda a conta: o ano de hoje continua sem o mês em andamento.
  var trocado = copia(s.app.compararAnos(s.token, { medida: 'reais', ano: 2025, ano_comparado: 2026 }));
  assert.deepStrictEqual(trocado.resumo.b, r.resumo.a);
  assert.deepStrictEqual(trocado.resumo.a, r.resumo.b);
  carregar.definirAgora(null);
});

/* ---------- Tela e gráfico ---------- */

function tela() {
  var t = ajuda.appDaTela(['Graficos', 'TelaRelatorios', 'TelaInicio']);
  t.graficos = []; t.meses = [];
  t.el = ajuda.criarNo;
  t.ladoALado = function (cartoes) { return ajuda.criarNo('div', {}, cartoes); };
  t.desenharGrafico = function (_, tipo, linhas, cores, empilhado, opcoes) { t.graficos.push({ linhas: linhas, cores: cores, opcoes: opcoes }); };
  return t;
}
var DISPAROU = [10, 10, 10, 10, 10, 40, 10, 10, 10, 12, 10, 10], IGUAL = [7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7];
function resposta(a, b) { return { ano: 2026, comparado: 2025, medida: 'unidades', resumo: { a: a, b: b } }; }

test('quadros: média com a mediana e o outro ano, e os meses apontados', function () {
  var t = tela(), r = resposta(resumo(DISPAROU), resumo(IGUAL));
  assert.strictEqual(ajuda.texto(t.quadroDaMedia(r)), 'Média por mês de 2026 12,7 Mediana 10 Média de 2025 7');
  assert.strictEqual(ajuda.texto(t.quadroForaDoComum(r)), 'Meses fora do comum 1 jun/26 acima');
  assert.match(ajuda.texto(t.quadroForaDoComum(resposta(resumo(IGUAL), resumo(IGUAL)))), /Nenhum todos perto da média/);
  var poucos = resumo([3, 4, null, null, null, null, null, null, null, null, null, null], '', '2026-03');
  assert.match(ajuda.texto(t.quadroForaDoComum(resposta(poucos, poucos))), /— 2026: menos de 6 meses completos/);
  assert.match(ajuda.texto(t.quadroForaDoComum(resposta(poucos, resumo(DISPAROU)))), /1 2026: menos de 6 meses completos jun\/25 acima/);
});

test('gráficos de cada ano: mesma escala, mês apontado em destaque e clique no mês certo', function () {
  var t = tela();
  t.graficosDeCadaAno(resposta(resumo(DISPAROU), resumo(IGUAL)), function (ano, mes) { t.meses.push(ano + '-' + mes); });
  assert.deepStrictEqual(t.graficos.map(function (g) { return g.opcoes.maiorDoEixo; }), [40, 40]);
  assert.deepStrictEqual(copia(t.graficos[0].opcoes.destacados), { 5: true });
  t.graficos[1].opcoes.aoClicar(2);
  assert.deepStrictEqual(t.meses, ['2025-03']);
});

test('legenda de cada gráfico: linha, faixa com limites que não saem dela, e o motivo quando não há faixa', function () {
  var t = tela(), r = resposta(null, null);
  var ano = { meses_completos: 11, media: 51, mediana: 52, minimo: 36.6, maximo: 65.4 };
  assert.deepStrictEqual(copia(t.legendaDoAno(r, ano)), ['Linha tracejada: média do ano (51)', 'Faixa azul: o que é normal em um mês (37 a 65)']);
  ano.maximo = 73.5;
  assert.match(t.legendaDoAno(r, ano)[1], /\(37 a 73\)/); // 74 já estaria fora
  assert.match(t.legendaDoAno({ medida: 'reais' }, ano)[1], /\(R\$\s37 a R\$\s74\)/);
  assert.match(t.legendaDoAno(r, { meses_completos: 3, media: 4, minimo: null, maximo: null })[1], /menos de 6 meses completos/);
  assert.deepStrictEqual(copia(t.legendaDoAno(r, { meses_completos: 0, media: null, minimo: null, maximo: null })), ['Ainda não há mês completo neste ano.']);
  assert.deepStrictEqual(copia(t.legendaDoAno(r, { meses_completos: 8, media: 0, minimo: null, maximo: null })), ['Não há baixas nos meses completos deste ano.']);
});

test('desenho: faixa do normal, linha da média e número só no mês em destaque', function () {
  var t = ajuda.appDaTela(['Graficos']);
  var linhas = [['Mês', '2026']].concat(DISPAROU.map(function (v, i) { return [t.NOMES_MES_CURTO[i], v]; }));
  var g = t.montarGrafico('linha', linhas, ['#2f6db5'], false, { numeros: true, destacados: { 5: true }, maiorDoEixo: 80, larguraDoRotulo: 32,
    normal: { media: 12.7, minimo: 0, maximo: 29.9 }, series: { 0: { pontos: true } } }, 470);
  assert.strictEqual((g.svg.match(/class="normal"/g) || []).length, 1);
  assert.strictEqual((g.svg.match(/class="media"/g) || []).length, 1);
  assert.strictEqual((g.svg.match(/<circle/g) || []).length, 13); // 12 meses e, por cima, o destaque
  assert.strictEqual((g.svg.match(/#c2410c/g) || []).length, 1);
  assert.ok(g.svg.indexOf('>40</text>') >= 0 && g.svg.indexOf('>12</text>') < 0);
  assert.ok(g.svg.indexOf('>80</text>') >= 0); // o eixo vai até o maior dos dois anos
  t.NOMES_MES_CURTO.forEach(function (m) { assert.ok(g.svg.indexOf('>' + m + '</text>') >= 0, m); });
});

test('desenho: o número do mês baixo fica embaixo do ponto e não cobre o eixo; perto do zero, volta para cima', function () {
  var t = ajuda.appDaTela(['Graficos']);
  var desenhar = function (valor) {
    var linhas = [['Mês', '2026'], ['jan', valor], ['fev', 100], ['mar', 100]];
    var g = t.montarGrafico('linha', linhas, ['#2f6db5'], false, { numeros: true, destacados: { 0: true }, maiorDoEixo: 120, normal: { media: 90, minimo: 60, maximo: 120 } }, 470);
    var texto = g.svg.match(new RegExp('<text x="([\\d.]+)" y="([\\d.]+)" class="" text-anchor="middle">' + valor + '<'));
    return { x: Number(texto[1]), y: Number(texto[2]), ponto: g.pontos[0][0], esquerda: g.esquerda };
  };
  var baixo = desenhar(50), zero = desenhar(0);
  assert.ok(baixo.y > baixo.ponto && baixo.x > baixo.esquerda);
  assert.ok(zero.y < zero.ponto);
});
