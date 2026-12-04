// Rotas do SPA (último trecho sem extensão) recebem o index.html; arquivos seguem como estão.
function handler(event) {
  var request = event.request;
  var last = request.uri.split('/').pop();
  if (last.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}
