/* Testes de JSON ↔ CSV (assets/jsoncsv.js) */
'use strict';
var assert = require('assert');
var j = require('../assets/jsoncsv.js');

module.exports = [
  { name: 'jsonToCsv básico', fn: function () {
    assert.strictEqual(j.jsonToCsv('[{"a":1,"b":"x"}]'), 'a,b\n1,x');
  } },
  { name: 'jsonToCsv escapa vírgula e aspas', fn: function () {
    assert.strictEqual(j.jsonToCsv('[{"a":1,"b":"x,y"}]'), 'a,b\n1,"x,y"');
    assert.strictEqual(j.jsonToCsv('[{"a":"diz \\"oi\\""}]'), 'a\n"diz ""oi"""');
  } },
  { name: 'jsonToCsv achata objeto aninhado', fn: function () {
    assert.strictEqual(j.jsonToCsv('[{"a":{"b":1}}]'), 'a.b\n1');
  } },
  { name: 'jsonToCsv: objeto único sem array', fn: function () {
    assert.strictEqual(j.jsonToCsv('{"a":1}'), 'a\n1');
  } },
  { name: 'csvToJson básico com coerção de número', fn: function () {
    assert.deepStrictEqual(JSON.parse(j.csvToJson('a,b\n1,x')), [{ a: 1, b: 'x' }]);
  } },
  { name: 'csvToJson: true, false e null', fn: function () {
    assert.deepStrictEqual(
      JSON.parse(j.csvToJson('a,b,c\ntrue,false,null')),
      [{ a: true, b: false, c: null }]);
  } },
  { name: 'parseCsv respeita campo entre aspas com vírgula', fn: function () {
    assert.deepStrictEqual(j.parseCsv('a,b\n"1,2",x'), [{ a: '1,2', b: 'x' }]);
  } },
  { name: 'parseCsv respeita aspas duplicadas', fn: function () {
    assert.deepStrictEqual(j.parseCsv('a\n"diz ""oi"""'), [{ a: 'diz "oi"' }]);
  } },
  { name: 'ida e volta JSON → CSV → JSON', fn: function () {
    var original = [{ artista: 'Wes', faixa: 'Use Somebody', ano: 2026 }];
    var volta = JSON.parse(j.csvToJson(j.jsonToCsv(JSON.stringify(original))));
    assert.deepStrictEqual(volta, original);
  } },
  { name: 'flatten aninha com ponto e serializa array', fn: function () {
    assert.deepStrictEqual(j.flatten({ a: { b: 1 }, c: [1, 2] }), { 'a.b': 1, c: '[1,2]' });
  } },
];
