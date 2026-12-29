// Funções de apoio para os testes de movimentos, pedidos e relatórios.
var fs = require('fs');
var path = require('path');
var carregar = require('./carregar');

/**
 * App com sessão e cadastros prontos:
 * - local 1 = "Uso comum" (criado pelo montarPlanilha)
 * - máquinas 2 = M1 (Torno) e 3 = M2 (Torno CNC)
 * - compras ligadas (usar_compras = sim, D18), para testar pedidos e sugestão
 * - item 1 = Broca 8 mm (código 0001, categoria 2, valor R$ 10,00)
 */
function cenario() {
  var s = carregar.appComSessao();
  var a = s.app, t = s.token;
  a.salvarCadastro(t, 'maquinas', { titulo: 'M1', setor: 'Torno' });
  a.salvarCadastro(t, 'maquinas', { titulo: 'M2', setor: 'Torno CNC' });
  a.salvarConfiguracoes(t, { estoque_minimo_padrao: 10, margem_alerta: 2, usar_compras: 'sim' });
  a.salvarCadastro(t, 'itens', { codigo: '0001', categoria_id: 2, descricao: 'Broca 8 mm', fornecedor: 'Fornecedor Alfa', valor_unitario: '10,00' });
  s.USO_COMUM = 1; s.M1 = 2; s.M2 = 3;
  var n = 0;
  s.registrar = function (dados) {
    n++;
    var completo = Object.assign({ item_id: 1, id_requisicao: 'r' + n + '-' + Math.random() }, dados);
    return a.registrarMovimento(t, completo);
  };
  s.entrada = function (q, extra) { return s.registrar(Object.assign({ tipo: 'ENTRADA', quantidade: q }, extra || {})); };
  s.emUso = function (q, local, procedencia) {
    return s.registrar({ tipo: 'EM_USO', quantidade: q, maquina_id: local || s.M1, procedencia: procedencia || 'ESTOQUE' });
  };
  s.baixa = function (q, origem, extra) {
    return s.registrar(Object.assign({ tipo: 'BAIXA', quantidade: q, maquina_id: origem || s.M1, turno: 'dia', motivo: 'desgaste' }, extra || {}));
  };
  return s;
}

/**
 * Os scripts da tela (App.html e os que forem pedidos) num espaço próprio, com o mínimo do navegador,
 * para testar as contas da tela sem abrir uma página.
 */
function appDaTela(outros) {
  var codigo = ['App'].concat(outros || []).map(function (nome) {
    return fs.readFileSync(path.join(__dirname, '..', 'src', nome + '.html'), 'utf8').replace(/<\/?script>/g, '');
  }).join('\n');
  var contexto = { window: { addEventListener: function () {} }, console: console };
  require('vm').runInNewContext(codigo, contexto);
  // Sem página: mostrarTela só anota a visita, como a de verdade faz.
  contexto.mostrarTela = function (nome, parametros, voltando) { contexto.registrarVisita(nome, parametros || {}, voltando); };
  contexto.onde = function () { return contexto.App.visita ? contexto.App.visita.nome + ':' + (contexto.App.visita.parametros.itemId || contexto.App.visita.parametros.aba || '') : ''; };
  return contexto;
}

/** Elemento de mentira: guarda classe, texto e filhos, o bastante para conferir o que a tela mostra. */
function criarNo(tag, atributos, filhos) {
  var no = { tag: tag, atributos: atributos || {}, filhos: [], pai: null };
  var juntar = function (f) {
    if (Array.isArray(f)) { f.forEach(juntar); return; }
    if (f === null || f === undefined || f === false) return;
    if (typeof f === 'object') f.pai = no;
    no.filhos.push(f);
  };
  juntar(filhos);
  no.appendChild = juntar;
  Object.defineProperty(no, 'children', { get: function () { return no.filhos; } });
  no.insertBefore = function (novo, antesDe) { novo.pai = no; no.filhos.splice(no.filhos.indexOf(antesDe), 0, novo); };
  no.addEventListener = no.setAttribute = no.focus = function () {};
  no.replaceWith = function (novo) { var i = no.pai.filhos.indexOf(no); no.pai.filhos[i] = novo; novo.pai = no.pai; };
  return no;
}
function texto(no) { return typeof no === 'object' ? no.filhos.map(texto).join(' ') : String(no); }
/** Todos os nós com a classe pedida, de cima para baixo. */
function comClasse(no, classe) {
  if (typeof no !== 'object') return [];
  var este = (' ' + (no.className || no.atributos.class || '') + ' ').indexOf(' ' + classe + ' ') >= 0 ? [no] : [];
  return no.filhos.reduce(function (lista, f) { return lista.concat(comClasse(f, classe)); }, este);
}

module.exports = { cenario: cenario, appDaTela: appDaTela, criarNo: criarNo, texto: texto, comClasse: comClasse };
