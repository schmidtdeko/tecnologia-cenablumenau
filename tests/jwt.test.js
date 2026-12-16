/* Testes do decodificador JWT (assets/jwt.js) */
'use strict';
var assert = require('assert');
var j = require('../assets/jwt.js');

function tokenCom(payload) {
  return j.b64urlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' })) + '.' +
    j.b64urlEncode(JSON.stringify(payload)) + '.assinatura';
}

module.exports = [
  { name: 'jwtResultHtml escapa payload com HTML e não cria tags extras', fn: function () {
    var d = j.jwtDecode(tokenCom({ texto: '<<h4>oi</h4><script>alert(1)</script>' }));
    var html = j.jwtResultHtml(d);
    assert.strictEqual((html.match(/<h4>/g) || []).length, 3);
    assert.strictEqual(html.indexOf('<script>'), -1);
    assert.ok(html.indexOf('&lt;&lt;h4&gt;') !== -1, html);
    assert.ok(html.indexOf('&lt;script&gt;') !== -1, html);
  } },
  { name: 'jwtResultHtml escapa assinatura e mantém títulos', fn: function () {
    var d = { header: { alg: 'HS256' }, payload: { sub: 'a' }, signature: '<img src=x onerror=1>' };
    var html = j.jwtResultHtml(d);
    assert.strictEqual((html.match(/<h4>/g) || []).length, 3);
    assert.strictEqual(html.indexOf('<img'), -1);
    assert.ok(html.indexOf('&lt;img') !== -1, html);
  } },
];
