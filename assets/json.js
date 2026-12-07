/* Formatador/validador de JSON — funções puras + wiring do DOM */
function jsonFormat(input, indent) {
  var parsed = JSON.parse(input);
  return JSON.stringify(parsed, null, indent == null ? 2 : indent);
}
function jsonMinify(input) {
  return JSON.stringify(JSON.parse(input));
}
function jsonValidate(input) {
  try { JSON.parse(input); return { ok: true }; }
  catch (e) { return { ok: false, error: String(e && e.message || e) }; }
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
    var entrada = $('entrada'), saida = $('saida'), indent = $('indent');
    function run(mode) {
      var raw = entrada.value;
      if (!raw.trim()) { saida.hidden = true; return; }
      var v = jsonValidate(raw);
      if (!v.ok) {
        saida.hidden = false; saida.className = 'out erro';
        saida.innerHTML = '<h4>JSON inválido</h4>' + v.error.replace(/</g, '&lt;');
        return;
      }
      saida.hidden = false; saida.className = 'out ok';
      saida.textContent = mode === 'min' ? jsonMinify(raw) : jsonFormat(raw, parseInt(indent.value, 10));
    }
    $('btn-formatar').addEventListener('click', function () { run('pretty'); });
    $('btn-minificar').addEventListener('click', function () { run('min'); });
    $('btn-copiar').addEventListener('click', function () {
      if (!saida.hidden && saida.textContent) copyText(saida.textContent, $('btn-copiar'));
    });
    $('btn-limpar').addEventListener('click', function () {
      entrada.value = ''; saida.hidden = true; saida.textContent = ''; entrada.focus();
    });
    $('btn-exemplo').addEventListener('click', function () {
      entrada.value = '{\n  "artista": "Wes",\n  "faixa": "Use Somebody (Wes edit)",\n  "data": "2026-11-25",\n  "tags": ["house", "blumenau"]\n}';
      run('pretty');
    });
  });
}
if (typeof module !== 'undefined') { module.exports = { jsonFormat: jsonFormat, jsonMinify: jsonMinify, jsonValidate: jsonValidate }; }
