/* Testes do gerador de Pix (BR Code) — assets/pix.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var pix = require('../assets/pix.js');

/* Exemplo oficial do Manual de Padrões para Iniciação do Pix (BCB). */
var EXEMPLO_OFICIAL = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';

function gerar(entrada) {
  var r = pix.montarPayload(entrada);
  assert.strictEqual(r.ok, true, 'esperava ok: ' + JSON.stringify(r));
  return r;
}

function lerTlv(s) {
  var out = [], i = 0;
  while (i < s.length) {
    var id = s.slice(i, i + 2), len = parseInt(s.slice(i + 2, i + 4), 10);
    assert.ok(/^\d{2}$/.test(id), 'id inválido em ' + i + ': ' + id);
    assert.ok(!isNaN(len), 'tamanho inválido em ' + i);
    out.push({ id: id, valor: s.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  assert.strictEqual(i, s.length, 'payload termina inteiro em TLV válido');
  return out;
}

function campo(lista, id) {
  var f = lista.filter(function (x) { return x.id === id; });
  return f.length ? f[0].valor : null;
}

module.exports = [
  { name: 'exemplo oficial do BCB sai byte a byte igual (sem valor, sem descrição)', fn: function () {
    var r = gerar({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' });
    assert.strictEqual(r.payload, EXEMPLO_OFICIAL);
    assert.strictEqual(r.avisos.length, 0);
    assert.strictEqual(r.campos.valor, '');
  } },
  { name: 'CRC16 é CRC-16/CCITT-FALSE (vetor 123456789 = 29B1 e sufixo do exemplo oficial = 1D3D)', fn: function () {
    assert.strictEqual(pix.crc16('123456789'), '29B1');
    assert.strictEqual(pix.crc16(EXEMPLO_OFICIAL.slice(0, -4)), '1D3D');
    assert.strictEqual(pix.crc16(''), 'FFFF');
    var r = gerar({ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau' });
    var corpo = r.payload.slice(0, -4);
    assert.ok(/6304$/.test(corpo), 'CRC entra sobre o texto que inclui 6304');
    assert.strictEqual(r.payload.slice(-4), pix.crc16(corpo));
    assert.ok(/^[0-9A-F]{4}$/.test(r.payload.slice(-4)));
    var t = lerTlv(r.payload);
    assert.strictEqual(t[t.length - 1].id, '63');
    assert.strictEqual(t[t.length - 1].valor, pix.crc16(corpo));
  } },
  { name: 'payload com valor e descrição confere byte a byte', fn: function () {
    var r = gerar({ chave: 'pagamentos@exemplo.com', nome: 'Loja Exemplo', cidade: 'Blumenau', valor: '12,34', descricao: 'Pedido 123' });
    assert.strictEqual(r.payload,
      '00020126580014br.gov.bcb.pix0122pagamentos@exemplo.com0210Pedido 123520400005303986540512.345802BR5912Loja Exemplo6008Blumenau62070503***63048CBB');
    assert.strictEqual(r.payload, gerar({ chave: 'PAGAMENTOS@EXEMPLO.COM', nome: 'Loja Exemplo', cidade: 'Blumenau', valor: '12.34', descricao: 'Pedido 123' }).payload);
    assert.strictEqual(r.campos.valor, '12.34');
    var t = lerTlv(r.payload);
    assert.deepStrictEqual(t.map(function (x) { return x.id; }), ['00', '26', '52', '53', '54', '58', '59', '60', '62', '63']);
    assert.strictEqual(campo(t, '54'), '12.34');
    assert.strictEqual(campo(t, '00'), '01');
    assert.strictEqual(campo(t, '52'), '0000');
    assert.strictEqual(campo(t, '53'), '986');
    assert.strictEqual(campo(t, '58'), 'BR');
    assert.strictEqual(campo(t, '62'), '0503***');
    var conta = lerTlv(campo(t, '26'));
    assert.deepStrictEqual(conta.map(function (x) { return x.id; }), ['00', '01', '02']);
    assert.strictEqual(conta[0].valor, 'br.gov.bcb.pix');
    assert.strictEqual(conta[1].valor, 'pagamentos@exemplo.com');
    assert.strictEqual(conta[2].valor, 'Pedido 123');
  } },
  { name: 'sem valor o campo 54 não aparece; valor vira duas casas com ponto', fn: function () {
    var sem = gerar({ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau' });
    var ids = lerTlv(sem.payload).map(function (x) { return x.id; });
    assert.strictEqual(ids.indexOf('54'), -1);
    assert.ok(sem.payload.indexOf('53039865802BR') !== -1);
    assert.strictEqual(pix.normalizarValor('12').valor, '12.00');
    assert.strictEqual(pix.normalizarValor('12,5').valor, '12.50');
    assert.strictEqual(pix.normalizarValor('0,01').valor, '0.01');
    assert.strictEqual(pix.normalizarValor('1.234,56').valor, '1234.56');
    assert.strictEqual(pix.normalizarValor('R$ 1.234,5').valor, '1234.50');
    assert.strictEqual(pix.normalizarValor('  ').valor, '');
    var com = gerar({ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '1.234,5' });
    assert.strictEqual(campo(lerTlv(com.payload), '54'), '1234.50');
  } },
  { name: 'nome trunca em 25, cidade em 15 e descrição em 40, sem acento', fn: function () {
    assert.strictEqual(pix.semAcento('João da Silva Conceição — Ação'), 'Joao da Silva Conceicao Acao');
    var nomeLongo = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    var cidadeLonga = 'Blumenau do Vale do Itajaí';
    var descLonga = 'Pagamento referente ao pedido número 12345 do cliente João';
    var r = gerar({ chave: 'a@b.com', nome: nomeLongo, cidade: cidadeLonga, descricao: descLonga });
    assert.strictEqual(r.campos.nome, 'ABCDEFGHIJKLMNOPQRSTUVWXY');
    assert.strictEqual(r.campos.nome.length, 25);
    assert.strictEqual(r.campos.cidade, 'Blumenau do Val');
    assert.strictEqual(r.campos.cidade.length, 15);
    assert.strictEqual(r.campos.descricao.length, 40);
    assert.ok(r.campos.descricao.indexOf('joao') === -1, 'acento removido da descrição');
    var t = lerTlv(r.payload);
    assert.strictEqual(campo(t, '59'), r.campos.nome);
    assert.strictEqual(campo(t, '60'), r.campos.cidade);
    assert.strictEqual(lerTlv(campo(t, '26'))[2].valor, r.campos.descricao);
    assert.ok(r.avisos.some(function (a) { return a.indexOf('25 caracteres') !== -1; }));
    assert.ok(r.avisos.some(function (a) { return a.indexOf('15 caracteres') !== -1; }));
    assert.ok(r.avisos.some(function (a) { return a.indexOf('40 caracteres') !== -1; }));
    assert.ok(r.avisos.some(function (a) { return a.indexOf('ASCII') !== -1; }));
    // nome e cidade com acento saem limpos no payload
    var a = gerar({ chave: 'a@b.com', nome: 'João Conceição', cidade: 'Florianópolis' });
    assert.strictEqual(a.campos.nome, 'Joao Conceicao');
    assert.strictEqual(a.campos.cidade, 'Florianopolis');
    assert.ok(a.payload.indexOf('João') === -1 && a.payload.indexOf('Florianópolis') === -1);
    assert.ok(a.avisos.some(function (x) { return x.indexOf('ASCII') !== -1; }));
  } },
  { name: 'chave aceita CPF, CNPJ, e-mail, telefone +55 e EVP; normaliza e recusa o resto', fn: function () {
    assert.deepStrictEqual(pix.normalizarChave('529.982.247-25'), { ok: true, chave: '52998224725', tipo: 'CPF' });
    assert.deepStrictEqual(pix.normalizarChave('11.222.333/0001-81'), { ok: true, chave: '11222333000181', tipo: 'CNPJ' });
    assert.deepStrictEqual(pix.normalizarChave('Pix@Exemplo.com'), { ok: true, chave: 'pix@exemplo.com', tipo: 'e-mail' });
    assert.deepStrictEqual(pix.normalizarChave('+55 (47) 99999-9999'), { ok: true, chave: '+5547999999999', tipo: 'telefone' });
    assert.deepStrictEqual(pix.normalizarChave('123E4567-E12B-12D1-A456-426655440000'), { ok: true, chave: '123e4567-e12b-12d1-a456-426655440000', tipo: 'EVP' });
    assert.strictEqual(pix.normalizarChave('').ok, false);
    assert.strictEqual(pix.normalizarChave('   ').ok, false);
    assert.ok(pix.normalizarChave('').error.indexOf('Informe a chave Pix') !== -1);
    assert.strictEqual(pix.normalizarChave('tem espaco@x.com').ok, false);
    assert.strictEqual(pix.normalizarChave('123').ok, false);
    assert.ok(pix.normalizarChave('123').error.indexOf('11') !== -1);
    assert.strictEqual(pix.normalizarChave('47999999999').ok, false);
    assert.ok(pix.normalizarChave('529.982.247-26').error.indexOf('CPF inválido') !== -1);
    assert.ok(pix.normalizarChave('111.111.111-11').error.indexOf('CPF inválido') !== -1);
    assert.ok(pix.normalizarChave('11.222.333/0001-82').error.indexOf('CNPJ inválido') !== -1);
    assert.strictEqual(pix.normalizarChave('qualquer coisa').ok, false);
    assert.ok(pix.normalizarChave('abc').error.indexOf('Chave Pix inválida') !== -1);
    assert.strictEqual(pix.normalizarChave('a'.repeat(78) + '@b.com').ok, false);
  } },
  { name: 'entrada inválida devolve erro claro, sem lançar exceção', fn: function () {
    var casos = [
      [{ chave: '', nome: 'Ana', cidade: 'Blumenau' }, 'Informe a chave Pix'],
      [{ chave: 'a@b.com', nome: '', cidade: 'Blumenau' }, 'Informe o nome'],
      [{ chave: 'a@b.com', nome: '   ', cidade: 'Blumenau' }, 'Informe o nome'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: '' }, 'Informe a cidade'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: 'abc' }, 'Valor inválido'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '0' }, 'maior que zero'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '0,00' }, 'maior que zero'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '-5' }, 'Valor inválido'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '12,345' }, 'Valor inválido'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '1.234' }, 'Valor inválido'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '1,234.56' }, 'Valor inválido'],
      [{ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', valor: '1234567890123' }, 'grande demais'],
      [{ chave: 'abc', nome: 'Ana', cidade: 'Blumenau' }, 'Chave Pix inválida']
    ];
    casos.forEach(function (c) {
      var r = pix.montarPayload(c[0]);
      assert.strictEqual(r.ok, false, JSON.stringify(c[0]));
      assert.strictEqual(r.payload, undefined);
      assert.ok(r.error.indexOf(c[1]) !== -1, c[1] + ' — veio: ' + r.error);
    });
    assert.doesNotThrow(function () { pix.montarPayload(); });
    assert.strictEqual(pix.montarPayload().ok, false);
    assert.strictEqual(pix.montarPayload(null).ok, false);
  } },
  { name: 'descrição longa cabe no campo 26 (limite de 99) e avisa', fn: function () {
    var chave = 'a'.repeat(60) + '@exemplo.com';
    var r = gerar({ chave: chave, nome: 'Ana', cidade: 'Blumenau', descricao: 'Texto bem comprido para a descricao do pagamento' });
    var t = lerTlv(r.payload);
    var conta = lerTlv(campo(t, '26'));
    assert.ok(campo(t, '26').length <= 99, 'campo 26 tem no máximo 99');
    assert.strictEqual(conta[0].valor, 'br.gov.bcb.pix');
    assert.strictEqual(conta[1].valor, chave);
    assert.strictEqual(r.payload.slice(-4), pix.crc16(r.payload.slice(0, -4)));
    assert.ok(r.avisos.some(function (a) { return a.indexOf('99') !== -1; }));
    var curta = gerar({ chave: 'a@b.com', nome: 'Ana', cidade: 'Blumenau', descricao: 'Ok' });
    assert.ok(curta.avisos.length === 0);
  } },
  { name: 'saída é determinística e o payload é só ASCII imprimível', fn: function () {
    var e = { chave: '+5547999999999', nome: 'João da Silva', cidade: 'Blumenau', valor: '9,9', descricao: 'Ingresso — lote 1' };
    var r1 = gerar(e), r2 = gerar(e);
    assert.strictEqual(r1.payload, r2.payload);
    assert.ok(/^[\x20-\x7E]+$/.test(r1.payload));
    assert.strictEqual(r1.payload.indexOf('Ingresso lote 1') !== -1 || r1.campos.descricao.indexOf('Ingresso') === 0, true);
  } },
  { name: 'página, home, README e sitemap batem com a ferramenta nova, um a um', fn: function () {
    var rootDir = path.join(__dirname, '..');
    var pagina = fs.readFileSync(path.join(rootDir, 'tools/pix.html'), 'utf8');
    var js = fs.readFileSync(path.join(rootDir, 'assets/pix.js'), 'utf8');
    var home = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    var readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
    var sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
    var BASE = 'https://tecnologia.cenablumenau.com.br/';
    assert.ok(pagina.indexOf('rel="canonical" href="' + BASE + 'tools/pix.html"') !== -1);
    assert.ok(pagina.indexOf('application/ld+json') !== -1);
    assert.ok(pagina.indexOf('property="og:title"') !== -1);
    assert.ok(pagina.indexOf('<script src="../assets/pix.js"></script>') !== -1);
    assert.ok(pagina.indexOf('<script src="../assets/qrcode.min.js"></script>') !== -1);
    ['chave', 'nome', 'cidade', 'valor', 'descricao', 'saida', 'erro', 'avisos', 'btn-gerar', 'btn-copiar', 'qr'].forEach(function (id) {
      assert.ok(pagina.indexOf('id="' + id + '"') !== -1, 'id ' + id);
    });
    // entrada do usuário nunca vira HTML
    assert.strictEqual(/innerHTML\s*=/.test(pagina), false);
    assert.strictEqual(/innerHTML\s*=/.test(js), false);
    assert.ok(js.indexOf('saida.textContent = r.payload') !== -1 && js.indexOf('erro.textContent = r.error') !== -1);
    // card na home, categoria geradores
    var pos = home.indexOf('href="tools/pix.html"');
    assert.ok(pos !== -1);
    var card = home.slice(pos - 40, pos + 400);
    assert.ok(card.indexOf('data-cat="geradores"') !== -1);
    assert.ok(card.indexOf('<h3>Gerador de Pix (BR Code)</h3>') !== -1);
    // contagem: cards da home, linhas do README e sitemap batem um a um
    var hrefs = [];
    var re = /class="card[^"]*" href="((?:tools\/|mural\.html)[^"]*)"/g, m;
    while ((m = re.exec(home))) hrefs.push(m[1]);
    var linhas = readme.split('\n').filter(function (l) { return /^\| .* \| `(?:tools\/|mural\.html)[^`]*` \|/.test(l); })
      .map(function (l) { return /`((?:tools\/|mural\.html)[^`]*)`/.exec(l)[1]; });
    assert.strictEqual(hrefs.length, 22);
    assert.strictEqual(linhas.length, 22);
    assert.deepStrictEqual(hrefs.slice().sort(), linhas.slice().sort(), 'home e README listam as mesmas ferramentas');
    hrefs.forEach(function (h) {
      assert.ok(fs.existsSync(path.join(rootDir, h)), 'arquivo da ferramenta existe: ' + h);
      assert.ok(sitemap.indexOf('<loc>' + BASE + h + '</loc>') !== -1, 'sitemap tem ' + h);
    });
    assert.ok(home.indexOf('22 ferramentas no navegador') !== -1);
    assert.ok(home.indexOf('<span id="contador">22 ferramentas</span>') !== -1);
    assert.ok(readme.indexOf('= 22)') !== -1);
    assert.ok(sitemap.indexOf('<loc>' + BASE + 'tools/pix.html</loc>') !== -1);
    assert.ok(readme.indexOf('| `tools/pix.html` |') !== -1);
  } },
];
