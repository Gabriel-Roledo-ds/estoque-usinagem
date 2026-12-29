// Comparar anos (D28): baixas de um ano contra as de outro, mês a mês.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var cenario = require('./ajuda').cenario;
var base = require('./base-dois-anos');

function perto(a, b) { return Math.abs(a - b) < 0.011; }
function r2(x) { return Math.round(x * 100) / 100; }
function mm(n) { return (n < 10 ? '0' : '') + n; }
function copia(x) { return JSON.parse(JSON.stringify(x)); }

test('2 anos de dados: cada mês e o acumulado batem com o relatório de Ferramentas e com o gabarito', function () {
  var m = base.montar({ itens: 15, porDia: 6 });
  var app = m.app, tk = m.token, g = m.g;
  var r = copia(app.compararAnos(tk, {})); // padrão: o ano atual (2026) contra o anterior
  assert.strictEqual(r.ano, 2026);
  assert.strictEqual(r.comparado, 2025);
  assert.deepStrictEqual(r.anos, [2026, 2025, 2024]);
  assert.strictEqual(r.dados_desde, '2024-12-15'); // a carga inicial: 2024 começa no meio (a tela avisa)
  var ferramentas2025 = app.gerarRelatorioFerramentas(tk, { inicio: '2025-01-01', fim: '2025-12-31' });
  r.meses.forEach(function (l, i) {
    assert.strictEqual(l.a, (g.porMes['2026-' + l.mes] || {}).baixas || 0, '2026-' + l.mes);
    assert.strictEqual(l.b, ferramentas2025.meses[i].baixas, '2025-' + l.mes);
    assert.strictEqual(l.diferenca, l.a - l.b);
  });
  assert.strictEqual(r.meses[11].parcial, true); // dezembro de 2026: hoje é 16/12
  assert.strictEqual(r.meses[10].parcial, false);
  // Acumulado: 1º/01 a 16/12 nos dois anos.
  assert.strictEqual(r.acumulado.ate, '2026-12-16');
  assert.strictEqual(r.acumulado.ate_comparado, '2025-12-16');
  assert.strictEqual(r.acumulado.a, app.gerarRelatorioFerramentas(tk, { inicio: '2026-01-01', fim: '2026-12-16' }).total_baixas);
  assert.strictEqual(r.acumulado.b, app.gerarRelatorioFerramentas(tk, { inicio: '2025-01-01', fim: '2025-12-16' }).total_baixas);
  assert.strictEqual(r.acumulado.variacao, Math.round((r.acumulado.a - r.acumulado.b) / r.acumulado.b * 1000) / 10);

  // Por motivo e por categoria (D36): o mesmo período dos quadros, e as linhas somam o que está neles.
  var soma = function (linhas, lado) { return linhas.reduce(function (t, l) { return t + l[lado]; }, 0); };
  [r.por_motivo, r.por_categoria].forEach(function (linhas) {
    assert.strictEqual(soma(linhas, 'a'), r.acumulado.a);
    assert.strictEqual(soma(linhas, 'b'), r.acumulado.b);
  });
  var quebra = r.por_motivo.filter(function (l) { return l.motivo === 'quebra'; })[0];
  var listaQuebra = app.listarRegistros(tk, { inicio: '2026-01-01', fim: '2026-12-16', motivo: 'quebra', regras_de_relatorio: true });
  assert.strictEqual(quebra.a, listaQuebra.quantidade); // bate com a lista que o clique abre
  // Por máquina e por item: os motivos somam o total de cada linha.
  var completo = app.gerarRelatorioFerramentas(tk, { inicio: '2025-01-01', fim: '2026-12-16' });
  completo.por_maquina.concat(completo.baixas_por_item).forEach(function (l) {
    assert.strictEqual(l.motivos.desgaste + l.motivos.quebra + l.motivos.extravio + l.motivos.consumo, l.quantidade);
  });

  // Em R$: cada mês bate com a lista que o clique abre (Registros feitos com as regras de relatório).
  var reais = copia(app.compararAnos(tk, { ano: 2025, ano_comparado: 2026, medida: 'reais' }));
  [1, 6, 11].forEach(function (n) {
    var fim = new Date(2025, n, 0).getDate();
    var lista = app.listarRegistros(tk, { inicio: '2025-' + mm(n) + '-01', fim: '2025-' + mm(n) + '-' + fim, mes: '2025-' + mm(n), regras_de_relatorio: true });
    assert.ok(perto(reais.meses[n - 1].a, lista.valor), '2025-' + mm(n) + ': ' + reais.meses[n - 1].a + ' != ' + lista.valor);
    assert.ok(perto(reais.meses[n - 1].a, r2(g.porMes['2025-' + mm(n)].valor)));
  });
  assert.strictEqual(reais.acumulado.ate, '2025-12-31'); // 2025 já acabou: o ano inteiro
});

