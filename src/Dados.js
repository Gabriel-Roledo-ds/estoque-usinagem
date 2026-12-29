/**
 * Dados.js
 * Ler e gravar nas abas da planilha. Cada aba é uma tabela (seção 2 da especificação).
 * Só este arquivo conversa diretamente com o SpreadsheetApp.
 */

// Colunas de cada aba, na ordem da especificação (seção 2).
var ESQUEMA = {
  categorias: ['id', 'nome', 'ativo', 'consumivel'], // consumivel (D35): no fim, para não desalinhar planilhas antigas
  itens: ['id', 'codigo', 'categoria_id', 'descricao', 'fornecedor', 'foto_id', 'estoque_minimo', 'margem_alerta',
    'valor_unitario', 'ativo'],
  maquinas: ['id', 'titulo', 'setor', 'ativo'],
  usuarios: ['id', 'nome', 'email', 'ativo', 'admin'], // admin (D48): no fim, pelo mesmo motivo
  // comprador_id: sem uso desde a D32; fica vazia para não desalinhar as planilhas que já existem.
  pedidos: ['id', 'numero_sc', 'data_pedido', 'comprador_id', 'usuario_id', 'observacao'],
  pedido_itens: ['id', 'pedido_id', 'item_id', 'fornecedor', 'qtd_pedida', 'qtd_aprovada', 'data_aprovacao', 'status', 'observacao'],
  entregas: ['id', 'pedido_item_id', 'data_entrega', 'quantidade', 'usuario_id', 'ativo'],
  movimentos: ['id', 'data_hora', 'tipo', 'item_id', 'quantidade', 'maquina_id', 'maquina_destino_id', 'maquina_uso_id',
    'procedencia', 'turno', 'motivo', 'valor_unitario', 'usuario_id', 'estorno_de_id', 'observacao',
    'id_requisicao', 'origem'],
  config: ['chave', 'valor'],
  // Fotografia mensal (D24): uma linha por item ativo por mês fechado. Sem id: é só gravada, nunca alterada.
  fechamentos: ['mes', 'item_id', 'codigo', 'descricao', 'em_estoque', 'em_uso', 'estoque_total', 'valor_unitario', 'valor_total',
    'desgaste_qtd', 'desgaste_valor', 'quebra_qtd', 'quebra_valor', 'extravio_qtd', 'extravio_valor', 'ajustes_valor', 'gerado_em',
    'consumo_qtd', 'consumo_valor'], // D35: no fim, para não desalinhar
  // Leitura rápida (D26): cópia pronta do saldo de cada item, refeita a partir de "movimentos" (Saldos.js).
  saldos: ['item_id', 'em_estoque', 'locais', 'baixas', 'primeiro_movimento', 'envios', 'atualizado_em'],
  // Histórico dos cadastros (D40): quem fez o quê, com o antes e o depois. Só cresce (Historico.js).
  historico_cadastros: ['id', 'data_hora', 'usuario_id', 'tabela', 'registro_id', 'nome', 'acao', 'mudancas']
};

// Valores iniciais do config (seção 2). prazo e intervalo ainda estão "em aberto" no 06.
var CONFIG_PADRAO = [
  ['prazo_entrega_dias', 30],
  ['intervalo_pedidos_dias', 15],
  ['janela_consumo_dias', 90],
  ['estoque_minimo_padrao', 10],
  ['margem_alerta', 2],
  ['incluir_simulado', 'não'],
  ['usar_compras', 'não'] // D18: lista de compras, pedidos e sugestão desligados
];

var CATEGORIAS_INICIAIS = ['Pastilha / Inserto', 'Broca / Ponta', 'Macho / Rosca', 'Fresa', 'Suporte / Cone', 'Fluido / Óleo', 'Outros'];
var CATEGORIA_CONSUMIVEL_INICIAL = 'Fluido / Óleo'; // já nasce como consumível (D35)
var SETOR_USO_COMUM = 'Uso comum';
var SETORES = ['Centro CNC', 'Torno CNC', 'Torno', 'Fresas', 'Radiais', SETOR_USO_COMUM];
var SIM = 'sim';
var NAO = 'não';

