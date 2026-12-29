// D40 e D49: histórico de cadastros, pedidos e acessos (quem fez, quando, antes e depois) e a tela, que junta com os registros.
var test = require('node:test');
var assert = require('node:assert');
var carregar = require('./carregar');
var ajuda = require('./ajuda');
var cenario = ajuda.cenario;

/** Linhas da aba, sem as que o cenário criou (só as de depois de "desde") e sem a entrada no app. */
function anotadas(app, desde) {
  return app.lerTabela_('historico_cadastros').filter(function (l) { return l.acao !== 'ENTROU'; }).slice(desde || 0);
}

test('cadastrar, editar, desativar e reativar geram uma linha cada, com o antes e o depois', function () {
  var s = carregar.appComSessao();
  var a = s.app, t = s.token;
  var item = a.salvarCadastro(t, 'itens', { codigo: '0009', categoria_id: 2, descricao: 'Broca 9 mm', estoque_minimo: '5', valor_unitario: '10,50' }).registro;
  a.salvarCadastro(t, 'itens', { id: item.id, codigo: '0009', categoria_id: 1, descricao: 'Broca 9 mm', fornecedor: 'Alfa', estoque_minimo: '8', valor_unitario: '10,50' });
  a.desativarCadastro(t, 'itens', item.id);
  a.reativarCadastro(t, 'itens', item.id);
  var l = anotadas(a);
  assert.strictEqual(l.map(function (x) { return x.acao; }).join(), 'CADASTROU,EDITOU,DESATIVOU,REATIVOU');
  assert.strictEqual(l[0].mudancas, 'Código: 0009\nDescrição: Broca 9 mm\nCategoria: Broca / Ponta\nEstoque mínimo: 5\nValor unitário: R$ 10,50');
  assert.strictEqual(l[1].mudancas, 'Categoria: Broca / Ponta → Pastilha / Inserto\nFornecedor: vazio → Alfa\nEstoque mínimo: 5 → 8');
  assert.ok(l.every(function (x) { return x.nome === 'Broca 9 mm' && x.tabela === 'itens' && Number(x.registro_id) === Number(item.id) && Number(x.usuario_id) === 1; }));
  assert.ok(l[0].data_hora instanceof Date || !isNaN(new Date(l[0].data_hora)));
});

test('máquina, categoria, usuário e configurações também são anotados', function () {
  var s = carregar.appComSessao();
  s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'D600', setor: 'Torno' });
  s.app.salvarCadastro(s.token, 'categorias', { nome: 'Graxas', consumivel: 'sim' });
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  s.app.salvarConfiguracoes(s.token, { estoque_minimo_padrao: 7, margem_alerta: 2, usar_compras: 'sim' });
  assert.strictEqual(anotadas(s.app).map(function (x) { return x.tabela + ' ' + x.nome + ' ' + x.mudancas.replace(/\n/g, '; '); }).join(' | '),
    'maquinas D600 Título: D600; Setor: Torno | categorias Graxas Nome: Graxas; Consumível: sim | ' +
    'usuarios Bia Nome: Bia; E-mail: bi****@exemplo.com | configuracoes Configurações Estoque mínimo padrão: 10 → 7; Compras ligadas: não → sim');
});

test('não anota: edição sem mudança, cadastro recusado, desativar o que já estava desativado e envio repetido', function () {
  var s = carregar.appComSessao();
  var a = s.app, t = s.token;
  var m = a.salvarCadastro(t, 'maquinas', { titulo: 'D600', setor: 'Torno' }, 'req-x').registro;
  a.salvarCadastro(t, 'maquinas', { titulo: 'D600', setor: 'Torno' }, 'req-x');
  a.salvarCadastro(t, 'maquinas', { id: m.id, titulo: 'D600', setor: 'Torno' });
  assert.throws(function () { a.salvarCadastro(t, 'maquinas', { titulo: 'D600', setor: 'Torno' }); }, /Já existe/);
  a.salvarConfiguracoes(t, { estoque_minimo_padrao: 10, margem_alerta: 2 });
  assert.strictEqual(anotadas(a).length, 1);
  a.desativarCadastro(t, 'maquinas', m.id);
  a.desativarCadastro(t, 'maquinas', m.id);
  assert.strictEqual(anotadas(a).length, 2);
});

