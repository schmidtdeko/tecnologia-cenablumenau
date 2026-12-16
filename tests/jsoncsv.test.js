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
  { name: 'csvToJson preserva códigos com zero à esquerda e inteiros grandes', fn: function () {
    var r = JSON.parse(j.csvToJson('codigo,grande,ok\n0123,12345678901234567890,2026'));
    assert.strictEqual(r[0].codigo, '0123');
    assert.strictEqual(r[0].grande, '12345678901234567890');
    assert.strictEqual(r[0].ok, 2026);
  } },
  { name: 'jsonToCsv escapa célula que começaria como fórmula', fn: function () {
    assert.strictEqual(j.jsonToCsv('[{"a":"=M+2","b":"-1 + 2","c":"@x"}]'), "a,b,c\n'=M+2,'-1 + 2,'@x");
  } },
  { name: 'ida e volta preserva 0123, inteiro de 20 dígitos e fórmula', fn: function () {
    var original = [{ codigo: '0123', grande: '12345678901234567890', formula: '=M+2' }];
    var csv = j.jsonToCsv(JSON.stringify(original));
    var volta = JSON.parse(j.csvToJson(csv));
    assert.strictEqual(volta[0].codigo, '0123');
    assert.strictEqual(volta[0].grande, '12345678901234567890');
    assert.strictEqual(volta[0].formula, "'=M+2");
  } },
  { name: 'parseCsv lê campo entre aspas com quebra de linha', fn: function () {
    assert.deepStrictEqual(j.parseCsv('a,b\n"linha 1\nlinha 2",x'), [{ a: 'linha 1\nlinha 2', b: 'x' }]);
  } },
  { name: 'flatten aninha com ponto e serializa array', fn: function () {
    assert.deepStrictEqual(j.flatten({ a: { b: 1 }, c: [1, 2] }), { 'a.b': 1, c: '[1,2]' });
  } },
];
