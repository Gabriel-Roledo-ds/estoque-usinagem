/**
 * Main.js
 * Abre o app no navegador (web app).
 */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Estoque Usinagem')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Junta outro arquivo HTML dentro do Index (CSS e JavaScript da tela).
 * Uso no HTML: <?!= incluir_('Estilo') ?>
 */
function incluir_(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}
