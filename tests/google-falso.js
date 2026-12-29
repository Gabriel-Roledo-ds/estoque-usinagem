/**
 * google-falso.js
 * Imitação simples dos serviços do Google usados pelo app, só para rodar os testes no Node.js.
 * Não é perfeita: o que depende do Google de verdade continua na lista "testar no Google".
 */

// leituras (opcional): conta as células lidas por aba, para os testes de leitura rápida (D26).
// Em _idas (não enumerável) anota cada ida à planilha: última linha, ler e gravar (D44).
function criarAba(nome, leituras) {
  var linhas = []; // matriz de valores
  function ida(oque) { if (leituras) leituras._idas.push(nome + ': ' + oque); }
  var aba = {
    _linhas: linhas,
    _congeladas: 0,
    getName: function () { return nome; },
    getLastRow: function () {
      ida('última linha');
      for (var i = linhas.length - 1; i >= 0; i--) {
        if (linhas[i].some(function (v) { return v !== '' && v !== null && v !== undefined; })) return i + 1;
      }
      return 0;
    },
    getLastColumn: function () {
      var max = 0;
      linhas.forEach(function (l) {
        for (var j = l.length - 1; j >= 0; j--) { if (l[j] !== '') { max = Math.max(max, j + 1); break; } }
      });
      return max;
    },
    setFrozenRows: function (n) { aba._congeladas = n; },
    getRange: function (linha, coluna, nLinhas, nColunas) {
      nLinhas = nLinhas || 1; nColunas = nColunas || 1;
      return {
        getValues: function () {
          ida('ler');
          if (leituras) leituras[nome] = (leituras[nome] || 0) + nLinhas * nColunas;
          var r = [];
          for (var i = 0; i < nLinhas; i++) {
            var l = [];
            for (var j = 0; j < nColunas; j++) {
              var v = (linhas[linha - 1 + i] || [])[coluna - 1 + j];
              l.push(v === undefined ? '' : v);
            }
            r.push(l);
          }
          return r;
        },
        setValues: function (valores) {
          ida('gravar');
          if (valores.length !== nLinhas || valores[0].length !== nColunas) {
            throw new Error('Tamanho do intervalo diferente dos valores');
          }
          for (var i = 0; i < nLinhas; i++) {
            var idx = linha - 1 + i;
            while (linhas.length <= idx) linhas.push([]);
            for (var j = 0; j < nColunas; j++) {
              linhas[idx][coluna - 1 + j] = interpretar(valores[i][j]);
            }
          }
        },
        setNumberFormat: function () {}
      };
    }
  };
  return aba;
}

// Como o Sheets interpreta o que é gravado: apóstrofo = texto; "=" = fórmula; número em texto vira número.
function interpretar(v) {
  if (typeof v !== 'string') return v;
  if (v.charAt(0) === "'") return v.substring(1);
  if (v.charAt(0) === '=') return { formula: v };
  if (v !== '' && !isNaN(Number(v))) return Number(v);
  return v;
}

function criarPlanilha() {
  var leituras = {};
  Object.defineProperty(leituras, '_idas', { value: [] }); // escondida de "for (k in _leituras)"
  var abas = [criarAba('Página1', leituras)];
  return {
    _abas: abas,
    _leituras: leituras, // células lidas por aba; zere com: for (k in _leituras) delete _leituras[k]
    getId: function () { return 'planilha-falsa'; },
    getName: function () { return 'Teste'; },
    getSheets: function () { return abas.slice(); },
    getSheetByName: function (n) { return abas.filter(function (a) { return a.getName() === n; })[0] || null; },
    insertSheet: function (n) {
      if (this.getSheetByName(n)) throw new Error('Aba já existe');
      var a = criarAba(n, leituras); abas.push(a); return a;
    },
    deleteSheet: function (a) { abas.splice(abas.indexOf(a), 1); },
    setSpreadsheetTimeZone: function () {}
  };
}

function criarCache() {
  var dados = {};
  return {
    _dados: dados,
    get: function (k) {
      var d = dados[k];
      if (!d) return null;
      if (d.expira < global.__agora()) { delete dados[k]; return null; }
      return d.valor;
    },
    put: function (k, v, segundos) { dados[k] = { valor: String(v), expira: global.__agora() + (segundos || 600) * 1000 }; },
    remove: function (k) { delete dados[k]; }
  };
}

function criarPropriedades() {
  var dados = {};
  return {
    _dados: dados,
    getProperty: function (k) { return Object.prototype.hasOwnProperty.call(dados, k) ? dados[k] : null; },
    setProperty: function (k, v) { dados[k] = String(v); return this; },
    deleteProperty: function (k) { delete dados[k]; return this; },
    getProperties: function () { return Object.assign({}, dados); },
    getKeys: function () { return Object.keys(dados); }
  };
}

