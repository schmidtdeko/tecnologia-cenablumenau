/* Testes do parser de Cron (assets/cron.js) */
'use strict';
var assert = require('assert');
var c = require('../assets/cron.js');

function hm(d) { return [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]; }

module.exports = [
  { name: 'parseCron aceita expressão válida', fn: function () {
    var p = c.parseCron('0 9 * * *');
    assert.strictEqual(p.ok, true);
  } },
  { name: 'parseCron rejeita minuto fora do intervalo', fn: function () {
    var p = c.parseCron('61 9 * * *');
    assert.strictEqual(p.ok, false);
  } },
  { name: 'parseCron rejeita número errado de campos', fn: function () {
    assert.strictEqual(c.parseCron('x').ok, false);
    assert.strictEqual(c.parseCron('0 9 * *').ok, false);
  } },
  { name: 'parseCron aceita atalho @daily', fn: function () {
    var p = c.parseCron('@daily');
    assert.strictEqual(p.ok, true);
    assert.strictEqual(p.raw, '0 0 * * *');
  } },
  { name: 'parseCron aceita nomes de mês e dia', fn: function () {
    assert.strictEqual(c.parseCron('0 9 * jan seg').ok, true);
  } },
  { name: 'parseCron aceita passo e lista', fn: function () {
    assert.strictEqual(c.parseCron('*/15 9-17 * * 1,3,5').ok, true);
    assert.strictEqual(c.parseCron('*/0 * * * *').ok, false);
  } },
  { name: 'próximas execuções diárias', fn: function () {
    var p = c.proximasExecucoes('0 9 * * *', 3, new Date(2026, 11, 11, 8, 0));
    assert.strictEqual(p.ok, true);
    assert.deepStrictEqual(hm(p.proximas[0]), [2026, 11, 11, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[1]), [2026, 11, 12, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[2]), [2026, 11, 13, 9, 0]);
  } },
  { name: 'próximas execuções: dia-do-mês OU dia-da-semana', fn: function () {
    // 11/12/2026 é sexta. "dia 15 ou segunda": seg 14/12, dia 15/12, seg 21/12.
    var p = c.proximasExecucoes('0 9 15 * 1', 3, new Date(2026, 11, 11, 8, 0));
    assert.strictEqual(p.ok, true);
    assert.deepStrictEqual(hm(p.proximas[0]), [2026, 11, 14, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[1]), [2026, 11, 15, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[2]), [2026, 11, 21, 9, 0]);
  } },
  { name: 'próximas execuções: só dia-do-mês restrito', fn: function () {
    var p = c.proximasExecucoes('0 9 15 * *', 2, new Date(2026, 11, 11, 8, 0));
    assert.deepStrictEqual(hm(p.proximas[0]), [2026, 11, 15, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[1]), [2027, 0, 15, 9, 0]);
  } },
  { name: 'próximas execuções: só dia-da-semana restrito', fn: function () {
    var p = c.proximasExecucoes('0 9 * * 1', 2, new Date(2026, 11, 11, 8, 0));
    assert.deepStrictEqual(hm(p.proximas[0]), [2026, 11, 14, 9, 0]);
    assert.deepStrictEqual(hm(p.proximas[1]), [2026, 11, 21, 9, 0]);
  } },
  { name: 'próximas execuções: domingo 7 = domingo 0', fn: function () {
    var p = c.proximasExecucoes('0 9 * * 7', 1, new Date(2026, 11, 11, 8, 0));
    assert.deepStrictEqual(hm(p.proximas[0]), [2026, 11, 13, 9, 0]); // domingo 13/12
  } },
  { name: 'descrever expressão diária', fn: function () {
    var d = c.descrever('0 9 * * *');
    assert.strictEqual(d.ok, true);
    assert.strictEqual(d.descricao, 'Roda às 09:00, todos os dias.');
  } },
  { name: 'descrever expressão inválida', fn: function () {
    assert.strictEqual(c.descrever('99 99 * * *').ok, false);
  } },
];
