/**
 * Auth.js
 * Acesso por código enviado ao e-mail e sessão de 30 dias (seção 9 da especificação).
 *
 * Caminho do dado:
 * 1. pedirCodigo(email): se o e-mail está em "usuarios" e ativo, gera um código de 8 dígitos,
 *    guarda no CacheService por 10 minutos e manda por e-mail. A resposta é sempre a mesma.
 * 2. entrar(email, codigo): confere o código, apaga (uso único) e cria a sessão no PropertiesService.
 *    A tela guarda o "token" da sessão no aparelho.
 * 3. Toda função chamada pela tela recebe o token e chama validarSessao_(token).
 */

var DURACAO_CODIGO_SEGUNDOS = 10 * 60;
var DURACAO_SESSAO_MS = 30 * 24 * 60 * 60 * 1000;
var PREFIXO_SESSAO = 'sessao_';
var PREFIXO_CODIGO = 'codigo_';
var PREFIXO_SESSAO_RAPIDA = 'sessao_ok_';
var DURACAO_SESSAO_RAPIDA_SEGUNDOS = 5 * 60;
var ERRO_SESSAO = 'SESSAO: Sua sessão terminou. Entre de novo com o seu e-mail.';
var MENSAGEM_CODIGO_ENVIADO = 'Se este e-mail estiver cadastrado, o código chega em instantes. ' +
  'Confira também a caixa de spam. O código vale por 10 minutos.';

/** Exceção à regra da sessão: a pessoa ainda não entrou. */
function pedirCodigo(email) {
  var chave = chaveTexto_(email);
  if (!chave) throw new Error('Informe o seu e-mail.');
  var usuario = usuarioAtivoPorEmail_(chave);
  if (usuario) {
    var codigo = gerarCodigo_();
    CacheService.getScriptCache().put(PREFIXO_CODIGO + chave, codigo, DURACAO_CODIGO_SEGUNDOS);
    try {
      MailApp.sendEmail({
        to: chave,
        subject: 'Seu código de acesso: ' + codigo,
        body: 'Olá, ' + usuario.nome + '.\n\nSeu código de acesso ao Estoque Usinagem é ' + codigo +
          '.\nEle vale por 10 minutos e só pode ser usado uma vez.\n\n' +
          'Se não foi você que pediu, ignore este e-mail.'
      });
    } catch (erro) {
      // Não conta para a tela que o e-mail existe; só registra no log do Apps Script.
      Logger.log('Falha ao enviar o código: ' + erro);
    }
  }
  return { ok: true, mensagem: MENSAGEM_CODIGO_ENVIADO };
}

/** Exceção à regra da sessão: é aqui que a sessão nasce. */
function entrar(email, codigo) {
  var chave = chaveTexto_(email);
  var digitado = texto_(codigo).replace(/\s/g, '');
  var cache = CacheService.getScriptCache();
  var guardado = chave ? cache.get(PREFIXO_CODIGO + chave) : null;
  var usuario = chave ? usuarioAtivoPorEmail_(chave) : null;
  if (!guardado || !digitado || guardado !== digitado || !usuario) {
    throw new Error('Código incorreto ou vencido. Confira o código ou peça um novo.');
  }
  cache.remove(PREFIXO_CODIGO + chave); // uso único
  limparSessoesVencidas_();
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var sessao = { usuario_id: Number(usuario.id), expira: Date.now() + DURACAO_SESSAO_MS };
  PropertiesService.getScriptProperties().setProperty(PREFIXO_SESSAO + token, JSON.stringify(sessao));
  anotarAcesso_(usuario, ACOES_CADASTRO.ENTROU);
  return { ok: true, token: token, usuario: { id: Number(usuario.id), nome: usuario.nome } };
}

/** Confere se a sessão guardada no aparelho ainda vale. Usada ao abrir o app. */
function sessaoAtual(token) {
  var usuario = validarSessao_(token);
  return { ok: true, usuario: { id: Number(usuario.id), nome: usuario.nome } };
}

/** Botão Sair: apaga a sessão do servidor (a tela apaga a do aparelho). */
function sair(token) {
  if (token) {
    var usuario = null;
    try { usuario = validarSessao_(token); } catch (erro) { /* sessão já terminada: nada a anotar */ }
    PropertiesService.getScriptProperties().deleteProperty(PREFIXO_SESSAO + String(token));
    CacheService.getScriptCache().remove(PREFIXO_SESSAO_RAPIDA + String(token));
    if (usuario) anotarAcesso_(usuario, ACOES_CADASTRO.SAIU);
  }
  return { ok: true };
}

/**
 * Valida a sessão e devolve o usuário. Toda função chamada pela tela começa por aqui.
 * Usuário desativado perde o acesso na hora (a desativação apaga as sessões dele).
 *
 * Para responder mais rápido (seção 12), a sessão já conferida fica até 5 minutos no CacheService.
 */