// Guarda as tabelas já lidas durante uma mesma execução (evita ler a aba várias vezes).
var CACHE_TABELAS_ = {};

/** Esquece o que já foi lido nesta execução (as tabelas e os movimentos recentes, D26). */
function limparCache_() {
  CACHE_TABELAS_ = {};
  CACHE_RECENTES_ = null;
  CACHE_ULTIMO_ = null;
  CACHE_CABECALHOS_ = {};
}

/** Esquece uma aba só, depois de mudar várias linhas dela de uma vez. */
function esquecerTabela_(nome) {
  delete CACHE_TABELAS_[nome];
  if (nome !== 'movimentos') return;
  CACHE_RECENTES_ = null;
  CACHE_ULTIMO_ = null;
}
var PLANILHA_ = null;

/**
 * Abre a planilha. Se existir a propriedade do script ID_PLANILHA, usa ela;
 * senão usa a planilha à qual o script está vinculado.
 * O ID nunca fica no código.
 */
function planilha_() {
  if (PLANILHA_) return PLANILHA_;
  var id = PropertiesService.getScriptProperties().getProperty('ID_PLANILHA');
  PLANILHA_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!PLANILHA_) throw new Error('Planilha não encontrada. Defina a propriedade ID_PLANILHA do script.');
  return PLANILHA_;
}

function aba_(nome) {
  var aba = planilha_().getSheetByName(nome);
  if (!aba) throw new Error('A aba "' + nome + '" não existe. Execute montarPlanilha primeiro.');
  return aba;
}

/**
 * Prepara um valor para gravar.
 * Texto recebe um apóstrofo na frente: assim o Sheets guarda como texto,
 * nunca como fórmula (regra 10) e mantém zero à esquerda no código.
 * O apóstrofo não aparece na leitura.
 */
function valorParaPlanilha_(valor) {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'string') return valor === '' ? '' : "'" + valor;
  return valor;
}

/**
 * Lê uma aba inteira e devolve uma lista de objetos, um por linha.
 * Exemplo: lerTabela_('maquinas') -> [{id: 1, titulo: 'D600', setor: 'Torno CNC', ativo: 'sim'}, ...]
 * Linhas totalmente vazias são ignoradas.
 */
function lerTabela_(nome) {
  if (CACHE_TABELAS_[nome]) return CACHE_TABELAS_[nome];
  var aba = aba_(nome);
  var colunas = ESQUEMA[nome];
  var ultima = aba.getLastRow();
  var lista = [];
  if (ultima >= 2) {
    // Uma leitura só (cabeçalho + dados): cada chamada ao Sheets custa tempo (seção 12).
    var valores = aba.getRange(1, 1, ultima, colunas.length).getValues();
    var cabecalho = nomesDasColunas_(nome, valores[0]);
    for (var i = 1; i < valores.length; i++) {
      var linha = valores[i];
      var vazia = linha.every(function (v) { return v === '' || v === null; });
      if (vazia) continue;
      var obj = {};
      cabecalho.forEach(function (col, j) { obj[col] = linha[j]; });
      obj._linha = i + 1; // número da linha na aba (uso interno)
      lista.push(obj);
    }
  }
  CACHE_TABELAS_[nome] = lista;
  return lista;
}

/** Coluna acrescentada depois (D35) numa planilha antiga: o título está vazio, e vale o nome do ESQUEMA. */
function nomesDasColunas_(nome, cabecalho) {
  return cabecalho.map(function (titulo, i) { return titulo === '' || titulo === null ? ESQUEMA[nome][i] : titulo; });
}

/** Escreve na planilha os títulos das colunas que ela ainda não tinha. */
function completarCabecalho_(nome) {
  var faixa = aba_(nome).getRange(1, 1, 1, ESQUEMA[nome].length);
  var atual = faixa.getValues()[0];
  var completo = nomesDasColunas_(nome, atual);
  if (completo.join('|') !== atual.join('|')) faixa.setValues([completo]);
}

