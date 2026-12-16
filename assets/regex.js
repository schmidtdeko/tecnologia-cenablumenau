/* Testador de Regex — funções puras + wiring do DOM */
var REGEX_MAX_TEXTO = 50000;
var REGEX_MAX_RISCO = 20;
function regexRisco(pattern) {
  /* heurística: grupo com quantificador ilimitado ou alternativa (|) que recebe +, * ou {m,} — ex.: (a+)+, (a|aa)* */
  var p = String(pattern || ''), pilha = [], inClass = false;
  for (var i = 0; i < p.length; i++) {
    var c = p[i];
    if (c === '\\') { i++; continue; }
    if (inClass) { if (c === ']') inClass = false; continue; }
    if (c === '[') { inClass = true; continue; }
    if (c === '(') { pilha.push({ quant: false, alt: false }); continue; }
    if (c === ')') {
      var g = pilha.pop();
      if (pilha.length && g && (g.quant || g.alt)) pilha[pilha.length - 1].quant = true;
      if (g && (g.quant || g.alt)) {
        var q = p[i + 1];
        if (q === '+' || q === '*' || (q === '{' && /^\{\d*,/.test(p.slice(i + 1)))) return true;
      }
      continue;
    }
    if (c === '|') { if (pilha.length) pilha[pilha.length - 1].alt = true; continue; }
    if (c === '+' || c === '*') { if (pilha.length) pilha[pilha.length - 1].quant = true; continue; }
    if (c === '{' && /^\{\d*,\d*\}/.test(p.slice(i)) && pilha.length) { pilha[pilha.length - 1].quant = true; }
  }
  return false;
}
function regexTest(pattern, flags, text) {
  if (!pattern) return { ok: false, error: 'Digite um padrão.', matches: [] };
  var re;
  try { re = new RegExp(pattern, flags || ''); }
  catch (e) { return { ok: false, error: String(e && e.message || e), matches: [] }; }
  var tamanho = String(text).length;
  if (tamanho > REGEX_MAX_TEXTO) return { ok: false, error: 'Texto muito longo: o limite é de ' + REGEX_MAX_TEXTO + ' caracteres.', matches: [] };
  if (regexRisco(pattern) && tamanho > REGEX_MAX_RISCO) {
    return { ok: false, error: 'Padrão com repetição aninhada ou alternativa (ex.: (a+)+) em texto com mais de ' + REGEX_MAX_RISCO + ' caracteres pode travar a aba. Encurte o texto ou simplifique o padrão.', matches: [] };
  }
  var matches = [], m;
  if (re.global) {
    while ((m = re.exec(text)) !== null) {
      matches.push({ index: m.index, match: m[0], groups: m.slice(1) });
      if (m[0] === '') re.lastIndex++;
      if (matches.length >= 500) break;
    }
  } else {
    m = re.exec(text);
    if (m) matches.push({ index: m.index, match: m[0], groups: m.slice(1) });
  }
  return { ok: true, error: '', matches: matches };
}
function regexExplain(pattern) {
  var parts = [];
  var map = { '\\d': 'dígito (0-9)', '\\w': 'letra, dígito ou _', '\\s': 'espaço em branco', '.': 'qualquer caractere (exceto quebra de linha)', '^': 'início da string/linha', '$': 'fim da string/linha', '*': 'zero ou mais vezes', '+': 'uma ou mais vezes', '?': 'zero ou uma vez', '|': 'ou (alternativa)', '(': 'início de grupo', ')': 'fim de grupo' };
  var i = 0;
  while (i < pattern.length) {
    var two = pattern.slice(i, i + 2);
    if (map[two]) { parts.push(two + ' → ' + map[two]); i += 2; continue; }
    var c = pattern[i];
    if (map[c]) parts.push(c + ' → ' + map[c]);
    else if (c === '[') { var j = pattern.indexOf(']', i); parts.push(pattern.slice(i, j > -1 ? j + 1 : i + 1) + ' → conjunto de caracteres'); i = j > -1 ? j : i; }
    else if (c === '{') { var k = pattern.indexOf('}', i); parts.push(pattern.slice(i, k > -1 ? k + 1 : i + 1) + ' → repete N vezes'); i = k > -1 ? k : i; }
    i++;
  }
  return parts;
}
function regexHighlight(pattern, flags, text) {
  var r = regexTest(pattern, flags.indexOf('g') === -1 ? flags + 'g' : flags, text);
  if (!r.ok) return { ok: false, error: r.error, html: '' };
  var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var out = '', last = 0;
  r.matches.forEach(function (m) {
    out += esc(text.slice(last, m.index)) + '<mark>' + esc(m.match) + '</mark>';
    last = m.index + m.match.length;
  });
  out += esc(text.slice(last));
  return { ok: true, error: '', html: out, count: r.matches.length };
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
    var padrao = $('padrao'), texto = $('texto'), flagsEl = $('flags'), saida = $('saida'), lista = $('lista'), contagem = $('contagem');
    function run() {
      var flags = Array.prototype.slice.call(document.querySelectorAll('input[name="flag"]:checked')).map(function (c) { return c.value; }).join('');
      var r = regexTest(padrao.value, flags, texto.value);
      if (!r.ok) { saida.hidden = false; saida.className = 'out erro'; saida.textContent = 'Regex inválido: ' + r.error; lista.innerHTML = ''; contagem.textContent = ''; return; }
      var h = regexHighlight(padrao.value, flags, texto.value);
      saida.hidden = false; saida.className = 'out ok'; saida.innerHTML = '<h4>Texto com matches destacados</h4>' + (h.html || '<span class="muted">sem texto</span>');
      contagem.textContent = r.matches.length + (r.matches.length === 1 ? ' match' : ' matches');
      lista.innerHTML = r.matches.map(function (m, i) {
        var g = m.groups.map(function (x, gi) { return 'g' + (gi + 1) + '=' + JSON.stringify(x); }).join(', ');
        return '<div class="match"><b>#' + (i + 1) + '</b> <code>' + m.match.replace(/</g, '&lt;') + '</code> <span class="muted">índice ' + m.index + (g ? ' · ' + g.replace(/</g, '&lt;') : '') + '</span></div>';
      }).join('') || '<p class="muted">Nenhum match.</p>';
      var exp = regexExplain(padrao.value);
      $('explicacao').textContent = exp.length ? exp.join('  ·  ') : '';
    }
    ['input', 'change'].forEach(function (ev) { padrao.addEventListener(ev, run); texto.addEventListener(ev, run); });
    document.querySelectorAll('input[name="flag"]').forEach(function (c) { c.addEventListener('change', run); });
    $('btn-exemplo').addEventListener('click', function () {
      padrao.value = '\\b(\\w+)@(\\w+\\.com\\.br)\\b'; texto.value = 'fala com contato@exemplo.com.br ou suporte@empresa.com.br'; run();
    });
    $('btn-limpar').addEventListener('click', function () { padrao.value = ''; texto.value = ''; saida.hidden = true; lista.innerHTML = ''; contagem.textContent = ''; $('explicacao').textContent = ''; });
    $('btn-copiar').addEventListener('click', function () { if (padrao.value) copyText(padrao.value, $('btn-copiar')); });
  });
}
if (typeof module !== 'undefined') { module.exports = { regexTest: regexTest, regexExplain: regexExplain, regexHighlight: regexHighlight, regexRisco: regexRisco }; }
