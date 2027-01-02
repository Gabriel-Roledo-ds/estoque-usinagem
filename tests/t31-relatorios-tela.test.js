// Telas dos relatórios: o servidor de verdade responde e a tela desenha, sem navegador.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var ajuda = require('./ajuda');
var texto = ajuda.texto, comClasse = ajuda.comClasse;

/** Servidor com a base de exemplo e a tela de relatórios ligada nele. */
function relatorios(compras) {
  carregar.definirAgora('2026-12-16T15:00:00Z');
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemploPelaTela(s.token);
  s.app.gravarConfig_('usar_compras', compras || 'não');
  var t = ajuda.appDaTela(['Graficos', 'TelaRelatorios', 'TelaInicio']);
  t.graficos = []; t.listas = [];
  t.document = { activeElement: null };
  t.el = ajuda.criarNo;
  t.desenharGrafico = function (_, tipo, linhas, cores, empilhado, opcoes) { t.graficos.push({ tipo: tipo, linhas: linhas, cores: cores, opcoes: opcoes }); };
  t.abrirListaDeRegistros = function (titulo, filtro) { t.listas.push({ titulo: titulo, filtro: filtro }); };
  t.ladoALado = function (cartoes) { return ajuda.criarNo('div', {}, cartoes); };
  t.App.dados = JSON.parse(JSON.stringify(s.app.carregarDados(s.token)));
  t.servidor = s;
  t.area = ajuda.criarNo('div');
  t.quadros = function () { return comClasse(t.area, 'quadro'); };
  t.cartao = function (titulo) { return comClasse(t.area, 'cartao').filter(function (c) { return texto(c).indexOf(titulo) === 0; })[0]; };
  return t;
}
function comFerramentas(t, filtro) {
  t.filtroFerramentas = Object.assign({ inicio: '2026-01-01', fim: '2026-12-16', categoria_id: '', item_id: '' }, filtro || {});
  var r = JSON.parse(JSON.stringify(t.servidor.app.gerarRelatorioFerramentas(t.servidor.token, t.filtroFerramentas)));
  t.mostrarFerramentas(t.area, r);
  return r;
}
/** Quantos registros o clique abre, com o filtro que a tela mandou: precisa ser o número clicado. */
function unidadesDaLista(t) {
  var filtro = t.listas[t.listas.length - 1].filtro;
  var r = t.servidor.app.listarRegistros(t.servidor.token, JSON.parse(JSON.stringify(filtro)));
  return r.quantidade;
}

test('Ferramentas: os seis quadros, na ordem do desenho, com os valores do servidor', function () {
  var t = relatorios(), r = comFerramentas(t);
  assert.deepStrictEqual(t.quadros().map(function (q) { return texto(q.filhos[0]); }),
    ['Baixas', 'Valor', 'Custo por desgaste', 'Perdas', 'Categoria com maior perda', 'Máquina com mais gasto']);
  var de = function (m) { return r.por_motivo.filter(function (l) { return l.motivo === m; })[0].valor; };
  var numero = function (i) { return texto(t.quadros()[i].filhos[1]); };
  assert.strictEqual(numero(1), t.dinheiroInteiro(r.valor_baixas));
  assert.strictEqual(numero(2), t.dinheiroInteiro(de('desgaste')));
  assert.strictEqual(numero(3), t.dinheiroInteiro(de('quebra') + de('extravio')));
  assert.ok(texto(t.area).indexOf('Média de baixas') < 0);
  assert.ok(!/custo por baixa/i.test(texto(t.area)));
});

test('Máquina com mais gasto: a de maior R$, nunca a "Não identificada"', function () {
  var t = relatorios();
  var linhas = [{ maquina: 'Não identificada', maquina_uso_id: '', valor: 900 }, { maquina: 'M1', maquina_uso_id: 2, valor: 50 }, { maquina: 'M2', maquina_uso_id: 3, valor: 80 }];
  assert.strictEqual(t.maquinaComMaisGasto(linhas).maquina, 'M2');
  assert.strictEqual(t.maquinaComMaisGasto(linhas.slice(0, 1)), null);
});

