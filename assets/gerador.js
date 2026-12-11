/* Gerador de UUID, senha forte e hash — funções puras + wiring do DOM */

// Aleatório criptograficamente seguro via WebCrypto.
// Math.random() é previsível e NÃO serve para senha nem UUID.
function secureRand(n) {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    throw new Error('Gerador seguro indisponível neste contexto (WebCrypto ausente).');
  }
  // Rejection sampling para evitar viés de módulo.
  var max = 0x100000000 - (0x100000000 % n);
  var buf = new Uint32Array(1);
  var x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= max);
  return x % n;
}

function uuidv4(rand) {
  var r = rand || function () { return secureRand(16); };
  var h = function () { return r().toString(16); };
  return h() + h() + h() + h() + h() + h() + h() + h() + '-' + h() + h() + h() + h() + '-4' + h() + h() + h() + '-'
    + (8 + r() % 4).toString(16) + h() + h() + h() + '-' + h() + h() + h() + h() + h() + h() + h() + h() + h() + h() + h() + h();
}
function genPassword(length, opts, rand) {
  opts = opts || {};
  var lower = 'abcdefghijklmnopqrstuvwxyz', upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      digits = '0123456789', symbols = '!@#$%^&*()-_=+[]{}<>?';
  var classes = [lower];
  if (opts.upper !== false) classes.push(upper);
  if (opts.digits !== false) classes.push(digits);
  if (opts.symbols) classes.push(symbols);
  var pool = classes.join('');
  var rnd = rand || secureRand;
  var len = length || 20;
  // Garante pelo menos um caractere de cada classe selecionada.
  var out = [];
  if (len >= classes.length) {
    classes.forEach(function (c) { out.push(c[rnd(c.length)]); });
  }
  for (var i = out.length; i < len; i++) out.push(pool[rnd(pool.length)]);
  // Fisher-Yates para a posição dos caracteres obrigatórios não ser previsível.
  for (var j = out.length - 1; j > 0; j--) {
    var k = rnd(j + 1);
    var tmp = out[j]; out[j] = out[k]; out[k] = tmp;
  }
  return out.join('');
}
function md5(str) {
  // MD5 puro em JS (RFC 1321), sem dependência. Uso: checagem legada — prefira SHA-256.
  function rl(n, c) { return (n << c) | (n >>> (32 - c)); }
  function add(x, y) { var l = (x & 0xffff) + (y & 0xffff), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 0xffff); }
  function f(x, y, z) { return (x & y) | (~x & z); }
  function g(x, y, z) { return (x & z) | (y & ~z); }
  function h(x, y, z) { return x ^ y ^ z; }
  function i(x, y, z) { return y ^ (x | ~z); }
  function ff(a, b, c, d, x, s, ac) { a = add(a, add(add(f(b, c, d), x), ac)); return add(rl(a, s), b); }
  function gg(a, b, c, d, x, s, ac) { a = add(a, add(add(g(b, c, d), x), ac)); return add(rl(a, s), b); }
  function hh(a, b, c, d, x, s, ac) { a = add(a, add(add(h(b, c, d), x), ac)); return add(rl(a, s), b); }
  function ii(a, b, c, d, x, s, ac) { a = add(a, add(add(i(b, c, d), x), ac)); return add(rl(a, s), b); }
  function toWordArray(s) {
    var l = s.length, n = (((l + 8) >> 6) + 1) << 4, out = new Array(n);
    for (var k = 0; k < n; k++) out[k] = 0;
    for (k = 0; k < l; k++) out[k >> 2] |= s.charCodeAt(k) << ((k % 4) << 3);
    out[l >> 2] |= 0x80 << ((l % 4) << 3);
    out[n - 2] = l << 3; out[n - 1] = l >>> 29;
    return out;
  }
  function hex(n) { var s = ''; for (var j = 0; j < 4; j++) s += ('0' + ((n >> (j * 8)) & 0xff).toString(16)).slice(-2); return s; }
  var x = toWordArray(unescape(encodeURIComponent(str)));
  var a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
  for (var k = 0; k < x.length; k += 16) {
    var aa = a, bb = b, cc = c, dd = d;
    a = ff(a, b, c, d, x[k], 7, -680876936); d = ff(d, a, b, c, x[k + 1], 12, -389564586); c = ff(c, d, a, b, x[k + 2], 17, 606105819); b = ff(b, c, d, a, x[k + 3], 22, -1044525330);
    a = ff(a, b, c, d, x[k + 4], 7, -176418897); d = ff(d, a, b, c, x[k + 5], 12, 1200080426); c = ff(c, d, a, b, x[k + 6], 17, -1473231341); b = ff(b, c, d, a, x[k + 7], 22, -45705983);
    a = ff(a, b, c, d, x[k + 8], 7, 1770035416); d = ff(d, a, b, c, x[k + 9], 12, -1958414417); c = ff(c, d, a, b, x[k + 10], 17, -42063); b = ff(b, c, d, a, x[k + 11], 22, -1990404162);
    a = ff(a, b, c, d, x[k + 12], 7, 1804603682); d = ff(d, a, b, c, x[k + 13], 12, -40341101); c = ff(c, d, a, b, x[k + 14], 17, -1502002290); b = ff(b, c, d, a, x[k + 15], 22, 1236535329);
    a = gg(a, b, c, d, x[k + 1], 5, -165796510); d = gg(d, a, b, c, x[k + 6], 9, -1069501632); c = gg(c, d, a, b, x[k + 11], 14, 643717713); b = gg(b, c, d, a, x[k], 20, -373897302);
    a = gg(a, b, c, d, x[k + 5], 5, -701558691); d = gg(d, a, b, c, x[k + 10], 9, 38016083); c = gg(c, d, a, b, x[k + 15], 14, -660478335); b = gg(b, c, d, a, x[k + 4], 20, -405537848);
    a = gg(a, b, c, d, x[k + 9], 5, 568446438); d = gg(d, a, b, c, x[k + 14], 9, -1019803690); c = gg(c, d, a, b, x[k + 3], 14, -187363961); b = gg(b, c, d, a, x[k + 8], 20, 1163531501);
    a = gg(a, b, c, d, x[k + 13], 5, -1444681467); d = gg(d, a, b, c, x[k + 2], 9, -51403784); c = gg(c, d, a, b, x[k + 7], 14, 1735328473); b = gg(b, c, d, a, x[k + 12], 20, -1926607734);
    a = hh(a, b, c, d, x[k + 5], 4, -378558); d = hh(d, a, b, c, x[k + 8], 11, -2022574463); c = hh(c, d, a, b, x[k + 11], 16, 1839030562); b = hh(b, c, d, a, x[k + 14], 23, -35309556);
    a = hh(a, b, c, d, x[k + 1], 4, -1530992060); d = hh(d, a, b, c, x[k + 4], 11, 1272893353); c = hh(c, d, a, b, x[k + 7], 16, -155497632); b = hh(b, c, d, a, x[k + 10], 23, -1094730640);
    a = hh(a, b, c, d, x[k + 13], 4, 681279174); d = hh(d, a, b, c, x[k], 11, -358537222); c = hh(c, d, a, b, x[k + 3], 16, -722521979); b = hh(b, c, d, a, x[k + 6], 23, 76029189);
    a = hh(a, b, c, d, x[k + 9], 4, -640364487); d = hh(d, a, b, c, x[k + 12], 11, -421815835); c = hh(c, d, a, b, x[k + 15], 16, 530742520); b = hh(b, c, d, a, x[k + 2], 23, -995338651);
    a = ii(a, b, c, d, x[k], 6, -198630844); d = ii(d, a, b, c, x[k + 7], 10, 1126891415); c = ii(c, d, a, b, x[k + 14], 15, -1416354905); b = ii(b, c, d, a, x[k + 5], 21, -57434055);
    a = ii(a, b, c, d, x[k + 12], 6, 1700485571); d = ii(d, a, b, c, x[k + 3], 10, -1894986606); c = ii(c, d, a, b, x[k + 10], 15, -1051523); b = ii(b, c, d, a, x[k + 1], 21, -2054922799);
    a = ii(a, b, c, d, x[k + 8], 6, 1873313359); d = ii(d, a, b, c, x[k + 15], 10, -30611744); c = ii(c, d, a, b, x[k + 6], 15, -1560198380); b = ii(b, c, d, a, x[k + 13], 21, 1309151649);
    a = ii(a, b, c, d, x[k + 4], 6, -145523070); d = ii(d, a, b, c, x[k + 11], 10, -1120210379); c = ii(c, d, a, b, x[k + 2], 15, 718787259); b = ii(b, c, d, a, x[k + 9], 21, -343485551);
    a = add(a, aa); b = add(b, bb); c = add(c, cc); d = add(d, dd);
  }
  return hex(a) + hex(b) + hex(c) + hex(d);
}
function sha256Hex(str) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  return Promise.reject(new Error('SHA-256 precisa de contexto seguro (https ou localhost).'));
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
    var out = $('saida');
    function show(text) { out.hidden = false; out.className = 'out ok'; out.textContent = text; }
    $('btn-uuid').addEventListener('click', function () { show(uuidv4()); });
    $('btn-senha').addEventListener('click', function () {
      var len = parseInt($('tam-senha').value, 10) || 20;
      show(genPassword(len, { symbols: $('simbolos').checked }));
    });
    $('btn-hash').addEventListener('click', function () {
      var v = $('hash-entrada').value;
      if (!v) { out.hidden = false; out.className = 'out erro'; out.textContent = 'Digite um texto para gerar o hash.'; return; }
      sha256Hex(v).then(function (sha) {
        show('SHA-256: ' + sha + '\nMD5:     ' + md5(v) + '\n\nMD5 é só para checagem legada — não use para senha.');
      }, function (e) { show('SHA-256 indisponível aqui: ' + e.message + '\nMD5: ' + md5(v)); });
    });
    $('btn-copiar').addEventListener('click', function () { if (!out.hidden) copyText(out.textContent, $('btn-copiar')); });
    $('btn-limpar').addEventListener('click', function () { out.hidden = true; out.textContent = ''; $('hash-entrada').value = ''; });
  });
}
if (typeof module !== 'undefined') { module.exports = { uuidv4: uuidv4, genPassword: genPassword, md5: md5, secureRand: secureRand }; }
