/* Formatador de SQL (básico, Postgres / SQL Server) — função pura + wiring */
var KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN',
  'JOIN', 'LEFT', 'RIGHT', 'FULL', 'INNER', 'OUTER', 'CROSS', 'ON', 'GROUP', 'BY', 'ORDER', 'HAVING',
  'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'ALTER',
  'DROP', 'INDEX', 'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'UNIQUE', 'CHECK', 'DEFAULT', 'AS',
  'DISTINCT', 'UNION', 'ALL', 'EXCEPT', 'INTERSECT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'WITH',
  'RETURNING', 'TOP', 'OFFSET', 'FETCH', 'NEXT', 'ROWS', 'ONLY', 'CAST', 'OVER', 'PARTITION'];
function formatSQL(sql) {
  // Preserva strings literais ('...') enquanto formata o resto.
  var literals = [];
  var masked = sql.replace(/'(?:[^']|'')*'/g, function (m) {
    literals.push(m); return '\u0001' + (literals.length - 1) + '\u0001';
  });
  // Normaliza espaços e quebras.
  var s = masked.replace(/\s+/g, ' ').trim();
  // Palavras-chave em maiúsculas (fora dos literais).
  KEYWORDS.forEach(function (kw) {
    s = s.replace(new RegExp('\\b' + kw + '\\b', 'gi'), kw);
  });
  // Quebras antes das cláusulas principais.
  s = s.replace(/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|UNION ALL|UNION|LEFT JOIN|RIGHT JOIN|FULL JOIN|INNER JOIN|JOIN|ON|AND|OR|RETURNING)\b/g, '\n$1');
  // Indentação simples por nível de parênteses.
  var lines = s.split('\n'), out = [], depth = 0;
  lines.forEach(function (line) {
    var l = line.trim();
    if (!l) return;
    var closes = (l.match(/\)/g) || []).length, opens = (l.match(/\(/g) || []).length;
    if (l.charAt(0) === ')') depth = Math.max(0, depth - 1);
    out.push('  '.repeat(depth) + l);
    depth = Math.max(0, depth + opens - closes);
  });
  var result = out.join('\n').replace(/;\s*$/, ';');
  // Restaura literais.
  result = result.replace(/\u0001(\d+)\u0001/g, function (_, i) { return literals[Number(i)]; });
  return result;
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
    var entrada = $('entrada'), saida = $('saida');
    $('btn-formatar').addEventListener('click', function () {
      if (!entrada.value.trim()) { saida.hidden = true; return; }
      saida.hidden = false; saida.className = 'out ok';
      saida.textContent = formatSQL(entrada.value);
    });
    $('btn-copiar').addEventListener('click', function () { if (!saida.hidden) copyText(saida.textContent, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; saida.textContent = ''; entrada.focus(); });
    $('btn-exemplo').addEventListener('click', function () {
      entrada.value = "select a.nome, count(f.id) as total from artistas a left join faixas f on f.artista_id = a.id where a.cidade = 'Blumenau' group by a.nome order by total desc limit 10;";
      $('btn-formatar').click();
    });
  });
}
if (typeof module !== 'undefined') { module.exports = { formatSQL: formatSQL }; }
