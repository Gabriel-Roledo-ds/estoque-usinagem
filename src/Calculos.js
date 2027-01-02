/**
 * Calculos.js
 * Contas puras: só JavaScript, sem planilha nem serviços do Google.
 * Por isso dá para testar tudo no Node.js (pasta tests/).
 *
 * Todas as funções terminam com "_" para não poderem ser chamadas pela tela.
 *
 * Um movimento aqui é um objeto com as colunas da aba "movimentos":
 * {id, data_hora (Date), tipo, item_id, quantidade, maquina_id, maquina_destino_id, maquina_uso_id,
 *  procedencia, turno, motivo, valor_unitario, origem, estorno_de_id, ...}
 *
 * "Local" = uma linha da aba maquinas: uma máquina ou um local de uso comum.
 */

var TIPOS = {
  ENTRADA: 'ENTRADA',
  EM_USO: 'EM_USO',
  TRANSFERENCIA: 'TRANSFERENCIA',
  BAIXA: 'BAIXA',
  AJUSTE: 'AJUSTE',
  ESTORNO: 'ESTORNO'
};
var PROCEDENCIAS = { ESTOQUE: 'ESTOQUE', ENTRADA_DIRETA: 'ENTRADA_DIRETA' };
var MOTIVOS = ['desgaste', 'quebra', 'extravio', 'consumo'];     // todos, na ordem em que aparecem nos relatórios
var MOTIVOS_FERRAMENTA = ['desgaste', 'quebra', 'extravio'];
var MOTIVOS_CONSUMIVEL = ['consumo', 'extravio'];                 // óleos, fluidos e afins
var TURNOS = ['dia', 'noite'];
var TURNO_NAO_IDENTIFICADO = 'não identificado';
var ORIGENS = { NORMAL: 'NORMAL', CARGA_INICIAL: 'CARGA_INICIAL', SIMULADO: 'SIMULADO' };
var STATUS_LINHA = {
  PEDIDO: 'PEDIDO', APROVADO: 'APROVADO', PARCIAL: 'PARCIAL', CONCLUIDO: 'CONCLUIDO',
  RECUSADO: 'RECUSADO', CANCELADO: 'CANCELADO'
};
// Linhas de pedido ainda em aberto.
var STATUS_ABERTOS = ['PEDIDO', 'APROVADO', 'PARCIAL'];
var UM_DIA_MS = 24 * 60 * 60 * 1000;
var FUSO_HORAS = -3; // America/Sao_Paulo (sem horário de verão desde 2019)

/* ---------- Saldos ---------- */

/** Ids dos movimentos que foram estornados. */
function idsEstornados_(movimentos) {
  var ids = {};
  movimentos.forEach(function (m) {
    if (m.tipo === TIPOS.ESTORNO && m.estorno_de_id !== '' && m.estorno_de_id !== null) {
      ids[Number(m.estorno_de_id)] = true;
    }
  });
  return ids;
}

/** Tira das contas os movimentos estornados e os próprios estornos. */
function movimentosValidos_(movimentos) {
  var estornados = idsEstornados_(movimentos);
  return movimentos.filter(function (m) {
    return m.tipo !== TIPOS.ESTORNO && !estornados[Number(m.id)];
  });
}

/**
 * Saldo de um item: em estoque, quantidade em cada local de Em uso e total de baixas.
 * Também guarda o que a leitura rápida precisa: a data do primeiro movimento (em ms, ou null)
 * e o último envio (Em uso ou transferência) para cada local: {local_id: {data_hora: Date, usuario_id}}.
 */
function saldoVazio_() {
  return { estoque: 0, locais: {}, baixas: 0, primeiro: null, envios: {} };
}

function vazio_(valor) {
  return valor === '' || valor === null || valor === undefined;
}

function somarNoLocal_(saldo, localId, quantidade) {
  var chave = String(Number(localId));
  saldo.locais[chave] = (saldo.locais[chave] || 0) + quantidade;
}

/** A baixa saiu do estoque (e não de um local de Em uso)? */
function baixaDoEstoque_(m) {
  return vazio_(m.maquina_id);
}

/**
 * Aplica um movimento ao saldo de um item.
 * em estoque = entradas - em uso (procedência ESTOQUE) + ajustes - baixas no estoque
 * em uso no local L = em uso para L + transferências para L - transferências de L - baixas em L
 */
function aplicarMovimento_(saldo, m) {
  var q = Number(m.quantidade);
  registrarDataEEnvio_(saldo, m);
  if (m.tipo === TIPOS.ENTRADA || m.tipo === TIPOS.AJUSTE) saldo.estoque += q;
  if (m.tipo === TIPOS.EM_USO) {
    if (m.procedencia !== PROCEDENCIAS.ENTRADA_DIRETA) saldo.estoque -= q;
    somarNoLocal_(saldo, m.maquina_id, q);
  }
  if (m.tipo === TIPOS.TRANSFERENCIA) {
    somarNoLocal_(saldo, m.maquina_id, -q);
    somarNoLocal_(saldo, m.maquina_destino_id, q);
  }
  if (m.tipo === TIPOS.BAIXA) {
    if (baixaDoEstoque_(m)) saldo.estoque -= q;
    else somarNoLocal_(saldo, m.maquina_id, -q);
    saldo.baixas += q;
  }
  return saldo;
}

/** Primeiro movimento e último envio para um local. Envio = Em uso para o local ou transferência para ele. */
function registrarDataEEnvio_(saldo, m) {
  if (!saldo.envios) saldo.envios = {};
  var t = m.data_hora ? new Date(m.data_hora).getTime() : NaN;
  if (!isNaN(t) && (saldo.primeiro === null || saldo.primeiro === undefined || t < saldo.primeiro)) saldo.primeiro = t;
  var destino = m.tipo === TIPOS.EM_USO ? m.maquina_id : m.tipo === TIPOS.TRANSFERENCIA ? m.maquina_destino_id : null;
  if (destino !== null && !vazio_(destino) && m.data_hora) {
    saldo.envios[String(Number(destino))] = { data_hora: new Date(m.data_hora), usuario_id: m.usuario_id };
  }
}

/** Tira os locais zerados (e o último envio deles), para a lista ficar limpa. */
function limparLocaisZerados_(saldo) {
  Object.keys(saldo.locais).forEach(function (id) { if (saldo.locais[id] === 0) delete saldo.locais[id]; });
  if (saldo.envios) {
    Object.keys(saldo.envios).forEach(function (id) { if (!saldo.locais[id]) delete saldo.envios[id]; });
  }
  return saldo;
}

/** Saldo de cada item: {item_id: {estoque, locais: {local_id: qtd}, baixas}}. Usa todas as origens. */
function saldosPorItem_(movimentos) {
  var saldos = {};
  movimentosValidos_(movimentos).forEach(function (m) {
    var chave = String(Number(m.item_id));
    if (!saldos[chave]) saldos[chave] = saldoVazio_();
    aplicarMovimento_(saldos[chave], m);
  });
  Object.keys(saldos).forEach(function (k) { limparLocaisZerados_(saldos[k]); });
  return saldos;
}

/** Quanto do item está em uso (soma de todos os locais). */
function totalEmUso_(saldo) {
  var total = 0;
  Object.keys(saldo.locais).forEach(function (k) { total += saldo.locais[k]; });
  return total;
}

/** Estoque total = em estoque + em uso. É com ele que o mínimo é comparado. */
function estoqueTotal_(saldo) {
  return saldo.estoque + totalEmUso_(saldo);
}

/** Devolve uma frase se algum saldo ficou negativo; senão null. */
function descreverNegativo_(saldo) {
  if (saldo.estoque < 0) return 'o que está em estoque ficaria em ' + saldo.estoque;
  var negativos = Object.keys(saldo.locais).filter(function (k) { return saldo.locais[k] < 0; });
  if (negativos.length) return 'um local de Em uso ficaria com saldo ' + saldo.locais[negativos[0]];
  return null;
}

/* ---------- Validações ---------- */

/**
 * Quantidade: número inteiro; maior que zero, exceto no ajuste (aceita negativo, não aceita zero).
 * Devolve a quantidade como número ou lança erro.
 */
function conferirQuantidade_(tipo, valor) {
  var textoValor = valor === null || valor === undefined ? '' : String(valor).trim();
  if (!/^-?\d+$/.test(textoValor)) throw new Error('Informe a quantidade como número inteiro (sem vírgula).');
  var q = Number(textoValor);
  if (tipo === TIPOS.AJUSTE) {
    if (q === 0) throw new Error('O ajuste não pode ser zero. Use + para somar ou - para tirar.');
  } else if (q <= 0) {
    throw new Error('A quantidade deve ser maior que zero.');
  }
  return q;
}

/**
 * Valor unitário: número com até 2 casas, zero ou maior. Aceita vírgula ("12,50").
 * Vazio = sem valor (devolve '').
 */
