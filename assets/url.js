/* URL encode/decode + query parser — funções puras + DOM */
function urlEncode(input, modo) {
  return modo === 'componente' ? encodeURIComponent(input) : encodeURI(input);
}
function urlDecode(input) {
  try { return { ok: true, value: decodeURIComponent(input) }; }
  catch (e) { try { return { ok: true, value: decodeURI(input) }; } catch (e2) { return { ok: false, error: String(e && e.message || e) }; } }
}
function parseQuery(url) {
  var q = url;
  var idx = url.indexOf('?');
  if (idx !== -1) q = url.slice(idx + 1);
  q = q.split('#')[0];
  if (!q.trim()) return [];
  return q.split('&').filter(Boolean).map(function (par) {
    var i = par.indexOf('=');
    var k = i === -1 ? par : par.slice(0, i), v = i === -1 ? '' : par.slice(i + 1);
    var dec = function (s) { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } };
    return { chave: dec(k), valor: dec(v) };
  });
}
function copyText(text, btn) {
  function done() { if (btn) { var t = btn.textContent; btn.textContent = 'Copiado!'; setTimeout(function () { btn.textContent = t; }, 1200); } }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
  else { fallbackCopy(text); done(); }
}
function fallbackCopy(text) {
  var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var entrada = $('entrada'), saida = $('saida'), tabela = $('tabela');
    function mostrar(texto, ok) {
      saida.hidden = false; saida.className = ok === false ? 'out erro' : 'out ok'; saida.textContent = texto;
    }
    $('btn-codificar').addEventListener('click', function () {
      var modo = document.querySelector('input[name="modo"]:checked').value;
      mostrar(urlEncode(entrada.value, modo));
    });
    $('btn-decodificar').addEventListener('click', function () {
      var r = urlDecode(entrada.value);
      if (r.ok) mostrar(r.value); else mostrar('Erro ao decodificar: ' + r.error, false);
    });
    $('btn-query').addEventListener('click', function () {
      var pars = parseQuery(entrada.value);
      if (!pars.length) { tabela.innerHTML = '<p class="muted">Nenhum parâmetro na URL.</p>'; return; }
      tabela.innerHTML = '<h4>Parâmetros da query</h4>' + pars.map(function (p) {
        return '<div class="kv"><dt>' + p.chave.replace(/</g, '&lt;') + '</dt><dd>' + p.valor.replace(/</g, '&lt;') + '</dd></div>';
      }).join('');
    });
    $('btn-exemplo').addEventListener('click', function () { entrada.value = 'https://cenablumenau.com.br/artista.html?artista=Wes&faixa=Use Somebody (Wes edit)'; });
    $('btn-copiar').addEventListener('click', function () { if (!saida.hidden && saida.textContent) copyText(saida.textContent, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; tabela.innerHTML = ''; });
  });
}
if (typeof module !== 'undefined') { module.exports = { urlEncode: urlEncode, urlDecode: urlDecode, parseQuery: parseQuery }; }
