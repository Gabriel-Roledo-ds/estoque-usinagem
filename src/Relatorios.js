/**
 * Relatorios.js
 * Relatórios de Ferramentas e insumos, de Máquinas, de Entradas, Comparar anos e justificativa de compra.
 * As contas estão em Calculos.js; aqui se lê a planilha e se colocam os nomes.
 */

/**
 * Ferramentas e insumos.
 * filtro = {inicio: 'aaaa-mm-dd', fim: 'aaaa-mm-dd', categoria_id: id ou '', item_id: id ou ''}
 */
function gerarRelatorioFerramentas(token, filtro) {
  validarSessao_(token);
  filtro = filtro || {};
  var config = lerConfig_();
  var nomes = nomesParaTela_();
  var itens = lerTabela_('itens');
  var periodo = periodoDoFiltro_(filtro);
  var linhasDePedido = comprasLigadas_() ? linhasComEntregas_() : []; // só para os tempos, que aparecem com as compras ligadas
  var r = calcularRelatorioFerramentas_(lerMovimentosDesde_(periodo.inicio), linhasDePedido,
    { inicio: periodo.inicio, fim: periodo.fim, hoje: new Date(), itensPermitidos: itensDoFiltro_(itens, filtro) }, config, categoriaDeCadaItem_());

  var codigoItem = {};
  itens.forEach(function (i) { codigoItem[i.id] = i.codigo; });
  r.baixas_por_item = r.baixas_por_item.map(function (l) {
    return Object.assign({ item: nomes.itens[l.item_id] || '', codigo: codigoItem[l.item_id] || '' }, l);
  });
  r.por_maquina = r.por_maquina.map(function (l) {
    return Object.assign({ maquina: nomeDaMaquina_(nomes, l.maquina_uso_id) }, l);
  });
  if (r.categoria_maior_perda) r.categoria_maior_perda = comNomeDaCategoria_(nomes)(r.categoria_maior_perda);
  r.baixas_por_turno = r.baixas_por_turno.map(textoDoTurno_);
  r.inclui_simulado = origensDeRelatorio_(config).indexOf(ORIGENS.SIMULADO) >= 0;
  return r;
}

/**
 * Entradas: o que entrou, o que saiu e o que se perdeu no período.
 * filtro = {inicio, fim, categoria_id, item_id}, como no de Ferramentas.
 */
function gerarRelatorioEntradas(token, filtro) {
  validarSessao_(token);
  filtro = filtro || {};
  var config = lerConfig_();
  var nomes = nomesParaTela_();
  var itens = lerTabela_('itens');
  var periodo = periodoDoFiltro_(filtro);
  var r = calcularRelatorioEntradas_(lerMovimentosDesde_(periodo.inicio),
    { inicio: periodo.inicio, fim: periodo.fim, hoje: new Date(), itensPermitidos: itensDoFiltro_(itens, filtro) }, config, categoriaDeCadaItem_());

  var codigoItem = {};
  itens.forEach(function (i) { codigoItem[Number(i.id)] = i.codigo; });
  r.por_item = r.por_item.map(function (l) {
    return Object.assign({ item: nomes.itens[l.item_id] || '', codigo: codigoItem[Number(l.item_id)] || '' }, l);
  });
  r.por_categoria = r.por_categoria.map(comNomeDaCategoria_(nomes));
  r.inclui_simulado = origensDeRelatorio_(config).indexOf(ORIGENS.SIMULADO) >= 0;
  return r;
}

/**
 * Comparar anos: baixas de um ano contra as de outro, mês a mês.
 * filtro = {ano, ano_comparado, medida: 'unidades' ou 'reais', categoria_id, item_id}; vazio = o ano atual e o anterior.
 */