function conferirValor_(valor) {
  if (vazio_(valor)) return '';
  if (typeof valor === 'number') {
    if (valor < 0 || isNaN(valor)) throw new Error('O valor unitário deve ser zero ou maior.');
    return Math.round(valor * 100) / 100;
  }
  var t = String(valor).trim().replace(/^R\$\s*/i, '');
  if (t === '') return '';
  // "1.234,56" ou "1234,56" ou "1234.56"
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '');
  t = t.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) throw new Error('Informe o valor unitário em reais, por exemplo 12,50.');
  return Number(t);
}

/**
 * Confere os saldos de um item antes de gravar um movimento novo.
 * movimentosDoItem: todos os movimentos já gravados desse item.
 * novo: o movimento a gravar (ainda sem id). Para ESTORNO, "original" é o movimento estornado.
 * nomeLocal(id): devolve o título do local, para a mensagem de erro (opcional).
 */
function conferirSaldos_(movimentosDoItem, novo, original, nomeLocal) {
  var antes = saldosPorItem_(movimentosDoItem)[String(Number(novo.item_id))] || saldoVazio_();
  if (novo.tipo !== TIPOS.ESTORNO) return conferirComSaldo_(antes, novo, nomeLocal);
  // O estorno também não pode deixar saldo negativo.
  var semOriginal = movimentosDoItem.concat([{ id: -1, tipo: TIPOS.ESTORNO, estorno_de_id: original.id, item_id: novo.item_id }]);
  var depois = saldosPorItem_(semOriginal)[String(Number(novo.item_id))] || saldoVazio_();
  var problema = descreverNegativo_(depois);
  if (problema) throw new Error('Não dá para estornar: ' + problema + '. As unidades já foram usadas em outro movimento.');
  return limparLocaisZerados_(depois);
}

/**
 * Confere um movimento novo (menos estorno) a partir do saldo atual do item, que vem pronto
 * da aba saldos, sem ler o histórico. Devolve o saldo depois do movimento ou lança erro.
 */
function conferirComSaldo_(antes, novo, nomeLocal) {
  var q = Number(novo.quantidade);
  var noLocal = function (id) { return antes.locais[String(Number(id))] || 0; };
  var nome = function (id) { return nomeLocal ? nomeLocal(id) : 'o local'; };

  if (novo.tipo === TIPOS.EM_USO && novo.procedencia !== PROCEDENCIAS.ENTRADA_DIRETA && q > antes.estoque) {
    throw new Error('Em uso de ' + q + ' é maior que o que está em estoque (' + antes.estoque + '). ' +
      'Se o item chegou e foi direto para a máquina, escolha a origem "Entrada direta".');
  }
  if (novo.tipo === TIPOS.TRANSFERENCIA) {
    if (Number(novo.maquina_id) === Number(novo.maquina_destino_id)) {
      throw new Error('O destino deve ser diferente da origem.');
    }
    if (q > noLocal(novo.maquina_id)) {
      throw new Error('Transferência de ' + q + ' é maior que o saldo em ' + nome(novo.maquina_id) + ' (' + noLocal(novo.maquina_id) + ').');
    }
  }
  if (novo.tipo === TIPOS.BAIXA) {
    if (baixaDoEstoque_(novo) && q > antes.estoque) {
      throw new Error('Baixa de ' + q + ' é maior que o que está em estoque (' + antes.estoque + ').');
    }
    if (!baixaDoEstoque_(novo) && q > noLocal(novo.maquina_id)) {
      throw new Error('Baixa de ' + q + ' é maior que o saldo em ' + nome(novo.maquina_id) + ' (' + noLocal(novo.maquina_id) + ').');
    }
  }

  // Nenhum movimento pode deixar saldo negativo.
  var depois = aplicarMovimento_(copiarSaldo_(antes), novo);
  var problemaNovo = descreverNegativo_(depois);
  if (problemaNovo) throw new Error('Não dá para gravar: ' + problemaNovo + '.');
  return limparLocaisZerados_(depois);
}

/** Cópia independente de um saldo (as datas dos envios continuam Date). */
function copiarSaldo_(saldo) {
  var envios = {};
  Object.keys(saldo.envios || {}).forEach(function (k) {
    envios[k] = { data_hora: new Date(saldo.envios[k].data_hora), usuario_id: saldo.envios[k].usuario_id };
  });
  var locais = {};
  Object.keys(saldo.locais).forEach(function (k) { locais[k] = saldo.locais[k]; });
  return { estoque: saldo.estoque, locais: locais, baixas: saldo.baixas, primeiro: saldo.primeiro === undefined ? null : saldo.primeiro, envios: envios };
}

/** Um registro só pode ser estornado uma vez, e um estorno não pode ser estornado. Devolve mensagem de erro ou null. */
function motivoParaNaoEstornar_(original, movimentos) {
  if (!original) return 'Movimento não encontrado.';
  if (original.tipo === TIPOS.ESTORNO) return 'Um estorno não pode ser estornado.';
  if (idsEstornados_(movimentos)[Number(original.id)]) return 'Este movimento já foi estornado.';
  return null;
}

/* ---------- Indicador do mínimo ---------- */

/** Margem de alerta do item; vazia = a do config. */
function margemDoItem_(item, config) {
  return vazio_(item.margem_alerta) ? Number(config.margem_alerta) || 0 : Number(item.margem_alerta);
}

/**
 * Compara o estoque total com o mínimo.
 * vermelho: abaixo do mínimo; amarelo: do mínimo até mínimo + margem; azul: acima; cinza: sem mínimo.
 * O campo "nivel" é usado nos filtros: abaixo, perto, acima, sem.
 */
function indicadorEstoque_(estoqueTotal, minimo, margem) {
  if (vazio_(minimo) || isNaN(Number(minimo))) {
    return { cor: 'cinza', texto: 'sem mínimo', nivel: 'sem' };
  }
  var min = Number(minimo);
  var m = Number(margem) || 0;
  if (estoqueTotal < min) return { cor: 'vermelho', texto: 'abaixo do mínimo', nivel: 'abaixo' };
  if (estoqueTotal <= min + m) return { cor: 'amarelo', texto: 'perto do mínimo', nivel: 'perto' };
  return { cor: 'azul', texto: 'acima do mínimo', nivel: 'acima' };
}

/** Quantidade x valor unitário, em centavos arredondados. Valor vazio conta como zero. */
function valorDe_(quantidade, valorUnitario) {
  return Math.round(Number(quantidade) * (Number(valorUnitario) || 0) * 100) / 100;
}

/* ---------- Datas ---------- */

/** Dias entre duas datas (b - a), arredondado. */
function diasEntre_(a, b) {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / UM_DIA_MS);
}

/** Dia do mês (1 a 31) no fuso de São Paulo. */
function diaDoMes_(data) {
  return new Date(new Date(data).getTime() + FUSO_HORAS * 3600 * 1000).getUTCDate();
}

function mesDe_(data) {
  var d = new Date(new Date(data).getTime() + FUSO_HORAS * 3600 * 1000);
  var m = d.getUTCMonth() + 1;
  return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m;
}

/** Lista de meses "aaaa-mm" de n meses até o mês de "ate" (inclusive). */
function ultimosMeses_(ate, n) {
  var lista = [];
  var partes = mesDe_(ate).split('-');
  var ano = Number(partes[0]), mes = Number(partes[1]);
  for (var i = 0; i < n; i++) {
    lista.unshift(ano + '-' + (mes < 10 ? '0' : '') + mes);
    mes--;
    if (mes === 0) { mes = 12; ano--; }
  }
  return lista;
}

/** Meses "aaaa-mm" do mês de "de" até o mês de "ate" (no máximo 36). */
function mesesEntre_(de, ate) {
  var fim = mesDe_(ate);
  var lista = [];
  var partes = mesDe_(de).split('-');
  var ano = Number(partes[0]), mes = Number(partes[1]);
  while (lista.length < 36) {
    var atual = ano + '-' + (mes < 10 ? '0' : '') + mes;
    lista.push(atual);
    if (atual >= fim) break;
    mes++;
    if (mes === 13) { mes = 1; ano++; }
  }
  return lista;
}

/** Origens que entram em relatórios e justificativa. */
function origensDeRelatorio_(config) {
  var lista = [ORIGENS.NORMAL];
  if (String(config.incluir_simulado).toLowerCase() === 'sim') lista.push(ORIGENS.SIMULADO);
  return lista;
}

function movimentosDeRelatorio_(movimentos, config) {
  var origens = origensDeRelatorio_(config);
  return movimentosValidos_(movimentos).filter(function (m) {
    return origens.indexOf(m.origem || ORIGENS.NORMAL) >= 0;
  });
}

