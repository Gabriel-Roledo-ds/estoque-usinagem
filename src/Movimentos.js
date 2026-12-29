/**
 * Movimentos.js
 * Registrar entrada, em uso, transferência, baixa e ajuste; estornar; detalhe do item.
 * As contas ficam em Calculos.js; aqui ficam as regras que dependem dos cadastros e a gravação.
 *
 * Caminho do dado: tela -> registrarMovimento(token, dados) -> validarSessao_ -> comBloqueio_ ->
 * montarMovimento_ (confere campos e cadastros) -> conferirComSaldo_ (Calculos.js, com o saldo da aba saldos)
 * -> inserirLinha_ (movimentos) -> gravarSaldoDoItem_ (Saldos.js, D26).
 */

var LINHAS_PARA_REPETIDO = 200; // um registro repetido (toque duplo, internet voltando) está sempre entre os últimos
var DIAS_DO_HISTORICO = 365;    // o detalhe do item mostra os últimos 12 meses (D26)

// Valores especiais que a tela manda (nunca são ids).
var ORIGEM_ESTOQUE = 'ESTOQUE';           // baixa que saiu do estoque
var NAO_IDENTIFICADO = 'NAO_IDENTIFICADO'; // máquina ou turno não identificados na baixa

/**
 * Registra um movimento (todos os tipos menos ESTORNO, que tem função própria).
 * dados = {tipo, item_id, quantidade, maquina_id, maquina_destino_id, maquina_uso_id, procedencia,
 *          turno, motivo, valor_unitario, observacao, id_requisicao}
 * Na baixa, maquina_id = 'ESTOQUE' quando a origem é o estoque.
 */
function registrarMovimento(token, dados) {
  var usuario = validarSessao_(token);
  dados = dados || {};
  return comBloqueio_(function () {
    var repetido = movimentoPorRequisicao_(dados.id_requisicao);
    if (repetido) return respostaMovimento_(repetido, 'Este registro já estava salvo.');
    var movimento = montarMovimento_(dados, usuario);
    var gravado = gravarMovimento_(movimento);
    // Entrada com outro valor: o cadastro do item passa a ter o preço novo (seção 3).
    var item = buscarPorId_('itens', movimento.item_id);
    if (movimento.tipo === TIPOS.ENTRADA && movimento.valor_unitario !== '' &&
      Number(movimento.valor_unitario) !== Number(item.valor_unitario === '' ? NaN : item.valor_unitario)) {
      var comPrecoNovo = atualizarLinha_('itens', item.id, { valor_unitario: movimento.valor_unitario });
      anotarCadastro_(usuario, 'itens', item, comPrecoNovo, ACOES_CADASTRO.EDITOU);
    }
    return respostaMovimento_(gravado, 'Registro salvo.');
  });
}

/**
 * Grava um movimento já conferido e atualiza o saldo pronto do item (D26). Chamar dentro do bloqueio.
 * O saldo vem da aba saldos: não precisa ler o histórico do item.
 */
function gravarMovimento_(movimento) {
  var depois = conferirComSaldo_(saldoDoItem_(movimento.item_id), movimento, tituloDoLocal_);
  var gravado = inserirLinha_('movimentos', movimento);
  gravarSaldoDoItem_(movimento.item_id, depois, gravado.id);
  return gravado;
}

/** Regra 7: o mesmo id_requisicao não grava duas vezes. Procura só nas últimas linhas (D26). */
function movimentoPorRequisicao_(idRequisicao) {
  var id = texto_(idRequisicao);
  if (!id) return null;
  var lista = ultimosMovimentos_(LINHAS_PARA_REPETIDO);
  for (var i = lista.length - 1; i >= 0; i--) {
    if (String(lista[i].id_requisicao) === id) return lista[i];
  }
  return null;
}

/** Confere os campos de cada tipo (seção 3) e monta a linha a gravar. */
function montarMovimento_(dados, usuario) {
  var tipo = texto_(dados.tipo).toUpperCase();
  if ([TIPOS.ENTRADA, TIPOS.EM_USO, TIPOS.TRANSFERENCIA, TIPOS.BAIXA, TIPOS.AJUSTE].indexOf(tipo) < 0) {
    throw new Error('Escolha o tipo de registro.');
  }
  var item = buscarPorId_('itens', dados.item_id);
  if (!item) throw new Error('Escolha o item.');
  if (item.ativo !== SIM) throw new Error('O item ' + item.descricao + ' está desativado. Reative em Cadastros para registrar.');

  var m = {
    data_hora: new Date(),
    tipo: tipo,
    item_id: Number(item.id),
    quantidade: conferirQuantidade_(tipo, dados.quantidade),
    maquina_id: '', maquina_destino_id: '', maquina_uso_id: '', procedencia: '', turno: '', motivo: '',
    valor_unitario: item.valor_unitario === '' ? '' : Number(item.valor_unitario),
    usuario_id: Number(usuario.id),
    estorno_de_id: '',
    observacao: texto_(dados.observacao),
    id_requisicao: texto_(dados.id_requisicao),
    origem: ORIGENS.NORMAL
  };

  if (tipo === TIPOS.ENTRADA && dados.valor_unitario !== undefined && texto_(dados.valor_unitario) !== '') {
    m.valor_unitario = conferirValor_(dados.valor_unitario);
  }
  if (tipo === TIPOS.EM_USO) {
    m.maquina_id = Number(localAtivo_(dados.maquina_id, 'a máquina ou o uso comum').id);
    m.procedencia = conferirProcedencia_(dados.procedencia);
  }
  if (tipo === TIPOS.TRANSFERENCIA) {
    m.maquina_id = Number(localExistente_(dados.maquina_id, 'a origem').id);
    m.maquina_destino_id = Number(localAtivo_(dados.maquina_destino_id, 'o destino').id);
  }
  if (tipo === TIPOS.BAIXA) montarBaixa_(m, dados, item);
  if (tipo === TIPOS.AJUSTE && !m.observacao) {
    throw new Error('No ajuste, explique o motivo na observação.');
  }
  return m;
}

