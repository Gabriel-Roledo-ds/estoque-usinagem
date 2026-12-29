/**
 * Simulacao.js
 * Base de exemplo, com dados fictícios: itens, máquinas, pedidos e movimentos de 01/01/2025 até ontem,
 * para mostrar todas as telas e o Comparar anos. Nada aqui é dado real: tudo é fictício.
 *
 * Como usar:
 * - planilha sem itens: no app, Cadastros > Itens > "Gerar base de exemplo", ou gerarDadosDeExemplo no editor;
 * - planilha que já tem a base de exemplo: "Refazer base de exemplo", no mesmo lugar (guarda um backup e troca tudo).
 * Liga "incluir_simulado" no config, para os relatórios mostrarem estes dados.
 *
 * Diferenças colocadas de propósito nos dados: em 2026 há menos quebra que em 2025, os preços subiram, o TC-102 quebra mais
 * que as outras máquinas, e dezembro e janeiro são meses fracos.
 */

var INICIO_DA_BASE = { ano: 2025, mes: 0, dia: 1 }; // 01/01/2025
var ANO_DO_REAJUSTE = 2026;
var REAJUSTE = 1.08; // o preço do cadastro já é o reajustado; antes de 2026 ele era 8% menor

// Código, descrição padronizada, categoria, fornecedor, valor unitário atual, baixas por mês (o ritmo do item).
var ITENS_DE_EXEMPLO = [
  ['000101', 'PASTILHA CNMG 120408 CLASSE P', 'Pastilha / Inserto', 'Fornecedor Alfa', 38.5, 9],
  ['000102', 'PASTILHA DNMG 150608 CLASSE M', 'Pastilha / Inserto', 'Fornecedor Alfa', 42.9, 6],
  ['000103', 'PASTILHA VBMT 160404 ALUMINIO', 'Pastilha / Inserto', 'Fornecedor Beta', 35, 5],
  ['000104', 'PASTILHA ROSCA 16ER 1.5 ISO', 'Pastilha / Inserto', 'Fornecedor Beta', 51.2, 3],
  ['000105', 'PASTILHA TNMG 160404 CLASSE K', 'Pastilha / Inserto', 'Fornecedor Alfa', 33.6, 4],
  ['', 'BEDAME 3 MM (SEM CODIGO, A CADASTRAR)', 'Pastilha / Inserto', '', '', 2],
  ['000201', 'BROCA METAL DURO 8,5 MM', 'Broca / Ponta', 'Fornecedor Gama', 189.9, 3],
  ['000202', 'BROCA HSS 10 MM', 'Broca / Ponta', 'Fornecedor Gama', 27.4, 4],
  ['000203', 'BROCA DE CENTRO A3,15', 'Broca / Ponta', 'Fornecedor Gama', 18, 2],
  ['000204', 'BROCA METAL DURO 12 MM', 'Broca / Ponta', 'Fornecedor Gama', 236, 2],
  ['000301', 'MACHO M10X1,5 MAQUINA', 'Macho / Rosca', 'Fornecedor Beta', 64.3, 2],
  ['000302', 'MACHO M6X1 MAQUINA', 'Macho / Rosca', 'Fornecedor Beta', 41.8, 2],
  ['000401', 'FRESA TOPO 4 CORTES 12 MM', 'Fresa', 'Fornecedor Alfa', 245, 2],
  ['000402', 'FRESA TOPO 2 CORTES 6 MM', 'Fresa', 'Fornecedor Alfa', 132, 2],
  ['000403', 'FRESA ESFERICA 10 MM', 'Fresa', 'Fornecedor Alfa', 198, 1],
  ['000501', 'SUPORTE PCLNR 2020 K12', 'Suporte / Cone', 'Fornecedor Delta', 410, 0.3],
  ['000502', 'CONE BT40 PORTA PINCA ER32', 'Suporte / Cone', 'Fornecedor Delta', 520, 0], // parado, de propósito
  ['000601', 'OLEO SOLUVEL SINTETICO BALDE 20 L', 'Fluido / Óleo', 'Fornecedor Epsilon', 389, 4],
  ['000602', 'OLEO DE GUIA ISO 68 BALDE 20 L', 'Fluido / Óleo', 'Fornecedor Epsilon', 312, 1.5],
  ['000603', 'FLUIDO DE CORTE INTEGRAL GALAO 5 L', 'Fluido / Óleo', 'Fornecedor Epsilon', 148, 2]
];