function validarSessao_(token) {
  limparCache_(); // cada chamada da tela começa lendo a planilha de novo
  if (!token || typeof token !== 'string') throw new Error(ERRO_SESSAO);
  var cache = CacheService.getScriptCache();
  var rapida = cache.get(PREFIXO_SESSAO_RAPIDA + token);
  if (rapida) return JSON.parse(rapida);

  var props = PropertiesService.getScriptProperties();
  var bruto = props.getProperty(PREFIXO_SESSAO + token);
  if (!bruto) throw new Error(ERRO_SESSAO);
  var sessao = JSON.parse(bruto);
  if (sessao.expira < Date.now()) {
    props.deleteProperty(PREFIXO_SESSAO + token);
    throw new Error(ERRO_SESSAO);
  }
  var usuario = buscarPorId_('usuarios', sessao.usuario_id);
  if (!usuario || usuario.ativo !== SIM) {
    props.deleteProperty(PREFIXO_SESSAO + token);
    throw new Error(ERRO_SESSAO);
  }
  var resumo = { id: Number(usuario.id), nome: usuario.nome, email: usuario.email, ativo: usuario.ativo };
  var segundos = Math.min(DURACAO_SESSAO_RAPIDA_SEGUNDOS, Math.floor((sessao.expira - Date.now()) / 1000));
  if (segundos > 0) cache.put(PREFIXO_SESSAO_RAPIDA + token, JSON.stringify(resumo), segundos);
  return resumo;
}

/* ---------- Administrador (D48) ---------- */

/**
 * O administrador: o usuário ativo com admin = "sim". Se ninguém estiver marcado (planilha de antes da coluna),
 * o usuário ativo mais antigo. Assim o app nunca fica sem administrador.
 */
function administradorAtual_() {
  var ativos = lerTabela_('usuarios').filter(function (u) { return u.ativo === SIM; });
  ativos.sort(function (a, b) { return Number(a.id) - Number(b.id); });
  return ativos.filter(function (u) { return u.admin === SIM; })[0] || ativos[0] || null;
}

function ehAdministrador_(usuarioId) {
  var administrador = administradorAtual_();
  return !!administrador && Number(administrador.id) === Number(usuarioId);
}

/** Recusa quem não é o administrador. Olha a planilha, e não a cópia da sessão: a troca vale na hora. */
function conferirAdministrador_(usuario) {
  if (!ehAdministrador_(usuario.id)) throw new Error('Só o administrador pode conceder, editar ou retirar acesso.');
}

/** "ana.silva@exemplo.com" vira "an****@exemplo.com". Um e-mail já mascarado continua igual. */
function mascararEmail_(email) {
  var partes = texto_(email).split('@');
  if (partes.length !== 2) return '****';
  return partes[0].slice(0, partes[0].length > 2 ? 2 : 1) + '****@' + partes[1];
}

/** Mascara todos os e-mails que estiverem dentro de um texto. */
function mascararEmails_(texto) {
  return texto_(texto).replace(/[^\s@]+@[^\s@]+/g, mascararEmail_);
}

/** Avisa quem recebeu o acesso, com o link do app. Devolve a frase para a tela; falha de envio não desfaz o acesso. */
function avisarAcesso_(usuario) {
  try {
    MailApp.sendEmail({
      to: usuario.email,
      subject: 'Você recebeu acesso ao Estoque Usinagem',
      body: 'Olá, ' + usuario.nome + '.\n\nVocê já pode usar o Estoque Usinagem:\n' + ScriptApp.getService().getUrl() +
        '\n\nEntre com este e-mail. O app manda um código de 8 dígitos para cá, e o acesso vale por 30 dias em cada aparelho.'
    });
    return 'A pessoa recebeu um e-mail com o link do app.';
  } catch (erro) {
    Logger.log('Falha ao avisar do acesso: ' + erro);
    return 'O aviso por e-mail não foi enviado: passe o link do app para a pessoa.';
  }
}

/** Apaga todas as sessões de um usuário (ao desativá-lo), no PropertiesService e no CacheService. */
function encerrarSessoesDoUsuario_(usuarioId) {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var todas = props.getProperties();
  Object.keys(todas).forEach(function (chave) {
    if (chave.indexOf(PREFIXO_SESSAO) !== 0) return;
    var sessao = null;
    try { sessao = JSON.parse(todas[chave]); } catch (e) { sessao = null; }
    if (!sessao || Number(sessao.usuario_id) === Number(usuarioId)) {
      props.deleteProperty(chave);
      cache.remove(PREFIXO_SESSAO_RAPIDA + chave.substring(PREFIXO_SESSAO.length));
    }
  });
}

function usuarioAtivoPorEmail_(chaveEmail) {
  var lista = lerTabela_('usuarios');
  for (var i = 0; i < lista.length; i++) {
    if (chaveTexto_(lista[i].email) === chaveEmail && lista[i].ativo === SIM) return lista[i];
  }
  return null;
}

/** Código de 8 dígitos, tirado de um identificador aleatório (UUID). */
function gerarCodigo_() {
  var hex = Utilities.getUuid().replace(/-/g, '').substring(0, 12);
  var numero = parseInt(hex, 16) % 100000000;
  return ('00000000' + numero).slice(-8);
}

/** Apaga sessões vencidas para não acumular no PropertiesService. */
function limparSessoesVencidas_() {
  var props = PropertiesService.getScriptProperties();
  var todas = props.getProperties();
  var agora = Date.now();
  Object.keys(todas).forEach(function (chave) {
    if (chave.indexOf(PREFIXO_SESSAO) !== 0) return;
    try {
      if (JSON.parse(todas[chave]).expira < agora) props.deleteProperty(chave);
    } catch (e) {
      props.deleteProperty(chave);
    }
  });
}
