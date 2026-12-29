/**
 * Pedidos.js
 * Controle de pedidos (seção 6): pedido em grupo (Nº SC, data, quem fez) com uma linha por item.
 * Cada linha tem aprovação, entregas (podem ser várias), status e tempos.
 * É separado do estoque: registrar uma entrega aqui NÃO lança Entrada.
 *
 * Caminho do dado: tela -> criarPedido / aprovarLinhas / registrarEntrega / desfazerEntrega / cancelarLinha
 * -> validarSessao_ -> comBloqueio_ -> abas pedidos, pedido_itens e entregas.
 */

/**
 * Linhas de pedido com os dados do pedido (data, Nº SC) e as entregas ativas.
 * Usado pela tela, pela justificativa e pelos relatórios.
 */
function linhasComEntregas_() {
  if (!lerTabela_('pedido_itens').length) return []; // nenhum pedido: não precisa ler as outras duas abas (D44)
  var pedidos = {};
  lerTabela_('pedidos').forEach(function (p) { pedidos[Number(p.id)] = p; });
  var entregas = {};
  lerTabela_('entregas').forEach(function (e) {
    if (e.ativo !== SIM) return;
    var k = Number(e.pedido_item_id);
    (entregas[k] = entregas[k] || []).push(e);
  });
  return lerTabela_('pedido_itens').map(function (l) {
    var pedido = pedidos[Number(l.pedido_id)] || {};
    var linha = Object.assign({}, l);
    linha.data_pedido = pedido.data_pedido;
    linha.numero_sc = pedido.numero_sc;
    linha.entregas = entregas[Number(l.id)] || [];
    return linha;
  });
}

/** Linha no formato da tela: datas em texto, resumo (entregue, pendente) e nome do item. */
function linhaParaTela_(linha, nomes) {
  var r = resumoLinha_(linha);
  var tela = paraTela_(linha);
  delete tela.entregas;
  tela.item = nomes.itens[linha.item_id] || '';
  tela.entregue = r.entregue;
  tela.pendente = r.pendente;
  tela.entregas = linha.entregas.map(paraTela_);
  return tela;
}

/** Linhas em aberto (PEDIDO, APROVADO, PARCIAL) de um item. Usado no detalhe do item. */
function linhasAbertasDoItem_(itemId) {
  var nomes = nomesParaTela_();
  return linhasComEntregas_().filter(function (l) {
    return Number(l.item_id) === Number(itemId) && STATUS_ABERTOS.indexOf(l.status) >= 0;
  }).map(function (l) { return linhaParaTela_(l, nomes); });
}

/** Pedidos (grupos), do mais novo para o mais antigo, cada um com as suas linhas e um resumo. */
function listarPedidos(token) {
  validarSessao_(token);
  conferirComprasLigadas_();
  var nomes = nomesParaTela_();
  var codigos = {};
  lerTabela_('itens').forEach(function (i) { codigos[Number(i.id)] = i.codigo; });
  var porPedido = {};
  linhasComEntregas_().forEach(function (l) {
    var tela = linhaParaTela_(l, nomes);
    tela.codigo = codigos[Number(l.item_id)] || '';
    (porPedido[Number(l.pedido_id)] = porPedido[Number(l.pedido_id)] || []).push(tela);
  });
  var grupos = lerTabela_('pedidos').slice().reverse().map(function (p) {
    var g = paraTela_(p);
    g.feito_por = nomes.usuarios[p.usuario_id] || ''; // quem gerou o pedido no app (D32)
    g.linhas = porPedido[Number(p.id)] || [];
    g.resumo = resumoDoPedido_(g.linhas);
    g.aberto = g.linhas.some(function (l) { return STATUS_ABERTOS.indexOf(l.status) >= 0; });
    return g;
  });
  return { pedidos: grupos };
}

