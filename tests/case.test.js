/* Testes do conversor de case (assets/case.js) */
'use strict';
var assert = require('assert');
var c = require('../assets/case.js');

module.exports = [
  { name: 'convertCase gera todas as convenções exibidas', fn: function () {
    assert.deepStrictEqual(c.convertCase('Use Somebody (Wes edit)'), {
      camel: 'useSomebodyWesEdit',
      pascal: 'UseSomebodyWesEdit',
      snake: 'use_somebody_wes_edit',
      kebab: 'use-somebody-wes-edit',
      upperSnake: 'USE_SOMEBODY_WES_EDIT',
      title: 'Use Somebody Wes Edit'
    });
  } },
  { name: 'convertCase remove a duplicata constant mantendo upperSnake', fn: function () {
    var r = c.convertCase('hello world');
    assert.strictEqual(r.upperSnake, 'HELLO_WORLD');
    assert.strictEqual('constant' in r, false);
    assert.strictEqual('constant' in c.convertCase(''), false);
  } },
];