function compararAnos(token, filtro) {
  validarSessao_(token);
  filtro = filtro || {};
  var config = lerConfig_();
  var hoje = new Date();
  var saldos = saldosAtuais_();
  var anos = anosComDados_(saldos, hoje);
  var primeiro = primeiroMovimento_(saldos);
  var ano = Number(filtro.ano) || anos[0];
  var comparado = Number(filtro.ano_comparado) || ano - 1;
  if (anos.indexOf(ano) < 0 || (anos.indexOf(comparado) < 0 && comparado !== ano - 1)) throw new Error('Ano sem dados.');
  if (ano === comparado) throw new Error('Escolha dois anos diferentes.');
  var medida = filtro.medida === 'reais' ? 'reais' : 'unidades';
  var desde = inicioDoMes_(Math.min(ano, comparado) + '-01');
  var dadosDesde = primeiro === null ? '' : diaDe_(primeiro);
  var r = calcularComparacaoAnos_(lerMovimentosDesde_(desde), {
    ano: ano, comparado: comparado, medida: medida, desde: dadosDesde, itensPermitidos: itensDoFiltro_(lerTabela_('itens'), filtro)
  }, config, hoje, categoriaDeCadaItem_());
  r.por_categoria = r.por_categoria.map(comNomeDaCategoria_(nomesParaTela_()));
  r.anos = anos;
  r.dados_desde = dadosDesde; // para avisar quando um dos anos começa no meio
  r.inclui_simulado = origensDeRelatorio_(config).indexOf(ORIGENS.SIMULADO) >= 0;
  return r;
}

/**
 * Máquinas. Baixas contadas pela máquina onde a ferramenta estava sendo usada.
 * filtro = {inicio, fim, setor: '' ou nome do setor, maquina_id: id ou ''}
 */
function gerarRelatorioMaquinas(token, filtro) {
  validarSessao_(token);
  filtro = filtro || {};
  var config = lerConfig_();
  var nomes = nomesParaTela_();
  var periodo = periodoDoFiltro_(filtro);
  var permitidas = null;
  if (filtro.setor || filtro.maquina_id) {
    permitidas = {};
    lerTabela_('maquinas').forEach(function (m) {
      var doSetor = !filtro.setor || m.setor === filtro.setor;
      var daMaquina = !filtro.maquina_id || Number(m.id) === Number(filtro.maquina_id);
      if (doSetor && daMaquina) permitidas[String(Number(m.id))] = true;
    });
  }
  var r = calcularRelatorioMaquinas_(lerMovimentosDesde_(periodo.inicio),
    { inicio: periodo.inicio, fim: periodo.fim, maquinasPermitidas: permitidas }, config, categoriaDeCadaItem_());

  r.por_maquina = r.por_maquina.map(function (l) { return Object.assign({ maquina: nomeDaMaquina_(nomes, l.maquina_uso_id) }, l); });
  r.por_categoria = r.por_categoria.map(comNomeDaCategoria_(nomes));
  r.por_turno = r.por_turno.map(textoDoTurno_);
  r.inclui_simulado = origensDeRelatorio_(config).indexOf(ORIGENS.SIMULADO) >= 0;
  return r;
}

/** {item_id: categoria_id} de todos os itens. */
function categoriaDeCadaItem_() {
  var mapa = {};
  lerTabela_('itens').forEach(function (i) { mapa[String(Number(i.id))] = i.categoria_id; });
  return mapa;
}

/** Devolve a função que acrescenta o nome da categoria a uma linha do relatório. */
function comNomeDaCategoria_(nomes) {
  return function (l) { return Object.assign({ categoria: nomes.categorias[l.categoria_id] || 'Sem categoria' }, l); };
}

function nomeDaMaquina_(nomes, id) {
  return id === '' || id === null || id === undefined ? 'Não identificada' : String(nomes.maquinas[id] || '?');
}

function textoDoTurno_(l) {
  return Object.assign({ turno_texto: l.turno === '' ? 'Sem turno' : l.turno.charAt(0).toUpperCase() + l.turno.slice(1) }, l);
}

function periodoDoFiltro_(filtro) {
  var inicio = filtro.inicio ? lerDataRelatorio_(filtro.inicio, false) : null;
  var fim = filtro.fim ? lerDataRelatorio_(filtro.fim, true) : null;
  if (inicio && fim && inicio > fim) throw new Error('A data inicial é depois da final.');
  return { inicio: inicio, fim: fim };
}

/**
 * Itens que entram no relatório: os da categoria escolhida e/ou só o item escolhido.
 * Devolve null quando não há filtro (todos os itens).
 */
function itensDoFiltro_(itens, filtro) {
  if (!filtro.categoria_id && !filtro.item_id) return null;
  var permitidos = {};
  itens.forEach(function (i) {
    var daCategoria = !filtro.categoria_id || Number(i.categoria_id) === Number(filtro.categoria_id);
    var doItem = !filtro.item_id || Number(i.id) === Number(filtro.item_id);
    if (daCategoria && doItem) permitidos[String(Number(i.id))] = true;
  });
  return permitidos;
}