// Título, setor e quanto a máquina é usada (peso no sorteio). O local "Uso comum" já vem da montarPlanilha.
var MAQUINAS_DE_EXEMPLO = [['T-101', 'Torno', 3], ['TC-102', 'Torno CNC', 4], ['TC-103', 'Torno CNC', 3],
  ['CC-201', 'Centro CNC', 2], ['CC-202', 'Centro CNC', 2], ['FR-301', 'Fresas', 2], ['RD-401', 'Radiais', 1]];
var MAQUINA_QUE_MAIS_QUEBRA = 'TC-102';

// Janeiro a dezembro: 1 = mês normal.
var MOVIMENTO_DO_MES = [0.8, 0.95, 1.05, 1, 1.1, 1, 1.15, 1.1, 1.05, 1.15, 1, 0.75];

/* ---------- Quem chama ---------- */

/** Pelo editor: só o dono. */
function gerarDadosDeExemplo() {
  conferirDonoDoScript_();
  return gerarDadosDeExemplo_();
}

/** Pelo app (botão em Cadastros > Itens). Exige sessão e só funciona com a planilha sem itens nem movimentos. */
function gerarDadosDeExemploPelaTela(token) {
  validarSessao_(token);
  return respostaDaBase_(gerarDadosDeExemplo_());
}

/**
 * Troca a base de exemplo que está na planilha por uma nova (botão em Cadastros > Itens).
 * APAGA itens, máquinas, pedidos, movimentos, fechamentos e o histórico dos cadastros. Mantém usuários, configurações, categorias e "Uso comum".
 * Só funciona em planilha de teste (ver conferirPlanilhaDeTeste_) e guarda um backup antes: se ele falhar, nada é apagado.
 */
function refazerBaseDeExemplo(token) {
  var usuario = validarSessao_(token);
  var r = comBloqueio_(function () {
    conferirPlanilhaDeTeste_();
    copiarParaBackup_();
    apagarDadosDeUso_();
    anotarLinha_(usuario, { tabela: 'configuracoes', registro_id: '', nome: 'Base de exemplo', acao: ACOES_CADASTRO.EDITOU,
      mudancas: 'Dados da planilha: trocados pela base de exemplo' });
    return montarBaseDeExemplo_();
  });
  return respostaDaBase_(r);
}

function respostaDaBase_(r) {
  limparCache_();
  return {
    ok: true,
    mensagem: 'Base de exemplo criada: ' + r.itens + ' itens, ' + r.movimentos + ' movimentos e ' + r.pedidos +
      ' pedidos, de 01/01/2025 até ontem. Os relatórios já mostram estes dados (marcados como simulados).'
  };
}

function gerarDadosDeExemplo_() {
  return comBloqueio_(function () {
    if (lerTabela_('itens').length || lerTabela_('movimentos').length) {
      throw new Error('A planilha já tem itens ou movimentos. Use uma planilha de teste recém-montada.');
    }
    return montarBaseDeExemplo_();
  });
}

/** Trava da planilha real: lá "incluir_simulado" é "não" e nenhum movimento é simulado. */
function conferirPlanilhaDeTeste_() {
  var simuladosLigados = chaveTexto_(lerConfig_().incluir_simulado) === SIM;
  var temSimulado = lerTabela_('movimentos').some(function (m) { return m.origem === ORIGENS.SIMULADO; });
  if (!simuladosLigados || !temSimulado) {
    throw new Error('Esta planilha não é de teste (não tem dados simulados). Nada foi apagado.');
  }
}