/** Procura uma linha pelo id. Devolve null se não achar. */
function buscarPorId_(nome, id) {
  var alvo = Number(id);
  var lista = lerTabela_(nome);
  for (var i = 0; i < lista.length; i++) {
    if (Number(lista[i].id) === alvo) return lista[i];
  }
  return null;
}

/**
 * Próximo id da tabela: maior id existente + 1. Chamar sempre dentro do bloqueio.
 * Em "movimentos", que só cresce no fim, basta o id da última linha (D26: não lê a aba inteira).
 */
function proximoId_(nome) {
  if (nome === 'movimentos' && !CACHE_TABELAS_.movimentos) return ultimoIdDeMovimento_() + 1;
  var maior = 0;
  lerTabela_(nome).forEach(function (l) { maior = Math.max(maior, Number(l.id) || 0); });
  return maior + 1;
}

/**
 * Inclui uma linha no fim da aba. O id é gerado pelo sistema.
 * Devolve o objeto gravado (com id).
 */
function inserirLinha_(nome, dados) {
  var colunas = ESQUEMA[nome];
  var aba = aba_(nome);
  var registro = {};
  colunas.forEach(function (col) { registro[col] = dados[col] === undefined ? '' : dados[col]; });
  if (colunas[0] === 'id') registro.id = proximoId_(nome);
  var linha = colunas.map(function (col) { return valorParaPlanilha_(registro[col]); });
  var numeroLinha = Math.max(aba.getLastRow(), 1) + 1;
  aba.getRange(numeroLinha, 1, 1, colunas.length).setValues([linha]);
  registro._linha = numeroLinha;
  // Guarda no que já foi lido, em vez de ler a aba de novo (seção 12).
  // Datas continuam como Date e textos sem o apóstrofo, como a leitura devolveria.
  if (CACHE_TABELAS_[nome]) CACHE_TABELAS_[nome].push(Object.assign({}, registro));
  if (nome === 'movimentos') {
    if (CACHE_RECENTES_) CACHE_RECENTES_.lista.push(Object.assign({}, registro));
    CACHE_ULTIMO_ = Object.assign({}, registro);
  }
  return registro;
}

/**
 * Altera colunas de uma linha já existente, achada pelo id.
 * Exemplo: atualizarLinha_('itens', 3, {ativo: 'não'})
 */
function atualizarLinha_(nome, id, mudancas) {
  var atual = buscarPorId_(nome, id);
  if (!atual) throw new Error('Registro ' + id + ' não encontrado em ' + nome + '.');
  var colunas = ESQUEMA[nome];
  var novo = {};
  colunas.forEach(function (col) {
    novo[col] = Object.prototype.hasOwnProperty.call(mudancas, col) ? mudancas[col] : atual[col];
  });
  novo.id = atual.id; // o id nunca muda
  var linha = colunas.map(function (col) { return valorParaPlanilha_(novo[col]); });
  aba_(nome).getRange(atual._linha, 1, 1, colunas.length).setValues([linha]);
  delete CACHE_TABELAS_[nome];
  novo._linha = atual._linha;
  return novo;
}

/** Lê o config como objeto. Números viram número. Exemplo: lerConfig_().janela_consumo_dias -> 90 */
function lerConfig_() {
  var config = {};
  CONFIG_PADRAO.forEach(function (par) { config[par[0]] = par[1]; });
  lerTabela_('config').forEach(function (linha) {
    var valor = linha.valor;
    if (typeof valor === 'string' && valor !== '' && !isNaN(Number(valor))) valor = Number(valor);
    config[String(linha.chave)] = valor;
  });
  return config;
}

/**
 * Executa uma gravação dentro do bloqueio (regra 13).
 * Tudo o que valida e grava deve ficar dentro de "funcao", para dois aparelhos não gravarem ao mesmo tempo.
 */
function comBloqueio_(funcao) {
  var bloqueio = LockService.getScriptLock();
  if (!bloqueio.tryLock(30000)) {
    throw new Error('O sistema está ocupado com outra gravação. Tente de novo em alguns segundos.');
  }
  var antes = DENTRO_DO_BLOQUEIO_;
  try {
    DENTRO_DO_BLOQUEIO_ = true;
    limparCache_(); // lê tudo de novo dentro do bloqueio, com os dados mais recentes
    return funcao();
  } finally {
    DENTRO_DO_BLOQUEIO_ = antes;
    bloqueio.releaseLock();
  }
}