/** A categoria é de consumíveis? Vazio (planilha antiga, sem a coluna) = só "Fluido / Óleo". */
function ehConsumivel_(categoria) {
  if (!categoria) return false;
  if (vazio_(categoria.consumivel)) return categoria.nome === CATEGORIA_CONSUMIVEL_INICIAL;
  return categoria.consumivel === SIM;
}

/* ---------- Pedidos ---------- */

/**
 * Resumo de uma linha de pedido a partir das entregas ativas dela.
 * linha = {qtd_aprovada, status, data_pedido, data_aprovacao, entregas: [{data_entrega, quantidade}]}
 */
function resumoLinha_(linha) {
  var entregas = (linha.entregas || []).slice().sort(function (a, b) { return new Date(a.data_entrega) - new Date(b.data_entrega); });
  var entregue = 0;
  entregas.forEach(function (e) { entregue += Number(e.quantidade); });
  var aberta = linha.status === STATUS_LINHA.APROVADO || linha.status === STATUS_LINHA.PARCIAL;
  return {
    entregue: entregue,
    pendente: aberta ? Math.max(0, Number(linha.qtd_aprovada) - entregue) : 0,
    primeira_entrega: entregas.length ? entregas[0].data_entrega : null,
    ultima_entrega: entregas.length ? entregas[entregas.length - 1].data_entrega : null
  };
}

/**
 * Status de uma linha depois de uma aprovação ou entrega.
 * RECUSADO e CANCELADO ficam como estão. Sem aprovação: PEDIDO.
 */
function statusDaLinha_(linha, entregue) {
  if (linha.status === STATUS_LINHA.RECUSADO || linha.status === STATUS_LINHA.CANCELADO) return linha.status;
  if (vazio_(linha.qtd_aprovada)) return STATUS_LINHA.PEDIDO;
  if (Number(linha.qtd_aprovada) === 0) return STATUS_LINHA.RECUSADO;
  if (!entregue) return STATUS_LINHA.APROVADO;
  if (entregue < Number(linha.qtd_aprovada)) return STATUS_LINHA.PARCIAL;
  return STATUS_LINHA.CONCLUIDO;
}

/** Quantidade já a caminho: aprovado - entregue das linhas APROVADO e PARCIAL. */
function quantidadePendente_(linhasDoItem) {
  var total = 0;
  linhasDoItem.forEach(function (l) { total += resumoLinha_(l).pendente; });
  return total;
}

/** Prazo de entrega: config até 3 linhas CONCLUÍDO; depois, média de (última entrega - pedido). */
function prazoEntrega_(linhasDoItem, prazoPadrao) {
  var concluidas = linhasDoItem.filter(function (l) {
    return l.status === STATUS_LINHA.CONCLUIDO && l.data_pedido && resumoLinha_(l).ultima_entrega;
  });
  if (concluidas.length < 3) return { dias: Number(prazoPadrao), fonte: 'config', pedidos: concluidas.length };
  var soma = 0;
  concluidas.forEach(function (l) { soma += diasEntre_(l.data_pedido, resumoLinha_(l).ultima_entrega); });
  return { dias: soma / concluidas.length, fonte: 'media', pedidos: concluidas.length };
}

/** Tempos médios das linhas, em dias. Canceladas ficam fora. */
function temposMedios_(linhas) {
  var aprov = [], primeira = [], completo = [];
  linhas.forEach(function (l) {
    if (l.status === STATUS_LINHA.CANCELADO) return;
    var r = resumoLinha_(l);
    if (l.data_pedido && l.data_aprovacao) aprov.push(diasEntre_(l.data_pedido, l.data_aprovacao));
    if (l.data_aprovacao && r.primeira_entrega) primeira.push(diasEntre_(l.data_aprovacao, r.primeira_entrega));
    if (l.status === STATUS_LINHA.CONCLUIDO && l.data_pedido && r.ultima_entrega) completo.push(diasEntre_(l.data_pedido, r.ultima_entrega));
  });
  var media = function (lista) { return lista.length ? lista.reduce(function (a, b) { return a + b; }, 0) / lista.length : null; };
  return {
    aprovacao_media_dias: media(aprov), linhas_aprovacao: aprov.length,
    primeira_entrega_media_dias: media(primeira), linhas_primeira_entrega: primeira.length,
    completo_media_dias: media(completo), linhas_completo: completo.length
  };
}

/* ---------- Justificativa de compra ---------- */

/** Cobertura em dias ao comprar Q. null quando não há consumo. */
function coberturaDias_(conta, q) {
  if (!conta.consumo_diario) return null;
  return (conta.estoque_total + conta.pendente + Number(q) - conta.estoque_minimo) / conta.consumo_diario;
}

/**
 * Conta completa da justificativa de um item.
 * p = {hoje, movimentos (do item, todas as origens), linhas (de pedido, do item, com entregas),
 *      estoque_total, estoque_minimo, config}
 */
function calcularJustificativa_(p) {
  var config = p.config;
  var janela = Number(config.janela_consumo_dias);
  var validos = movimentosValidos_(p.movimentos);
  var hoje = new Date(p.hoje);

  // O primeiro movimento pode vir pronto (da aba saldos), quando p.movimentos são só os recentes.
  var primeiro = p.primeiro_movimento === undefined ? null : p.primeiro_movimento;
  if (p.primeiro_movimento === undefined) {
    validos.forEach(function (m) {
      var t = new Date(m.data_hora).getTime();
      if (primeiro === null || t < primeiro) primeiro = t;
    });
  }
  var diasDesdePrimeiro = primeiro === null ? 0 : Math.floor((hoje.getTime() - primeiro) / UM_DIA_MS);
  var diasHistorico = Math.max(1, Math.min(janela, diasDesdePrimeiro));
  var inicio = hoje.getTime() - diasHistorico * UM_DIA_MS;

  // O consumo é a baixa: Em uso não tira nada do estoque total.
  var baixas = 0;
  movimentosDeRelatorio_(p.movimentos, config).forEach(function (m) {
    if (m.tipo === TIPOS.BAIXA && new Date(m.data_hora).getTime() >= inicio) baixas += Number(m.quantidade);
  });

  var prazo = prazoEntrega_(p.linhas, config.prazo_entrega_dias);
  var periodo = prazo.dias + Number(config.intervalo_pedidos_dias);
  var semMinimo = vazio_(p.estoque_minimo);
  var minimo = semMinimo ? 0 : Number(p.estoque_minimo);
  var pendente = quantidadePendente_(p.linhas);
  // O "- 1e-9" evita que 12,0000000001 (erro de arredondamento do computador) vire 13.
  var previsto = Math.max(0, Math.ceil(baixas * periodo / diasHistorico - 1e-9));
  var sugerido = Math.max(0, previsto + minimo - p.estoque_total - pendente);

  var conta = {
    janela_dias: janela,
    dias_historico: diasHistorico,
    baixas: baixas,
    consumo_diario: baixas / diasHistorico,
    prazo_entrega: prazo.dias,
    prazo_fonte: prazo.fonte,
    pedidos_concluidos: prazo.pedidos,
    intervalo_pedidos: Number(config.intervalo_pedidos_dias),
    periodo: periodo,
    previsto: previsto,
    estoque_total: p.estoque_total,
    estoque_minimo: minimo,
    sem_minimo: semMinimo,
    pendente: pendente,
    sugerido: sugerido,
    avisos: []
  };
  conta.cobertura_sugerido = coberturaDias_(conta, sugerido);
  if (diasHistorico < 30) conta.avisos.push('média pouco confiável (menos de 30 dias de histórico)');
  if (baixas === 0) conta.avisos.push('sem consumo registrado');
  return conta;
}

/** Baixas por mês de um item, para o gráfico da justificativa (últimos n meses). */
function seriesMensais_(movimentos, config, hoje, meses) {
  var linhas = ultimosMeses_(hoje, meses).map(function (mes) { return { mes: mes, baixas: 0 }; });
  var porMes = {};
  linhas.forEach(function (l) { porMes[l.mes] = l; });
  movimentosDeRelatorio_(movimentos, config).forEach(function (m) {
    var linha = porMes[mesDe_(m.data_hora)];
    if (linha && m.tipo === TIPOS.BAIXA) linha.baixas += Number(m.quantidade);
  });
  return linhas;
}

/* ---------- Painel do Início ---------- */

/**
 * Números do painel do Início, a partir dos movimentos (mesmas regras dos relatórios).
 * - baixas_mes: quantidade e valor (R$) das baixas do mês atual (zera todo dia 1º) e
 *   valor_anterior_mesmo_dia: R$ do mês passado de 1º até o mesmo dia (ou até o último dia dele, se for mais curto).
 * - acumulado_mes: um ponto por dia, de 1º até hoje, com as baixas somadas desde o dia 1º, em unidades e em R$.
 *   A linha só sobe e recomeça no mês seguinte.
 * - acumulado_mes_anterior: o mesmo para o mês passado inteiro, só em R$.
 * - por_motivo: baixas dos últimos 90 dias por motivo.
 * - baixas_90_por_item: valor (R$) das baixas dos últimos 90 dias de cada item, {item_id: valor}
 *   (o quadro do Estoque soma só os itens do filtro).
 */