function apagarDadosDeUso_() {
  var usoComum = lerTabela_('maquinas').filter(function (m) { return m.setor === SETOR_USO_COMUM; }).slice(0, 1);
  ['itens', 'pedidos', 'pedido_itens', 'entregas', 'movimentos'].forEach(function (nome) { regravarAba_(nome, []); });
  garantirAbaFechamentos_();
  regravarAba_('fechamentos', []);
  garantirAbaHistorico_();
  regravarAba_('historico_cadastros', []); // falava dos cadastros que estão sendo apagados
  regravarAba_('maquinas', usoComum.map(function (m) { return Object.assign({}, m, { ativo: SIM }); }));
  limparCache_();
}

/* ---------- Montagem (dentro do bloqueio) ---------- */

/** Calcula tudo na memória, dia a dia, e grava cada aba de uma vez só. */
function montarBaseDeExemplo_() {
  var categorias = categoriasPorNome_();
  var itens = inserirLinhas_('itens', ITENS_DE_EXEMPLO.map(function (l) {
    return { codigo: l[0], categoria_id: categorias[l[2]], descricao: l[1], fornecedor: l[3], foto_id: '',
      estoque_minimo: Math.max(2, Math.ceil(l[5])), margem_alerta: '', valor_unitario: l[4], ativo: SIM };
  }));
  // Item do exemplo da Sugestão de compra em docs/regras.md (mínimo 2): 8 baixas em 30 dias e estoque total 4.
  var exemplo = inserirLinhas_('itens', [{
    codigo: '000999', categoria_id: categorias['Broca / Ponta'], descricao: 'BROCA EXEMPLO DA SUGESTAO 6 MM',
    fornecedor: 'Fornecedor Gama', foto_id: '', estoque_minimo: 2, margem_alerta: '', valor_unitario: 22, ativo: SIM
  }])[0];

  var ctx = novoContexto_();
  var fichas = itens.map(function (item, i) {
    return { item: item, ritmo: ITENS_DE_EXEMPLO[i][5], consumivel: ITENS_DE_EXEMPLO[i][2] === CATEGORIA_CONSUMIVEL_INICIAL };
  });
  fichas.forEach(function (f) { ctx.precos[f.item.id] = f.item.valor_unitario; });
  ctx.precos[exemplo.id] = exemplo.valor_unitario;

  fichas.forEach(function (f) { simularCargaInicial_(ctx, f); });
  diasUteis_(ctx.primeiroDia, ctx.ontem).forEach(function (dia, n, dias) {
    var virouMes = n === 0 || dias[n - 1].getMonth() !== dia.getMonth();
    if (virouMes || n === dias.length - 5) simularPedido_(ctx, fichas, dia, !virouMes);
    fichas.forEach(function (f) { simularDia_(ctx, f, dia); });
    var ultimoDoMes = n === dias.length - 1 || dias[n + 1].getMonth() !== dia.getMonth();
    if (ultimoDoMes && n < dias.length - 1) simularContagem_(ctx, fichas, dia);
  });
  simularItemDoExemplo_(ctx, exemplo);

  ctx.movimentos.sort(function (a, b) { return a.data_hora - b.data_hora; });
  inserirLinhas_('movimentos', ctx.movimentos);
  inserirLinhas_('pedidos', ctx.pedidos);
  inserirLinhas_('pedido_itens', ctx.linhas);
  inserirLinhas_('entregas', ctx.entregas);
  ajustarMinimosDeExemplo_(ctx, fichas);
  gravarConfig_('incluir_simulado', SIM);
  recalcularSaldos_(); // a base entra direto na aba movimentos: refaz o saldo pronto
  Logger.log('Base de exemplo: ' + (itens.length + 1) + ' itens, ' + ctx.movimentos.length + ' movimentos, ' + ctx.pedidos.length + ' pedidos.');
  return { itens: itens.length + 1, movimentos: ctx.movimentos.length, pedidos: ctx.pedidos.length };
}

