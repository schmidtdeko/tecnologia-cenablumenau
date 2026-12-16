/* JSON ↔ CSV — funções puras + DOM */
function flatten(obj, prefix, out) {
  out = out || {}; prefix = prefix || '';
  Object.keys(obj).forEach(function (k) {
    var key = prefix ? prefix + '.' + k : k, v = obj[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
  });
  return out;
}
function jsonToCsv(input) {
  var data = JSON.parse(input);
  if (!Array.isArray(data)) data = [data];
  var rows = data.map(function (r) { return typeof r === 'object' && r !== null ? flatten(r) : { valor: r }; });
  var headers = [];
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (headers.indexOf(k) === -1) headers.push(k); }); });
  var esc = function (v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmula de planilha no Excel
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  var lines = [headers.map(esc).join(',')];
  rows.forEach(function (r) { lines.push(headers.map(function (h) { return esc(r[h]); }).join(',')); });
  return lines.join('\n');
}
function parseCsvLine(line) {
  var out = [], cur = '', inQ = false;
  for (var i = 0; i < line.length; i++) {
    var c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
function parseNumber(v) {
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)) return null;
  var n = Number(v);
  if (!isFinite(n) || String(n) !== v) return null; // preserva "0123", "1.50" e inteiros grandes
  return n;
}
function parseCsv(text) {
  var raw = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  var rows = [], row = [], cur = '', inQ = false;
  for (var i = 0; i < raw.length; i++) {
    var c = raw[i];
    if (inQ) {
      if (c === '"') { if (raw[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  rows = rows.filter(function (r) { return !(r.length === 1 && r[0].trim() === ''); });
  if (!rows.length) return [];
  var headers = rows[0];
  return rows.slice(1).map(function (vals) {
    var obj = {};
    headers.forEach(function (h, i) {
      var v = vals[i] === undefined ? '' : vals[i];
      if (v === '') obj[h] = '';
      else if (v === 'true') obj[h] = true;
      else if (v === 'false') obj[h] = false;
      else if (v === 'null') obj[h] = null;
      else { var n = parseNumber(v); obj[h] = n === null ? v : n; }
    });
    return obj;
  });
}
function csvToJson(input) { return JSON.stringify(parseCsv(input), null, 2); }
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
    var entrada = $('entrada'), saida = $('saida'), modo = $('modo');
    function run() {
      var raw = entrada.value;
      if (!raw.trim()) { saida.hidden = true; return; }
      try {
        var out = modo.value === 'json2csv' ? jsonToCsv(raw) : csvToJson(raw);
        saida.hidden = false; saida.className = 'out ok'; saida.textContent = out;
      } catch (e) {
        saida.hidden = false; saida.className = 'out erro'; saida.textContent = 'Erro: ' + (e && e.message || e);
      }
    }
    $('btn-converter').addEventListener('click', run);
    modo.addEventListener('change', run);
    $('btn-exemplo').addEventListener('click', function () {
      if (modo.value === 'json2csv') entrada.value = '[{"artista":"Wes","faixa":"Use Somebody (Wes edit)","data":"2026-11-25"},{"artista":"Crunchy","faixa":"B-Day - Milbratz","data":"2026-11-09"}]';
      else entrada.value = 'artista,faixa,data\nWes,Use Somebody (Wes edit),2026-11-25\nCrunchy,B-Day - Milbratz,2026-11-09';
      run();
    });
    $('btn-copiar').addEventListener('click', function () { if (!saida.hidden && saida.textContent) copyText(saida.textContent, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; });
    $('btn-baixar').addEventListener('click', function () {
      if (saida.hidden || !saida.textContent) return;
      var ext = modo.value === 'json2csv' ? 'csv' : 'json';
      var blob = new Blob([saida.textContent], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'conversao.' + ext; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  });
}
if (typeof module !== 'undefined') { module.exports = { jsonToCsv: jsonToCsv, csvToJson: csvToJson, parseCsv: parseCsv, parseNumber: parseNumber, flatten: flatten }; }
