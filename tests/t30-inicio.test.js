// Início no desenho novo (D47): faixa de números, números do ano que chegam depois, e telas sem baixas.
var test = require('node:test');
var assert = require('node:assert');
var ajuda = require('./ajuda');
var appDaTela = ajuda.appDaTela, criarNo = ajuda.criarNo, texto = ajuda.texto, comClasse = ajuda.comClasse;

function item(id, extra) {
  return Object.assign({ id: id, ativo: 'sim', descricao: 'Item ' + id, total: 4, valor_total: 100.4, valor_estoque: 60.2, valor_em_uso: 40.2,
    indicador: { nivel: 'acima' }, cobertura_dias: null, prazo_dias: 30, periodo_dias: 45 }, extra || {});
}
function anoCom(quantidades) {
  var motivos = ['desgaste', 'quebra', 'extravio', 'consumo'];
  var total = motivos.reduce(function (s, m) { return s + (quantidades[m] || 0); }, 0);
  var meses = [];
  for (var i = 1; i <= 12; i++) meses.push({ mes: '2026-' + (i < 10 ? '0' : '') + i, baixas: 0, desgaste: 0, quebra: 0, extravio: 0, consumo: 0 });
  motivos.forEach(function (m) { meses[11][m] = quantidades[m] || 0; });
  return { ano: 2026, total: { quantidade: total, valor: total * 10.5 }, quebra_desgaste: { quantidade: 0, valor: 1234.5 },
    por_motivo: motivos.map(function (m) { return { motivo: m, quantidade: quantidades[m] || 0, valor: 0 }; }), meses: meses };
}

/** A tela do Início com dados de mentira. t.pedidos guarda cada chamada ao servidor. */
function telaDoInicio(mudancas) {
  var t = appDaTela(['Graficos', 'TelaRelatorios', 'TelaInicio', 'TelaEstoque']);
  t.pedidos = []; t.graficos = []; t.telas = []; t.listas = [];
  var topo = criarNo('div'), area = criarNo('div');
  t.document = { activeElement: null, getElementById: function () { return topo; } };
  t.el = criarNo;
  t.focarNoComputador = function () {};
  t.buscaRapida = function () { var n = criarNo('div'); n.querySelector = function () { return null; }; return n; };
  t.desenharGrafico = function (_, tipo, linhas, cores, empilhado, opcoes) { t.graficos.push({ tipo: tipo, linhas: linhas, opcoes: opcoes }); };
  t.chamar = function (nome, refazer) { return new Promise(function (ok, falhou) { t.pedidos.push({ nome: nome, refazer: refazer, responder: ok, falhar: falhou }); }); };
  t.mostrarTela = function (nome, parametros) { t.telas.push({ nome: nome, parametros: parametros }); };
  t.abrirListaDeRegistros = function (titulo, filtro) { t.listas.push({ titulo: titulo, filtro: filtro }); };
  t.App.telaAtual = 'inicio';
  var dias = [{ valor: 0 }, { valor: 50 }];
  t.App.dados = Object.assign({ itens: [item(1)], categorias: [], config: { usar_compras: 'não', janela_consumo_dias: 90 },
    pedidos_abertos: { total: 0, aprovacao: 0, entrega: 0 },
    painel: { baixas_mes: { valor: 50, valor_anterior_mesmo_dia: 100 }, acumulado_mes: dias, acumulado_mes_anterior: dias } }, mudancas || {});
  t.area = area;
  t.quadros = function () { return comClasse(area, 'quadro').map(texto); };
  t.cartao = function (titulo) { return comClasse(area, 'cartao').filter(function (c) { return texto(c).indexOf(titulo) === 0; })[0]; };
  t.limpar = function () { area.filhos = []; t.graficos = []; };
  return t;
}
function esperar() { return new Promise(function (ok) { setTimeout(ok, 5); }); }

