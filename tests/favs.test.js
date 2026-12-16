/* Testes dos favoritos do hub (assets/favs.js) — item 4.2 */
'use strict';
var assert = require('assert');
var f = require('../assets/favs.js');

module.exports = [
  { name: 'favoritar adiciona ao estado e ao que é salvo', fn: function () {
    var favs = {};
    var novo = f.toggleFav(favs, 'tools/json.html');
    assert.deepStrictEqual(novo, { 'tools/json.html': 1 });
    assert.deepStrictEqual(favs, {});
    assert.strictEqual(JSON.parse(JSON.stringify(novo))['tools/json.html'], 1);
  } },
  { name: 'desfavoritar pela seção Favoritas remove do estado e do que é salvo', fn: function () {
    var favs = { 'tools/json.html': 1, 'tools/jwt.html': 1 };
    var novo = f.removeFav(favs, 'tools/jwt.html');
    assert.deepStrictEqual(novo, { 'tools/json.html': 1 });
    assert.deepStrictEqual(favs, { 'tools/json.html': 1, 'tools/jwt.html': 1 });
    var salvo = JSON.parse(JSON.stringify(novo));
    assert.strictEqual('tools/jwt.html' in salvo, false);
    assert.strictEqual(salvo['tools/json.html'], 1);
  } },
  { name: 'desfavoritar item inexistente não quebra', fn: function () {
    var favs = { 'tools/json.html': 1 };
    var novo = f.removeFav(favs, 'tools/nao-existe.html');
    assert.deepStrictEqual(novo, { 'tools/json.html': 1 });
    assert.deepStrictEqual(f.removeFav({}, 'tools/x.html'), {});
    assert.deepStrictEqual(f.removeFav(null, 'tools/x.html'), {});
  } },
  { name: 'toggle duas vezes volta ao estado anterior', fn: function () {
    var favs = {};
    var a = f.toggleFav(favs, 'tools/cron.html');
    var b = f.toggleFav(a, 'tools/cron.html');
    assert.deepStrictEqual(a, { 'tools/cron.html': 1 });
    assert.deepStrictEqual(b, {});
  } },
];