test('Ferramentas: rosca, tendência e colunas somam o total, e as cores seguem o motivo', function () {
  var t = relatorios(), r = comFerramentas(t);
  var soma = function (linhas, coluna) { return linhas.slice(1).reduce(function (s, l) { return s + (coluna ? l[coluna] : l.slice(1).reduce(function (a, b) { return a + b; }, 0)); }, 0); };
  var rosca = t.graficos.filter(function (g) { return g.tipo === 'rosca'; })[0];
  assert.ok(Math.abs(soma(rosca.linhas, 1) - r.valor_baixas) < 0.01);
  t.graficos.filter(function (g) { return g.tipo !== 'rosca'; }).forEach(function (g) { assert.strictEqual(soma(g.linhas), r.total_baixas, g.tipo); });
  rosca.linhas.slice(1).forEach(function (l, i) { assert.strictEqual(rosca.cores[i], t.CORES_MOTIVO[l[0].toLowerCase()]); });
  assert.strictEqual(t.graficos.filter(function (g) { return g.tipo === 'colunas'; })[0].opcoes.numeros, undefined); // só o total em cima
});

test('Ferramentas: cada clique abre uma lista com o número clicado', function () {
  var t = relatorios(), r = comFerramentas(t);
  var colunas = t.graficos.filter(function (g) { return g.tipo === 'colunas'; })[0];
  colunas.opcoes.aoClicar(2, 1);
  assert.strictEqual(unidadesDaLista(t), r.meses[2].desgaste);
  colunas.opcoes.aoClicar(2, colunas.linhas[0].length); // o total em cima da coluna
  assert.strictEqual(unidadesDaLista(t), r.meses[2].baixas);
  t.quadros()[0].atributos.onclick();
  assert.strictEqual(unidadesDaLista(t), r.total_baixas);
  t.quadros()[5].atributos.onclick();
  assert.strictEqual(unidadesDaLista(t), t.maquinaComMaisGasto(r.por_maquina).quantidade);
  var barra = comClasse(t.cartao('Gasto por máquina'), 'barra-linha').filter(function (b) { return /Não identificada/.test(texto(b)); })[0];
  barra.atributos.onclick();
  assert.strictEqual(unidadesDaLista(t), r.por_maquina.filter(function (l) { return l.maquina === 'Não identificada'; })[0].quantidade);
});

test('Ferramentas: as tabelas de antes continuam, com todas as linhas e centavos', function () {
  var t = relatorios('sim'), r = comFerramentas(t);
  var linhas = function (titulo) { return comClasse(t.cartao(titulo), 'clicavel').length; };
  assert.strictEqual(linhas('Baixas por mês Mês'), r.meses.length);
  assert.strictEqual(linhas('Baixas por máquina'), r.por_maquina.length);
  assert.strictEqual(linhas('Baixas por item'), r.baixas_por_item.length);
  assert.strictEqual(linhas('Baixas por turno'), r.baixas_por_turno.length);
  assert.strictEqual(linhas('Ajustes de contagem'), r.ajustes.length);
  assert.match(texto(t.cartao('Baixas por item')), /Média\/mês/);
  assert.ok(texto(t.cartao('Baixas por item')).indexOf(t.dinheiro(r.baixas_por_item[0].valor)) > 0);
  assert.ok(t.cartao('Tempos médios dos pedidos'));
  var semCompras = relatorios();
  comFerramentas(semCompras);
  assert.ok(!semCompras.cartao('Tempos médios dos pedidos'));
});

