/* Testes do comparador de texto (assets/diff.js) */
'use strict';
var assert = require('assert');
var d = require('../assets/diff.js');

module.exports = [
  { name: 'diffLines compara linha a linha', fn: function () {
    var ops = d.diffLines('a\nb', 'a\nc');
    assert.deepStrictEqual(ops, [
      { type: 'same', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'add', text: 'c' }
    ]);
    assert.deepStrictEqual(d.diffStats(ops), { add: 1, del: 1, same: 1 });
  } },
  { name: 'diffLines avisa antes de montar matriz gigante', fn: function () {
    var grande = new Array(1500).join('x\n') + 'x';
    assert.throws(function () { d.diffLines(grande, grande); }, /grandes demais/);
  } },
];
