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
