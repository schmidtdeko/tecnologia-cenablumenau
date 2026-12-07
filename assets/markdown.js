/* Markdown preview — parser pequeno, sem dependências, funções puras + DOM */
function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function inline(md) {
  var out = esc(md);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/_([^_]+)_/g, '<em>$1</em>');
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return out;
}
function markdownToHtml(md) {
  var lines = (md || '').replace(/\r\n/g, '\n').split('\n');
  var html = '', inList = false, inCode = false, codeBuf = [];
  function closeList() { if (inList) { html += '</ul>'; inList = false; } }
  lines.forEach(function (line) {
    if (line.trim().indexOf('```') === 0) {
      if (inCode) { html += '<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>'; codeBuf = []; inCode = false; }
      else { closeList(); inCode = true; }
      return;
    }
    if (inCode) { codeBuf.push(line); return; }
    var h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { closeList(); html += '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'; return; }
    if (/^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) { closeList(); html += '<hr>'; return; }
    if (/^>\s?/.test(line)) { closeList(); html += '<blockquote>' + inline(line.replace(/^>\s?/, '')) + '</blockquote>'; return; }
    if (/^[-*]\s+/.test(line)) {
      if (!inList) { html += '<ul>'; inList = true; }
      html += '<li>' + inline(line.replace(/^[-*]\s+/, '')) + '</li>'; return;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (!inList) { html += '<ol>'; inList = true; }
      html += '<li>' + inline(line.replace(/^\d+\.\s+/, '')) + '</li>'; return;
    }
    if (!line.trim()) { closeList(); return; }
    closeList();
    html += '<p>' + inline(line) + '</p>';
  });
  if (inCode) html += '<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>';
  closeList();
  return html;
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
    function run() { saida.innerHTML = markdownToHtml(entrada.value) || '<p class="muted">O preview aparece aqui.</p>'; }
    entrada.addEventListener('input', run);
    $('btn-exemplo').addEventListener('click', function () {
      entrada.value = '# Cena Blumenau\n\nLançamentos **diários** de produtores e DJs de *Blumenau*.\n\n- Wes — Use Somebody (Wes edit)\n- Crunchy — B-Day - Milbratz\n\n[Ouça no site](https://cenablumenau.com.br)\n\n`npm run dev`';
      run();
    });
    $('btn-copiar').addEventListener('click', function () { copyText(saida.innerHTML, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; run(); });
    run();
  });
}
if (typeof module !== 'undefined') { module.exports = { markdownToHtml: markdownToHtml, inline: inline }; }