test('foto (sem o ID do arquivo) e preço mudado pela Entrada; os outros registros não anotam nada', function () {
  var s = cenario();
  var desde = anotadas(s.app).length;
  s.app.salvarFotoItem(s.token, 1, Buffer.from('foto').toString('base64'), 'image/jpeg');
  s.app.salvarFotoItem(s.token, 1, Buffer.from('outra').toString('base64'), 'image/jpeg');
  s.entrada(10, { valor_unitario: '12,00' });
  s.entrada(5, { valor_unitario: '12,00' });
  s.emUso(2);
  s.baixa(1);
  assert.strictEqual(anotadas(s.app, desde).map(function (x) { return x.mudancas; }).join(' | '),
    'Foto: incluída | Foto: trocada | Valor unitário: R$ 10,00 → R$ 12,00');
});

test('listarHistorico junta registros e cadastros por data, com os filtros de cada escolha', function () {
  carregar.definirAgora('2026-12-01T12:00:00Z');
  var s = cenario();
  carregar.definirAgora('2026-12-02T12:00:00Z');
  s.entrada(10);
  carregar.definirAgora('2026-12-03T12:00:00Z');
  s.app.salvarCadastro(s.token, 'maquinas', { id: s.M1, titulo: 'M1-A', setor: 'Torno' });
  carregar.definirAgora('2026-12-04T12:00:00Z');
  s.emUso(1);
  var listar = function (f) { return s.app.listarHistorico(s.token, f); };
  var tudo = listar({ inicio: '2026-12-02', fim: '2026-12-31' });
  assert.strictEqual(tudo.linhas.map(function (l) { return l.especie + ' ' + (l.acao || l.tipo); }).join(), 'registro EM_USO,cadastro EDITOU,registro ENTRADA');
  assert.strictEqual(tudo.linhas[1].mudancas, 'Título: M1 → M1-A');
  assert.strictEqual(tudo.linhas[1].usuario, 'dono');
  assert.strictEqual(tudo.linhas[1].data_hora, '2026-12-03 09:00');
  var registros = listar({ mostrar: 'registros', tipo: 'ENTRADA' });
  assert.strictEqual([registros.total, registros.quantidade, registros.valor].join(), '1,10,100');
  assert.strictEqual(listar({ mostrar: 'cadastros' }).total, 5); // M1, M2, configurações, item e a edição
  assert.strictEqual(listar({ mostrar: 'cadastros', tabela: 'maquinas', acao: 'EDITOU' }).total, 1);
  assert.strictEqual(listar({ mostrar: 'cadastros', fim: '2026-12-02' }).total, 4);
  assert.strictEqual(listar({ usuario_id: 99 }).total, 0);
  assert.throws(function () { s.app.listarHistorico('', {}); }, /SESSAO/);
  carregar.definirAgora(null);
});

test('a lista para em 500 e diz quantas são', function () {
  var s = cenario();
  var linhas = [];
  for (var i = 0; i < 600; i++) linhas.push({ data_hora: new Date(), usuario_id: 1, tabela: 'itens', registro_id: 1, nome: 'x', acao: 'EDITOU', mudancas: 'a' });
  s.app.inserirLinhas_('historico_cadastros', linhas);
  s.entrada(1);
  var r = s.app.listarHistorico(s.token, {});
  assert.strictEqual(r.mostrando, 500);
  assert.strictEqual(r.total, 605); // 600, mais 4 do cenário e a entrada
});

test('planilha de antes da D40: a lista abre vazia e a primeira gravação cria a aba', function () {
  var s = carregar.appComSessao();
  var ss = s.app.planilha_();
  ss.deleteSheet(ss.getSheetByName('historico_cadastros'));
  assert.strictEqual(s.app.listarHistorico(s.token, {}).total, 0);
  s.app.salvarCadastro(s.token, 'maquinas', { titulo: 'D600', setor: 'Torno' });
  assert.strictEqual(s.app.listarHistorico(s.token, {}).total, 1);
});

test('refazer a base de exemplo limpa o histórico dos cadastros e diz quem refez', function () {
  var s = carregar.appComSessao();
  s.app.gerarDadosDeExemplo();
  s.app.salvarCadastro(s.token, 'categorias', { nome: 'Graxas' });
  s.app.refazerBaseDeExemplo(s.token);
  var l = anotadas(s.app);
  assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].nome + ': ' + l[0].mudancas, 'Base de exemplo: Dados da planilha: trocados pela base de exemplo');
});