/** O que a simulação vai guardando: movimentos, pedidos, e o saldo de cada item (para não reler tudo a cada registro). */
function novoContexto_() {
  var hoje = inicioDoDia_(new Date());
  return {
    sorteio: criarSorteio_(20261217),
    usuarioId: Number(lerTabela_('usuarios')[0].id),
    maquinas: inserirLinhas_('maquinas', MAQUINAS_DE_EXEMPLO.map(function (m) { return { titulo: m[0], setor: m[1], ativo: SIM }; })),
    usoComum: lerTabela_('maquinas').filter(function (m) { return m.setor === SETOR_USO_COMUM; })[0],
    agora: new Date(),
    primeiroDia: new Date(INICIO_DA_BASE.ano, INICIO_DA_BASE.mes, INICIO_DA_BASE.dia),
    ontem: new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1),
    movimentos: [], saldos: {}, precos: {},
    pedidos: [], linhas: [], entregas: [],
    chegadas: {}, // {"item|aaaa-mm-dd": quantidade} das entregas, para virar Entrada no dia
    pendente: {}  // {item_id: quantidade pedida que ainda não chegou}
  };
}

/** {nome: id} das categorias; cria as iniciais que não existirem mais com esse nome. */
function categoriasPorNome_() {
  var mapa = {};
  lerTabela_('categorias').forEach(function (c) { mapa[c.nome] = Number(c.id); });
  ITENS_DE_EXEMPLO.forEach(function (l) {
    if (mapa[l[2]]) return;
    mapa[l[2]] = inserirLinha_('categorias', { nome: l[2], ativo: SIM, consumivel: l[2] === CATEGORIA_CONSUMIVEL_INICIAL ? SIM : NAO }).id;
  });
  return mapa;
}

/** Segunda a sexta, do primeiro ao último dia. */
function diasUteis_(de, ate) {
  var dias = [];
  for (var d = new Date(de.getTime()); d <= ate; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) dias.push(d);
  }
  return dias;
}

function noHorario_(dia, hora, minuto) {
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, minuto || 0);
}

/* ---------- O dia a dia de um item ---------- */

/** Em 01/01/2025: o que havia na prateleira e o que já estava nas máquinas. */
function simularCargaInicial_(ctx, f) {
  var quando = noHorario_(ctx.primeiroDia, 7);
  adicionarSimulado_(ctx, { tipo: TIPOS.AJUSTE, item_id: f.item.id, quantidade: Math.max(4, Math.ceil(f.ritmo * 3)), observacao: 'contagem inicial', origem: ORIGENS.CARGA_INICIAL, data_hora: quando });
  if (f.consumivel) return;
  for (var i = 0; i < emUsoDesejado_(f); i++) {
    adicionarSimulado_(ctx, { tipo: TIPOS.EM_USO, item_id: f.item.id, quantidade: 1, maquina_id: sortearLocal_(ctx), procedencia: PROCEDENCIAS.ENTRADA_DIRETA, origem: ORIGENS.CARGA_INICIAL, data_hora: quando });
  }
}

/** Quantas peças do item costumam estar nas máquinas ao mesmo tempo. */
function emUsoDesejado_(f) { return f.ritmo === 0 ? 1 : 1 + Math.ceil(f.ritmo / 2); }

