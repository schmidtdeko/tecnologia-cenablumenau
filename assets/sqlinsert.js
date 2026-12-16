/* JSON → SQL INSERT — funções puras + DOM */
function sqlIdent(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}
function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'object') return "'" + JSON.stringify(v).replace(/'/g, "''") + "'";
  return "'" + String(v).replace(/'/g, "''") + "'";
}
function jsonToSql(input, tabela, modo) {
  var data = JSON.parse(input);
  if (!Array.isArray(data)) data = [data];
  if (!data.length) throw new Error('JSON vazio.');
  var cols = [];
  data.forEach(function (r) { Object.keys(r).forEach(function (k) { if (cols.indexOf(k) === -1) cols.push(k); }); });
  var t = (tabela || 'tabela').replace(/[^A-Za-z0-9_]/g, '') || 'tabela';
  var tabelaSql = sqlIdent(t), colunasSql = cols.map(sqlIdent).join(', ');
  var linhas = data.map(function (r) {
    return '(' + cols.map(function (c) { return sqlValue(r[c]); }).join(', ') + ')';
  });
  if (modo === 'multiplo') {
    return 'INSERT INTO ' + tabelaSql + ' (' + colunasSql + ') VALUES\n' + linhas.join(',\n') + ';';
  }
  return data.map(function (r) {
    return 'INSERT INTO ' + tabelaSql + ' (' + colunasSql + ') VALUES (' + cols.map(function (c) { return sqlValue(r[c]); }).join(', ') + ');';
  }).join('\n');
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
    var entrada = $('entrada'), saida = $('saida'), tabela = $('tabela'), modo = $('modo');
    function run() {
      var raw = entrada.value;
      if (!raw.trim()) { saida.hidden = true; return; }
      try {
        saida.hidden = false; saida.className = 'out ok';
        saida.textContent = jsonToSql(raw, tabela.value, modo.value);
      } catch (e) {
        saida.hidden = false; saida.className = 'out erro'; saida.textContent = 'Erro: ' + (e && e.message || e);
      }
    }
    $('btn-gerar').addEventListener('click', run);
    tabela.addEventListener('input', run); modo.addEventListener('change', run);
    $('btn-exemplo').addEventListener('click', function () {
      entrada.value = '[{"artista":"Wes","faixa":"Use Somebody (Wes edit)","data":"2026-11-25"},{"artista":"Crunchy","faixa":"B-Day - Milbratz","data":"2026-11-09"}]';
      tabela.value = 'lancamentos'; run();
    });
    $('btn-copiar').addEventListener('click', function () { if (!saida.hidden && saida.textContent) copyText(saida.textContent, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; });
  });
}
if (typeof module !== 'undefined') { module.exports = { jsonToSql: jsonToSql, sqlValue: sqlValue, sqlIdent: sqlIdent }; }