function calcularPainel_(movimentos, config, hoje) {
  var agora = new Date(hoje).getTime();
  var mesAtual = mesDe_(hoje);
  var mesAnterior = ultimosMeses_(hoje, 2)[0];
  var inicio90 = agora - 90 * UM_DIA_MS;
  var hojeNoMes = diaDoMes_(hoje);
  var diasMesAnterior = diasNoMes_(mesAnterior);
  var porDia = zeros_(hojeNoMes + 1);            // porDia[d] = unidades baixadas no dia d do mês atual
  var valorPorDia = zeros_(hojeNoMes + 1);       // o mesmo em R$
  var valorPorDiaAnterior = zeros_(diasMesAnterior + 1);
  var porMotivo = zerosPorMotivo_();
  var mes = { quantidade: 0, valor: 0 };
  var valor90 = {};
  movimentosDeRelatorio_(movimentos, config).forEach(function (m) {
    if (m.tipo !== TIPOS.BAIXA) return;
    var t = new Date(m.data_hora).getTime();
    if (t > agora) return;
    var q = Number(m.quantidade);
    var valor = valorDe_(q, m.valor_unitario);
    var mesDaBaixa = mesDe_(m.data_hora);
    if (mesDaBaixa === mesAtual) {
      mes.quantidade += q;
      mes.valor = centavos_(mes.valor + valor);
      porDia[diaDoMes_(m.data_hora)] += q;
      valorPorDia[diaDoMes_(m.data_hora)] += valor;
    }
    if (mesDaBaixa === mesAnterior) valorPorDiaAnterior[diaDoMes_(m.data_hora)] += valor;
    if (t <= inicio90) return;
    if (porMotivo[m.motivo] !== undefined) porMotivo[m.motivo] += q;
    var id = Number(m.item_id);
    valor90[id] = centavos_((valor90[id] || 0) + valor);
  });
  var acumulado = [];
  var soma = 0, somaValor = 0;
  for (var dia = 1; dia <= hojeNoMes; dia++) {
    soma += porDia[dia];
    somaValor = centavos_(somaValor + valorPorDia[dia]);
    acumulado.push({ data: mesAtual + '-' + doisDigitos_(dia), quantidade: soma, valor: somaValor });
  }
  var anterior = [];
  var somaAnterior = 0;
  for (var d = 1; d <= diasMesAnterior; d++) {
    somaAnterior = centavos_(somaAnterior + valorPorDiaAnterior[d]);
    anterior.push({ data: mesAnterior + '-' + doisDigitos_(d), valor: somaAnterior });
  }
  mes.valor_anterior_mesmo_dia = anterior[Math.min(hojeNoMes, diasMesAnterior) - 1].valor;
  return {
    baixas_mes: mes,
    acumulado_mes: acumulado,
    acumulado_mes_anterior: anterior,
    por_motivo: MOTIVOS.map(function (motivo) { return { motivo: motivo, quantidade: porMotivo[motivo] }; }),
    baixas_90_por_item: valor90
  };
}

/**
 * Números do ano para o Início, pelas mesmas regras dos relatórios.
 * - ano: total de 1º de janeiro até agora {quantidade, valor}; perdas = o mesmo, só de quebra e extravio;
 *   por_motivo = sempre os quatro motivos, com pct = % das unidades.
 * - meses: os últimos 12 meses, contando o atual, com as unidades de cada motivo (como no relatório de Ferramentas).
 */
function calcularPainelDoAno_(movimentos, config, hoje) {
  var inicioDoAno = inicioDoMes_(mesDe_(hoje).slice(0, 4) + '-01');
  var inicio12 = inicioDosDozeMeses_(hoje);
  var baixas = baixasDoPeriodo_(movimentos, { inicio: inicio12, fim: hoje }, config);
  var doAno = baixas.filter(function (b) { return new Date(b.data_hora).getTime() >= inicioDoAno.getTime(); });
  var total = somarBaixas_(doAno);
  return {
    ano: Number(mesDe_(hoje).slice(0, 4)),
    total: total,
    perdas: somarBaixas_(doAno.filter(ehPerda_)),
    por_motivo: comPorcentagem_(MOTIVOS.map(function (motivo) {
      return Object.assign({ motivo: motivo }, somarBaixas_(doAno.filter(function (b) { return b.motivo === motivo; })));
    }), total.quantidade),
    meses: baixasPorMes_(ultimosMeses_(hoje, 12), baixas, { inicio: inicio12, fim: hoje, hoje: hoje })
  };
}

/** Primeiro instante do mês de 11 meses atrás: com o mês atual, são 12. Nunca é depois de 1º de janeiro. */
function inicioDosDozeMeses_(hoje) { return inicioDoMes_(ultimosMeses_(hoje, 12)[0]); }

/** {quantidade, valor} de uma lista de baixas, cada uma com o preço do seu dia. */
function somarBaixas_(baixas) {
  var soma = { quantidade: 0, valor: 0 };
  baixas.forEach(function (b) { soma.quantidade += Number(b.quantidade); soma.valor += valorDe_(b.quantidade, b.valor_unitario); });
  soma.valor = centavos_(soma.valor);
  return soma;
}

/** Uma linha por mês: {mes, baixas, desgaste, quebra, extravio, consumo, parcial...}. filtro = {inicio, fim, hoje}. */
function baixasPorMes_(meses, baixas, filtro) {
  var porMes = {};
  var linhas = meses.map(function (mes) {
    porMes[mes] = Object.assign({ mes: mes, baixas: 0 }, zerosPorMotivo_());
    return porMes[mes];
  });
  marcarMesesIncompletos_(linhas, filtro.inicio, filtro.fim, filtro.hoje);
  baixas.forEach(function (b) {
    var l = porMes[b.mes];
    if (!l) return;
    l.baixas += Number(b.quantidade);
    if (l[b.motivo] !== undefined) l[b.motivo] += Number(b.quantidade);
  });
  return linhas;
}

/** Linhas de pedido em aberto: {total, aprovacao: esperam aprovação, entrega: esperam entrega}. */
function contarPedidosAbertos_(linhas) {
  var abertas = linhas.filter(function (l) { return STATUS_ABERTOS.indexOf(l.status) >= 0; });
  var aprovacao = abertas.filter(function (l) { return l.status === STATUS_LINHA.PEDIDO; }).length;
  return { total: abertas.length, aprovacao: aprovacao, entrega: abertas.length - aprovacao };
}

/** Perdas = quebra + extravio: {quantidade, valor, pct}, com pct = % do valor total das baixas. */
function calcularPerdas_(baixas, valorTotal) {
  var perdas = somarBaixas_(baixas.filter(ehPerda_));
  perdas.pct = valorTotal ? Math.round(perdas.valor / valorTotal * 100) : 0;
  return perdas;
}

function ehPerda_(baixa) { return baixa.motivo === 'quebra' || baixa.motivo === 'extravio'; }

/** A categoria que soma mais R$ em perdas: {categoria_id, quantidade, valor}, ou null se não houve perda. */
function categoriaComMaiorPerda_(baixas, categoriaDoItem) {
  var perdas = baixas.filter(ehPerda_).map(function (b) {
    return Object.assign({}, b, { categoria_id: (categoriaDoItem || {})[String(Number(b.item_id))] || '' });
  });
  return agrupar_(perdas, ['categoria_id']).sort(function (a, b) { return b.valor - a.valor || b.quantidade - a.quantidade; })[0] || null;
}

/** Lista com n zeros. */
function zeros_(n) {
  var lista = [];
  for (var i = 0; i < n; i++) lista.push(0);
  return lista;
}

/** Arredonda para centavos (evita 0,1 + 0,2 = 0,30000000000000004). */
function centavos_(valor) { return Math.round(valor * 100) / 100; }

function doisDigitos_(n) { return (n < 10 ? '0' : '') + n; }

/** Quantos dias tem o mês "aaaa-mm" (fevereiro de 2027: 28). */
function diasNoMes_(mes) {
  var p = mes.split('-');
  return new Date(Date.UTC(Number(p[0]), Number(p[1]), 0)).getUTCDate();
}

/* ---------- Situação de cada item ---------- */

var DIAS_PARADO = 90; // sem baixa, Em uso ou transferência há 90 dias: parado

/**
 * Situação de um item para o Estoque e o Início.
 * movimentos = todos os movimentos do item, na ordem da aba; saldo = saldo atual do item.
 * Devolve {parado}: tem estoque total, não teve baixa, Em uso nem transferência nos últimos 90 dias
 * e o primeiro movimento tem mais de 90 dias (item recém-cadastrado não conta).
 */
