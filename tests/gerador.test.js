/* Testes do gerador de UUID, senha e hash (assets/gerador.js) */
'use strict';
var assert = require('assert');
var g = require('../assets/gerador.js');

module.exports = [
  { name: 'uuidv4 tem formato v4', fn: function () {
    var re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    for (var i = 0; i < 200; i++) assert.ok(re.test(g.uuidv4()), 'uuid fora do formato: ' + g.uuidv4());
  } },
  { name: 'uuidv4 não repete', fn: function () {
    var set = {};
    for (var i = 0; i < 1000; i++) set[g.uuidv4()] = true;
    assert.strictEqual(Object.keys(set).length, 1000);
  } },
  { name: 'uuidv4 aceita rand injetável (compat com testes)', fn: function () {
    assert.strictEqual(g.uuidv4(function () { return 5; }), '55555555-5555-4555-9555-555555555555');
  } },
  { name: 'genPassword tem o tamanho pedido', fn: function () {
    assert.strictEqual(g.genPassword(20, { symbols: true }).length, 20);
    assert.strictEqual(g.genPassword(12, {}).length, 12);
  } },
  { name: 'genPassword tem ao menos um caractere de cada classe', fn: function () {
    for (var i = 0; i < 200; i++) {
      var p = g.genPassword(20, { symbols: true });
      assert.ok(/[a-z]/.test(p), 'sem minúscula: ' + p);
      assert.ok(/[A-Z]/.test(p), 'sem maiúscula: ' + p);
      assert.ok(/[0-9]/.test(p), 'sem dígito: ' + p);
      assert.ok(/[!@#$%^&*()\-_=+\[\]{}<>?]/.test(p), 'sem símbolo: ' + p);
    }
  } },
  { name: 'genPassword sem símbolos não gera símbolo', fn: function () {
    for (var i = 0; i < 100; i++) {
      var p = g.genPassword(20, {});
      assert.ok(!/[!@#$%^&*()\-_=+\[\]{}<>?]/.test(p), 'símbolo quando não pedido: ' + p);
    }
  } },
  { name: 'md5 vetor conhecido', fn: function () {
    assert.strictEqual(g.md5('abc'), '900150983cd24fb0d6963f7d28e17f72');
    assert.strictEqual(g.md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
  } },
  { name: 'secureRand devolve inteiro no intervalo', fn: function () {
    for (var i = 0; i < 1000; i++) {
      var n = g.secureRand(16);
      assert.ok(Number.isInteger(n) && n >= 0 && n < 16, 'fora do intervalo: ' + n);
    }
  } },
  { name: 'secureRand varia entre chamadas', fn: function () {
    var seen = {};
    for (var i = 0; i < 100; i++) seen[g.secureRand(1000000)] = true;
    assert.ok(Object.keys(seen).length > 50, 'pouca variação: ' + Object.keys(seen).length);
  } },
];
