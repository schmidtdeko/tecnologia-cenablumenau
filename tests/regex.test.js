/* Testes do testador de regex (assets/regex.js) */
'use strict';
var assert = require('assert');
var r = require('../assets/regex.js');

module.exports = [
  { name: 'regexRisco detecta quantificador aninhado e alternativa repetida', fn: function () {
    assert.strictEqual(r.regexRisco('(a+)+$'), true);
    assert.strictEqual(r.regexRisco('(a|aa)*'), true);
    assert.strictEqual(r.regexRisco('((a+))+'), true);
    assert.strictEqual(r.regexRisco('^\\d+$'), false);
    assert.strictEqual(r.regexRisco('(\\d{3}\\.)+'), false);
  } },
  { name: 'regexTest avisa em vez de congelar com (a+)+$ em texto longo', fn: function () {
    var out = r.regexTest('(a+)+$', '', new Array(41).join('a') + '!');
    assert.strictEqual(out.ok, false);
    assert.ok(/limite|travar/.test(out.error), out.error);
    assert.deepStrictEqual(out.matches, []);
  } },
  { name: 'regexTest mantém o uso normal idêntico', fn: function () {
    var out = r.regexTest('\\d+', 'g', 'a1 b22 c333');
    assert.strictEqual(out.ok, true);
    assert.deepStrictEqual(out.matches.map(function (m) { return m.match; }), ['1', '22', '333']);
    assert.strictEqual(r.regexTest('(a+)+', '', 'aaa').ok, true);
  } },
];