function situacaoDoItem_(movimentos, saldo, hoje) {
  var agora = new Date(hoje).getTime();
  var limiteParado = agora - DIAS_PARADO * UM_DIA_MS;
  var validos = movimentosValidos_(movimentos);
  // Com o saldo da aba saldos, o primeiro movimento vem pronto (os movimentos podem ser só os recentes).
  var temPrimeiro = saldo.primeiro !== undefined && saldo.primeiro !== null;
  var primeiro = temPrimeiro ? saldo.primeiro : Infinity, usadoNoPeriodo = false;
  validos.forEach(function (m) {
    var t = new Date(m.data_hora).getTime();
    if (!temPrimeiro && t < primeiro) primeiro = t;
    var uso = m.tipo === TIPOS.BAIXA || m.tipo === TIPOS.EM_USO || m.tipo === TIPOS.TRANSFERENCIA;
    if (uso && t > limiteParado) usadoNoPeriodo = true;
  });
  var parado = estoqueTotal_(saldo) > 0 && primeiro <= limiteParado && !usadoNoPeriodo;
  return { parado: parado };
}

/** Quantos dias inteiros o estoque total dura no ritmo de consumo. null sem consumo. */
function coberturaAtual_(conta) {
  if (!conta.consumo_diario) return null;
  return Math.floor(conta.estoque_total / conta.consumo_diario + 1e-9);
}

/* ---------- Fotografia mensal ---------- */

/** Primeiro instante do mês "aaaa-mm", no fuso de São Paulo. */
function inicioDoMes_(mes) {
  var p = mes.split('-');
  return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, 1) - FUSO_HORAS * 3600 * 1000);
}

/** Primeiro instante do mês seguinte a "aaaa-mm", no fuso de São Paulo (fim do mês, exclusivo). */
function fimDoMes_(mes) {
  var p = mes.split('-');
  return new Date(Date.UTC(Number(p[0]), Number(p[1]), 1) - FUSO_HORAS * 3600 * 1000);
}

/** {desgaste: 0, quebra: 0, extravio: 0, consumo: 0} */
function zerosPorMotivo_() {
  var zeros = {};
  MOTIVOS.forEach(function (m) { zeros[m] = 0; });
  return zeros;
}

/** As colunas do mês de um item sem baixa nem ajuste: quantidade e valor de cada motivo, e o valor dos ajustes. */
function mesVazioDoFechamento_() {
  var linha = { ajustes_valor: 0 };
  MOTIVOS.forEach(function (m) { linha[m + '_qtd'] = 0; linha[m + '_valor'] = 0; });
  return linha;
}

/**
 * Linhas do fechamento de um mês "aaaa-mm": uma por item ativo.
 * Saldos = só movimentos até o fim do mês (rodar mais tarde dá o mesmo retrato).
 * Baixas por motivo e ajustes (R$, com sinal) do mês, pelas regras dos relatórios.
 * Valor unitário = o do item agora.
 */
function calcularFechamento_(movimentos, itens, config, mes) {
  var fim = fimDoMes_(mes).getTime();
  var ateOFim = movimentos.filter(function (m) { return new Date(m.data_hora).getTime() < fim; });
  var saldos = saldosPorItem_(ateOFim);
  var doMes = {};
  movimentosDeRelatorio_(ateOFim, config).forEach(function (m) {
    if (mesDe_(m.data_hora) !== mes) return;
    var k = String(Number(m.item_id));
    var l = doMes[k] = doMes[k] || mesVazioDoFechamento_();
    var q = Number(m.quantidade);
    if (m.tipo === TIPOS.BAIXA && MOTIVOS.indexOf(m.motivo) >= 0) {
      l[m.motivo + '_qtd'] += q;
      l[m.motivo + '_valor'] = centavos_(l[m.motivo + '_valor'] + valorDe_(q, m.valor_unitario));
    }
    if (m.tipo === TIPOS.AJUSTE) l.ajustes_valor = centavos_(l.ajustes_valor + valorDe_(q, m.valor_unitario));
  });
  return itens.map(function (item) {
    var k = String(Number(item.id));
    var saldo = saldos[k] || saldoVazio_();
    var total = estoqueTotal_(saldo);
    return Object.assign({
      mes: mes, item_id: Number(item.id), codigo: item.codigo, descricao: item.descricao,
      em_estoque: saldo.estoque, em_uso: totalEmUso_(saldo), estoque_total: total,
      valor_unitario: item.valor_unitario, valor_total: valorDe_(total, item.valor_unitario)
    }, doMes[k] || mesVazioDoFechamento_());
  });
}

/* ---------- Lista de registros e ficha ---------- */

/**
 * Registros que atendem ao filtro, do mais novo para o mais antigo.
 * filtro (chave ausente ou '' = não filtra; null = "vazio", ex.: baixa sem turno ou máquina não identificada):
 *   inicio, fim (Date), tipo, item_id, categoria_id, local_id (de onde, para onde ou máquina de uso),
 *   usuario_id, mes ("aaaa-mm"), motivo, turno, maquina_uso_id, setor_uso (setor da máquina de uso),
 *   grupo: 'entradas' (tudo o que chegou) ou 'perdas' (quebra + extravio), no lugar do tipo,
 *   regras_de_relatorio (true: só o que entra nos relatórios, sem estornados; tipo padrão BAIXA).
 * contexto = {categoriaDoItem: {item_id: categoria_id}, setorDoLocal: {maquina_id: setor}}
 * Cada registro volta com "estornado" (true/false) e "estorno" (o movimento que o desfez, se houver).
 */
function filtrarRegistros_(movimentos, filtro, contexto, config) {
  var estornos = {};
  movimentos.forEach(function (m) { if (m.tipo === TIPOS.ESTORNO && !vazio_(m.estorno_de_id)) estornos[Number(m.estorno_de_id)] = m; });
  var noGrupo = { entradas: ehChegada_, perdas: function (m) { return m.tipo === TIPOS.BAIXA && ehPerda_(m); } }[filtro.grupo];
  var tipo = filtro.tipo || (filtro.regras_de_relatorio && !noGrupo ? TIPOS.BAIXA : '');
  var base = filtro.regras_de_relatorio ? movimentosDeRelatorio_(movimentos, config) : movimentos;
  var ini = filtro.inicio ? new Date(filtro.inicio).getTime() : -Infinity;
  var fim = filtro.fim ? new Date(filtro.fim).getTime() : Infinity;
  var lista = base.filter(function (m) {
    var t = new Date(m.data_hora).getTime();
    if (t < ini || t > fim) return false;
    if (tipo && m.tipo !== tipo) return false;
    if (noGrupo && !noGrupo(m)) return false;
    if (!confereFiltro_(filtro, 'item_id', m.item_id)) return false;
    if (!confereFiltro_(filtro, 'categoria_id', contexto.categoriaDoItem[String(Number(m.item_id))])) return false;
    if (!confereFiltro_(filtro, 'usuario_id', m.usuario_id)) return false;
    if (!confereFiltro_(filtro, 'motivo', m.motivo)) return false;
    if (!confereFiltro_(filtro, 'turno', m.turno)) return false;
    if (!confereFiltro_(filtro, 'maquina_uso_id', m.maquina_uso_id)) return false;
    if (!confereFiltro_(filtro, 'setor_uso', contexto.setorDoLocal[String(Number(m.maquina_uso_id))])) return false;
    if (temFiltro_(filtro, 'mes') && mesDe_(m.data_hora) !== filtro.mes) return false;
    if (temFiltro_(filtro, 'local_id')) {
      var noLocal = [m.maquina_id, m.maquina_destino_id, m.maquina_uso_id].some(function (v) { return mesmoValor_(v, filtro.local_id); });
      if (!noLocal) return false;
    }
    return true;
  });
  return lista.map(function (m) {
    var c = Object.assign({}, m);
    c.estorno = estornos[Number(m.id)] || null;
    c.estornado = !!c.estorno;
    return c;
  }).sort(function (a, b) {
    return new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime() || Number(b.id) - Number(a.id);
  });
}

/** A chave está no filtro com um valor de verdade? ('' e ausente não filtram; null = "vazio".) */
function temFiltro_(filtro, chave) {
  return Object.prototype.hasOwnProperty.call(filtro, chave) && filtro[chave] !== '' && filtro[chave] !== undefined;
}

/** O valor do registro atende à chave do filtro? */
function confereFiltro_(filtro, chave, valor) {
  if (!temFiltro_(filtro, chave)) return true;
  if (filtro[chave] === null) return vazio_(valor);
  return mesmoValor_(valor, filtro[chave]);
}