test('restaurar um backup de antes da D40 (sem a aba) mantém o histórico atual', function () {
  var s = carregar.appComSessao();
  var ss = s.app.planilha_();
  ss.deleteSheet(ss.getSheetByName('historico_cadastros'));
  s.app.copiarParaBackup_(); // backup "antigo", sem a aba
  s.app.salvarCadastro(s.token, 'categorias', { nome: 'Graxas' });
  s.app.restaurarUltimoBackup();
  assert.strictEqual(anotadas(s.app).length, 1);
  assert.ok(!s.app.lerTabela_('categorias').some(function (c) { return c.nome === 'Graxas'; }), 'os cadastros voltaram');
});

/* ---------- D49: pedidos, acessos e a tela por dia ---------- */

test('cada ação num pedido é anotada, com quem fez', function () {
  var s = cenario(), a = s.app, t = s.token;
  a.salvarCadastro(t, 'itens', { codigo: '0002', categoria_id: 2, descricao: 'Fresa 10 mm' });
  var desde = anotadas(a).length;
  a.criarPedido(t, { numero_sc: '77', itens: [{ item_id: 1, qtd_pedida: 20 }, { item_id: 2, qtd_pedida: 5 }] }, 'p1');
  a.criarPedido(t, { numero_sc: '77', itens: [{ item_id: 1, qtd_pedida: 20 }, { item_id: 2, qtd_pedida: 5 }] }, 'p1'); // toque duplo
  a.aprovarLinhas(t, [{ pedido_item_id: 1, qtd_aprovada: 15 }, { pedido_item_id: 2, qtd_aprovada: 0 }], '', 'p2');
  a.registrarEntrega(t, 1, 6, '', 'p3');
  a.desfazerEntrega(t, 1);
  a.cancelarLinha(t, 1);
  assert.strictEqual(anotadas(a, desde).map(function (l) { return l.acao + ' ' + l.nome + ' | ' + l.mudancas.replace(/\n/g, '; '); }).join('\n'), [
    'PEDIU Pedido 1 (SC 77) | Broca 8 mm: 20; Fresa 10 mm: 5',
    'APROVOU Broca 8 mm | Pedido: 1; Pedida: 20; Aprovada: 15',
    'RECUSOU Fresa 10 mm | Pedido: 1; Pedida: 5',
    'ENTREGOU Broca 8 mm | Pedido: 1; Entregue: 6; Faltam: 9',
    'DESFEZ_ENTREGA Broca 8 mm | Pedido: 1; Entrega desfeita: 6',
    'CANCELOU Broca 8 mm | Pedido: 1; Situação: APROVADO → CANCELADO'
  ].join('\n'));
  assert.ok(anotadas(a, desde).every(function (l) { return Number(l.usuario_id) === 1; }));
  assert.throws(function () { a.cancelarLinha(t, 1); }, /em aberto/);
  assert.strictEqual(anotadas(a, desde).length, 6);
  assert.strictEqual(a.listarHistorico(t, { mostrar: 'pedidos' }).total, 6);
  assert.strictEqual(a.listarHistorico(t, { mostrar: 'pedidos', acao: 'APROVOU' }).total, 1);
});

