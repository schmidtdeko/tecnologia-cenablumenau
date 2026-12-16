/* Testes do validador/gerador de CPF e CNPJ (assets/cpfcnpj.js) */
'use strict';
var assert = require('assert');
var c = require('../assets/cpfcnpj.js');

module.exports = [
  { name: 'valida CPF conhecido com e sem máscara', fn: function () {
    var a = c.validarDocumento('529.982.247-25');
    assert.strictEqual(a.ok, true);
    assert.strictEqual(a.tipo, 'CPF');
    assert.strictEqual(a.formatado, '529.982.247-25');
    var b = c.validarDocumento('11144477735');
    assert.strictEqual(b.ok, true);
    assert.strictEqual(b.formatado, '111.444.777-35');
  } },
  { name: 'valida CNPJ conhecido com e sem máscara', fn: function () {
    var a = c.validarDocumento('11.222.333/0001-81');
    assert.strictEqual(a.ok, true);
    assert.strictEqual(a.tipo, 'CNPJ');
    assert.strictEqual(a.formatado, '11.222.333/0001-81');
    var b = c.validarDocumento('45723174000110');
    assert.strictEqual(b.ok, true);
    assert.strictEqual(b.formatado, '45.723.174/0001-10');
  } },
  { name: 'rejeita dígito verificador errado', fn: function () {
    assert.strictEqual(c.validarDocumento('529.982.247-26').ok, false);
    assert.strictEqual(c.validarDocumento('11.222.333/0001-82').ok, false);
  } },
  { name: 'rejeita sequência repetida', fn: function () {
    assert.strictEqual(c.validarDocumento('111.111.111-11').ok, false);
    assert.strictEqual(c.validarDocumento('00.000.000/0000-00').ok, false);
  } },
  { name: 'rejeita tamanho errado, lixo e vazio com mensagem clara', fn: function () {
    var curto = c.validarDocumento('123.456.789-0');
    assert.strictEqual(curto.ok, false);
    assert.ok(/11/.test(curto.erro) && /14/.test(curto.erro));
    var lixo = c.validarDocumento('abc52998224725');
    assert.strictEqual(lixo.ok, false);
    assert.ok(/números/.test(lixo.erro));
    var vazio = c.validarDocumento('   ');
    assert.strictEqual(vazio.ok, false);
    assert.ok(/Digite/.test(vazio.erro));
  } },
  { name: 'geração produz CPF e CNPJ que o validador aceita (várias rodadas)', fn: function () {
    for (var i = 0; i < 100; i++) {
      var cpf = c.gerarCpf();
      var rcpf = c.validarDocumento(cpf);
      assert.strictEqual(rcpf.ok, true, cpf);
      assert.strictEqual(rcpf.tipo, 'CPF');
      assert.strictEqual(rcpf.formatado, cpf);
      var cnpj = c.gerarCnpj();
      var rcnpj = c.validarDocumento(cnpj);
      assert.strictEqual(rcnpj.ok, true, cnpj);
      assert.strictEqual(rcnpj.tipo, 'CNPJ');
      assert.strictEqual(rcnpj.formatado, cnpj);
    }
  } },
];