test('faixa: seis números, na ordem do desenho, com R$ sem centavos e o valor exato na dica', async function () {
  var t = telaDoInicio({ itens: [item(1), item(2, { indicador: { nivel: 'abaixo' } }), item(3, { indicador: { nivel: 'perto' } })] });
  t.desenharInicio(t.area);
  assert.match(t.quadros()[2], /^Baixas do ano atual \.\.\./); // a tela aparece antes de o ano chegar
  t.pedidos[0].responder(anoCom({ desgaste: 3 }));
  await esperar();
  assert.deepStrictEqual(t.quadros(), [
    'Estoque total R$ 301 Em estoque R$ 181 Em uso R$ 121',
    'Baixas do mês R$ 50 −50% vs. mês passado',
    'Baixas do ano atual R$ 32 Quebra + desgaste R$ 1.235',
    'Abaixo do mínimo 1 de 3 itens',
    'Perto do mínimo 1 de 3 itens',
    'Pedidos em aberto Pedidos off sistema de pedidos desligado'
  ]);
  assert.strictEqual(comClasse(t.area, 'quadro')[0].atributos.title, 'R$ 301,20');
});

test('pedidos em aberto: com as compras ligadas, os dois números, e o clique abre o controle', function () {
  var t = telaDoInicio({ config: { usar_compras: 'sim', janela_consumo_dias: 90 }, pedidos_abertos: { total: 5, aprovacao: 2, entrega: 3 } });
  t.desenharInicio(t.area);
  assert.strictEqual(t.quadros()[5], 'Pedidos em aberto 5 Esperam aprovação 2 Esperam entrega 3');
  comClasse(t.area, 'quadro')[5].atributos.onclick();
  assert.strictEqual(t.telas[0].nome + ':' + t.telas[0].parametros.aba, 'pedidos:controle');
});

test('clicar no mês e no ano abre o relatório exatamente no período do número', async function () {
  var t = telaDoInicio();
  t.hojeTexto = function () { return '2026-12-28'; };
  t.desenharInicio(t.area);
  t.pedidos[0].responder(anoCom({ quebra: 1 }));
  await esperar();
  var clicar = function (i) { comClasse(t.area, 'quadro')[i].atributos.onclick(); return t.filtroFerramentas.inicio + ' ' + t.filtroFerramentas.fim; };
  assert.strictEqual(clicar(1), '2026-12-01 2026-12-28');
  assert.strictEqual(clicar(2), '2026-01-01 2026-12-28');
});

test('rosca e tendência: só os motivos que existiram, e o clique abre o motivo certo', async function () {
  var t = telaDoInicio();
  t.desenharInicio(t.area);
  t.pedidos[0].responder(anoCom({ desgaste: 6, quebra: 2 }));
  await esperar();
  var rosca = t.graficos.filter(function (g) { return g.tipo === 'rosca'; })[0];
  assert.strictEqual(JSON.stringify(rosca.linhas.slice(1)), '[["Desgaste",6],["Quebra",2],["Extravio",0]]'); // sem Consumo (D36)
  assert.strictEqual(rosca.opcoes.centro.join(' '), '8 unidades no ano');
  assert.match(texto(t.cartao('Situação')), /Desgaste 6 75% .*Quebra 2 25%/);
  rosca.opcoes.aoClicar(1);
  assert.strictEqual(t.listas[0].filtro.motivo + ' ' + t.listas[0].filtro.inicio, 'quebra 2026-01-01');
  var tendencia = t.graficos.filter(function (g) { return g.opcoes.meses; })[0];
  assert.strictEqual(tendencia.linhas.length, 13);
  tendencia.opcoes.aoClicar(11, 1);
  assert.strictEqual(t.listas[1].filtro.motivo + ' ' + t.listas[1].filtro.mes, 'desgaste 2026-12');
});