test('entrar e sair do app só aparecem em Acessos; uma falha ao anotar não impede ninguém', function () {
  var s = cenario(), a = s.app, t = s.token;
  a.salvarCadastro(t, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  var emails = a._google._emails;
  var entrarBia = function () { a.pedirCodigo('bia@exemplo.com'); return a.entrar('bia@exemplo.com', emails[emails.length - 1].body.match(/é (\d{8})/)[1]).token; };
  a.sair(entrarBia());
  a.sair('sessao-que-nao-existe');
  var acessos = a.listarHistorico(t, { mostrar: 'acessos' }).linhas.map(function (l) { return l.acao + ' ' + l.nome; });
  assert.strictEqual(acessos.sort().join(), 'CADASTROU Bia,ENTROU Bia,ENTROU dono,SAIU Bia');
  var tudo = a.listarHistorico(t, {}).linhas.map(function (l) { return l.especie + ' ' + l.acao; });
  assert.ok(tudo.indexOf('acesso CADASTROU') >= 0 && tudo.indexOf('acesso ENTROU') < 0 && tudo.indexOf('acesso SAIU') < 0);
  assert.strictEqual(a.listarHistorico(t, { mostrar: 'cadastros' }).linhas.filter(function (l) { return l.tabela === 'usuarios'; }).length, 0);
  var original = a.anotarLinha_;
  a.anotarLinha_ = function () { throw new Error('planilha fora do ar'); };
  var token = entrarBia();
  assert.ok(a.carregarDados(token));
  assert.strictEqual(a.sair(token).ok, true);
  assert.throws(function () { a.carregarDados(token); }, /SESSAO/);
  a.anotarLinha_ = original;
});

test('a contagem de cada dia é completa, mesmo quando as linhas param em 500', function () {
  carregar.definirAgora('2026-12-04T12:00:00Z');
  var s = cenario();
  var no = function (dia, n) { for (var i = 0, l = []; i < n; i++) l.push({ data_hora: new Date(dia + 'T10:00:00'), usuario_id: 1, tabela: 'itens', nome: 'x', acao: 'EDITOU', mudancas: 'a' }); return l; };
  s.app.inserirLinhas_('historico_cadastros', no('2026-12-01', 100).concat(no('2026-12-02', 450)));
  s.entrada(3);
  s.app.salvarCadastro(s.token, 'usuarios', { nome: 'Bia', email: 'bia@exemplo.com' });
  var r = s.app.listarHistorico(s.token, {});
  assert.strictEqual(r.mostrando, 500);
  assert.strictEqual(r.dias.map(function (d) { return [d.dia, d.registro, d.cadastro, d.pedido, d.acesso].join(' '); }).join(),
    '2026-12-04 1 4 0 1,2026-12-02 0 450 0 0,2026-12-01 0 100 0 0');
  assert.strictEqual(s.app.listarHistorico(s.token, { inicio: '2026-12-01', fim: '2026-12-01' }).linhas.length, 100);
  carregar.definirAgora(null);
});

test('a tela: um dia por linha com o resumo, só o mais recente aberto, e o que falta de um dia é buscado', function () {
  var t = ajuda.appDaTela(['TelaHistorico']);
  t.el = ajuda.criarNo;
  t.App.dados = { usuarios: [{ id: 1, nome: 'Ana' }], maquinas: [], config: {} };
  var pedidos = [];
  t.chamar = function (funcao, filtro) { pedidos.push(filtro); return { then: function () { return { catch: function () {} }; } }; };
  t.carregando = function () {};
  var hoje = t.hojeTexto(), ontem = t.diasAtrasTexto(1);
  var r = { total: 4, quantidade: 2, valor: 90, dias: [{ dia: hoje, registro: 1, cadastro: 1, pedido: 0, acesso: 0 }, { dia: ontem, registro: 0, cadastro: 0, pedido: 2, acesso: 0 }], linhas: [
    { especie: 'registro', id: 9, tipo: 'BAIXA', quantidade: 2, motivo: 'desgaste', item: 'Broca 8 mm', maquina: 'T-02', valor: 90, usuario: 'Bia', data_hora: hoje + ' 14:32', origem: 'NORMAL' },
    { especie: 'cadastro', tabela: 'itens', acao: 'EDITOU', nome: 'Fresa', mudancas: 'Estoque mínimo: 5 → 8', usuario: 'Ana', data_hora: hoje + ' 13:05' }] };
  var tela = t.diasDoHistorico(r, { mostrar: '', usuario_id: '' });
  var dias = ajuda.comClasse(tela, 'dia');
  assert.strictEqual(dias.map(function (d) { return !!d.atributos.open + ' ' + ajuda.texto(d.filhos[0]); }).join(' | '),
    'true › Hoje ' + t.dataBR(hoje) + ' 1 registro, 1 cadastro | false › Ontem ' + t.dataBR(ontem) + ' 2 pedidos');
  assert.strictEqual(ajuda.comClasse(dias[0], 'linha-historico').map(function (l) { return ajuda.texto(l).replace(/\s+/g, ' ').trim(); }).join(' | '),
    '14:32 Registro Baixa de 2 un. por desgaste Broca 8 mm · T-02 Bia R$ 90,00 | 13:05 Cadastro Editou item Fresa · Estoque mínimo: 5 → 8 Ana');
  assert.strictEqual(pedidos.length, 0);
  t.umDia(r.dias[1], [], true, { mostrar: '', usuario_id: 1 });
  assert.strictEqual(JSON.stringify(pedidos), JSON.stringify([{ mostrar: '', usuario_id: 1, inicio: ontem, fim: ontem }]));
  assert.strictEqual(t.resumoDosFiltros({ inicio: '2026-12-01', fim: '2026-12-31', usuario_id: 1, tipo: 'BAIXA' }), '01/12/2026 a 31/12/2026 · Ana · mais 1 filtro');
});
