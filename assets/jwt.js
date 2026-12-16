/* Decodificador JWT e Base64 — funções puras + wiring do DOM */
function b64urlDecode(str) {
  var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var bin = atob(s);
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}
function b64urlEncode(str) {
  var bytes = new TextEncoder().encode(str);
  var bin = '';
  bytes.forEach(function (b) { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function jwtResultHtml(d) {
  var html = '<h4>Header</h4>' + escapeHtml(JSON.stringify(d.header, null, 2))
    + '\n\n<h4>Payload</h4>' + escapeHtml(JSON.stringify(d.payload, null, 2));
  if (d.expiresAt) {
    html += '\n\n<h4>Expiração</h4>' + escapeHtml(d.expiresAt + (d.expired ? ' — EXPIRADO' : ' — válido, faltam ' + d.expiresInSeconds + 's'));
  }
  html += '\n\n<h4>Assinatura</h4>' + escapeHtml(d.signature) + '\n(assinatura não verificada aqui — só decodificação, sem segredo)';
  return html;
}
function jwtDecode(token) {
  var parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('JWT precisa de 3 partes separadas por ponto (header.payload.signature).');
  var header = JSON.parse(b64urlDecode(parts[0]));
  var payload = JSON.parse(b64urlDecode(parts[1]));
  var out = { header: header, payload: payload, signature: parts[2] };
  if (payload.exp) {
    var exp = new Date(payload.exp * 1000);
    out.expiresAt = exp.toISOString();
    out.expired = Date.now() > exp.getTime();
    out.expiresInSeconds = Math.round((exp.getTime() - Date.now()) / 1000);
  }
  if (payload.iat) out.issuedAt = new Date(payload.iat * 1000).toISOString();
  return out;
}
function base64Encode(str) { return btoa(unescape(encodeURIComponent(str))); }
function base64Decode(str) {
  var clean = String(str).replace(/\s/g, '');
  return decodeURIComponent(escape(atob(clean)));
}
function copyText(text, btn) {
  function done(){ if (btn) { var t = btn.textContent; btn.textContent = 'Copiado!'; setTimeout(function(){ btn.textContent = t; }, 1200); } }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
  } else { fallbackCopy(text); done(); }
}
function fallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var jwtIn = $('jwt'), jwtOut = $('jwt-out'), b64In = $('b64'), b64Out = $('b64-out');
    $('btn-jwt').addEventListener('click', function () {
      try {
        var d = jwtDecode(jwtIn.value);
        jwtOut.hidden = false; jwtOut.className = 'out ok';
        jwtOut.innerHTML = jwtResultHtml(d);
      } catch (e) {
        jwtOut.hidden = false; jwtOut.className = 'out erro';
        jwtOut.textContent = 'Não deu pra decodificar: ' + (e && e.message || e);
      }
    });
    $('btn-b64-enc').addEventListener('click', function () {
      try { b64Out.hidden = false; b64Out.className = 'out ok'; b64Out.textContent = base64Encode(b64In.value); }
      catch (e) { b64Out.hidden = false; b64Out.className = 'out erro'; b64Out.textContent = 'Erro ao codificar: ' + (e && e.message || e); }
    });
    $('btn-b64-dec').addEventListener('click', function () {
      try { b64Out.hidden = false; b64Out.className = 'out ok'; b64Out.textContent = base64Decode(b64In.value); }
      catch (e) { b64Out.hidden = false; b64Out.className = 'out erro'; b64Out.textContent = 'Base64 inválido: ' + (e && e.message || e); }
    });
    $('btn-b64-copiar').addEventListener('click', function () { if (!b64Out.hidden) copyText(b64Out.textContent, $('btn-b64-copiar')); });
    $('btn-b64-limpar').addEventListener('click', function () { b64In.value = ''; b64Out.hidden = true; b64Out.textContent = ''; });
    $('btn-jwt-limpar').addEventListener('click', function () { jwtIn.value = ''; jwtOut.hidden = true; jwtOut.textContent = ''; });
    $('btn-jwt-exemplo').addEventListener('click', function () {
      jwtIn.value = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZWtvIiwiY2VuYSI6ImJsdW1lbmF1IiwiaWF0IjoxNzY1MTIwMDAwLCJleHAiOjE4OTM0NTYwMDB9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      $('btn-jwt').click();
    });
  });
}
if (typeof module !== 'undefined') { module.exports = { jwtDecode: jwtDecode, jwtResultHtml: jwtResultHtml, escapeHtml: escapeHtml, base64Encode: base64Encode, base64Decode: base64Decode, b64urlEncode: b64urlEncode, b64urlDecode: b64urlDecode }; }