/** Tira espaços das pontas. Vazio, null ou undefined viram ''. */
function texto_(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor).trim();
}

/** Texto em minúsculas e sem espaços extras, para comparar nomes e e-mails. */
function chaveTexto_(valor) {
  return texto_(valor).toLowerCase();
}

/** Remove a coluna interna _linha antes de mandar para a tela, e converte datas em texto. */
function paraTela_(registro) {
  var copia = {};
  Object.keys(registro).forEach(function (k) {
    if (k === '_linha') return;
    var v = registro[k];
    // data_hora mostra a hora; as outras datas (pedido, aprovação, chegada) só o dia.
    copia[k] = v instanceof Date ? dataParaTexto_(v, k === 'data_hora') : v;
  });
  return copia;
}

/** Data em texto no fuso do app. comHora = true -> "2026-12-16 14:30"; senão "2026-12-16". */
function dataParaTexto_(data, comHora) {
  if (!(data instanceof Date)) return texto_(data);
  return Utilities.formatDate(data, 'America/Sao_Paulo', comHora ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd');
}

/* ---------- Leitura rápida de "movimentos" (D26) ---------- */

var LINHAS_POR_BLOCO = 1000;
// Movimentos recentes já lidos nesta execução: {desde (ms), lista}. Zerado junto com CACHE_TABELAS_.
var CACHE_RECENTES_ = null;
// O último movimento da aba e o cabeçalho de cada aba lida do fim: lidos uma vez por chamada (D44).
var CACHE_ULTIMO_ = null;
var CACHE_CABECALHOS_ = {};

/** Nomes das colunas de uma aba, lidos uma vez por chamada. */
function cabecalhoDaAba_(nome) {
  if (!CACHE_CABECALHOS_[nome]) {
    CACHE_CABECALHOS_[nome] = nomesDasColunas_(nome, aba_(nome).getRange(1, 1, 1, ESQUEMA[nome].length).getValues()[0]);
  }
  return CACHE_CABECALHOS_[nome];
}

/**
 * Lê linhas do fim da aba para cima, em blocos, enquanto continuar(bloco) devolver true.
 * Cada bloco tem o dobro do anterior: um período longo precisa de poucas idas à planilha (D44).
 * Devolve os registros na ordem da aba (como lerTabela_), com a coluna interna _linha.
 */
function lerDoFim_(nome, continuar) {
  var aba = aba_(nome);
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  var colunas = ESQUEMA[nome].length;
  var cabecalho = cabecalhoDaAba_(nome);
  var lista = [];
  var fim = ultima;
  var tamanho = LINHAS_POR_BLOCO;
  while (fim >= 2) {
    var inicio = Math.max(2, fim - tamanho + 1);
    var valores = aba.getRange(inicio, 1, fim - inicio + 1, colunas).getValues();
    var bloco = [];
    valores.forEach(function (linha, i) {
      var vazia = linha.every(function (v) { return v === '' || v === null; });
      if (vazia) return;
      var obj = {};
      cabecalho.forEach(function (col, j) { obj[col] = linha[j]; });
      obj._linha = inicio + i;
      bloco.push(obj);
    });
    // A última linha da aba está no primeiro bloco: guarda, para ninguém precisar ler de novo (D44).
    if (nome === 'movimentos' && fim === ultima) CACHE_ULTIMO_ = bloco[bloco.length - 1] || null;
    lista = bloco.concat(lista);
    if (!continuar(bloco, lista)) break;
    fim = inicio - 1;
    tamanho = tamanho * 2;
  }
  return lista;
}

/**
 * Movimentos com data_hora a partir de "desde" (Date ou ms). desde vazio = todos.
 * A aba está em ordem de tempo (todo registro é gravado com a hora do momento), então a leitura
 * para no primeiro bloco que já tem linha mais antiga que "desde".
 */
function lerMovimentosDesde_(desde) {
  if (desde === null || desde === undefined || desde === '') return lerTabela_('movimentos');
  var limite = new Date(desde).getTime();
  var depoisDoLimite = function (m) { return new Date(m.data_hora).getTime() >= limite; };
  if (CACHE_TABELAS_.movimentos) return CACHE_TABELAS_.movimentos.filter(depoisDoLimite);
  if (CACHE_RECENTES_ && CACHE_RECENTES_.desde <= limite) return CACHE_RECENTES_.lista.filter(depoisDoLimite);
  var lista = lerDoFim_('movimentos', function (bloco) {
    return !bloco.some(function (m) { return new Date(m.data_hora).getTime() < limite; });
  }).filter(depoisDoLimite);
  CACHE_RECENTES_ = { desde: limite, lista: lista };
  return lista.slice();
}

/** As últimas n linhas de movimentos (para achar um id_requisicao repetido). */
function ultimosMovimentos_(n) {
  if (CACHE_TABELAS_.movimentos) return CACHE_TABELAS_.movimentos.slice(-n);
  var guardado = LINHAS_POR_BLOCO;
  LINHAS_POR_BLOCO = n;
  try {
    return lerDoFim_('movimentos', function () { return false; });
  } finally {
    LINHAS_POR_BLOCO = guardado;
  }
}

/** O último movimento da aba, lido uma vez por chamada (null se vazia). */
function ultimoMovimento_() {
  if (!CACHE_ULTIMO_) CACHE_ULTIMO_ = ultimosMovimentos_(1)[0] || null;
  return CACHE_ULTIMO_;
}

/** Id do último movimento da aba (0 se vazia). */
function ultimoIdDeMovimento_() {
  var ultimo = ultimoMovimento_();
  return ultimo ? Number(ultimo.id) || 0 : 0;
}

/* ---------- Leituras usadas por várias telas ---------- */

/** Saldos de todos os itens: vêm prontos da aba saldos (D26, Saldos.js). */
function saldosAtuais_() {
  return lerSaldos_();
}

/** Todos os movimentos de um item (lê a aba inteira: só para estorno e conferências). */
function movimentosDoItem_(itemId) {
  return lerTabela_('movimentos').filter(function (m) { return Number(m.item_id) === Number(itemId); });
}

/** Mapas id -> nome para montar textos. */
function nomesParaTela_() {
  var mapa = function (tabela, campo) {
    var r = {};
    lerTabela_(tabela).forEach(function (l) { r[l.id] = l[campo]; });
    return r;
  };
  return {
    itens: mapa('itens', 'descricao'),
    maquinas: mapa('maquinas', 'titulo'),
    usuarios: mapa('usuarios', 'nome'),
    categorias: mapa('categorias', 'nome')
  };
}

/**
 * Inclui várias linhas de uma vez (uma só gravação na planilha, bem mais rápido).
 * Usado pela carga de dados de exemplo. Devolve os registros com id.
 */
function inserirLinhas_(nome, lista) {
  if (!lista.length) return [];
  var colunas = ESQUEMA[nome];
  var aba = aba_(nome);
  var id = proximoId_(nome);
  var registros = lista.map(function (dados) {
    var r = {};
    colunas.forEach(function (col) { r[col] = dados[col] === undefined ? '' : dados[col]; });
    if (colunas[0] === 'id') r.id = id++;
    return r;
  });
  var valores = registros.map(function (r) { return colunas.map(function (col) { return valorParaPlanilha_(r[col]); }); });
  aba.getRange(Math.max(aba.getLastRow(), 1) + 1, 1, valores.length, colunas.length).setValues(valores);
  esquecerTabela_(nome);
  return registros;
}

/** Muda um valor do config (aba config, procurando pela chave). */
function gravarConfig_(chave, valor) {
  var linha = lerTabela_('config').filter(function (l) { return String(l.chave) === chave; })[0];
  if (linha) {
    aba_('config').getRange(linha._linha, 2, 1, 1).setValues([[valorParaPlanilha_(valor)]]);
    linha.valor = valor; // muda também no que já foi lido, em vez de ler a aba de novo (D44)
  } else {
    inserirLinha_('config', { chave: chave, valor: valor });
  }
}