/* ---------- Lista de registros e ficha ---------- */

var LIMITE_REGISTROS = 500;

/**
 * Lista de registros com a ficha completa de cada um (tela Histórico e clique nos relatórios).
 * filtro: ver filtrarRegistros_ (Calculos.js). Datas em texto "aaaa-mm-dd".
 * Devolve {total, quantidade, valor, mostrando, registros}: os totais contam todos; a lista para em 500.
 */
function listarRegistros(token, filtro) {
  validarSessao_(token);
  var achados = registrosDoFiltro_(filtro);
  return {
    total: achados.lista.length,
    quantidade: achados.quantidade,
    valor: achados.valor,
    mostrando: Math.min(achados.lista.length, LIMITE_REGISTROS),
    registros: achados.lista.slice(0, LIMITE_REGISTROS).map(function (m) { return fichaParaTela_(m, achados.nomes, achados.codigos); })
  };
}

/** Todos os movimentos do filtro, com as somas e os nomes que a ficha usa. Também serve a tela Histórico. */
function registrosDoFiltro_(filtro) {
  filtro = Object.assign({}, filtro || {});
  var periodo = periodoDoFiltro_(filtro);
  filtro.inicio = periodo.inicio;
  filtro.fim = periodo.fim;
  var contexto = { categoriaDoItem: {}, setorDoLocal: {} };
  var codigos = {};
  lerTabela_('itens').forEach(function (i) { contexto.categoriaDoItem[String(Number(i.id))] = i.categoria_id; codigos[Number(i.id)] = i.codigo; });
  lerTabela_('maquinas').forEach(function (m) { contexto.setorDoLocal[String(Number(m.id))] = m.setor; });
  var lista = filtrarRegistros_(lerMovimentosDesde_(filtro.inicio), filtro, contexto, lerConfig_());
  var quantidade = 0, valor = 0;
  lista.forEach(function (m) {
    quantidade += Number(m.quantidade);
    valor = centavos_(valor + valorDe_(Math.abs(Number(m.quantidade)), m.valor_unitario));
  });
  return { lista: lista, quantidade: quantidade, valor: valor, nomes: nomesParaTela_(), codigos: codigos };
}

/** Tudo o que a ficha mostra, já com os nomes (item, locais, quem lançou). */
function fichaParaTela_(m, nomes, codigos) {
  var estorno = m.estorno;
  var f = paraTela_(Object.assign({}, m, { estorno: null }));
  f.item = nomes.itens[m.item_id] || '';
  f.codigo = codigos[Number(m.item_id)] || '';
  f.maquina = nomes.maquinas[m.maquina_id] || '';
  f.maquina_destino = nomes.maquinas[m.maquina_destino_id] || '';
  f.maquina_uso = vazio_(m.maquina_uso_id) ? '' : String(nomes.maquinas[m.maquina_uso_id] || '?');
  f.usuario = nomes.usuarios[m.usuario_id] || '';
  f.valor = valorDe_(Math.abs(Number(m.quantidade)), m.valor_unitario);
  f.estorno = estorno ? { id: Number(estorno.id), data_hora: dataParaTexto_(estorno.data_hora, true),
    usuario: nomes.usuarios[estorno.usuario_id] || '', observacao: estorno.observacao } : null;
  return f;
}

/* ---------- Justificativa de compra ---------- */

/**
 * Lista de todos os itens ativos com o sugerido. Usa sempre a janela do config (90 dias).
 * Também alimenta a lista de compras (fornecedor, indicador e categoria vêm junto).
 */
