/**
 * Fotos.js
 * Foto do item, guardada numa pasta do Drive (seção 2, foto_id).
 * A tela reduz a foto antes de enviar (cerca de 600 px), para ficar leve no celular.
 */

var NOME_PASTA_FOTOS = 'Estoque Usinagem - fotos';
var TAMANHO_MAXIMO_FOTO = 2 * 1024 * 1024; // 2 MB depois de reduzida

/**
 * Recebe a foto em base64 (texto) e grava no Drive. Devolve o item com o novo foto_id.
 * O arquivo fica visível para quem tem o link, porque quem usa o app não tem acesso ao Drive do dono.
 */
function salvarFotoItem(token, itemId, base64, tipoArquivo) {
  var usuario = validarSessao_(token);
  if (['image/jpeg', 'image/png'].indexOf(tipoArquivo) < 0) throw new Error('Envie a foto em JPG ou PNG.');
  var bytes = Utilities.base64Decode(String(base64 || ''));
  if (!bytes.length) throw new Error('A foto veio vazia. Tente de novo.');
  if (bytes.length > TAMANHO_MAXIMO_FOTO) throw new Error('A foto está grande demais (máximo 2 MB).');
  return comBloqueio_(function () {
    var item = buscarPorId_('itens', itemId);
    if (!item) throw new Error('Item não encontrado.');
    var nome = 'item-' + item.id + '-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMdd-HHmmss');
    var arquivo = pastaDeFotos_().createFile(Utilities.newBlob(bytes, tipoArquivo, nome));
    arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    if (item.foto_id) {
      try { DriveApp.getFileById(item.foto_id).setTrashed(true); } catch (e) { /* foto antiga já não existe */ }
    }
    var gravado = atualizarLinha_('itens', item.id, { foto_id: arquivo.getId() });
    anotarCadastro_(usuario, 'itens', item, gravado, ACOES_CADASTRO.EDITOU);
    return { ok: true, mensagem: 'Foto salva.', registro: paraTela_(gravado) };
  });
}

function pastaDeFotos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ID_PASTA_FOTOS');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(NOME_PASTA_FOTOS);
  props.setProperty('ID_PASTA_FOTOS', pasta.getId());
  return pasta;
}
