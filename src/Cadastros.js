/**
 * Cadastros.js
 * Categorias, itens, máquinas e uso comum e usuários:
 * incluir, editar, desativar e reativar. Nada é apagado: o cadastro fica com ativo = "não".
 * Também carrega tudo o que a tela precisa ao abrir (carregarDados) e grava as Configurações.
 */

// Tabelas que a tela de Cadastros pode alterar.
var TABELAS_CADASTRO = ['categorias', 'itens', 'maquinas', 'usuarios'];

/**
 * Carrega tudo o que a tela precisa ao abrir, numa chamada só:
 * usuário da sessão, config, cadastros e os itens já com saldo, local e valor.
 */
function carregarDados(token) {
  var usuario = validarSessao_(token);
  var config = lerConfig_();
  var resposta = {
    usuario: { id: Number(usuario.id), nome: usuario.nome, admin: ehAdministrador_(usuario.id) },
    setores: SETORES,
    setor_uso_comum: SETOR_USO_COMUM,
    config: config,
    pedidos_aguardando: linhasAguardandoEntrega_(),
    pedidos_abertos: contarPedidosAbertos_(lerTabela_('pedido_itens')),
    painel: painelParaTela_(config),
    carregado_em: Date.now()
  };
  TABELAS_CADASTRO.forEach(function (tabela) {
    resposta[tabela] = lerTabela_(tabela).map(function (registro) { return cadastroParaTela_(tabela, registro); });
  });
  completarItensParaTela_(resposta.itens, config);
  return resposta;
}

/** Um cadastro como a tela recebe. */
function cadastroParaTela_(tabela, registro) {
  if (tabela === 'categorias') return categoriaParaTela_(registro);
  if (tabela === 'usuarios') return usuarioParaTela_(registro);
  return paraTela_(registro);
}

/** Usuário sem o e-mail completo, que nunca sai do servidor. */
function usuarioParaTela_(usuario) {
  return Object.assign(paraTela_(usuario), { email: mascararEmail_(usuario.email), admin: ehAdministrador_(usuario.id) ? SIM : NAO });
}

/** Categoria com "consumivel" sempre preenchido, também numa planilha antiga, sem essa coluna. */
function categoriaParaTela_(categoria) {
  return Object.assign(paraTela_(categoria), { consumivel: ehConsumivel_(categoria) ? SIM : NAO });
}

/** Números do painel do Início. As datas já saem em texto "aaaa-mm-dd". */
function painelParaTela_(config) {
  var hoje = new Date();
  return calcularPainel_(lerMovimentosDesde_(inicioDosRecentes_(config, hoje)), config, hoje);
}

var SEGUNDOS_DO_PAINEL_DO_ANO = 600;

/**
 * Números do ano do Início: ver calcularPainelDoAno_. Chamada separada de carregarDados,
 * porque lê 12 meses de movimentos: assim abrir o app não fica mais lento.
 * A resposta fica guardada por até 10 minutos. refazer = true ("Atualizar números") não usa a guardada.
 */
function painelDoAno(token, refazer) {
  validarSessao_(token);
  var hoje = new Date();
  var config = lerConfig_();
  var cache = CacheService.getScriptCache();
  var chave = chaveDoPainelDoAno_(config, hoje);
  var guardado = refazer ? null : cache.get(chave);
  if (guardado) return JSON.parse(guardado);
  var painel = calcularPainelDoAno_(lerMovimentosDesde_(inicioDosDozeMeses_(hoje)), config, hoje);
  cache.put(chave, JSON.stringify(painel), SEGUNDOS_DO_PAINEL_DO_ANO);
  return painel;
}

/**
 * Muda a cada registro novo (número e hora do último), a cada dia e com "incluir_simulado": aí a conta é refeita.
 * Ao mudar os campos da resposta, mude também o nome "painel_do_ano": a guardada pode estar no formato antigo.
 */