test('sem baixas: frases claras no lugar dos gráficos', async function () {
  var zerado = [{ valor: 0 }];
  var t = telaDoInicio({ painel: { baixas_mes: { valor: 0, valor_anterior_mesmo_dia: 0 }, acumulado_mes: zerado, acumulado_mes_anterior: zerado } });
  t.desenharInicio(t.area);
  t.pedidos[0].responder(anoCom({}));
  await esperar();
  assert.strictEqual(t.graficos.length, 0);
  assert.match(texto(t.cartao('Baixas acumuladas')), /Nenhuma baixa neste mês nem no mês passado/);
  assert.match(texto(t.cartao('Situação')), /Nenhuma baixa registrada em 2026/);
  assert.match(texto(t.cartao('Tendência')), /Nenhuma baixa nos últimos 12 meses/);
  assert.match(texto(t.cartao('Acabam primeiro')), /Nenhum item perto de acabar/);
});

test('janeiro: ano zerado, mas a tendência ainda mostra os meses do ano passado', async function () {
  var t = telaDoInicio();
  var ano = anoCom({});
  ano.ano = 2027;
  ano.meses[5].quebra = 4;
  t.desenharInicio(t.area);
  t.pedidos[0].responder(ano);
  await esperar();
  assert.match(texto(t.cartao('Situação')), /Nenhuma baixa registrada em 2027/);
  assert.ok(t.graficos.some(function (g) { return g.opcoes.meses; }));
});

test('números do ano: guardados por 1 minuto, pedidos de novo depois de salvar ou em "Atualizar números"', async function () {
  var t = telaDoInicio();
  t.desenharInicio(t.area);
  t.pedidos[0].responder(anoCom({ quebra: 1 }));
  await esperar();
  t.limpar(); t.desenharInicio(t.area);
  assert.strictEqual(t.pedidos.length, 1);
  assert.match(t.quadros()[2], /R\$ 11/); // os guardados aparecem na hora
  t.App.salvos++;
  t.limpar(); t.desenharInicio(t.area);
  assert.strictEqual(t.pedidos.length, 2);
  assert.match(t.quadros()[2], /R\$ 11/); // e continuam à vista enquanto os novos vêm
  t.pedidos[1].responder(anoCom({ quebra: 2 }));
  await esperar();
  assert.match(t.quadros()[2], /R\$ 21/);
  t.limpar(); t.desenharInicio(t.area, true);
  assert.strictEqual(t.pedidos[2].nome + ' ' + t.pedidos[2].refazer, 'painelDoAno true');
});

test('se o ano não carregar, o resto da tela fica e os três lugares avisam', async function () {
  var t = telaDoInicio();
  t.desenharInicio(t.area);
  t.pedidos[0].falhar(new Error('sem internet'));
  await esperar();
  assert.match(t.quadros()[0], /^Estoque total R\$ 100/);
  assert.match(t.quadros()[2], /não carregou/);
  assert.match(texto(t.cartao('Situação')), /Não foi possível carregar/);
});

test('acabam primeiro: até 6, do que dura menos para o que dura mais; vermelho só abaixo do prazo', function () {
  var itens = [40, 12, 30, 5, 44, 20, 29, 90].map(function (dias, i) { return item(i + 1, { cobertura_dias: dias, total: i ? 4 : 1 }); });
  var t = telaDoInicio({ itens: itens });
  t.desenharInicio(t.area);
  var linhas = comClasse(t.cartao('Acabam primeiro'), 'clicavel');
  assert.deepStrictEqual(linhas.map(function (l) { return texto(l).match(/(\d+) dias$/)[1]; }), ['5', '12', '20', '29', '30', '40']);
  assert.strictEqual(comClasse(t.cartao('Acabam primeiro'), 'vermelho').length, 4); // 30 dias = o prazo: ainda não
  assert.match(texto(linhas[5]), /resta 1 · entrega em 30 dias/);
  assert.match(texto(t.cartao('Acabam primeiro')), /Ver no Estoque/);
});

test('se a pessoa já saiu do Início, a resposta atrasada não desenha por cima da outra tela', function () {
  var t = telaDoInicio();
  t.App.telaAtual = 'estoque';
  t.desenharInicio(t.area);
  assert.strictEqual(t.area.filhos.length + t.pedidos.length, 0);
});