/** Um dia de um item, na ordem: chegada, transferência, baixa e reposição da máquina. */
function simularDia_(ctx, f, dia) {
  var s = ctx.sorteio;
  var chave = f.item.id + '|' + chaveDoDia_(dia);
  if (ctx.chegadas[chave]) {
    adicionarSimulado_(ctx, { tipo: TIPOS.ENTRADA, item_id: f.item.id, quantidade: ctx.chegadas[chave], observacao: 'Chegada de pedido', data_hora: noHorario_(dia, 7, 5) });
    ctx.pendente[f.item.id] -= ctx.chegadas[chave];
  }
  if (f.ritmo === 0) return;
  if (!f.consumivel && s(140) === 0) simularTransferencia_(ctx, f, dia);
  // Chance de baixa no dia: o ritmo do mês dividido por 21 dias úteis, com o peso do mês.
  var chance = f.ritmo / 21 * MOVIMENTO_DO_MES[dia.getMonth()];
  if (s(10000) >= chance * 10000) return;
  var turno = s(10) === 0 ? TURNO_NAO_IDENTIFICADO : TURNOS[s(5) < 3 ? 0 : 1];
  var hora = turno === 'noite' ? 19 + s(3) : 8 + s(9);
  if (f.consumivel) simularConsumo_(ctx, f, dia, turno, hora);
  else simularBaixa_(ctx, f, dia, turno, hora);
}

/** Baixa de uma ferramenta numa máquina, e outra que sai do estoque para o lugar dela. */
function simularBaixa_(ctx, f, dia, turno, hora) {
  var s = ctx.sorteio;
  var saldo = saldoSimulado_(ctx, f.item.id);
  if (saldo.estoque > 0 && s(45) === 0) { // de vez em quando, some da prateleira
    adicionarSimulado_(ctx, { tipo: TIPOS.BAIXA, item_id: f.item.id, quantidade: 1, turno: turno, motivo: 'extravio', data_hora: noHorario_(dia, hora, 5) });
    return;
  }
  var locais = Object.keys(saldo.locais);
  if (locais.length) {
    var local = Number(locais[s(locais.length)]);
    var maquinaUso = local !== Number(ctx.usoComum.id) ? local : (s(4) === 0 ? '' : sortearMaquina_(ctx));
    var motivo = sortearMotivo_(ctx, maquinaUso, dia.getFullYear());
    if (motivo) {
      adicionarSimulado_(ctx, { tipo: TIPOS.BAIXA, item_id: f.item.id, quantidade: 1, maquina_id: local, maquina_uso_id: maquinaUso, turno: turno, motivo: motivo, data_hora: noHorario_(dia, hora, 5 + s(40)) });
    }
  }
  for (var i = 0; i < 2 && totalEmUso_(saldo) < emUsoDesejado_(f); i++) simularReposicao_(ctx, f, noHorario_(dia, hora, 50 + i));
}

/** Uma peça vai para uma máquina: do estoque ou, com a prateleira vazia, às vezes direto da entrega. */
function simularReposicao_(ctx, f, quando) {
  var direta = saldoSimulado_(ctx, f.item.id).estoque === 0;
  if (direta && ctx.sorteio(3) > 0) return;
  adicionarSimulado_(ctx, { tipo: TIPOS.EM_USO, item_id: f.item.id, quantidade: 1, maquina_id: sortearLocal_(ctx),
    procedencia: direta ? PROCEDENCIAS.ENTRADA_DIRETA : PROCEDENCIAS.ESTOQUE, observacao: direta ? 'Chegou e foi direto para o local' : '', data_hora: quando });
}

/** Quebra: 16% das baixas, e 42% no TC-102. De 2026 em diante, 4 em cada 10 quebras deixam de acontecer (devolve ''). */
function sortearMotivo_(ctx, maquinaUso, ano) {
  var r = ctx.sorteio(100);
  var maquina = ctx.maquinas.filter(function (m) { return Number(m.id) === Number(maquinaUso); })[0];
  var quebras = maquina && maquina.titulo === MAQUINA_QUE_MAIS_QUEBRA ? 42 : 16;
  if (r < quebras) return ano >= ANO_DO_REAJUSTE && ctx.sorteio(10) < 4 ? '' : 'quebra';
  return r >= 95 ? 'extravio' : 'desgaste';
}