function chaveDoPainelDoAno_(config, hoje) {
  var ultimo = ultimoMovimento_();
  return ['painel_do_ano', ultimo ? ultimo.id + '-' + new Date(ultimo.data_hora).getTime() : 0, diaDe_(hoje),
    origensDeRelatorio_(config).length].join('_');
}

/**
 * Desde quando o Início e o Estoque precisam dos movimentos: o mais antigo entre 90 dias
 * (quadros e "Parado"), a janela de consumo (cobertura) e o início do mês anterior (comparação do painel).
 */
function inicioDosRecentes_(config, hoje) {
  var dias = Math.max(DIAS_PARADO, Number(config.janela_consumo_dias) || 0, 90);
  var porDias = new Date(hoje).getTime() - (dias + 1) * UM_DIA_MS;
  var mesAnterior = inicioDoMes_(ultimosMeses_(hoje, 2)[0]).getTime();
  return new Date(Math.min(porDias, mesAnterior));
}

/** Linhas de pedido aprovadas ou parciais (quadro do Início). */
function linhasAguardandoEntrega_() {
  return lerTabela_('pedido_itens').filter(function (l) {
    return l.status === STATUS_LINHA.APROVADO || l.status === STATUS_LINHA.PARCIAL;
  }).length;
}

/**
 * Acrescenta aos itens o que a tela mostra: em estoque, em uso por local, estoque total,
 * indicador do mínimo e valores.
 */
function completarItensParaTela_(itens, config) {
  var base = baseJustificativa_(inicioDosRecentes_(config, new Date())); // saldos, movimentos recentes e prazos, lidos uma vez só
  var titulos = nomesParaTela_().maquinas;
  itens.forEach(function (item) {
    var k = String(Number(item.id));
    completarItem_(item, base.saldos[k] || saldoVazio_(), titulos, config);
    completarIndicadores_(item, base);
  });
}

/**
 * Cobertura em dias, prazo de entrega e se o item está parado.
 * A cobertura usa a mesma conta da Sugestão de compra, também com as compras desligadas.
 */
function completarIndicadores_(item, base) {
  var k = String(Number(item.id));
  var conta = contaDoItem_(item, base);
  item.cobertura_dias = coberturaAtual_(conta);
  item.prazo_dias = conta.prazo_entrega;
  item.periodo_dias = conta.periodo; // prazo + intervalo entre pedidos
  item.parado = situacaoDoItem_(base.movimentosPorItem[k] || [], base.saldos[k] || saldoVazio_(), base.hoje).parado;
}

function completarItem_(item, saldo, titulos, config) {
  item.estoque = saldo.estoque;
  item.em_uso = totalEmUso_(saldo);
  item.total = estoqueTotal_(saldo);
  item.locais = Object.keys(saldo.locais).map(function (id) {
    return { maquina_id: Number(id), quantidade: saldo.locais[id] };
  });
  // Coluna "Em uso" da tela de Estoque: só os títulos (ex.: "D600, Uso comum").
  item.locais_texto = item.locais.map(function (l) { return String(titulos[l.maquina_id] || '?'); }).join(', ');
  item.indicador = indicadorEstoque_(item.total, item.estoque_minimo, margemDoItem_(item, config));
  item.valor_estoque = valorDe_(item.estoque, item.valor_unitario);
  item.valor_em_uso = valorDe_(item.em_uso, item.valor_unitario);
  item.valor_total = valorDe_(item.total, item.valor_unitario);
  return item;
}

/**
 * Inclui (sem id) ou edita (com id) um cadastro.
 * Exemplo: salvarCadastro(token, 'maquinas', {titulo: 'D600', setor: 'Torno CNC'})
 * original (só ao editar) = os campos como estavam quando o formulário abriu; ver juntarEdicao_.
 */
