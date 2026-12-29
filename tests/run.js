/* Runner mínimo de testes — só Node embutido, sem dependências.
   Uso: node tests/run.js (a partir da raiz do repo). */
'use strict';
var files = ['gerador.test.js', 'markdown.test.js', 'cron.test.js', 'sqlinsert.test.js', 'jsoncsv.test.js', 'case.test.js', 'jwt.test.js', 'regex.test.js', 'diff.test.js', 'cpfcnpj.test.js', 'favs.test.js', 'sitemap.test.js', 'jsontipos.test.js', 'pix.test.js'];
var passed = 0, failed = 0, failures = [];
files.forEach(function (f) {
  var suite = require('./' + f);
  suite.forEach(function (t) {
    try {
      t.fn();
      passed++;
      console.log('ok - ' + f + ' - ' + t.name);
    } catch (e) {
      failed++;
      failures.push(f + ' - ' + t.name + ': ' + (e && e.message || e));
      console.log('FAIL - ' + f + ' - ' + t.name + ': ' + (e && e.message || e));
    }
  });
});
console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) {
  console.log('\nFalhas:\n' + failures.join('\n'));
  process.exit(1);
}