/** Consumível sai direto do estoque: consumo ou, raramente, extravio. Nem sempre se sabe a máquina. */
function simularConsumo_(ctx, f, dia, turno, hora) {
  var s = ctx.sorteio;
  var extravio = s(25) === 0;
  adicionarSimulado_(ctx, { tipo: TIPOS.BAIXA, item_id: f.item.id, quantidade: 1, maquina_uso_id: s(3) === 0 ? '' : sortearMaquina_(ctx),
    turno: turno, motivo: extravio ? 'extravio' : 'consumo', observacao: extravio ? 'Vazou no transporte' : '', data_hora: noHorario_(dia, hora, 20) });
}

function simularTransferencia_(ctx, f, dia) {
  var origem = Number(Object.keys(saldoSimulado_(ctx, f.item.id).locais)[0]);
  var destino = Number(sortearLocal_(ctx));
  if (!origem || origem === destino) return;
  adicionarSimulado_(ctx, { tipo: TIPOS.TRANSFERENCIA, item_id: f.item.id, quantidade: 1, maquina_id: origem, maquina_destino_id: destino, data_hora: noHorario_(dia, 7, 40) });
}

/** Contagem do fim do mês: dois itens com diferença, quase sempre para menos. */
function simularContagem_(ctx, fichas, dia) {
  for (var i = 0; i < 2; i++) {
    var f = fichas[ctx.sorteio(fichas.length)];
    if (f.ritmo === 0) continue;
    adicionarSimulado_(ctx, { tipo: TIPOS.AJUSTE, item_id: f.item.id, quantidade: ctx.sorteio(3) === 0 ? 1 : -1, observacao: 'Contagem do mês', data_hora: noHorario_(dia, 22, 30 + i) });
  }
}

/** Uma máquina, conforme o quanto cada uma é usada. */
function sortearMaquina_(ctx) {
  var sorteadas = [];
  ctx.maquinas.forEach(function (m, i) { for (var p = 0; p < MAQUINAS_DE_EXEMPLO[i][2]; p++) sorteadas.push(m.id); });
  return Number(sorteadas[ctx.sorteio(sorteadas.length)]);
}

/** Uma máquina ou, 1 vez em 8, o uso comum. */
function sortearLocal_(ctx) { return ctx.sorteio(8) === 0 ? Number(ctx.usoComum.id) : sortearMaquina_(ctx); }

/* ---------- Pedidos ---------- */

/**
 * Pedido em grupo do começo do mês, com até 6 itens que estão acabando. O último, de poucos dias atrás (recente = true),
 * leva os 4 itens de mais saída, para sempre haver pedido em aberto.
 * Aprovação de 2 a 8 dias depois; entrega em uma ou duas partes, de 5 a 15 dias depois da aprovação.
 * O que cairia de hoje em diante fica pendente.
 */
function simularPedido_(ctx, fichas, dia, recente) {
  var s = ctx.sorteio;
  var disponivel = function (f) { return estoqueTotal_(saldoSimulado_(ctx, f.item.id)) + (ctx.pendente[f.item.id] || 0); };
  var escolhidos = (recente ? fichas.slice().sort(function (a, b) { return b.ritmo - a.ritmo; }).slice(0, 4) :
    fichas.filter(function (f) { return f.ritmo > 0 && disponivel(f) < f.ritmo * 2.5 + emUsoDesejado_(f); })
      .sort(function (a, b) { return disponivel(a) / a.ritmo - disponivel(b) / b.ritmo; }).slice(0, 6));
  if (!escolhidos.length) return;
  var pedidoId = ctx.pedidos.length + 1; // o mesmo id que a aba vai dar (ela está vazia)
  ctx.pedidos.push({ numero_sc: 'SC-EX-' + (100 + pedidoId), data_pedido: dia, comprador_id: '', usuario_id: ctx.usuarioId, observacao: 'Pedido de exemplo' });
  escolhidos.forEach(function (f) {
    var linha = { pedido_id: pedidoId, item_id: f.item.id, fornecedor: f.item.fornecedor, qtd_pedida: Math.max(2, Math.ceil(f.ritmo * 2)) + s(3),
      qtd_aprovada: '', data_aprovacao: '', status: STATUS_LINHA.PEDIDO, observacao: '' };
    ctx.linhas.push(linha);
    simularEntregas_(ctx, linha, ctx.linhas.length, dia);
  });
}

