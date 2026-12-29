/**
 * Historico.js
 * Histórico (D40, D49): guarda quem mexeu em cadastros, pedidos e acessos, com o antes e o depois,
 * e monta a lista da tela Histórico, que junta isso com os registros de movimentos.
 *
 * A aba "historico_cadastros" só cresce: nenhuma linha é alterada. Ela é criada sozinha na primeira gravação.
 */

var ACOES_CADASTRO = { CADASTROU: 'CADASTROU', EDITOU: 'EDITOU', DESATIVOU: 'DESATIVOU', REATIVOU: 'REATIVOU',
  ADMINISTRADOR: 'ADMINISTRADOR', ENTROU: 'ENTROU', SAIU: 'SAIU' }; // acessos (D48, D49)
var ACOES_PEDIDO = { PEDIU: 'PEDIU', APROVOU: 'APROVOU', RECUSOU: 'RECUSOU', CANCELOU: 'CANCELOU',
  ENTREGOU: 'ENTREGOU', DESFEZ_ENTREGA: 'DESFEZ_ENTREGA' };

// O que entra em "mudancas", com o nome que aparece na tela. Coluna fora desta lista não é anotada
// ("ativo" já é dito pela ação).
var NOMES_DAS_COLUNAS = {
  itens: { codigo: 'Código', descricao: 'Descrição', categoria_id: 'Categoria', fornecedor: 'Fornecedor',
    estoque_minimo: 'Estoque mínimo', margem_alerta: 'Margem de alerta', valor_unitario: 'Valor unitário', foto_id: 'Foto' },
  maquinas: { titulo: 'Título', setor: 'Setor' },
  categorias: { nome: 'Nome', consumivel: 'Consumível' },
  usuarios: { nome: 'Nome', email: 'E-mail' },
  configuracoes: { estoque_minimo_padrao: 'Estoque mínimo padrão', margem_alerta: 'Margem de alerta', usar_compras: 'Compras ligadas' }
};
var COLUNA_DO_NOME = { itens: 'descricao', maquinas: 'titulo', categorias: 'nome', usuarios: 'nome' };

/* ---------- Guardar ---------- */

/**
 * Anota uma ação num cadastro. Chamar dentro do bloqueio, depois de gravar o cadastro.
 * antes = registro como estava (null ao cadastrar); depois = registro como ficou.
 * Não anota nada se nada mudou.
 */
function anotarCadastro_(usuario, tabela, antes, depois, acao) {
  var mudancas = descreverMudancas_(tabela, antes, depois);
  var trocouAtivo = antes && antes.ativo !== depois.ativo;
  if (antes && !mudancas && !trocouAtivo) return;
  anotarLinha_(usuario, { tabela: tabela, registro_id: depois.id === undefined ? '' : depois.id,
    nome: tabela === 'configuracoes' ? 'Configurações' : depois[COLUNA_DO_NOME[tabela]], acao: acao, mudancas: mudancas });
}

function anotarLinha_(usuario, linha) { anotarLinhas_(usuario, [linha]); }

/** Várias ações de uma vez, numa gravação só. */
function anotarLinhas_(usuario, linhas) {
  garantirAbaHistorico_();
  inserirLinhas_('historico_cadastros', linhas.map(function (linha) {
    return Object.assign({ data_hora: new Date(), usuario_id: Number(usuario.id) }, linha);
  }));
}

/** Entrou ou saiu do app. Uma falha aqui não impede ninguém de entrar nem de sair. */
function anotarAcesso_(usuario, acao) {
  try {
    comBloqueio_(function () {
      anotarLinha_(usuario, { tabela: 'usuarios', registro_id: Number(usuario.id), nome: usuario.nome, acao: acao, mudancas: '' });
    });
  } catch (erro) {
    Logger.log('Falha ao anotar o acesso: ' + erro);
  }
}

/**
 * A linha de uma ação num item de pedido. linha = linha de pedido_itens;
 * detalhes = pares [nome, valor] que aparecem na ficha.
 */