function salvarCadastro(token, tabela, registro, idRequisicao, original) {
  var usuario = validarSessao_(token);
  conferirTabelaCadastro_(tabela);
  registro = registro || {};
  return executarUmaVez_(idRequisicao, function () {
    var resposta = comBloqueio_(function () {
      if (tabela === 'usuarios') conferirAdministrador_(usuario);
      var antes = registro.id ? buscarPorId_(tabela, registro.id) : null;
      if (registro.id && !antes) throw new Error('Cadastro não encontrado.');
      if (tabela === 'usuarios' && antes) {
        // O formulário não recebe o e-mail: vazio = manter o atual.
        registro = Object.assign({}, registro, { email: texto_(registro.email) || antes.email });
        original = original && { nome: original.nome };
      }
      var agora = antes && tabela === 'categorias' ? categoriaParaTela_(antes) : antes;
      var limpo = validarCadastro_(tabela, juntarEdicao_(tabela, agora, registro, original), usuario);
      var gravado;
      if (antes) {
        gravado = atualizarLinha_(tabela, registro.id, limpo);
      } else {
        limpo.ativo = SIM;
        gravado = inserirLinha_(tabela, limpo);
      }
      if (tabela === 'categorias' || tabela === 'usuarios') completarCabecalho_(tabela); // uma planilha antiga pode não ter as colunas mais novas
      anotarCadastro_(usuario, tabela, antes, gravado, antes ? ACOES_CADASTRO.EDITOU : ACOES_CADASTRO.CADASTROU);
      var tela = cadastroParaTela_(tabela, gravado);
      if (tabela === 'itens') {
        completarItem_(tela, saldosAtuais_()[String(Number(gravado.id))] || saldoVazio_(), nomesParaTela_().maquinas, lerConfig_());
      }
      return { ok: true, mensagem: 'Cadastro salvo.', registro: tela };
    });
    // Fora do bloqueio: enviar e-mail demora, e os outros não precisam esperar.
    if (tabela === 'usuarios' && !registro.id) {
      resposta.mensagem = 'Acesso concedido. ' + avisarAcesso_(buscarPorId_('usuarios', resposta.registro.id));
    }
    return resposta;
  });
}

function desativarCadastro(token, tabela, id) {
  var usuario = validarSessao_(token);
  conferirTabelaCadastro_(tabela);
  return comBloqueio_(function () {
    if (tabela === 'usuarios') conferirAdministrador_(usuario);
    var atual = buscarPorId_(tabela, id);
    if (!atual) throw new Error('Cadastro não encontrado.');
    conferirPodeDesativar_(tabela, atual, usuario);
    var gravado = atualizarLinha_(tabela, id, { ativo: NAO });
    anotarCadastro_(usuario, tabela, atual, gravado, ACOES_CADASTRO.DESATIVOU);
    if (tabela === 'usuarios') encerrarSessoesDoUsuario_(atual.id); // a pessoa perde o acesso na hora
    return { ok: true, mensagem: tabela === 'usuarios' ? 'Acesso retirado.' : 'Cadastro desativado.', registro: cadastroParaTela_(tabela, gravado) };
  });
}

function reativarCadastro(token, tabela, id) {
  var usuario = validarSessao_(token);
  conferirTabelaCadastro_(tabela);
  var resposta = comBloqueio_(function () {
    if (tabela === 'usuarios') conferirAdministrador_(usuario);
    var atual = buscarPorId_(tabela, id);
    if (!atual) throw new Error('Cadastro não encontrado.');
    if (tabela === 'itens') {
      var categoria = buscarPorId_('categorias', atual.categoria_id);
      if (!categoria || categoria.ativo !== SIM) throw new Error('Reative primeiro a categoria deste item.');
    }
    var gravado = atualizarLinha_(tabela, id, { ativo: SIM });
    anotarCadastro_(usuario, tabela, atual, gravado, ACOES_CADASTRO.REATIVOU);
    return { ok: true, mensagem: 'Cadastro reativado.', registro: cadastroParaTela_(tabela, gravado) };
  });
  if (tabela === 'usuarios') resposta.mensagem = 'Acesso devolvido. ' + avisarAcesso_(buscarPorId_('usuarios', id));
  return resposta;
}