function simularEntregas_(ctx, linha, linhaId, diaDoPedido) {
  var s = ctx.sorteio;
  var depois = function (data, n) { return new Date(data.getFullYear(), data.getMonth(), data.getDate() + n); };
  var aprovacao = depois(diaDoPedido, 2 + s(7));
  if (aprovacao > ctx.ontem) return;
  linha.data_aprovacao = aprovacao;
  linha.qtd_aprovada = s(20) === 0 ? 0 : linha.qtd_pedida;
  if (!linha.qtd_aprovada) { linha.status = STATUS_LINHA.RECUSADO; return; }
  ctx.pendente[linha.item_id] = (ctx.pendente[linha.item_id] || 0) + linha.qtd_aprovada;
  var metade = Math.ceil(linha.qtd_aprovada / 2);
  var partes = s(3) === 0 ? [metade, linha.qtd_aprovada - metade] : [linha.qtd_aprovada];
  var quando = aprovacao;
  var entregue = 0;
  partes.forEach(function (q, i) {
    quando = proximoDiaUtil_(depois(quando, i === 0 ? 5 + s(11) : 3 + s(6)));
    if (quando > ctx.ontem || q <= 0) return;
    ctx.entregas.push({ pedido_item_id: linhaId, data_entrega: quando, quantidade: q, usuario_id: ctx.usuarioId, ativo: SIM });
    var chave = linha.item_id + '|' + chaveDoDia_(quando);
    ctx.chegadas[chave] = (ctx.chegadas[chave] || 0) + q;
    entregue += q;
  });
  linha.status = STATUS_LINHA.APROVADO;
  linha.status = statusDaLinha_(linha, entregue);
}

function proximoDiaUtil_(d) {
  var pular = d.getDay() === 6 ? 2 : d.getDay() === 0 ? 1 : 0;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + pular);
}