/** "5 itens: 3 concluídos, 1 parcial, 1 aguardando aprovação" */
function resumoDoPedido_(linhas) {
  var nomes = {
    PEDIDO: ['aguardando aprovação', 'aguardando aprovação'], APROVADO: ['aguardando entrega', 'aguardando entrega'],
    PARCIAL: ['parcial', 'parciais'], CONCLUIDO: ['concluído', 'concluídos'], RECUSADO: ['recusado', 'recusados'],
    CANCELADO: ['cancelado', 'cancelados']
  };
  var conta = {};
  linhas.forEach(function (l) { conta[l.status] = (conta[l.status] || 0) + 1; });
  var partes = Object.keys(nomes).filter(function (s) { return conta[s]; }).map(function (s) {
    return conta[s] + ' ' + nomes[s][conta[s] > 1 ? 1 : 0];
  });
  return linhas.length + (linhas.length === 1 ? ' item' : ' itens') + (partes.length ? ': ' + partes.join(', ') : '');
}

/**
 * Cria o pedido e as linhas.
 * dados = {numero_sc, data_pedido ('aaaa-mm-dd'), observacao,
 *          itens: [{item_id, qtd_pedida, fornecedor (opcional; padrão = o do cadastro)}]}
 */
function criarPedido(token, dados, idRequisicao) {
  var usuario = validarSessao_(token);
  conferirComprasLigadas_();
  dados = dados || {};
  return executarUmaVez_(idRequisicao, function () {
    return comBloqueio_(function () {
      var itens = Array.isArray(dados.itens) ? dados.itens : [];
      if (!itens.length) throw new Error('Inclua pelo menos um item no pedido.');
      var data = lerData_(dados.data_pedido, 'a data do pedido');
      var vistos = {};
      var linhas = itens.map(function (l) {
        var item = buscarPorId_('itens', l.item_id);
        if (!item) throw new Error('Um dos itens do pedido não existe.');
        if (item.ativo !== SIM) throw new Error('O item ' + item.descricao + ' está desativado.');
        if (vistos[item.id]) throw new Error('O item ' + item.descricao + ' aparece duas vezes. Junte as quantidades numa linha só.');
        vistos[item.id] = true;
        return {
          item_id: Number(item.id),
          fornecedor: l.fornecedor === undefined ? texto_(item.fornecedor) : texto_(l.fornecedor),
          qtd_pedida: conferirQuantidade_(TIPOS.ENTRADA, l.qtd_pedida),
          qtd_aprovada: '', data_aprovacao: '', status: STATUS_LINHA.PEDIDO, observacao: texto_(l.observacao)
        };
      });
      var pedido = inserirLinha_('pedidos', {
        numero_sc: texto_(dados.numero_sc), data_pedido: data, comprador_id: '', // sem comprador (D32)
        usuario_id: Number(usuario.id), observacao: texto_(dados.observacao)
      });
      linhas.forEach(function (l) { l.pedido_id = Number(pedido.id); });
      inserirLinhas_('pedido_itens', linhas);
      anotarLinha_(usuario, { tabela: 'pedidos', registro_id: Number(pedido.id), acao: ACOES_PEDIDO.PEDIU,
        nome: 'Pedido ' + pedido.id + (pedido.numero_sc ? ' (SC ' + pedido.numero_sc + ')' : ''),
        mudancas: textoDosDetalhes_(linhas.map(function (l) { return [buscarPorId_('itens', l.item_id).descricao, l.qtd_pedida]; })) });
      return { ok: true, mensagem: 'Pedido ' + pedido.id + ' criado com ' + linhas.length + (linhas.length === 1 ? ' item.' : ' itens.'), pedido_id: Number(pedido.id) };
    });
  });
}

/**
 * Registra a aprovação de uma ou mais linhas, com a mesma data ("Aprovar todos").
 * aprovacoes = [{pedido_item_id, qtd_aprovada}]. Zero = recusado.
 */