function acaoDoPedido_(acao, linha, detalhes) {
  var item = buscarPorId_('itens', linha.item_id) || {};
  return { tabela: 'pedidos', registro_id: Number(linha.id), nome: texto_(item.descricao), acao: acao,
    mudancas: textoDosDetalhes_([['Pedido', linha.pedido_id]].concat(detalhes)) };
}

/** [['Pedido', 3], ['Pedida', 20]] -> "Pedido: 3" e "Pedida: 20", uma por linha. */
function textoDosDetalhes_(pares) {
  return pares.map(function (par) { return par[0] + ': ' + par[1]; }).join('\n');
}

/** Planilha de antes da D40: cria a aba. */
function garantirAbaHistorico_() {
  var ss = planilha_();
  if (!ss.getSheetByName('historico_cadastros')) criarAba_(ss, 'historico_cadastros', ESQUEMA.historico_cadastros);
}

/**
 * Uma linha de texto por coluna que mudou: "Estoque mínimo: 5 → 8".
 * Ao cadastrar (antes = null), os valores preenchidos: "Estoque mínimo: 5".
 */
function descreverMudancas_(tabela, antes, depois) {
  var nomes = NOMES_DAS_COLUNAS[tabela];
  return Object.keys(nomes).map(function (coluna) {
    var novo = valorNoHistorico_(coluna, depois);
    if (!antes) return novo ? nomes[coluna] + ': ' + novo : '';
    if (coluna === 'foto_id') return texto_(antes.foto_id) === texto_(depois.foto_id) ? '' : 'Foto: ' + (antes.foto_id ? 'trocada' : 'incluída');
    var velho = valorNoHistorico_(coluna, antes);
    if (coluna === 'email' && chaveTexto_(antes.email) === chaveTexto_(depois.email)) return '';
    if (coluna !== 'email' && velho === novo) return ''; // dois e-mails diferentes podem ter a mesma máscara
    return nomes[coluna] + ': ' + (velho || 'vazio') + ' → ' + (novo || 'vazio');
  }).filter(function (linha) { return linha; }).join('\n');
}

/** O valor de uma coluna como a pessoa lê, numa linha só. A foto nunca mostra o ID do arquivo. */
function valorNoHistorico_(coluna, registro) {
  var valor = registro[coluna];
  if (coluna === 'consumivel') return ehConsumivel_(registro) ? SIM : NAO;
  if (vazio_(valor)) return '';
  if (coluna === 'foto_id') return 'incluída';
  if (coluna === 'email') return mascararEmail_(valor);
  if (coluna === 'categoria_id') return texto_((buscarPorId_('categorias', valor) || {}).nome) || '?';
  if (coluna === 'valor_unitario') return 'R$ ' + Number(valor).toFixed(2).replace('.', ',');
  return texto_(valor).replace(/\s+/g, ' ');
}

/* ---------- Mostrar ---------- */

/**
 * Lista da tela Histórico: tudo o que foi feito, do mais novo para o mais antigo.
 * filtro = {mostrar: '' (tudo), 'registros', 'cadastros', 'pedidos' ou 'acessos', inicio, fim, usuario_id,
 *           tipo, item_id, local_id (só registros), tabela (só cadastros), acao (menos registros)}
 * Devolve {total, mostrando, quantidade, valor, dias, linhas}:
 * - dias: [{dia, registro, cadastro, pedido, acesso}], quantas ações de cada espécie, sempre completo;
 * - linhas: as 500 mais novas; cada uma tem especie = 'registro', 'cadastro', 'pedido' ou 'acesso'.
 */