test('filtros de categoria e item batem com o relatório de Ferramentas com os mesmos filtros', function () {
  var m = base.montar({ itens: 15, porDia: 6 });
  var app = m.app, tk = m.token;
  [{ categoria_id: 2 }, { item_id: m.g.itens[3].id }].forEach(function (f) {
    var r = copia(app.compararAnos(tk, Object.assign({ ano: 2026, ano_comparado: 2025 }, f)));
    var f26 = app.gerarRelatorioFerramentas(tk, Object.assign({ inicio: '2026-01-01', fim: '2026-12-31' }, f));
    var f25 = app.gerarRelatorioFerramentas(tk, Object.assign({ inicio: '2025-01-01', fim: '2025-12-31' }, f));
    r.meses.forEach(function (l, i) {
      assert.strictEqual(l.a, f26.meses[i].baixas, JSON.stringify(f) + ' 2026-' + l.mes);
      assert.strictEqual(l.b, f25.meses[i].baixas, JSON.stringify(f) + ' 2025-' + l.mes);
    });
  });
});

test('o ano atual para no mês de hoje; estornos ficam fora; sem % quando o comparado é zero', function () {
  carregar.definirAgora('2026-06-15T15:00:00Z');
  var s = cenario();
  s.entrada(20);
  s.emUso(10);
  s.baixa(3);
  var engano = s.baixa(2);
  s.app.estornarMovimento(s.token, engano.movimento.id, 'lançado errado', 'e1');
  var r = copia(s.app.compararAnos(s.token, {}));
  carregar.definirAgora(null);
  assert.deepStrictEqual(r.anos, [2026]);
  assert.strictEqual(r.comparado, 2025);
  assert.strictEqual(r.meses[5].a, 3); // junho: só a baixa que valeu
  assert.strictEqual(r.meses[5].parcial, true);
  assert.strictEqual(r.meses[6].a, null); // julho ainda não aconteceu
  assert.strictEqual(r.meses[11].a, null);
  assert.strictEqual(r.meses[6].b, 0); // em 2025 julho já passou
  assert.strictEqual(r.meses[5].variacao, null); // comparado zero: sem %
  assert.strictEqual(r.acumulado.a, 3);
  assert.strictEqual(r.acumulado.ate, '2026-06-15');
});

test('corte em 29/02 vai até 28/02 no ano sem esse dia; anos iguais ou sem dados são recusados', function () {
  carregar.definirAgora('2028-02-29T15:00:00Z');
  var s = cenario();
  s.entrada(5);
  var r = copia(s.app.compararAnos(s.token, {}));
  assert.strictEqual(r.acumulado.ate, '2028-02-29');
  assert.strictEqual(r.acumulado.ate_comparado, '2027-02-28');
  assert.throws(function () { s.app.compararAnos(s.token, { ano: 2028, ano_comparado: 2028 }); }, /dois anos diferentes/);
  assert.throws(function () { s.app.compararAnos(s.token, { ano: 2020, ano_comparado: 2028 }); }, /sem dados/);
  carregar.definirAgora(null);
});