function aprovarLinhas(token, aprovacoes, dataAprovacao, idRequisicao) {
  var usuario = validarSessao_(token);
  conferirComprasLigadas_();
  return executarUmaVez_(idRequisicao, function () {
    return comBloqueio_(function () {
      if (!Array.isArray(aprovacoes) || !aprovacoes.length) throw new Error('Informe a quantidade aprovada.');
      var data = lerData_(dataAprovacao, 'a data da aprovação');
      var conferidas = aprovacoes.map(function (a) {
        var linha = linhaNoStatus_(a.pedido_item_id, [STATUS_LINHA.PEDIDO], 'Só item aguardando aprovação pode ser aprovado ou recusado.');
        var texto = texto_(a.qtd_aprovada);
        if (!/^\d+$/.test(texto)) throw new Error('Informe a quantidade aprovada (número inteiro; 0 para recusado).');
        var q = Number(texto);
        if (q > Number(linha.qtd_pedida)) throw new Error('A quantidade aprovada não pode passar da pedida (' + linha.qtd_pedida + ').');
        var pedido = buscarPorId_('pedidos', linha.pedido_id);
        if (pedido && data < pedido.data_pedido) throw new Error('A data da aprovação não pode ser antes da data do pedido.');
        return { linha: linha, q: q };
      });
      conferidas.forEach(function (c) {
        atualizarLinha_('pedido_itens', c.linha.id, {
          qtd_aprovada: c.q, data_aprovacao: data, status: c.q === 0 ? STATUS_LINHA.RECUSADO : STATUS_LINHA.APROVADO
        });
      });
      anotarLinhas_(usuario, conferidas.map(function (c) {
        if (c.q === 0) return acaoDoPedido_(ACOES_PEDIDO.RECUSOU, c.linha, [['Pedida', c.linha.qtd_pedida]]);
        return acaoDoPedido_(ACOES_PEDIDO.APROVOU, c.linha, [['Pedida', c.linha.qtd_pedida], ['Aprovada', c.q]]);
      }));
      return { ok: true, mensagem: conferidas.length === 1 ? 'Aprovação registrada.' : 'Aprovação registrada em ' + conferidas.length + ' itens.' };
    });
  });
}

/** Registra uma entrega (parte ou o total que falta) de uma linha APROVADO ou PARCIAL. Não mexe no estoque. */
function registrarEntrega(token, pedidoItemId, quantidade, dataEntrega, idRequisicao) {
  var usuario = validarSessao_(token);
  conferirComprasLigadas_();
  return executarUmaVez_(idRequisicao, function () {
    return comBloqueio_(function () {
      var linha = linhaNoStatus_(pedidoItemId, [STATUS_LINHA.APROVADO, STATUS_LINHA.PARCIAL], 'Só item aprovado ou parcial recebe entrega.');
      var q = conferirQuantidade_(TIPOS.ENTRADA, quantidade);
      var entregue = entregueDaLinha_(linha.id);
      var falta = Number(linha.qtd_aprovada) - entregue;
      if (q > falta) throw new Error('Entrega de ' + q + ' passa do que falta entregar (' + falta + ').');
      var data = lerData_(dataEntrega, 'a data da entrega');
      if (data < linha.data_aprovacao) throw new Error('A data da entrega não pode ser antes da aprovação.');
      inserirLinha_('entregas', { pedido_item_id: Number(linha.id), data_entrega: data, quantidade: q, usuario_id: Number(usuario.id), ativo: SIM });
      var status = atualizarStatusDaLinha_(linha.id);
      anotarLinha_(usuario, acaoDoPedido_(ACOES_PEDIDO.ENTREGOU, linha, [['Entregue', q], ['Faltam', falta - q]]));
      return { ok: true, mensagem: 'Entrega registrada (' + (status === STATUS_LINHA.CONCLUIDO ? 'concluído' : 'parcial') + '). Lembre de registrar a chegada no estoque em Entrada.' };
    });
  });
}

