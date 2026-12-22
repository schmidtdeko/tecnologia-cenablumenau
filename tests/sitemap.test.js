/* Testes do sitemap do hub (sitemap.xml) — item 12.1 e 12.2
   Trava: o conjunto de URLs do sitemap tem que bater com home + mural.html
   + todas as tools/*.html. Ferramenta nova sem sitemap quebra o teste;
   URL no sitemap sem arquivo também. */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..');
var BASE = 'https://tecnologia.cenablumenau.com.br/';

function lerSitemap(raiz) {
  return fs.readFileSync(path.join(raiz || ROOT, 'sitemap.xml'), 'utf8');
}

function extrairLocs(xml) {
  var locs = [];
  var re = /<loc>\s*([^<]+?)\s*<\/loc>/g;
  var m;
  while ((m = re.exec(xml))) locs.push(m[1]);
  return locs;
}

function urlsEsperadas(raiz) {
  var dir = raiz || ROOT;
  var urls = [BASE];
  if (fs.existsSync(path.join(dir, 'mural.html'))) urls.push(BASE + 'mural.html');
  fs.readdirSync(path.join(dir, 'tools'))
    .filter(function (f) { return /\.html$/.test(f); })
    .sort()
    .forEach(function (f) { urls.push(BASE + 'tools/' + f); });
  return urls.sort();
}

function arquivoDaUrl(url) {
  if (url === BASE) return 'index.html';
  assert.ok(url.indexOf(BASE) === 0, 'URL fora do site: ' + url);
  return url.slice(BASE.length);
}

function comparar(esperadas, encontradas) {
  var e = esperadas.slice().sort();
  var f = encontradas.slice().sort();
  var faltando = e.filter(function (u) { return f.indexOf(u) === -1; });
  var sobrando = f.filter(function (u) { return e.indexOf(u) === -1; });
  return { faltando: faltando, sobrando: sobrando, igual: !faltando.length && !sobrando.length };
}

module.exports = [
  { name: 'sitemap.xml é XML bem formado com urlset e um loc por url', fn: function () {
    var xml = lerSitemap();
    assert.ok(/^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(xml), 'cabeçalho urlset/namespace');
    assert.ok(/<\/urlset>\s*$/.test(xml), 'fecha urlset');
    var abreUrl = (xml.match(/<url>/g) || []).length;
    var fechaUrl = (xml.match(/<\/url>/g) || []).length;
    assert.ok(abreUrl > 0, 'tem pelo menos uma url');
    assert.strictEqual(abreUrl, fechaUrl, '<url> e </url> em pares');
    assert.strictEqual(extrairLocs(xml).length, abreUrl, 'um <loc> por <url>');
    var sobra = xml.replace(/<\?xml[^>]*\?>/, '').replace(/<urlset[^>]*>/, '').replace(/<\/urlset>/, '')
      .replace(/<url>\s*<loc>[^<]+?<\/loc>(<priority>[^<]*<\/priority>)?\s*<\/url>/g, '').trim();
    assert.strictEqual(sobra, '', 'nenhuma tag fora do padrão url/loc/priority: ' + sobra.slice(0, 80));
  } },
  { name: 'URLs do sitemap são absolutas, https, no domínio do hub, sem query nem duplicata', fn: function () {
    var locs = extrairLocs(lerSitemap());
    var vistos = {};
    locs.forEach(function (u) {
      assert.ok(u.indexOf(BASE) === 0, 'URL fora do domínio do hub: ' + u);
      assert.ok(u.indexOf('?') === -1, 'URL com query: ' + u);
      assert.ok(u.indexOf('#') === -1, 'URL com fragmento: ' + u);
      assert.strictEqual(vistos[u], undefined, 'URL duplicada: ' + u);
      vistos[u] = 1;
    });
  } },
  { name: 'conjunto de URLs do sitemap bate com home + mural.html + todas as tools/*.html', fn: function () {
    var esperadas = urlsEsperadas();
    var encontradas = extrairLocs(lerSitemap());
    var r = comparar(esperadas, encontradas);
    assert.ok(r.igual, 'faltando no sitemap: [' + r.faltando.join(', ') + '] / sobrando no sitemap: [' + r.sobrando.join(', ') + ']');
  } },
  { name: 'cpf-cnpj.html está no sitemap e 404.html fica fora', fn: function () {
    var locs = extrairLocs(lerSitemap());
    assert.ok(locs.indexOf(BASE + 'tools/cpf-cnpj.html') !== -1, 'tools/cpf-cnpj.html no sitemap');
    assert.ok(locs.indexOf(BASE + '404.html') === -1, '404.html fora do sitemap');
    assert.ok(locs.indexOf(BASE + 'index.html') === -1, 'home entra como /, não como index.html');
  } },
  { name: 'toda URL do sitemap tem arquivo correspondente no repo', fn: function () {
    extrairLocs(lerSitemap()).forEach(function (u) {
      var arq = arquivoDaUrl(u);
      assert.ok(fs.existsSync(path.join(ROOT, arq)), 'URL sem arquivo: ' + u + ' → ' + arq);
    });
  } },
  { name: 'comparar acusa URL removida do sitemap e URL sobrando', fn: function () {
    var todas = urlsEsperadas();
    var semUma = todas.filter(function (u) { return u !== BASE + 'tools/cpf-cnpj.html'; });
    var r = comparar(todas, semUma);
    assert.strictEqual(r.igual, false);
    assert.deepStrictEqual(r.faltando, [BASE + 'tools/cpf-cnpj.html']);
    assert.deepStrictEqual(r.sobrando, []);
    var comExtra = todas.concat([BASE + 'tools/nao-existe.html']);
    var r2 = comparar(todas, comExtra);
    assert.strictEqual(r2.igual, false);
    assert.deepStrictEqual(r2.faltando, []);
    assert.deepStrictEqual(r2.sobrando, [BASE + 'tools/nao-existe.html']);
  } },
];