function chaveDoDia_(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

/** Mínimos que garantem o que mostrar no painel: dois itens abaixo do mínimo e um perto dele. */
function ajustarMinimosDeExemplo_(ctx, fichas) {
  [[1, 3], [6, 2], [12, -1]].forEach(function (par) {
    var item = fichas[par[0]].item;
    atualizarLinha_('itens', item.id, { estoque_minimo: Math.max(1, estoqueTotal_(saldoSimulado_(ctx, item.id)) + par[1]) });
  });
}

/* ---------- Peças ---------- */

/** Exemplo da Sugestão de compra: 12 entram há 30 dias, 8 vão para Em uso e 8 recebem baixa em 30 dias. Total 4, mínimo 2. */
function simularItemDoExemplo_(ctx, item) {
  var dia = function (n) { return new Date(ctx.agora.getTime() - n * UM_DIA_MS); };
  var maquinas = ctx.maquinas;
  adicionarSimulado_(ctx, { tipo: TIPOS.ENTRADA, item_id: item.id, quantidade: 12, observacao: 'Entrada do exemplo', data_hora: dia(30) });
  [29, 26, 22, 19, 15, 11, 7, 3].forEach(function (d, i) {
    adicionarSimulado_(ctx, { tipo: TIPOS.EM_USO, item_id: item.id, quantidade: 1, maquina_id: maquinas[i % 3].id, procedencia: PROCEDENCIAS.ESTOQUE, data_hora: dia(d) });
  });
  [28, 25, 21, 18, 14, 10, 6, 2].forEach(function (d, i) {
    adicionarSimulado_(ctx, { tipo: TIPOS.BAIXA, item_id: item.id, quantidade: 1, maquina_id: maquinas[i % 3].id, maquina_uso_id: maquinas[i % 3].id,
      turno: TURNOS[i % 4 < 2 ? 0 : 1], motivo: i % 4 === 3 ? 'quebra' : 'desgaste', data_hora: dia(d) });
  });
}

/** O saldo do item até aqui (o mesmo formato de saldosPorItem_), mantido a cada movimento. */
function saldoSimulado_(ctx, itemId) {
  return ctx.saldos[itemId] = ctx.saldos[itemId] || saldoVazio_();
}

/** Completa os campos, confere o saldo e guarda na lista (ainda não grava). Sem saldo, o movimento sorteado é ignorado. */
function adicionarSimulado_(ctx, m) {
  if (!moverSaldoSimulado_(saldoSimulado_(ctx, m.item_id), m)) return;
  ctx.movimentos.push({
    data_hora: m.data_hora, tipo: m.tipo, item_id: Number(m.item_id), quantidade: m.quantidade,
    maquina_id: vazio_(m.maquina_id) ? '' : Number(m.maquina_id), maquina_destino_id: m.maquina_destino_id || '',
    maquina_uso_id: vazio_(m.maquina_uso_id) ? '' : Number(m.maquina_uso_id), procedencia: m.procedencia || '',
    turno: m.turno || '', motivo: m.motivo || '',
    valor_unitario: precoNoDia_(ctx.precos[m.item_id], m.data_hora), usuario_id: ctx.usuarioId,
    estorno_de_id: '', observacao: m.observacao || '', id_requisicao: '', origem: m.origem || ORIGENS.SIMULADO
  });
}

/** Aplica o movimento no saldo. Devolve false, sem mudar nada, se faltar saldo na origem. */
function moverSaldoSimulado_(saldo, m) {
  var q = m.quantidade;
  var doEstoque = m.tipo === TIPOS.ENTRADA || m.tipo === TIPOS.AJUSTE ? q :
    (m.tipo === TIPOS.EM_USO && m.procedencia === PROCEDENCIAS.ESTOQUE) || (m.tipo === TIPOS.BAIXA && vazio_(m.maquina_id)) ? -q : 0;
  var saiDe = m.tipo === TIPOS.TRANSFERENCIA || (m.tipo === TIPOS.BAIXA && !vazio_(m.maquina_id)) ? m.maquina_id : '';
  var vaiPara = m.tipo === TIPOS.EM_USO ? m.maquina_id : m.tipo === TIPOS.TRANSFERENCIA ? m.maquina_destino_id : '';
  if (saldo.estoque + doEstoque < 0 || (saiDe !== '' && (saldo.locais[saiDe] || 0) < q)) return false;
  saldo.estoque += doEstoque;
  if (saiDe !== '') {
    saldo.locais[saiDe] -= q;
    if (!saldo.locais[saiDe]) delete saldo.locais[saiDe];
  }
  if (vaiPara !== '') saldo.locais[vaiPara] = (saldo.locais[vaiPara] || 0) + q;
  return true;
}

/** O preço do item naquele dia: antes do reajuste de janeiro de 2026, 8% menor. */
function precoNoDia_(precoAtual, data) {
  if (vazio_(precoAtual)) return '';
  return data.getFullYear() >= ANO_DO_REAJUSTE ? Number(precoAtual) : centavos_(Number(precoAtual) / REAJUSTE);
}

function inicioDoDia_(data) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

/** Sorteio repetível (sempre os mesmos números): devolve uma função que sorteia de 0 a n-1. */
function criarSorteio_(semente) {
  var estado = semente;
  return function (n) {
    estado = (estado * 1103515245 + 12345) % 2147483648;
    return Math.floor((estado / 2147483648) * n);
  };
}