/** Desfaz uma entrega registrada por engano e recalcula o status. */
function desfazerEntrega(token, entregaId) {
  var usuario = validarSessao_(token);
  conferirComprasLigadas_();
  return comBloqueio_(function () {
    var entrega = buscarPorId_('entregas', entregaId);
    if (!entrega || entrega.ativo !== SIM) throw new Error('Entrega não encontrada.');
    atualizarLinha_('entregas', entrega.id, { ativo: NAO });
    atualizarStatusDaLinha_(entrega.pedido_item_id);
    anotarLinha_(usuario, acaoDoPedido_(ACOES_PEDIDO.DESFEZ_ENTREGA, buscarPorId_('pedido_itens', entrega.pedido_item_id), [['Entrega desfeita', entrega.quantidade]]));
    return { ok: true, mensagem: 'Entrega desfeita.' };
  });
}

/** Cancela o que falta de uma linha PEDIDO, APROVADO ou PARCIAL. */
function cancelarLinha(token, pedidoItemId) {
  var usuario = validarSessao_(token);
  conferirComprasLigadas_();
  return comBloqueio_(function () {
    var linha = linhaNoStatus_(pedidoItemId, STATUS_ABERTOS, 'Só item em aberto pode ser cancelado.');
    atualizarLinha_('pedido_itens', linha.id, { status: STATUS_LINHA.CANCELADO });
    anotarLinha_(usuario, acaoDoPedido_(ACOES_PEDIDO.CANCELOU, linha, [['Situação', linha.status + ' → ' + STATUS_LINHA.CANCELADO]]));
    return { ok: true, mensagem: 'Item cancelado no pedido.' };
  });
}

/* ---------- Apoio ---------- */

function linhaNoStatus_(pedidoItemId, permitidos, mensagem) {
  var linha = buscarPorId_('pedido_itens', pedidoItemId);
  if (!linha) throw new Error('Item do pedido não encontrado.');
  if (permitidos.indexOf(linha.status) < 0) throw new Error(mensagem + ' Este está ' + linha.status + '.');
  return linha;
}

function entregueDaLinha_(pedidoItemId) {
  var total = 0;
  lerTabela_('entregas').forEach(function (e) {
    if (e.ativo === SIM && Number(e.pedido_item_id) === Number(pedidoItemId)) total += Number(e.quantidade);
  });
  return total;
}

/** Recalcula e grava o status da linha a partir das entregas ativas. */
function atualizarStatusDaLinha_(pedidoItemId) {
  var linha = buscarPorId_('pedido_itens', pedidoItemId);
  var status = statusDaLinha_(linha, entregueDaLinha_(linha.id));
  if (status !== linha.status) atualizarLinha_('pedido_itens', linha.id, { status: status });
  return status;
}

/** "2026-12-16" -> Date à meia-noite (fuso do script). Vazio = hoje. */
function lerData_(textoData, nome) {
  var t = texto_(textoData);
  var hoje = new Date();
  if (!t) return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  var partes = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!partes) throw new Error('Informe ' + nome + ' no formato dia/mês/ano.');
  var data = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  if (data.getMonth() !== Number(partes[2]) - 1) throw new Error('Data inválida em ' + nome + '.');
  if (data.getTime() > hoje.getTime()) throw new Error(nome.charAt(0).toUpperCase() + nome.slice(1) + ' não pode ser no futuro.');
  return data;
}

/**
 * D18: o bloco de compras (lista de compras, pedidos e sugestão de compra)
 * só funciona com "usar_compras" = sim no config. Desligado, nada é apagado: só fica escondido.
 */
function comprasLigadas_() {
  return chaveTexto_(lerConfig_().usar_compras) === SIM;
}

function conferirComprasLigadas_() {
  if (!comprasLigadas_()) throw new Error('As compras estão desligadas. Para usar, ligue em Cadastros > Configurações.');
}