function listarHistorico(token, filtro) {
  validarSessao_(token);
  filtro = filtro || {};
  var achados = { lista: [], quantidade: 0, valor: 0 };
  if (!filtro.mostrar || filtro.mostrar === 'registros') {
    achados = registrosDoFiltro_({ inicio: filtro.inicio, fim: filtro.fim, usuario_id: filtro.usuario_id,
      tipo: filtro.tipo, item_id: filtro.item_id, local_id: filtro.local_id });
  }
  var anotadas = filtro.mostrar === 'registros' ? [] : acoesAnotadas_(filtro);
  var total = achados.lista.length + anotadas.length;
  var linhas = achados.lista.slice(0, LIMITE_REGISTROS).map(function (m) {
    return Object.assign({ especie: 'registro' }, fichaParaTela_(m, achados.nomes, achados.codigos));
  }).concat(anotadas.slice(0, LIMITE_REGISTROS).map(acaoParaTela_));
  linhas.sort(function (a, b) { return a.data_hora < b.data_hora ? 1 : a.data_hora > b.data_hora ? -1 : 0; });
  linhas = linhas.slice(0, LIMITE_REGISTROS);
  return { total: total, mostrando: linhas.length, quantidade: achados.quantidade, valor: achados.valor,
    dias: contarPorDia_(achados.lista, anotadas), linhas: linhas };
}

/** As ações da aba que passam no filtro, da mais nova para a mais antiga. */
function acoesAnotadas_(filtro) {
  if (!planilha_().getSheetByName('historico_cadastros')) return []; // planilha de antes da D40
  var periodo = periodoDoFiltro_(filtro);
  return lerTabela_('historico_cadastros').filter(function (l) {
    var quando = new Date(l.data_hora);
    return (!periodo.inicio || quando >= periodo.inicio) && (!periodo.fim || quando <= periodo.fim) &&
      (!filtro.usuario_id || Number(l.usuario_id) === Number(filtro.usuario_id)) &&
      (!filtro.tabela || l.tabela === filtro.tabela) && (!filtro.acao || l.acao === filtro.acao) &&
      apareceNaEscolha_(l, filtro.mostrar);
  }).reverse();
}

/** 'pedido', 'acesso' ou 'cadastro', conforme a tabela da ação. */
function especieDaAcao_(linha) {
  if (linha.tabela === 'pedidos') return 'pedido';
  return linha.tabela === 'usuarios' ? 'acesso' : 'cadastro';
}

/** Em Tudo, entradas e saídas do app não aparecem: encobririam o que mudou no estoque (D49). */
function apareceNaEscolha_(linha, mostrar) {
  if (mostrar) return especieDaAcao_(linha) + 's' === mostrar;
  return linha.acao !== ACOES_CADASTRO.ENTROU && linha.acao !== ACOES_CADASTRO.SAIU;
}

function acaoParaTela_(linha) {
  var usuario = buscarPorId_('usuarios', linha.usuario_id) || { nome: '' };
  var tela = Object.assign({ especie: especieDaAcao_(linha) }, paraTela_(linha), { usuario: usuario.nome });
  if (linha.tabela === 'usuarios') tela.mudancas = mascararEmails_(linha.mudancas); // as de antes da D48 têm o e-mail completo
  return tela;
}

/** Quantas ações de cada espécie em cada dia, do dia mais novo para o mais antigo. */
function contarPorDia_(registros, anotadas) {
  var dias = {};
  var somar = function (dataHora, especie) {
    var dia = diaEmTexto_(new Date(dataHora));
    if (!dias[dia]) dias[dia] = { dia: dia, registro: 0, cadastro: 0, pedido: 0, acesso: 0 };
    dias[dia][especie]++;
  };
  registros.forEach(function (m) { somar(m.data_hora, 'registro'); });
  anotadas.forEach(function (l) { somar(l.data_hora, especieDaAcao_(l)); });
  return Object.keys(dias).sort().reverse().map(function (dia) { return dias[dia]; });
}

/** "2026-12-29". Feita à mão porque Utilities.formatDate é lenta para milhares de datas. */
function diaEmTexto_(data) {
  var doisDigitos = function (n) { return (n < 10 ? '0' : '') + n; };
  return data.getFullYear() + '-' + doisDigitos(data.getMonth() + 1) + '-' + doisDigitos(data.getDate());
}