function criarDrive() {
  var arquivos = []; // {id, nome, pasta, lixeira, criado}
  var pastas = {};
  var cont = 0;
  var copiasDePlanilha = {};
  var drive;
  function iterador(lista) {
    var i = 0;
    return { hasNext: function () { return i < lista.length; }, next: function () { return lista[i++]; } };
  }
  function arquivoObj(a) {
    return {
      getId: function () { return a.id; },
      getName: function () { return a.nome; },
      getDateCreated: function () { return new Date(a.criado); },
      setTrashed: function (t) { a.lixeira = t; },
      setSharing: function (acesso, permissao) { a.compartilhamento = acesso + ':' + permissao; },
      isTrashed: function () { return a.lixeira; },
      makeCopy: function (nome, pasta) {
        cont++;
        var novo = { id: 'arq' + cont, nome: nome, pasta: pasta.getId(), lixeira: false, criado: global.__agora() + cont };
        if (a.id === 'planilha-falsa' && drive._copiarPlanilha) copiasDePlanilha[novo.id] = drive._copiarPlanilha();
        arquivos.push(novo);
        return arquivoObj(novo);
      }
    };
  }
  function pastaObj(id) {
    return {
      getId: function () { return id; },
      getName: function () { return pastas[id]; },
      getFiles: function () {
        return iterador(arquivos.filter(function (a) { return a.pasta === id && !a.lixeira; }).map(arquivoObj));
      },
      createFile: function (blob) {
        cont++;
        var novo = { id: 'arq' + cont, nome: blob.getName(), tipo: blob.getContentType(), pasta: id, lixeira: false, criado: global.__agora() };
        arquivos.push(novo);
        return arquivoObj(novo);
      }
    };
  }
  drive = {
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
    Permission: { VIEW: 'VIEW' },
    _copias: copiasDePlanilha,
    _arquivos: arquivos,
    createFolder: function (nome) { cont++; var id = 'pasta' + cont; pastas[id] = nome; return pastaObj(id); },
    getFolderById: function (id) { if (!pastas[id]) throw new Error('pasta inexistente'); return pastaObj(id); },
    getFileById: function (id) {
      var a = arquivos.filter(function (x) { return x.id === id; })[0];
      if (!a) {
        a = { id: id, nome: 'original', pasta: null, lixeira: false, criado: 0 };
        arquivos.push(a);
      }
      return arquivoObj(a);
    }
  };
  return drive;
}

/** Cria o conjunto de serviços falsos. Cada teste começa com um conjunto novo. */
function criarGoogle(opcoes) {
  opcoes = opcoes || {};
  var planilha = criarPlanilha();
  var cache = criarCache();
  var props = criarPropriedades();
  var drive = criarDrive();
  // Cópia de verdade dos dados da planilha (para testar backup e restauração).
  drive._copiarPlanilha = function () {
    var copia = criarPlanilha();
    copia._abas.length = 0;
    planilha._abas.forEach(function (aba) {
      var nova = criarAba(aba.getName());
      aba._linhas.forEach(function (l) { nova._linhas.push(l.slice()); });
      copia._abas.push(nova);
    });
    return copia;
  };
  var emails = [];
  var gatilhos = [];
  var usuarioAtivo = opcoes.usuarioAtivo === undefined ? 'dono@exemplo.com' : opcoes.usuarioAtivo;

  return {
    _planilha: planilha,
    _cache: cache,
    _props: props,
    _drive: drive,
    _emails: emails,
    _gatilhos: gatilhos,
    _definirUsuarioAtivo: function (e) { usuarioAtivo = e; },
    SpreadsheetApp: {
      getActiveSpreadsheet: function () { return planilha; },
      openById: function (id) { return drive._copias[id] || planilha; }
    },
    Session: {
      getEffectiveUser: function () { return { getEmail: function () { return 'dono@exemplo.com'; } }; },
      getActiveUser: function () { return { getEmail: function () { return usuarioAtivo; } }; },
      getScriptTimeZone: function () { return 'America/Sao_Paulo'; }
    },
    LockService: {
      getScriptLock: function () {
        return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {} };
      }
    },
    CacheService: { getScriptCache: function () { return cache; } },
    PropertiesService: { getScriptProperties: function () { return props; } },
    MailApp: {
      sendEmail: function (a, b, c) {
        if (opcoes && opcoes.semEmail) throw new Error('cota de e-mail esgotada');
        var m = typeof a === 'object' ? a : { to: a, subject: b, body: c };
        emails.push(m);
      },
      getRemainingDailyQuota: function () { return 100; }
    },
    Utilities: {
      getUuid: function () { return require('crypto').randomUUID(); },
      base64Decode: function (t) { return Array.from(Buffer.from(t, 'base64')); },
      newBlob: function (bytes, tipo, nome) {
        return { getName: function () { return nome; }, getContentType: function () { return tipo; }, getBytes: function () { return bytes; } };
      },
      formatDate: function (d, tz, formato) {
        // Só os formatos usados no app. Fuso fixo de -3h (America/Sao_Paulo, sem horário de verão).
        var x = new Date(d.getTime() - 3 * 3600 * 1000);
        function p(n) { return (n < 10 ? '0' : '') + n; }
        var r = formato
          .replace('yyyy', x.getUTCFullYear())
          .replace('MM', p(x.getUTCMonth() + 1))
          .replace('dd', p(x.getUTCDate()))
          .replace('HH', p(x.getUTCHours()))
          .replace('mm', p(x.getUTCMinutes()))
          .replace('ss', p(x.getUTCSeconds()));
        return r;
      }
    },
    Logger: { log: function () {} },
    DriveApp: drive,
    ScriptApp: {
      getService: function () { return { getUrl: function () { return 'https://exemplo.com/app'; } }; },
      getProjectTriggers: function () { return gatilhos.slice(); },
      deleteTrigger: function (g) { gatilhos.splice(gatilhos.indexOf(g), 1); },
      newTrigger: function (funcao) {
        var g = { funcao: funcao, getHandlerFunction: function () { return funcao; } };
        var construtor = {
          timeBased: function () { return construtor; },
          everyDays: function () { return construtor; },
          onMonthDay: function (dia) { g.diaDoMes = dia; return construtor; },
          atHour: function () { return construtor; },
          create: function () { gatilhos.push(g); return g; }
        };
        return construtor;
      }
    },
    HtmlService: {
      createTemplateFromFile: function () {
        return { evaluate: function () { return { setTitle: function () { return this; }, addMetaTag: function () { return this; } }; } };
      },
      createHtmlOutputFromFile: function () { return { getContent: function () { return ''; } }; },
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' }
    }
  };
}

module.exports = { criarGoogle: criarGoogle };