/** 3 e "3" são iguais; textos comparam sem maiúsculas e espaços. Vazio nunca é igual a nada. */
function mesmoValor_(a, b) {
  if (vazio_(a) || vazio_(b)) return false;
  if (!isNaN(Number(a)) && !isNaN(Number(b))) return Number(a) === Number(b);
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

/* ---------- Relatórios ---------- */

/**
 * Soma quantidade e valor agrupando pelas chaves pedidas.
 * Devolve lista de {chaves..., quantidade, valor}, da maior quantidade para a menor.
 */
function agrupar_(movimentos, chaves) {
  var mapa = {};
  movimentos.forEach(function (m) {
    var valores = chaves.map(function (c) { return vazio_(m[c]) ? '' : m[c]; });
    var id = JSON.stringify(valores);
    if (!mapa[id]) {
      mapa[id] = { quantidade: 0, valor: 0 };
      chaves.forEach(function (c, i) { mapa[id][c] = valores[i]; });
    }
    mapa[id].quantidade += Number(m.quantidade);
    mapa[id].valor = Math.round((mapa[id].valor + valorDe_(m.quantidade, m.valor_unitario)) * 100) / 100;
  });
  return Object.keys(mapa).map(function (k) { return mapa[k]; })
    .sort(function (a, b) { return b.quantidade - a.quantidade; });
}

/**
 * Como agrupar_, com a quantidade de cada motivo em cada linha:
 * {chaves..., quantidade, valor, motivos: {desgaste: 3, quebra: 1, extravio: 0, consumo: 0}}
 */
function agruparPorMotivo_(baixas, chaves) {
  var chaveDe = function (l) { return chaves.map(function (c) { return vazio_(l[c]) ? '' : String(l[c]); }).join('|'); };
  var motivos = {};
  baixas.forEach(function (b) {
    var k = chaveDe(b);
    motivos[k] = motivos[k] || zerosPorMotivo_();
    if (motivos[k][b.motivo] !== undefined) motivos[k][b.motivo] += Number(b.quantidade);
  });
  return agrupar_(baixas, chaves).map(function (l) { l.motivos = motivos[chaveDe(l)]; return l; });
}

/** Baixas válidas de relatório no período, com o mês já calculado. */
function baixasDoPeriodo_(movimentos, filtro, config) {
  return movimentosDoPeriodo_(movimentos, filtro, config, function (m) { return m.tipo === TIPOS.BAIXA; });
}

/** Movimentos válidos de relatório no período que passam em aceita(movimento), com o mês já calculado. */
function movimentosDoPeriodo_(movimentos, filtro, config, aceita) {
  var ini = filtro.inicio ? new Date(filtro.inicio).getTime() : -Infinity;
  var fim = filtro.fim ? new Date(filtro.fim).getTime() : Infinity;
  return movimentosDeRelatorio_(movimentos, config).filter(function (m) {
    var t = new Date(m.data_hora).getTime();
    return aceita(m) && t >= ini && t <= fim;
  }).map(function (m) {
    var c = Object.assign({}, m);
    c.mes = mesDe_(m.data_hora);
    return c;
  });
}

/** "aaaa-mm-dd" de uma data, no fuso de São Paulo. */
function diaDe_(data) {
  return new Date(new Date(data).getTime() + FUSO_HORAS * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * Mês incompleto: o período começa depois do dia 1º, termina antes do último dia, ou o mês ainda
 * não acabou (hoje). Marca parcial = true e os dias que entram (parcial_de e parcial_ate, "aaaa-mm-dd").
 */
function marcarMesesIncompletos_(linhasMes, inicio, fim, hoje) {
  linhasMes.forEach(function (l) {
    var primeiro = diaDe_(inicioDoMes_(l.mes));
    var ultimo = diaDe_(fimDoMes_(l.mes).getTime() - 1);
    var de = inicio && diaDe_(inicio) > primeiro ? diaDe_(inicio) : primeiro;
    var ate = ultimo;
    if (fim && diaDe_(fim) < ate) ate = diaDe_(fim);
    if (hoje && diaDe_(hoje) < ate) ate = diaDe_(hoje);
    l.parcial = de !== primeiro || ate !== ultimo;
    l.parcial_de = l.parcial ? de : '';
    l.parcial_ate = l.parcial ? ate : '';
  });
}

/**
 * Quantos meses tem o período, para a média de baixas por mês. Mês inteiro conta 1; mês incompleto
 * conta a fração dos dias que entram (15 de 30 dias = 0,5). Vai do início (ou do primeiro mês com baixa)
 * até o fim ou hoje, o que vier antes. Sem baixas e sem início: 0.
 */
function mesesNoPeriodo_(meses, inicio, fim, hoje) {
  if (!inicio && !meses.length) return 0;
  var de = inicio || inicioDoMes_(meses[0].mes);
  var ate = fim && hoje ? Math.min(new Date(fim).getTime(), new Date(hoje).getTime()) : (fim || hoje || fimDoMes_(meses[meses.length - 1].mes).getTime() - 1);
  if (new Date(ate).getTime() < new Date(de).getTime()) return 0;
  var lista = mesesEntre_(de, ate).map(function (mes) { return { mes: mes }; });
  marcarMesesIncompletos_(lista, inicio, fim, hoje);
  var total = 0;
  lista.forEach(function (l) {
    if (!l.parcial) { total += 1; return; }
    var dias = diasEntre_(l.parcial_de + 'T12:00:00Z', l.parcial_ate + 'T12:00:00Z') + 1;
    total += Math.max(0, dias) / diasNoMes_(l.mes);
  });
  return total;
}

/** Média por mês, com uma casa nas unidades e centavos no R$; 0 sem meses. */
function mediaPorMes_(total, meses, reais) {
  if (!meses) return 0;
  return reais ? centavos_(total / meses) : Math.round(total / meses * 10) / 10;
}

/** % de cada motivo nas unidades do período, inteira. */
function comPorcentagem_(porMotivo, total) {
  return porMotivo.map(function (l) {
    l.pct = total ? Math.round(l.quantidade / total * 100) : 0;
    return l;
  });
}

/** Meses do gráfico: do início ao fim do filtro, ou só os meses que aparecem nos dados. */
function mesesDoGrafico_(filtro, baixas) {
  if (filtro.inicio && filtro.fim) return mesesEntre_(filtro.inicio, filtro.fim);
  var vistos = {};
  baixas.forEach(function (b) { vistos[b.mes] = true; });
  return Object.keys(vistos).sort();
}

/**
 * Relatório de Ferramentas e insumos.
 * filtro = {inicio: Date, fim: Date, itensPermitidos: {item_id: true} ou null}
 * linhas = linhas de pedido com data_pedido e entregas (para os tempos).
 * categoriaDoItem = {item_id: categoria_id}
 */
function calcularRelatorioFerramentas_(movimentos, linhas, filtro, config, categoriaDoItem) {
  var permitido = function (itemId) { return !filtro.itensPermitidos || filtro.itensPermitidos[String(Number(itemId))]; };
  var baixas = baixasDoPeriodo_(movimentos, filtro, config).filter(function (m) { return permitido(m.item_id); });
  var meses = mesesDoGrafico_(filtro, baixas);
  var linhasMes = baixasPorMes_(meses, baixas, filtro);

  var ini = filtro.inicio ? new Date(filtro.inicio).getTime() : -Infinity;
  var fim = filtro.fim ? new Date(filtro.fim).getTime() : Infinity;
  var linhasPeriodo = linhas.filter(function (l) {
    if (!l.data_pedido || !permitido(l.item_id)) return false;
    var t = new Date(l.data_pedido).getTime();
    return t >= ini && t <= fim;
  });
  var total = 0, valor = 0;
  baixas.forEach(function (b) { total += Number(b.quantidade); valor += valorDe_(b.quantidade, b.valor_unitario); });
  valor = centavos_(valor);
  // Média de baixas por mês: o mês incompleto conta pela fração dos dias.
  var nMeses = mesesNoPeriodo_(linhasMes, filtro.inicio, filtro.fim, filtro.hoje);
  var porItem = agruparPorMotivo_(baixas, ['item_id']).map(function (l) { l.media_mes = mediaPorMes_(l.quantidade, nMeses); return l; });
  return {
    total_baixas: total,
    valor_baixas: valor,
    meses_no_periodo: Math.round(nMeses * 100) / 100,
    media_mensal: { quantidade: mediaPorMes_(total, nMeses), valor: mediaPorMes_(valor, nMeses, true) },
    por_motivo: comPorcentagem_(agrupar_(baixas, ['motivo']), total),
    perdas: calcularPerdas_(baixas, valor),
    categoria_maior_perda: categoriaComMaiorPerda_(baixas, categoriaDoItem),
    meses: linhasMes,
    baixas_por_item: porItem,
    por_maquina: agruparPorMotivo_(baixas, ['maquina_uso_id']), // a mesma tabela do relatório de Máquinas
    baixas_por_turno: agrupar_(baixas, ['turno']),
    tempos: temposMedios_(linhasPeriodo),
    ajustes: ajustesPorMes_(movimentos, filtro, config, permitido)
  };
}

/* ---------- Entradas ---------- */

/** Chegou ao setor: Entrada no estoque ou Em uso com Entrada direta. */
function ehChegada_(m) {
  return m.tipo === TIPOS.ENTRADA || (m.tipo === TIPOS.EM_USO && m.procedencia === PROCEDENCIAS.ENTRADA_DIRETA);
}

/**
 * Relatório de Entradas: o que entrou, o que saiu e o que se perdeu no mesmo período.
 * filtro e categoriaDoItem: como em calcularRelatorioFerramentas_.
 * total e cada linha de por_item, por_categoria e meses têm os campos de cruzar_.
 */
function calcularRelatorioEntradas_(movimentos, filtro, config, categoriaDoItem) {
  var lista = movimentosDoPeriodo_(movimentos, filtro, config, function (m) { return ehChegada_(m) || m.tipo === TIPOS.BAIXA; })
    .filter(function (m) { return !filtro.itensPermitidos || filtro.itensPermitidos[String(Number(m.item_id))]; });
  lista.forEach(function (m) { m.categoria_id = categoriaDoItem[String(Number(m.item_id))] || ''; });

  var porItem = cruzarPor_(lista, 'item_id').map(function (l) {
    return Object.assign(l, precoNoPeriodo_(lista.filter(function (m) { return Number(m.item_id) === Number(l.item_id); })));
  });
  var doMes = {};
  cruzarPor_(lista, 'mes').forEach(function (l) { doMes[l.mes] = l; });
  var meses = mesesDoGrafico_(filtro, lista).map(function (mes) { return doMes[mes] || Object.assign({ mes: mes }, cruzar_([])); });
  marcarMesesIncompletos_(meses, filtro.inicio, filtro.fim, filtro.hoje);

  return {
    total: cruzar_(lista),
    por_item: porItem,
    por_categoria: cruzarPor_(lista, 'categoria_id'),
    meses: meses,
    unidades_sem_preco: somarBaixas_(lista.filter(function (m) { return ehChegada_(m) && !Number(m.valor_unitario); })).quantidade
  };
}

/** Soma entradas, baixas e perdas de uma lista de movimentos: cada uma {quantidade, valor}. */
function cruzar_(lista) {
  var entradas = somarBaixas_(lista.filter(ehChegada_));
  var baixas = somarBaixas_(lista.filter(function (m) { return m.tipo === TIPOS.BAIXA; }));
  var perdas = somarBaixas_(lista.filter(function (m) { return m.tipo === TIPOS.BAIXA && ehPerda_(m); }));
  return {
    entradas: entradas,
    baixas: baixas,
    diferenca: { quantidade: entradas.quantidade - baixas.quantidade, valor: centavos_(entradas.valor - baixas.valor) },
    perdas: perdas,
    perda_por_100: { quantidade: porCem_(perdas.quantidade, entradas.quantidade), valor: porCem_(perdas.valor, entradas.valor) }
  };
}

/** Quanto a parte representa a cada 100 do todo, com uma casa; null se o todo for zero (não há conta). */
function porCem_(parte, todo) { return todo ? Math.round(parte / todo * 1000) / 10 : null; }

/** Uma linha de cruzar_ para cada valor da chave ('item_id', 'categoria_id' ou 'mes'), do maior gasto em entradas para o menor. */
function cruzarPor_(lista, chave) {
  var grupos = {};
  lista.forEach(function (m) { (grupos[m[chave]] = grupos[m[chave]] || []).push(m); });
  return Object.keys(grupos).map(function (k) {
    var linha = cruzar_(grupos[k]);
    linha[chave] = grupos[k][0][chave];
    return linha;
  }).sort(function (a, b) { return b.entradas.valor - a.entradas.valor || b.perdas.valor - a.perdas.valor || b.baixas.valor - a.baixas.valor; });
}

/** Preço da primeira e da última entrada com valor, e a variação em %. Sem nenhuma, tudo null. */
function precoNoPeriodo_(movimentosDoItem) {
  var comPreco = movimentosDoItem.filter(function (m) { return ehChegada_(m) && Number(m.valor_unitario) > 0; })
    .sort(function (a, b) { return new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime() || Number(a.id) - Number(b.id); });
  if (!comPreco.length) return { preco_inicial: null, preco_final: null, preco_variacao: null };
  var inicial = Number(comPreco[0].valor_unitario), final = Number(comPreco[comPreco.length - 1].valor_unitario);
  return { preco_inicial: inicial, preco_final: final, preco_variacao: variacao_(final, inicial) };
}

/* ---------- Comparar anos ---------- */

/**
 * Baixas de um ano contra as de outro, mês a mês, pelas regras dos relatórios (como o relatório de Ferramentas).
 * filtro = {ano, comparado (números), medida: 'unidades' ou 'reais', itensPermitidos: {item_id: true} ou null,
 *           desde: 'aaaa-mm-dd' do primeiro registro do app, ou ''}
 * Devolve:
 * - meses: 12 linhas {mes: '01'..'12', a, b, diferenca, variacao, parcial}; a = ano, b = comparado.
 *   Mês depois de hoje = null (ainda não aconteceu). parcial = o mês de hoje, ainda em andamento.
 * - acumulado: de 1º de janeiro até o corte (hoje, ou 31/12 se o ano já acabou), nos dois anos, com a variação.
 * - por_motivo e por_categoria: {motivo ou categoria_id, a, b, variacao}, no mesmo período do acumulado.
 * - resumo: {a, b}, a média e os meses fora do comum de cada ano; ver resumoDoAno_.
 * - comprado: {a, b}, o que entrou em cada ano no mesmo período do acumulado: {quantidade, valor}.
 * categoriaDoItem = {item_id: categoria_id}
 */
function calcularComparacaoAnos_(movimentos, filtro, config, hoje, categoriaDoItem) {
  var mesHoje = mesDe_(hoje);
  var permitido = function (itemId) { return !filtro.itensPermitidos || filtro.itensPermitidos[String(Number(itemId))]; };
  var primeiroAno = Math.min(filtro.ano, filtro.comparado), ultimoAno = Math.max(filtro.ano, filtro.comparado);
  var periodo = { inicio: inicioDoMes_(primeiroAno + '-01'), fim: fimDoMes_(ultimoAno + '-12').getTime() - 1 };
  var baixas = baixasDoPeriodo_(movimentos, periodo, config).filter(function (b) { return permitido(b.item_id); });
  var entradas = movimentosDoPeriodo_(movimentos, periodo, config, ehChegada_).filter(function (m) { return permitido(m.item_id); });
  var medida = function (b) { return filtro.medida === 'reais' ? valorDe_(b.quantidade, b.valor_unitario) : Number(b.quantidade); };

  var porMes = {};
  baixas.forEach(function (b) { porMes[b.mes] = centavos_((porMes[b.mes] || 0) + medida(b)); });
  var doMes = function (ano, mm) {
    var mes = ano + '-' + mm;
    return mes > mesHoje ? null : (porMes[mes] || 0);
  };
  var meses = [];
  for (var n = 1; n <= 12; n++) {
    var mm = doisDigitos_(n);
    var a = doMes(filtro.ano, mm), b = doMes(filtro.comparado, mm);
    meses.push({ mes: mm, a: a, b: b, diferenca: diferencaOuNull_(a, b), variacao: variacao_(a, b), parcial: filtro.ano + '-' + mm === mesHoje });
  }

  var resumo = function (ano, lado) {
    return resumoDoAno_(ano, meses.map(function (l) { return l[lado]; }), filtro.desde || '', mesHoje, filtro.medida === 'reais');
  };

  // Acumulado: o mesmo período (dia e mês) nos dois anos.
  var diaHoje = diaDe_(hoje);
  var corte = String(filtro.ano) < diaHoje.slice(0, 4) ? '12-31' : diaHoje.slice(5);
  var corteComparado = corte === '02-29' && !anoBissexto_(filtro.comparado) ? '02-28' : corte;
  var acumulado = { ate: filtro.ano + '-' + corte, ate_comparado: filtro.comparado + '-' + corteComparado, a: 0, b: 0 };
  var porMotivo = {}, porCategoria = {};
  baixas.forEach(function (b) {
    var dia = diaDe_(b.data_hora);
    var lado = dia.slice(0, 4) === String(filtro.ano) && dia <= acumulado.ate ? 'a' :
      (dia.slice(0, 4) === String(filtro.comparado) && dia <= acumulado.ate_comparado ? 'b' : '');
    if (!lado) return;
    acumulado[lado] = centavos_(acumulado[lado] + medida(b));
    somarNoLado_(porMotivo, 'motivo', b.motivo, lado, medida(b));
    somarNoLado_(porCategoria, 'categoria_id', (categoriaDoItem || {})[String(Number(b.item_id))] || '', lado, medida(b));
  });
  acumulado.diferenca = diferencaOuNull_(acumulado.a, acumulado.b);
  acumulado.variacao = variacao_(acumulado.a, acumulado.b);
  // O que entrou de 1º de janeiro até o dia "ate" (aaaa-mm-dd).
  var compradoAte = function (ate) {
    return somarBaixas_(entradas.filter(function (m) { var dia = diaDe_(m.data_hora); return dia >= ate.slice(0, 4) + '-01-01' && dia <= ate; }));
  };
  return { ano: filtro.ano, comparado: filtro.comparado, medida: filtro.medida, meses: meses, acumulado: acumulado,
    comprado: { a: compradoAte(acumulado.ate), b: compradoAte(acumulado.ate_comparado) },
    resumo: { a: resumo(filtro.ano, 'a'), b: resumo(filtro.comparado, 'b') },
    por_motivo: ladosComVariacao_(porMotivo), por_categoria: ladosComVariacao_(porCategoria) };
}

var MINIMO_DE_MESES = 6; // com menos meses completos, não dá para dizer o que é normal

/**
 * A média do ano e os meses fora do comum. valores = os 12 meses, com null no que não aconteceu.
 * Só os meses completos entram na conta: nem o de hoje, nem os de antes do primeiro registro.
 * Devolve {meses: 12 x {mes, valor, completo}, meses_completos, media, mediana,
 *   minimo e maximo (o normal: média menos e mais 2 desvios padrão), fora: [{mes, lado: 'acima' ou 'abaixo'}]}.
 * Sem mês completo, media = null. Com poucos meses ou sem baixas, minimo e maximo = null e fora = [].
 */
function resumoDoAno_(ano, valores, desde, mesHoje, reais) {
  var meses = valores.map(function (valor, i) {
    var mes = ano + '-' + doisDigitos_(i + 1);
    var antesDoApp = mes < desde.slice(0, 7);
    return { mes: doisDigitos_(i + 1), valor: antesDoApp ? null : valor, completo: mes < mesHoje && mes + '-01' >= desde };
  });
  var completos = meses.filter(function (m) { return m.completo; });
  var numeros = completos.map(function (m) { return m.valor; });
  var arredondar = function (v) { return reais ? centavos_(v) : Math.round(v * 10) / 10; };
  var r = { meses: meses, meses_completos: numeros.length, media: null, mediana: null, minimo: null, maximo: null, fora: [] };
  if (!numeros.length) return r;
  var media = media_(numeros);
  r.media = arredondar(media);
  r.mediana = arredondar(mediana_(numeros));
  if (numeros.length < MINIMO_DE_MESES || !media) return r;
  var margem = 2 * desvioPadrao_(numeros);
  r.minimo = arredondar(Math.max(0, media - margem));
  r.maximo = arredondar(media + margem);
  completos.forEach(function (m) {
    if (m.valor > r.maximo) r.fora.push({ mes: m.mes, lado: 'acima' });
    if (m.valor < r.minimo) r.fora.push({ mes: m.mes, lado: 'abaixo' });
  });
  return r;
}

function media_(numeros) { return numeros.reduce(function (soma, n) { return soma + n; }, 0) / numeros.length; }

/** O valor do meio, com os números em ordem; se forem pares, a média dos dois do meio. */
function mediana_(numeros) {
  var emOrdem = numeros.slice().sort(function (a, b) { return a - b; });
  var meio = Math.floor(emOrdem.length / 2);
  return emOrdem.length % 2 ? emOrdem[meio] : (emOrdem[meio - 1] + emOrdem[meio]) / 2;
}

/** O quanto os números costumam se afastar da média. Divide por n - 1, como o DESVPAD da planilha. */
function desvioPadrao_(numeros) {
  var media = media_(numeros);
  var soma = numeros.reduce(function (total, n) { return total + (n - media) * (n - media); }, 0);
  return Math.sqrt(soma / (numeros.length - 1));
}

/** Soma no ano ("a") ou no comparado ("b") da linha deste motivo ou categoria. */
function somarNoLado_(mapa, coluna, valor, lado, quanto) {
  var l = mapa[valor];
  if (!l) { l = mapa[valor] = { a: 0, b: 0 }; l[coluna] = valor; }
  l[lado] = centavos_(l[lado] + quanto);
}

/** Linhas com a variação, da que mais pesa no ano para a que menos pesa. */
function ladosComVariacao_(mapa) {
  return Object.keys(mapa).map(function (k) { return Object.assign(mapa[k], { variacao: variacao_(mapa[k].a, mapa[k].b) }); })
    .sort(function (x, y) { return y.a - x.a || y.b - x.b; });
}

function diferencaOuNull_(a, b) { return a === null || b === null ? null : centavos_(a - b); }

/** Variação % de b para a, com uma casa (12,5). null se faltar um dos dois ou se b for zero. */
function variacao_(a, b) {
  if (a === null || b === null || !b) return null;
  return Math.round((a - b) / b * 1000) / 10;
}

function anoBissexto_(ano) { return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0; }

/** O primeiro movimento de todos os itens (ms), ou null sem nenhum. */
function primeiroMovimento_(saldos) {
  var primeiro = null;
  Object.keys(saldos).forEach(function (k) {
    var p = saldos[k].primeiro;
    if (p !== null && p !== undefined && (primeiro === null || p < primeiro)) primeiro = p;
  });
  return primeiro;
}

/** Anos com dados, do mais novo ao mais velho: do ano do primeiro movimento (aba saldos) até o ano de hoje. */
function anosComDados_(saldos, hoje) {
  var anoHoje = Number(diaDe_(hoje).slice(0, 4));
  var primeiro = primeiroMovimento_(saldos);
  var desde = primeiro === null ? anoHoje : Math.min(anoHoje, Number(diaDe_(primeiro).slice(0, 4)));
  var anos = [];
  for (var ano = anoHoje; ano >= desde; ano--) anos.push(ano);
  return anos;
}

/**
 * Ajustes de contagem por mês no período: quantidade e R$ dos ajustes para mais e para menos.
 * Carga inicial fica fora (regras de relatório). Muitos ajustes para menos = baixa que não foi registrada.
 */
function ajustesPorMes_(movimentos, filtro, config, permitido) {
  var ini = filtro.inicio ? new Date(filtro.inicio).getTime() : -Infinity;
  var fim = filtro.fim ? new Date(filtro.fim).getTime() : Infinity;
  var porMes = {};
  movimentosDeRelatorio_(movimentos, config).forEach(function (m) {
    var t = new Date(m.data_hora).getTime();
    if (m.tipo !== TIPOS.AJUSTE || t < ini || t > fim || !permitido(m.item_id)) return;
    var mes = mesDe_(m.data_hora);
    var l = porMes[mes] = porMes[mes] || { mes: mes, mais_qtd: 0, mais_valor: 0, menos_qtd: 0, menos_valor: 0 };
    var q = Number(m.quantidade);
    var valor = valorDe_(Math.abs(q), m.valor_unitario);
    if (q > 0) { l.mais_qtd += q; l.mais_valor = centavos_(l.mais_valor + valor); }
    if (q < 0) { l.menos_qtd += -q; l.menos_valor = centavos_(l.menos_valor + valor); }
  });
  return Object.keys(porMes).sort().map(function (mes) { return porMes[mes]; });
}

/**
 * Relatório de Máquinas. As baixas contam pela máquina onde a ferramenta estava sendo usada (maquina_uso_id).
 * filtro = {inicio, fim, maquinasPermitidas: {maquina_id: true} ou null}
 * categoriaDoItem = {item_id: categoria_id}
 */
function calcularRelatorioMaquinas_(movimentos, filtro, config, categoriaDoItem) {
  var baixas = baixasDoPeriodo_(movimentos, filtro, config).filter(function (m) {
    return !filtro.maquinasPermitidas || filtro.maquinasPermitidas[String(Number(m.maquina_uso_id))];
  }).map(function (m) {
    m.categoria_id = categoriaDoItem[String(Number(m.item_id))] || '';
    return m;
  });
  var total = 0, valor = 0;
  baixas.forEach(function (b) { total += Number(b.quantidade); valor += valorDe_(b.quantidade, b.valor_unitario); });
  return {
    total_baixas: total,
    valor_baixas: Math.round(valor * 100) / 100,
    por_maquina: agruparPorMotivo_(baixas, ['maquina_uso_id']),
    por_motivo: comPorcentagem_(agrupar_(baixas, ['motivo']), total), // % das unidades
    por_categoria: agrupar_(baixas, ['categoria_id']),
    por_turno: agrupar_(baixas, ['turno'])
  };
}