test('Ferramentas sem baixa no período: uma frase, sem gráfico vazio nem erro', function () {
  var t = relatorios();
  comFerramentas(t, { inicio: '2020-01-01', fim: '2020-02-01' });
  assert.strictEqual(t.graficos.length, 0);
  assert.match(texto(t.area), /Nenhuma baixa no período/);
  assert.strictEqual(texto(t.quadros()[4].filhos[1]) + texto(t.quadros()[5].filhos[1]), '——');
});

test('Máquinas: a faixa tem Baixas, Valor e um quadro por motivo, com o conteúdo de antes', function () {
  var t = relatorios();
  t.filtroMaquinas = { inicio: '2026-01-01', fim: '2026-12-16', setor: '', maquina_id: '' };
  var r = JSON.parse(JSON.stringify(t.servidor.app.gerarRelatorioMaquinas(t.servidor.token, t.filtroMaquinas)));
  t.mostrarMaquinas(t.area, r);
  assert.deepStrictEqual(t.quadros().map(function (q) { return texto(q.filhos[0]); }), ['Baixas', 'Valor', 'Desgaste', 'Quebra', 'Extravio', 'Consumo']);
  t.quadros()[3].atributos.onclick();
  assert.strictEqual(unidadesDaLista(t), r.por_motivo.filter(function (l) { return l.motivo === 'quebra'; })[0].quantidade);
  ['Baixas por máquina', 'Baixas por categoria', 'Baixas por turno'].forEach(function (titulo) { assert.ok(t.cartao(titulo), titulo); });
});

test('Comparar anos: em R$ os quadros vêm sem centavos e com o valor exato na dica; sem ano para comparar, "—"', function () {
  var t = relatorios();
  var f = { ano: 2026, ano_comparado: 2025, medida: 'reais', categoria_id: '', item_id: '' };
  var r = JSON.parse(JSON.stringify(t.servidor.app.compararAnos(t.servidor.token, f)));
  t.mostrarAnos(t.area, r, f);
  assert.strictEqual(texto(t.quadros()[0].filhos[1]), t.dinheiroInteiro(r.acumulado.a));
  assert.strictEqual(t.quadros()[0].atributos.title, t.dinheiro(r.acumulado.a));
  r.acumulado.variacao = null;
  t.area = ajuda.criarNo('div');
  t.mostrarAnos(t.area, r, f);
  assert.match(texto(t.quadros()[2]), /Variação — sem baixas para comparar/);
});

test('Comparar anos: o quadro Comprado bate com o relatório Entradas nos dois anos e com a lista que o clique abre', function () {
  [{}, { categoria_id: 2 }].forEach(function (escolha) {
    ['unidades', 'reais'].forEach(function (medida) {
      var t = relatorios(), app = t.servidor.app, tk = t.servidor.token;
      var f = Object.assign({ ano: 2026, ano_comparado: 2025, medida: medida, categoria_id: '', item_id: '' }, escolha);
      var r = JSON.parse(JSON.stringify(app.compararAnos(tk, f)));
      var entradas = function (ano, ate) {
        return JSON.parse(JSON.stringify(app.gerarRelatorioEntradas(tk, Object.assign({ inicio: ano + '-01-01', fim: ate }, escolha)).total.entradas));
      };
      assert.ok(r.comprado.a.quantidade > 0 && r.comprado.b.quantidade > 0);
      assert.deepStrictEqual(r.comprado, { a: entradas(2026, r.acumulado.ate), b: entradas(2025, r.acumulado.ate_comparado) });
      t.mostrarAnos(t.area, r, f);
      var q = t.quadros()[3];
      assert.strictEqual(texto(q.filhos[0]), 'Comprado em 2026');
      assert.strictEqual(texto(q.filhos[1]), medida === 'reais' ? t.dinheiroInteiro(r.comprado.a.valor) : t.numeroBR(r.comprado.a.quantidade));
      q.atributos.onclick();
      assert.strictEqual(unidadesDaLista(t), r.comprado.a.quantidade);
    });
  });
});
