/* Conversor de case — funções puras + DOM */
function splitWords(input) {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9À-ÿ]+/g, ' ')
    .trim().split(/\s+/).filter(Boolean);
}
function convertCase(input) {
  var words = splitWords(input);
  if (!words.length) return { camel: '', pascal: '', snake: '', kebab: '', upperSnake: '', title: '', constant: '' };
  var lower = words.map(function (w) { return w.toLowerCase(); });
  var cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1); };
  return {
    camel: lower[0] + lower.slice(1).map(cap).join(''),
    pascal: lower.map(cap).join(''),
    snake: lower.join('_'),
    kebab: lower.join('-'),
    upperSnake: lower.join('_').toUpperCase(),
    title: lower.map(cap).join(' '),
    constant: lower.join('_').toUpperCase()
  };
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
    var entrada = $('entrada'), saida = $('saida');
    var rotulos = { camel: 'camelCase', pascal: 'PascalCase', snake: 'snake_case', kebab: 'kebab-case', upperSnake: 'UPPER_SNAKE_CASE', title: 'Title Case' };
    function run() {
      var r = convertCase(entrada.value);
      if (!entrada.value.trim()) { saida.hidden = true; return; }
      saida.hidden = false; saida.className = 'out ok';
      saida.innerHTML = Object.keys(rotulos).map(function (k) {
        return '<div class="kv"><dt>' + rotulos[k] + '</dt><dd><code>' + r[k] + '</code> <button class="btn ghost btn-mini" type="button" data-copy="' + r[k].replace(/"/g, '&quot;') + '">copiar</button></dd></div>';
      }).join('');
      saida.querySelectorAll('[data-copy]').forEach(function (b) {
        b.addEventListener('click', function () { copyText(b.dataset.copy, b); });
      });
    }
    entrada.addEventListener('input', run);
    $('btn-exemplo').addEventListener('click', function () { entrada.value = 'Use Somebody (Wes edit)'; run(); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; });
  });
}
if (typeof module !== 'undefined') { module.exports = { splitWords: splitWords, convertCase: convertCase }; }