/**
 * Baixa (seção 3): origem (estoque ou local), máquina onde estava sendo usada, turno e motivo.
 * Não há operador: a baixa fica atrelada à máquina (D16).
 */
function montarBaixa_(m, dados, item) {
  var origem = texto_(dados.maquina_id);
  if (!origem) throw new Error('Escolha a origem da baixa: o estoque ou o local onde a ferramenta estava.');
  var local = null;
  if (origem !== ORIGEM_ESTOQUE) {
    local = localExistente_(origem, 'a origem da baixa');
    m.maquina_id = Number(local.id);
  }
  // Máquina onde a ferramenta estava sendo usada.
  if (local && local.setor !== SETOR_USO_COMUM) {
    m.maquina_uso_id = Number(local.id);
  } else {
    var maquinaUso = texto_(dados.maquina_uso_id);
    if (!maquinaUso) throw new Error('Escolha a máquina onde a ferramenta estava sendo usada (ou "Não identificada").');
    if (maquinaUso && maquinaUso !== NAO_IDENTIFICADO) {
      var maquina = localExistente_(maquinaUso, 'a máquina');
      if (maquina.setor === SETOR_USO_COMUM) throw new Error('Escolha uma máquina, e não um local de uso comum.');
      m.maquina_uso_id = Number(maquina.id);
    }
  }
  m.turno = conferirTurno_(dados.turno);
  m.motivo = conferirMotivo_(dados.motivo, item);
}

function localExistente_(id, nome) {
  var local = buscarPorId_('maquinas', id);
  if (!local) throw new Error('Escolha ' + nome + '.');
  return local;
}

/** Regra 8: local desativado não recebe Em uso nem transferência. */
function localAtivo_(id, nome) {
  var local = localExistente_(id, nome);
  if (local.ativo !== SIM) throw new Error(local.titulo + ' está desativado.');
  return local;
}

function tituloDoLocal_(id) {
  var local = buscarPorId_('maquinas', id);
  return local ? String(local.titulo) : 'o local';
}

function conferirProcedencia_(valor) {
  var p = texto_(valor).toUpperCase();
  if (p !== PROCEDENCIAS.ESTOQUE && p !== PROCEDENCIAS.ENTRADA_DIRETA) {
    throw new Error('Escolha a origem: Estoque ou Entrada direta.');
  }
  return p;
}

/** Turno da baixa: dia, noite ou "não identificado". */
function conferirTurno_(turno) {
  var t = chaveTexto_(turno);
  if (TURNOS.indexOf(t) >= 0) return t;
  if (t === TURNO_NAO_IDENTIFICADO || t === chaveTexto_(NAO_IDENTIFICADO)) return TURNO_NAO_IDENTIFICADO;
  throw new Error('Escolha o turno: dia, noite ou não identificado.');
}

/** O motivo depende do item (D35): consumível = consumo ou extravio; ferramenta = desgaste, quebra ou extravio. */
function conferirMotivo_(motivo, item) {
  var t = chaveTexto_(motivo);
  var consumivel = ehConsumivel_(buscarPorId_('categorias', item.categoria_id));
  if ((consumivel ? MOTIVOS_CONSUMIVEL : MOTIVOS_FERRAMENTA).indexOf(t) < 0) {
    throw new Error('Escolha o motivo da baixa: ' + (consumivel ? 'consumo ou extravio.' : 'desgaste, quebra ou extravio.'));
  }
  return t;
}

/* ---------- Estorno (seção 5, regra 6) ---------- */

