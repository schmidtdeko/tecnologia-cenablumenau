/* Testes de JSON → SQL INSERT (assets/sqlinsert.js) */
'use strict';
var assert = require('assert');
var s = require('../assets/sqlinsert.js');

module.exports = [
  { name: 'INSERT simples', fn: function () {
    assert.strictEqual(
      s.jsonToSql('[{"nome":"Wes","idade":30}]', 'pessoas'),
      "INSERT INTO \"pessoas\" (\"nome\", \"idade\") VALUES ('Wes', 30);");
  } },
  { name: 'aspas simples escapadas dobrando', fn: function () {
    assert.strictEqual(
      s.jsonToSql('[{"nome":"O\'Brien"}]', 'pessoas'),
      "INSERT INTO \"pessoas\" (\"nome\") VALUES ('O''Brien');");
  } },
  { name: 'objeto vira JSON com aspas escapadas', fn: function () {
    var out = s.jsonToSql('[{"meta":{"a":"b\'c"}}]', 't');
    assert.ok(out.indexOf("'{\"a\":\"b''c\"}'") !== -1, out);
  } },
  { name: 'NULL, TRUE e FALSE', fn: function () {
    var out = s.jsonToSql('[{"a":null,"b":true,"c":false}]', 't');
    assert.ok(/\(NULL, TRUE, FALSE\)/.test(out), out);
  } },
  { name: 'objeto único sem array vira uma linha', fn: function () {
    assert.strictEqual(
      s.jsonToSql('{"a":1}', 't'),
      'INSERT INTO "t" ("a") VALUES (1);');
  } },
  { name: 'modo múltiplo: um INSERT com várias linhas', fn: function () {
    assert.strictEqual(
      s.jsonToSql('[{"a":1},{"a":2}]', 't', 'multiplo'),
      'INSERT INTO "t" ("a") VALUES\n(1),\n(2);');
  } },
  { name: 'nome da tabela é sanitizado', fn: function () {
    assert.strictEqual(
      s.jsonToSql('[{"a":1}]', 'minha-tabela!'),
      'INSERT INTO "minhatabela" ("a") VALUES (1);');
  } },
  { name: 'sqlValue cobre os tipos', fn: function () {
    assert.strictEqual(s.sqlValue(null), 'NULL');
    assert.strictEqual(s.sqlValue(undefined), 'NULL');
    assert.strictEqual(s.sqlValue(true), 'TRUE');
    assert.strictEqual(s.sqlValue(false), 'FALSE');
    assert.strictEqual(s.sqlValue(42), '42');
    assert.strictEqual(s.sqlValue("a'b"), "'a''b'");
  } },
  { name: 'identificadores entre aspas duplas, com aspas internas dobradas', fn: function () {
    assert.strictEqual(s.sqlIdent('nome'), '"nome"');
    assert.strictEqual(
      s.jsonToSql('[{"a\\"; DROP TABLE x; --":1}]', 't'),
      'INSERT INTO "t" ("a""; DROP TABLE x; --") VALUES (1);');
  } },
  { name: 'JSON inválido lança erro', fn: function () {
    assert.throws(function () { s.jsonToSql('não-json', 't'); });
  } },
];
