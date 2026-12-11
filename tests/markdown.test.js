/* Testes do preview de Markdown (assets/markdown.js) — inclui a sanitização M-1 */
'use strict';
var assert = require('assert');
var m = require('../assets/markdown.js');

module.exports = [
  { name: 'img com onerror não cria atributo executável', fn: function () {
    var out = m.markdownToHtml('![x](y" onerror="alert(1))');
    assert.ok(!/"\s+onerror\s*=/i.test(out), out);
    assert.ok(/<img alt="[^"]*" src="[^"]*">/.test(out), out);
  } },
  { name: 'img com onload no alt não cria atributo', fn: function () {
    var out = m.markdownToHtml('![a" onload="alert(1)](https://exemplo.com/i.png)');
    assert.ok(!/"\s+onload\s*=/i.test(out), out);
    assert.ok(/<img alt="[^"]*" src="https:\/\/exemplo\.com\/i\.png">/.test(out), out);
  } },
  { name: 'link javascript: é bloqueado', fn: function () {
    var out = m.markdownToHtml('[clique](javascript:alert(1))');
    assert.ok(!/javascript:/i.test(out), out);
    assert.ok(/href="#"/.test(out), out);
  } },
  { name: 'link javascript: com caixa alta ou espaços é bloqueado', fn: function () {
    assert.ok(!/javascript:/i.test(m.markdownToHtml('[x](JaVaScRiPt:alert(1))')));
    assert.ok(!/javascript:/i.test(m.markdownToHtml('[x](  javascript:alert(1))')));
    assert.ok(!/javascript:/i.test(m.markdownToHtml('[x](jav\tascript:alert(1))')));
  } },
  { name: 'link javascript: disfarçado com entidade é bloqueado', fn: function () {
    assert.ok(/href="#"/.test(m.markdownToHtml('[x](java&Tab;script:alert(1))')));
    assert.ok(/href="#"/.test(m.markdownToHtml('[x](&#106;avascript:alert(1))')));
    assert.ok(/href="#"/.test(m.markdownToHtml('[x](jav&#x09;ascript:alert(1))')));
  } },
  { name: 'link data: é bloqueado', fn: function () {
    var out = m.markdownToHtml('[clique](data:text/html,<script>alert(1)</script>)');
    assert.ok(!/data:/i.test(out), out);
    assert.ok(/href="#"/.test(out), out);
  } },
  { name: 'img data: é bloqueada', fn: function () {
    var out = m.markdownToHtml('![x](data:image/svg+xml,<svg onload=alert(1)>)');
    assert.ok(!/data:/i.test(out), out);
  } },
  { name: 'link vbscript: é bloqueado', fn: function () {
    assert.ok(!/vbscript:/i.test(m.markdownToHtml('[x](vbscript:msgbox(1))')));
  } },
  { name: 'tag script como texto é escapada', fn: function () {
    var out = m.markdownToHtml('<script>alert(1)</script>');
    assert.ok(!/<script>/.test(out), out);
    assert.ok(/&lt;script&gt;/.test(out), out);
  } },
  { name: 'img legítima não muda', fn: function () {
    assert.strictEqual(
      m.markdownToHtml('![foto](https://exemplo.com/img.png)'),
      '<p><img alt="foto" src="https://exemplo.com/img.png"></p>');
  } },
  { name: 'link legítimo não muda', fn: function () {
    assert.strictEqual(
      m.markdownToHtml('[Ouça no site](https://cenablumenau.com.br)'),
      '<p><a href="https://cenablumenau.com.br" target="_blank" rel="noopener">Ouça no site</a></p>');
  } },
  { name: 'link com & na query preserva &amp;', fn: function () {
    var out = m.markdownToHtml('[busca](https://exemplo.com/?a=1&b=2)');
    assert.ok(/href="https:\/\/exemplo\.com\/\?a=1&amp;b=2"/.test(out), out);
  } },
  { name: 'esquema https em caixa alta passa', fn: function () {
    assert.ok(/href="HTTPS:\/\/exemplo\.com\/ok"/.test(m.markdownToHtml('[x](HTTPS://exemplo.com/ok)')));
  } },
  { name: 'heading, negrito, itálico e código', fn: function () {
    var out = m.markdownToHtml('# Título\n\nTexto **negrito** e *itálico* com `código`.');
    assert.ok(/<h1>Título<\/h1>/.test(out), out);
    assert.ok(/<strong>negrito<\/strong>/.test(out), out);
    assert.ok(/<em>itálico<\/em>/.test(out), out);
    assert.ok(/<code>código<\/code>/.test(out), out);
  } },
  { name: 'lista não ordenada', fn: function () {
    var out = m.markdownToHtml('- um\n- dois');
    assert.ok(/<ul><li>um<\/li><li>dois<\/li><\/ul>/.test(out), out);
  } },
];