function justificativaCompra(token) {
  validarSessao_(token);
  conferirComprasLigadas_();
  var base = baseJustificativa_(inicioDaJanela_(lerConfig_(), new Date(), 0));
  var lista = lerTabela_('itens').filter(function (i) { return i.ativo === SIM; }).map(function (item) {
    var conta = contaDoItem_(item, base);
    return {
      item_id: Number(item.id), codigo: item.codigo, descricao: item.descricao, categoria_id: Number(item.categoria_id),
      fornecedor: item.fornecedor, estoque_total: conta.estoque_total, estoque_minimo: item.estoque_minimo,
      pendente: conta.pendente, baixas: conta.baixas, sugerido: conta.sugerido, avisos: conta.avisos,
      indicador: indicadorEstoque_(conta.estoque_total, item.estoque_minimo, margemDoItem_(item, base.config))
    };
  });
  lista.sort(function (a, b) { return b.sugerido - a.sugerido || String(a.descricao).localeCompare(String(b.descricao)); });
  return { inclui_simulado: base.incluiSimulado, janela_dias: Number(base.config.janela_consumo_dias), itens: lista };
}

/** Conta completa de um item, gráfico mensal e comparação com uma quantidade informada. */
function detalheJustificativa(token, itemId, quantidadeInformada) {
  validarSessao_(token);
  conferirComprasLigadas_();
  var item = buscarPorId_('itens', itemId);
  if (!item) throw new Error('Item não encontrado.');
  var base = baseJustificativa_(inicioDaJanela_(lerConfig_(), new Date(), 6)); // 6 meses: o gráfico mensal
  var conta = contaDoItem_(item, base);
  var informada = texto_(quantidadeInformada);
  var comparacao = null;
  if (informada !== '') {
    if (!/^\d+$/.test(informada)) throw new Error('Informe a quantidade para comparar como número inteiro.');
    comparacao = { quantidade: Number(informada), cobertura_dias: coberturaDias_(conta, Number(informada)) };
  }
  var movimentos = base.movimentosPorItem[String(Number(item.id))] || [];
  return {
    item: { id: Number(item.id), codigo: item.codigo, descricao: item.descricao },
    conta: conta,
    comparacao: comparacao,
    meses: seriesMensais_(movimentos, base.config, base.hoje, 6),
    inclui_simulado: base.incluiSimulado,
    gerado_em: dataParaTexto_(base.hoje, true)
  };
}

/**
 * Desde quando a sugestão precisa dos movimentos: a janela de consumo e, se pedido,
 * o início do mês de "meses" meses atrás (gráfico mensal), o que for mais antigo.
 */
function inicioDaJanela_(config, hoje, meses) {
  var porJanela = new Date(hoje).getTime() - ((Number(config.janela_consumo_dias) || 0) + 1) * UM_DIA_MS;
  if (!meses) return new Date(porJanela);
  return new Date(Math.min(porJanela, inicioDoMes_(ultimosMeses_(hoje, meses)[0]).getTime()));
}

/**
 * Lê uma vez tudo o que a justificativa usa.
 * desde: só os movimentos a partir dessa data. O saldo e o primeiro movimento vêm da aba saldos.
 */
function baseJustificativa_(desde) {
  var config = lerConfig_();
  var movimentos = lerMovimentosDesde_(desde);
  var porItem = {};
  movimentos.forEach(function (m) {
    var k = String(Number(m.item_id));
    (porItem[k] = porItem[k] || []).push(m);
  });
  var linhasPorItem = {};
  linhasComEntregas_().forEach(function (l) {
    var k = String(Number(l.item_id));
    (linhasPorItem[k] = linhasPorItem[k] || []).push(l);
  });
  return {
    config: config,
    hoje: new Date(),
    saldos: saldosAtuais_(),
    movimentosPorItem: porItem,
    linhasPorItem: linhasPorItem,
    incluiSimulado: origensDeRelatorio_(config).indexOf(ORIGENS.SIMULADO) >= 0
  };
}

function contaDoItem_(item, base) {
  var k = String(Number(item.id));
  return calcularJustificativa_({
    hoje: base.hoje,
    movimentos: base.movimentosPorItem[k] || [],
    primeiro_movimento: (base.saldos[k] || saldoVazio_()).primeiro,
    linhas: base.linhasPorItem[k] || [],
    estoque_total: estoqueTotal_(base.saldos[k] || saldoVazio_()),
    estoque_minimo: item.estoque_minimo,
    config: base.config
  });
}

/** Data do filtro: início do dia ou fim do dia. */
function lerDataRelatorio_(textoData, fimDoDia) {
  var partes = texto_(textoData).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!partes) throw new Error('Data do filtro inválida.');
  var d = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  if (fimDoDia) d = new Date(d.getTime() + UM_DIA_MS - 1);
  return d;
}
