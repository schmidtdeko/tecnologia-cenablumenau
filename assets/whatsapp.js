/* Gerador de link de WhatsApp — funções puras + DOM */
function normalizarTelefone(input) {
  var d = (input || '').replace(/\D/g, '');
  if (d.indexOf('55') === 0 && d.length > 11) d = d.slice(2);
  if (d.length === 10 || d.length === 11) return '55' + d;
  if (d.length > 11) return d;
  return d;
}
function gerarWhatsApp(telefone, mensagem) {
  var tel = normalizarTelefone(telefone);
  if (!tel || tel.length < 12) return { ok: false, error: 'Digite um número válido com DDD, ex.: (47) 99999-9999.', link: '' };
  var link = 'https://wa.me/' + tel + (mensagem ? '?text=' + encodeURIComponent(mensagem) : '');
  return { ok: true, error: '', link: link, telefone: tel };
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
    var tel = $('telefone'), msg = $('mensagem'), saida = $('saida'), linkEl = $('link-gerado');
    function run() {
      var r = gerarWhatsApp(tel.value, msg.value.trim());
      if (!r.ok) { saida.hidden = false; saida.className = 'out erro'; saida.textContent = r.error; linkEl.innerHTML = ''; return; }
      saida.hidden = false; saida.className = 'out ok';
      saida.textContent = 'Número: +' + r.telefone;
      linkEl.innerHTML = '<a href="' + r.link + '" target="_blank" rel="noopener">' + r.link + '</a>';
    }
    tel.addEventListener('input', run); msg.addEventListener('input', run);
    $('btn-gerar').addEventListener('click', run);
    $('btn-exemplo').addEventListener('click', function () { tel.value = '(47) 99999-9999'; msg.value = 'Oi! Vi seu som na Cena Blumenau e quero te convidar pra tocar.'; run(); });
    $('btn-copiar').addEventListener('click', function () {
      var a = linkEl.querySelector('a'); if (a) copyText(a.href, $('btn-copiar'));
    });
    $('btn-limpar').addEventListener('click', function () { tel.value = ''; msg.value = ''; saida.hidden = true; linkEl.innerHTML = ''; });
  });
}
if (typeof module !== 'undefined') { module.exports = { normalizarTelefone: normalizarTelefone, gerarWhatsApp: gerarWhatsApp }; }