/**
 * Passa a administração para outro usuário ativo. Quem passou deixa de ser administrador.
 * Marca o novo antes de desmarcar o antigo: se algo parar no meio, sempre sobra um administrador.
 */
function passarAdministracao(token, usuarioId) {
  var usuario = validarSessao_(token);
  return comBloqueio_(function () {
    conferirAdministrador_(usuario);
    var novo = buscarPorId_('usuarios', usuarioId);
    if (!novo || novo.ativo !== SIM) throw new Error('Escolha um usuário com acesso.');
    if (ehAdministrador_(novo.id)) throw new Error('Este usuário já é o administrador.');
    completarCabecalho_('usuarios'); // planilha de antes da coluna
    var gravado = atualizarLinha_('usuarios', novo.id, { admin: SIM });
    lerTabela_('usuarios').forEach(function (u) {
      if (u.admin === SIM && Number(u.id) !== Number(novo.id)) atualizarLinha_('usuarios', u.id, { admin: NAO });
    });
    anotarLinha_(usuario, { tabela: 'usuarios', registro_id: Number(novo.id), nome: gravado.nome,
      acao: ACOES_CADASTRO.ADMINISTRADOR, mudancas: 'Administrador: ' + usuario.nome + ' → ' + gravado.nome });
    return { ok: true, mensagem: gravado.nome + ' agora administra os acessos.',
      usuarios: lerTabela_('usuarios').map(usuarioParaTela_) };
  });
}

/**
 * Tela Configurações: estoque mínimo padrão e margem de alerta padrão.
 * valores = {estoque_minimo_padrao, margem_alerta, usar_compras ('sim' ou 'não'; opcional)}
 * original = os mesmos campos como estavam quando a tela abriu; ver juntarEdicao_.
 */
function salvarConfiguracoes(token, valores, original) {
  var usuario = validarSessao_(token);
  valores = valores || {};
  return comBloqueio_(function () {
    var antes = Object.assign({}, lerConfig_());
    valores = juntarEdicao_('configuracoes', antes, valores, original);
    ['estoque_minimo_padrao', 'margem_alerta'].forEach(function (chave) {
      var t = texto_(valores[chave]);
      if (!/^\d+$/.test(t)) throw new Error('Os valores das configurações devem ser números inteiros, zero ou maiores.');
      gravarConfig_(chave, Number(t));
    });
    if (valores.usar_compras !== undefined) {
      var compras = chaveTexto_(valores.usar_compras);
      if (compras !== SIM && compras !== NAO) throw new Error('Escolha se as compras ficam ligadas: sim ou não.');
      gravarConfig_('usar_compras', compras);
    }
    anotarCadastro_(usuario, 'configuracoes', antes, lerConfig_(), ACOES_CADASTRO.EDITOU);
    return { ok: true, mensagem: 'Configurações salvas.', config: lerConfig_() };
  });
}

/* ---------- Duas pessoas editando o mesmo cadastro ---------- */

/**
 * Junta o que a pessoa mudou com o que está na planilha agora.
 * Compara três valores de cada campo: original (quando o formulário abriu), novo (digitado) e atual (planilha).
 * - a pessoa não mexeu no campo: fica o atual, mesmo que outra pessoa tenha mudado;
 * - só ela mexeu: fica o novo;
 * - as duas mexeram, com valores diferentes: recusa tudo. A tela reconhece o "MUDOU:" e busca os dados de novo.
 */
