// Base de 2 anos de dados fictícios, para os testes de leitura rápida (t22, D26).
// Gera N itens e ~R registros por dia durante D dias até "hoje" = 16/12/2026, com contas próprias
// (sem usar src/Calculos.js) num "gabarito" g: saldo de cada item, baixas por mês e por máquina,
// estoque de fim de cada mês e ajustes do mês. O teste compara o app com esse gabarito.
// Os registros entram direto na aba (inserirLinhas_), sem passar pela tela: é como um CSV importado.
var carregar = require('./carregar');

var HOJE = new Date('2026-12-16T15:00:00Z');
var DIA = 86400000;
var MOTIVOS = ['desgaste', 'quebra', 'extravio'];

function sorteio(semente) {
  var e = semente;
  return function (n) { e = (e * 1103515245 + 12345) % 2147483648; return Math.floor((e / 2147483648) * n); };
}
function mesLocal(d) { var x = new Date(d.getTime() - 3 * 3600000); var m = x.getUTCMonth() + 1; return x.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m; }

function montar(opcoes) {
  var N = opcoes.itens, R = opcoes.porDia, D = opcoes.dias || 730;
  carregar.definirAgora(HOJE.toISOString());
  var s = carregar.appComSessao();
  var app = s.app;
  var s_ = sorteio(opcoes.semente || 42);

  var maquinas = app.inserirLinhas_('maquinas', ['T-101', 'TC-102', 'TC-103', 'CC-201', 'CC-202', 'FR-301', 'RD-401'].map(function (t, i) {
    return { titulo: t, setor: ['Torno', 'Torno CNC', 'Torno CNC', 'Centro CNC', 'Centro CNC', 'Fresas', 'Radiais'][i], ativo: 'sim' };
  }));
  var usoComum = 1;
  var locais = maquinas.map(function (m) { return Number(m.id); }).concat([usoComum]);
  var maqIds = maquinas.map(function (m) { return Number(m.id); });

  var precoInicial = [];
  var itens = [];
  for (var i = 0; i < N; i++) {
    precoInicial.push(10 + s_(400) + s_(100) / 100);
    itens.push({ codigo: String(100000 + i), categoria_id: 1 + (i % 7), descricao: 'ITEM STRESS ' + i, fornecedor: 'Fornecedor ' + (i % 4),
      foto_id: '', estoque_minimo: 5 + s_(10), margem_alerta: '', valor_unitario: precoInicial[i], ativo: 'sim' });
  }
  itens = app.inserirLinhas_('itens', itens);

  // gabarito
  var g = { saldo: {}, porMes: {}, porMaquina: {}, fimDoMes: {}, ajustesMes: {}, total: { qtd: 0, valor: 0 }, linhas: 0, estornos: 0 };
  itens.forEach(function (it) { g.saldo[it.id] = { estoque: 0, locais: {} }; });
  function preco(itemIdx, data) { var aumento = data >= new Date('2026-01-01T03:00:00Z') ? 1.1 : 1; return Math.round(precoInicial[itemIdx] * aumento * 100) / 100; }
  function porMes(mes) { return g.porMes[mes] = g.porMes[mes] || { baixas: 0, valor: 0, desgaste: 0, quebra: 0, extravio: 0 }; }
  function totalItem(sd) { var t = sd.estoque; Object.keys(sd.locais).forEach(function (k) { t += sd.locais[k]; }); return t; }

  var movs = [];
  function add(m) { m.id = movs.length + 1; movs.push(m); return m; }
  function base(tipo, idx, q, data) {
    return { data_hora: data, tipo: tipo, item_id: Number(itens[idx].id), quantidade: q, maquina_id: '', maquina_destino_id: '', maquina_uso_id: '',
      procedencia: '', turno: '', motivo: '', valor_unitario: preco(idx, data), usuario_id: 1, estorno_de_id: '', observacao: '', id_requisicao: '', origem: 'NORMAL' };
  }
  function contarBaixa(m, sinal) {
    var mes = mesLocal(m.data_hora), pm = porMes(mes), v = m.quantidade * m.valor_unitario;
    pm.baixas += sinal * m.quantidade; pm.valor += sinal * v; pm[m.motivo] += sinal * m.quantidade;
    var k = m.maquina_uso_id === '' ? '' : String(m.maquina_uso_id);
    var pq = g.porMaquina[k] = g.porMaquina[k] || { qtd: 0, valor: 0 };
    pq.qtd += sinal * m.quantidade; pq.valor += sinal * v;
    g.total.qtd += sinal * m.quantidade; g.total.valor += sinal * v;
  }

  var inicio = new Date(HOJE.getTime() - D * DIA);
  // carga inicial
  itens.forEach(function (it, idx) {
    var m = base('AJUSTE', idx, 20 + s_(20), new Date(inicio.getTime() - DIA)); m.origem = 'CARGA_INICIAL'; m.observacao = 'contagem inicial';
    add(m); g.saldo[it.id].estoque += m.quantidade;
  });
  var mesCorrente = mesLocal(new Date(inicio.getTime() - DIA));
  function fotografar(mes) {
    g.fimDoMes[mes] = {};
    itens.forEach(function (it) { g.fimDoMes[mes][it.id] = totalItem(g.saldo[it.id]); });
  }

  for (var d = 0; d < D; d++) {
    var diaBase = new Date(inicio.getTime() + d * DIA);
    var nHoje = Math.max(0, R - Math.floor(R / 2) + s_(R + 1));
    var horas = [];
    for (var h = 0; h < nHoje; h++) horas.push(10 + s_(14 * 60) / 60); // 7h às 21h local (UTC-3)
    horas.sort(function (a, b) { return a - b; });
    var baixasDoDia = [];
    for (h = 0; h < nHoje; h++) {
      var data = new Date(diaBase.getTime() - diaBase.getUTCHours() * 3600000 - diaBase.getUTCMinutes() * 60000 + horas[h] * 3600000);
      var mes = mesLocal(data);
      if (mes !== mesCorrente) { fotografar(mesCorrente); mesCorrente = mes; }
      var idx = s_(N), it = itens[idx], sd = g.saldo[it.id];
      var comItem = Object.keys(sd.locais).filter(function (k) { return sd.locais[k] > 0; });
      var r = s_(100), m;
      if (sd.estoque < it.estoque_minimo && s_(3) === 0) {
        m = base('ENTRADA', idx, 10 + s_(20), data); m.observacao = 'Chegada'; add(m); sd.estoque += m.quantidade;
      } else if (r < 40 && sd.estoque > 0) {
        var q = Math.min(sd.estoque, 1 + s_(2)); var loc = locais[s_(locais.length)];
        m = base('EM_USO', idx, q, data); m.maquina_id = loc; m.procedencia = 'ESTOQUE'; add(m);
        sd.estoque -= q; sd.locais[loc] = (sd.locais[loc] || 0) + q;
      } else if (r < 44) {
        loc = locais[s_(locais.length)];
        m = base('EM_USO', idx, 1, data); m.maquina_id = loc; m.procedencia = 'ENTRADA_DIRETA'; add(m);
        sd.locais[loc] = (sd.locais[loc] || 0) + 1;
      } else if (r < 86 && comItem.length) {
        loc = Number(comItem[s_(comItem.length)]);
        m = base('BAIXA', idx, 1, data); m.maquina_id = loc;
        m.maquina_uso_id = loc === usoComum ? (s_(6) === 0 ? '' : maqIds[s_(maqIds.length)]) : loc;
        var sm = s_(10); m.motivo = sm < 7 ? 'desgaste' : sm < 9 ? 'quebra' : 'extravio';
        m.turno = s_(8) === 0 ? 'não identificado' : (s_(2) ? 'dia' : 'noite');
        add(m); sd.locais[loc] -= 1; contarBaixa(m, 1); baixasDoDia.push(m);
      } else if (r < 92 && comItem.length) {
        var de = Number(comItem[0]); var para = locais.filter(function (x) { return x !== de; })[s_(locais.length - 1)];
        m = base('TRANSFERENCIA', idx, 1, data); m.maquina_id = de; m.maquina_destino_id = para; add(m);
        sd.locais[de] -= 1; sd.locais[para] = (sd.locais[para] || 0) + 1;
      } else if (r < 95 && sd.estoque > 0) {
        m = base('BAIXA', idx, 1, data); m.motivo = 'extravio'; m.turno = 'dia'; add(m); sd.estoque -= 1; contarBaixa(m, 1); baixasDoDia.push(m);
      } else if (r < 98) {
        var aj = sd.estoque > 0 && s_(2) ? -1 : 1;
        m = base('AJUSTE', idx, aj, data); m.observacao = 'contagem'; add(m); sd.estoque += aj;
        g.ajustesMes[mes] = (g.ajustesMes[mes] || 0) + aj * m.valor_unitario;
      } else if (baixasDoDia.length) {
        // "Foi engano?": estorna uma baixa do mesmo dia (mesmo mês, então o gabarito do mês fica certo)
        var o = baixasDoDia.pop();
        m = Object.assign({}, o, { tipo: 'ESTORNO', estorno_de_id: o.id, data_hora: data, observacao: 'engano' }); add(m);
        if (o.maquina_id === '') g.saldo[o.item_id].estoque += 1; else g.saldo[o.item_id].locais[o.maquina_id] += 1;
        contarBaixa(o, -1); g.estornos++;
      }
    }
  }
  fotografar(mesCorrente);
  movs.forEach(function (m) { delete m.id; });
  app.inserirLinhas_('movimentos', movs);
  // cadastro com o preço novo (como a Entrada faz no app)
  itens.forEach(function (it, idx) { app.atualizarLinha_('itens', it.id, { valor_unitario: preco(idx, HOJE) }); });
  app.limparCache_();
  app.gravarConfig_('usar_compras', 'sim');
  g.linhas = movs.length;
  g.precoFinal = {}; itens.forEach(function (it, idx) { g.precoFinal[it.id] = preco(idx, HOJE); });
  g.itens = itens; g.maquinas = maqIds; g.usoComum = usoComum;
  return { app: app, token: s.token, g: g };
}

module.exports = { montar: montar, HOJE: HOJE, mesLocal: mesLocal };
