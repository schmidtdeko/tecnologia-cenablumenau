/* Comparador de texto / Diff — LCS por linha, funções puras + DOM */
var DIFF_MAX_CELULAS = 1000000;
function diffLines(a, b) {
  var A = a.split('\n'), B = b.split('\n');
  var n = A.length, m = B.length;
  if ((n + 1) * (m + 1) > DIFF_MAX_CELULAS) throw new Error('Textos grandes demais para comparar: ' + n + ' × ' + m + ' linhas (limite de ' + DIFF_MAX_CELULAS + ' combinações). Recorte em pedaços menores.');
  var dp = [];
  for (var i = 0; i <= n; i++) { dp[i] = []; for (var j = 0; j <= m; j++) dp[i][j] = 0; }
  for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  var ops = [], x = 0, y = 0;
  while (x < n && y < m) {
    if (A[x] === B[y]) { ops.push({ type: 'same', text: A[x] }); x++; y++; }
    else if (dp[x + 1][y] >= dp[x][y + 1]) { ops.push({ type: 'del', text: A[x] }); x++; }
    else { ops.push({ type: 'add', text: B[y] }); y++; }
  }
  while (x < n) { ops.push({ type: 'del', text: A[x] }); x++; }
  while (y < m) { ops.push({ type: 'add', text: B[y] }); y++; }
  return ops;
}
function diffStats(ops) {
  var add = 0, del = 0, same = 0;
  ops.forEach(function (o) { if (o.type === 'add') add++; else if (o.type === 'del') del++; else same++; });
  return { add: add, del: del, same: same };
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
    var a = $('texto-a'), b = $('texto-b'), saida = $('saida');
    function run() {
      if (!a.value && !b.value) { saida.hidden = true; return; }
      var ops, st;
      try { ops = diffLines(a.value, b.value); st = diffStats(ops); }
      catch (e) {
        saida.hidden = false; saida.className = 'out erro';
        saida.textContent = 'Erro: ' + (e && e.message || e);
        return;
      }
      var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
      saida.hidden = false; saida.className = 'out ok';
      saida.innerHTML = '<h4>' + st.add + ' adicionada(s) · ' + st.del + ' removida(s) · ' + st.same + ' igual(is)</h4>' +
        ops.map(function (o) {
          var cls = o.type === 'add' ? 'diff-add' : o.type === 'del' ? 'diff-del' : 'diff-same';
          var sign = o.type === 'add' ? '+' : o.type === 'del' ? '−' : ' ';
          return '<div class="' + cls + '">' + sign + ' ' + esc(o.text) + '</div>';
        }).join('');
    }
    a.addEventListener('input', run); b.addEventListener('input', run);
    $('btn-comparar').addEventListener('click', run);
    $('btn-exemplo').addEventListener('click', function () {
      a.value = 'Cena Blumenau\n11 artistas\n39 faixas\natualizado todo dia';
      b.value = 'Cena Blumenau\n15 ferramentas\n39 faixas\natualizado todo dia\nsem custo';
      run();
    });
    $('btn-trocar').addEventListener('click', function () { var t = a.value; a.value = b.value; b.value = t; run(); });
    $('btn-limpar').addEventListener('click', function () { a.value = ''; b.value = ''; saida.hidden = true; });
  });
}
if (typeof module !== 'undefined') { module.exports = { diffLines: diffLines, diffStats: diffStats, DIFF_MAX_CELULAS: DIFF_MAX_CELULAS }; }