function juntarEdicao_(tabela, atual, novo, original) {
  if (!atual || !original) return novo;
  var junto = Object.assign({}, novo);
  var conflitos = [];
  Object.keys(NOMES_DAS_COLUNAS[tabela]).forEach(function (coluna) {
    if (original[coluna] === undefined || novo[coluna] === undefined) return;
    if (mesmoValorDaColuna_(coluna, novo[coluna], original[coluna])) {
      junto[coluna] = atual[coluna];
    } else if (!mesmoValorDaColuna_(coluna, atual[coluna], original[coluna]) && !mesmoValorDaColuna_(coluna, atual[coluna], novo[coluna])) {
      conflitos.push(NOMES_DAS_COLUNAS[tabela][coluna] + ' agora é ' + (valorNoHistorico_(coluna, atual) || 'vazio'));
    }
  });
  if (conflitos.length) {
    throw new Error('MUDOU: Outra pessoa mudou este cadastro enquanto você editava: ' + conflitos.join('; ') +
      '. Nada foi gravado. Abra de novo e refaça a sua mudança.');
  }
  return junto;
}

/** "10,00" digitado e 10 da planilha são o mesmo valor. */
function mesmoValorDaColuna_(coluna, a, b) {
  if (coluna === 'valor_unitario') return conferirValor_(a) === conferirValor_(b);
  if (coluna === 'email') return chaveTexto_(a) === chaveTexto_(b);
  return texto_(a) === texto_(b);
}

/* ---------- Validações de cada cadastro ---------- */

function conferirTabelaCadastro_(tabela) {
  if (TABELAS_CADASTRO.indexOf(tabela) < 0) throw new Error('Cadastro inválido.');
}

/** Devolve só as colunas que a tela pode alterar, já conferidas. */
function validarCadastro_(tabela, r, usuario) {
  var id = r.id ? Number(r.id) : null;
  if (tabela === 'categorias') {
    var nome = texto_(r.nome);
    if (!nome) throw new Error('Informe o nome.');
    conferirUnico_(tabela, 'nome', nome, id, 'Já existe uma categoria com este nome.');
    var dadosCategoria = { nome: nome };
    if (r.consumivel !== undefined || !id) dadosCategoria.consumivel = chaveTexto_(r.consumivel) === SIM ? SIM : NAO;
    return dadosCategoria;
  }
  if (tabela === 'maquinas') return validarMaquina_(r, id);
  if (tabela === 'usuarios') {
    var nomeUsuario = texto_(r.nome);
    var email = chaveTexto_(r.email);
    if (!nomeUsuario) throw new Error('Informe o nome.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Informe um e-mail válido.');
    conferirUnico_('usuarios', 'email', email, id, 'Já existe um usuário com este e-mail.');
    return { nome: nomeUsuario, email: email };
  }
  if (tabela === 'itens') return validarItem_(r, id);
  throw new Error('Cadastro inválido.');
}

/** Máquina ou local de uso comum: título único e setor da lista. */
function validarMaquina_(r, id) {
  var titulo = texto_(r.titulo);
  if (!titulo) throw new Error('Informe o título da máquina (ex.: D600).');
  if (SETORES.indexOf(r.setor) < 0) throw new Error('Escolha o setor: ' + SETORES.join(', ') + '.');
  conferirUnico_('maquinas', 'titulo', titulo, id, 'Já existe uma máquina ou local com este título.');
  return { titulo: titulo, setor: r.setor };
}

function validarItem_(r, id) {
  var codigo = texto_(r.codigo);
  var descricao = texto_(r.descricao);
  if (!descricao) throw new Error('Informe a descrição padronizada do item.');
  var categoria = buscarPorId_('categorias', r.categoria_id);
  if (!categoria) throw new Error('Escolha a categoria do item.');
  if (categoria.ativo !== SIM) throw new Error('A categoria escolhida está desativada.');
  if (codigo) conferirUnico_('itens', 'codigo', codigo, id, 'Já existe um item com o código ' + codigo + '.');
  var minimo = texto_(r.estoque_minimo);
  if (minimo === '' && !id && r.estoque_minimo === undefined) minimo = String(lerConfig_().estoque_minimo_padrao);
  var margem = texto_(r.margem_alerta);
  var dados = {
    codigo: codigo,
    categoria_id: Number(categoria.id),
    descricao: descricao,
    fornecedor: texto_(r.fornecedor),
    estoque_minimo: inteiroOuVazio_(minimo, 'O estoque mínimo'),
    margem_alerta: inteiroOuVazio_(margem, 'A margem de alerta'),
    valor_unitario: conferirValor_(r.valor_unitario)
  };
  if (r.foto_id !== undefined) dados.foto_id = texto_(r.foto_id);
  return dados;
}