/** Anula um movimento errado. O estorno copia item, quantidade, locais e procedência do original. */
function estornarMovimento(token, movimentoId, observacao, idRequisicao) {
  var usuario = validarSessao_(token);
  return comBloqueio_(function () {
    var repetido = movimentoPorRequisicao_(idRequisicao);
    if (repetido) return respostaMovimento_(repetido, 'Este estorno já estava salvo.');
    var todos = lerTabela_('movimentos');
    var original = buscarPorId_('movimentos', movimentoId);
    var problema = motivoParaNaoEstornar_(original, todos);
    if (problema) throw new Error(problema);
    if (!texto_(observacao)) throw new Error('Explique na observação por que está estornando.');

    var estorno = {};
    ESQUEMA.movimentos.forEach(function (col) { estorno[col] = original[col]; });
    delete estorno.id;
    Object.assign(estorno, {
      data_hora: new Date(),
      tipo: TIPOS.ESTORNO,
      usuario_id: Number(usuario.id),
      estorno_de_id: Number(original.id),
      observacao: texto_(observacao),
      id_requisicao: texto_(idRequisicao),
      origem: ORIGENS.NORMAL
    });
    var doItem = todos.filter(function (m) { return Number(m.item_id) === Number(original.item_id); });
    conferirSaldos_(doItem, estorno, original, tituloDoLocal_);
    var gravado = inserirLinha_('movimentos', estorno);
    // O estorno pode mudar o último envio para um local: refaz o saldo do item pelo histórico dele.
    var saldo = saldosPorItem_(doItem.concat([gravado]))[String(Number(original.item_id))] || saldoVazio_();
    gravarSaldoDoItem_(original.item_id, saldo, gravado.id);
    return respostaMovimento_(gravado, 'Estorno salvo.');
  });
}

/** Resposta padrão depois de gravar: confirmação e novo saldo (seção 7), sem reler a planilha. */
function respostaMovimento_(movimento, mensagem) {
  var saldos = saldosAtuais_();
  var item = paraTela_(buscarPorId_('itens', movimento.item_id));
  completarItem_(item, saldos[String(Number(movimento.item_id))] || saldoVazio_(), nomesParaTela_().maquinas, lerConfig_());
  return {
    ok: true,
    mensagem: mensagem,
    movimento: paraTela_(movimento),
    saldo: saldoParaTela_(movimento.item_id, saldos),
    item: item // o item atualizado, para a tela trocar na lista sem buscar tudo de novo
  };
}

/**
 * Saldo de um item no formato da tela:
 * {item_id, estoque, em_uso, total, baixas, locais: [{maquina_id, titulo, setor, quantidade}]}
 */
function saldoParaTela_(itemId, saldos) {
  var saldo = (saldos || saldosAtuais_())[String(Number(itemId))] || saldoVazio_();
  var locais = Object.keys(saldo.locais).map(function (id) {
    var local = buscarPorId_('maquinas', id) || { titulo: '?', setor: '' };
    return { maquina_id: Number(id), titulo: String(local.titulo), setor: local.setor, quantidade: saldo.locais[id] };
  });
  return {
    item_id: Number(itemId), estoque: saldo.estoque, em_uso: totalEmUso_(saldo), total: estoqueTotal_(saldo),
    baixas: saldo.baixas, locais: locais
  };
}

/* ---------- Detalhe do item (tela Estoque, seção 7) ---------- */

/**
 * Em estoque, quantidade em cada local com data e responsável do último envio,
 * histórico e linhas de pedido em aberto de um item.
 */
function detalheItem(token, itemId) {
  validarSessao_(token);
  var item = buscarPorId_('itens', itemId);
  if (!item) throw new Error('Item não encontrado.');
  var config = lerConfig_();
  var desde = new Date(Date.now() - DIAS_DO_HISTORICO * UM_DIA_MS);
  var movimentos = lerMovimentosDesde_(desde).filter(function (m) { return Number(m.item_id) === Number(item.id); });
  var estornados = idsEstornados_(movimentos);
  var nomes = nomesParaTela_();
  var pronto = saldoDoItem_(item.id);
  var saldo = saldoParaTela_(item.id);

  saldo.locais.forEach(function (local) {
    var envio = pronto.envios[String(Number(local.maquina_id))]; // último envio, mesmo se for antigo (D26)
    if (envio) {
      local.ultimo_envio = dataParaTexto_(envio.data_hora, true);
      local.responsavel = nomes.usuarios[envio.usuario_id] || '';
    }
  });

  var historico = movimentos.slice().reverse().map(function (m) {
    var linha = paraTela_(m);
    linha.estornado = !!estornados[Number(m.id)];
    linha.pode_estornar = m.tipo !== TIPOS.ESTORNO && !linha.estornado;
    linha.maquina = nomes.maquinas[m.maquina_id] || '';
    linha.maquina_destino = nomes.maquinas[m.maquina_destino_id] || '';
    linha.maquina_uso = nomes.maquinas[m.maquina_uso_id] || '';
    linha.usuario = nomes.usuarios[m.usuario_id] || '';
    return linha;
  });

  var itemTela = paraTela_(item);
  itemTela.categoria = (buscarPorId_('categorias', item.categoria_id) || {}).nome || '';
  itemTela.indicador = indicadorEstoque_(saldo.total, item.estoque_minimo, margemDoItem_(item, config));
  return {
    item: itemTela, saldo: saldo, historico: historico, pedidos_abertos: linhasAbertasDoItem_(item.id),
    // Histórico só dos últimos 12 meses; os mais antigos abrem numa lista à parte (D26).
    historico_desde: dataParaTexto_(desde, false),
    tem_mais_antigos: pronto.primeiro !== null && pronto.primeiro < desde.getTime()
  };
}