/** "" fica vazio; senão precisa ser inteiro zero ou maior. */
function inteiroOuVazio_(texto, nome) {
  if (texto === '') return '';
  if (!/^\d+$/.test(texto)) throw new Error(nome + ' deve ser um número inteiro, zero ou maior.');
  return Number(texto);
}

/** Recusa valor repetido na coluna, sem diferenciar maiúsculas (inclui cadastros desativados). */
function conferirUnico_(tabela, coluna, valor, idAtual, mensagem) {
  var chave = chaveTexto_(valor);
  var repetido = lerTabela_(tabela).some(function (linha) {
    return chaveTexto_(linha[coluna]) === chave && Number(linha.id) !== Number(idAtual);
  });
  if (repetido) throw new Error(mensagem);
}

/** Recusa desativar o que ainda está em uso: item com saldo, local com ferramentas, categoria com itens ativos. */
function conferirPodeDesativar_(tabela, atual, usuario) {
  if (tabela === 'usuarios' && Number(atual.id) === Number(usuario.id)) {
    throw new Error('Você não pode desativar o seu próprio usuário.');
  }
  if (tabela === 'categorias') {
    var temItens = lerTabela_('itens').some(function (i) {
      return Number(i.categoria_id) === Number(atual.id) && i.ativo === SIM;
    });
    if (temItens) throw new Error('Esta categoria tem itens ativos. Desative ou mude a categoria deles antes.');
  }
  if (tabela === 'itens') {
    var saldo = saldosAtuais_()[String(Number(atual.id))] || saldoVazio_();
    if (estoqueTotal_(saldo) !== 0) {
      throw new Error('Este item tem ' + saldo.estoque + ' em estoque e ' + totalEmUso_(saldo) +
        ' em uso. Só é possível desativar com tudo zerado.');
    }
    var aberto = lerTabela_('pedido_itens').some(function (l) {
      return Number(l.item_id) === Number(atual.id) && STATUS_ABERTOS.indexOf(l.status) >= 0;
    });
    if (aberto) {
      throw new Error('Este item tem pedido em aberto. Conclua ou cancele o item no pedido antes de desativar.' +
        (comprasLigadas_() ? '' : ' As compras estão desligadas: ligue em Configurações para ver os pedidos.'));
    }
  }
  if (tabela === 'maquinas') {
    var saldos = saldosAtuais_();
    var noLocal = 0;
    Object.keys(saldos).forEach(function (itemId) {
      noLocal += saldos[itemId].locais[String(Number(atual.id))] || 0;
    });
    if (noLocal > 0) {
      throw new Error(atual.titulo + ' tem ' + noLocal + ' ferramenta(s). Dê baixa ou transfira antes de desativar.');
    }
  }
}

/**
 * Evita gravar duas vezes a mesma requisição (toque duplo ou internet caindo e voltando).
 * Guarda a resposta por 6 horas no CacheService.
 */
function executarUmaVez_(idRequisicao, funcao) {
  if (!idRequisicao) return funcao();
  var cache = CacheService.getScriptCache();
  var chave = 'req_' + String(idRequisicao).substring(0, 100);
  var anterior = cache.get(chave);
  if (anterior) return JSON.parse(anterior);
  var resposta = funcao();
  cache.put(chave, JSON.stringify(resposta), 6 * 60 * 60);
  return resposta;
}
