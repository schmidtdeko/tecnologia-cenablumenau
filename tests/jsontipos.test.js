/* Testes de JSON → TypeScript / Python (assets/jsontipos.js) */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var j = require('../assets/jsontipos.js');

function gen(input, options) {
  var r = j.generateTypes(input, options);
  assert.strictEqual(r.ok, true, 'esperava ok: ' + JSON.stringify(r));
  return r;
}

module.exports = [
  { name: 'objeto simples com cada primitivo', fn: function () {
    var r = gen(JSON.stringify({ texto: 'x', inteiro: 7, fracao: 1.5, ligado: true }));
    assert.strictEqual(r.ts,
      'export interface Root {\n  texto: string;\n  inteiro: number;\n  fracao: number;\n  ligado: boolean;\n}');
    assert.strictEqual(r.py,
      'from typing import TypedDict\n\nclass Root(TypedDict):\n    texto: str\n    inteiro: int\n    fracao: float\n    ligado: bool');
  } },
  { name: 'string não vira data', fn: function () {
    var r = gen(JSON.stringify({ quando: '2026-12-22' }));
    assert.ok(r.ts.indexOf('quando: string;') !== -1);
    assert.ok(r.py.indexOf('quando: str') !== -1);
  } },
  { name: 'int + float no mesmo campo colapsa para float/number', fn: function () {
    var r = gen(JSON.stringify({ n: [1, 2.5, 3] }));
    assert.ok(r.ts.indexOf('n: number[];') !== -1);
    assert.ok(r.py.indexOf('n: list[float]') !== -1);
    assert.ok(r.py.indexOf('int | float') === -1);
  } },
  { name: 'null sozinho vira null / None', fn: function () {
    var r = gen(JSON.stringify({ vazio: null }));
    assert.ok(r.ts.indexOf('vazio: null;') !== -1);
    assert.ok(r.py.indexOf('vazio: None') !== -1);
    var p = gen('null');
    assert.strictEqual(p.ts, 'export type Root = null;');
    assert.ok(p.py.indexOf('Root = None') !== -1);
  } },
  { name: 'null em união vira campo obrigatório e anulável', fn: function () {
    var r = gen(JSON.stringify([{ a: 'x' }, { a: null }]));
    assert.ok(r.ts.indexOf('a: string | null;') !== -1);
    assert.ok(r.py.indexOf('a: str | None') !== -1);
    assert.ok(r.py.indexOf('NotRequired') === -1, 'presente em todos não é opcional');
  } },
  { name: 'objeto aninhado vira tipo nomeado em PascalCase', fn: function () {
    var r = gen(JSON.stringify({ endereco: { rua: 'Rua XV', cidade: 'Blumenau' } }));
    assert.ok(r.ts.indexOf('endereco: Endereco;') !== -1);
    assert.ok(r.ts.indexOf('export interface Endereco {\n  rua: string;\n  cidade: string;\n}') !== -1);
    assert.ok(r.py.indexOf('endereco: Endereco') !== -1);
    assert.ok(r.py.indexOf('class Endereco(TypedDict):\n    rua: str\n    cidade: str') !== -1);
  } },
  { name: 'chave snake_case e camelCase viram tipo PascalCase', fn: function () {
    var r = gen(JSON.stringify({ dados_usuario: { ok: 1 }, userInfo: { ok: 1 } }));
    assert.ok(r.ts.indexOf('export interface DadosUsuario') !== -1);
    assert.ok(r.ts.indexOf('export interface UserInfo') !== -1);
  } },
  { name: 'array de primitivos infere de todos os elementos', fn: function () {
    var r = gen(JSON.stringify({ tags: ['a', 'b'], nums: [1, 2], mixed: ['a', 1] }));
    assert.ok(r.ts.indexOf('tags: string[];') !== -1);
    assert.ok(r.ts.indexOf('nums: number[];') !== -1);
    assert.ok(r.ts.indexOf('mixed: (string | number)[];') !== -1);
    assert.ok(r.py.indexOf('tags: list[str]') !== -1);
    assert.ok(r.py.indexOf('nums: list[int]') !== -1);
    assert.ok(r.py.indexOf('mixed: list[str | int]') !== -1);
  } },
  { name: 'array vazio usa unknown[] / list[Any] e avisa', fn: function () {
    var r = gen(JSON.stringify({ tags: [] }));
    assert.ok(r.ts.indexOf('tags: unknown[];') !== -1);
    assert.ok(r.py.indexOf('tags: list[Any]') !== -1);
    assert.ok(r.py.indexOf('from typing import TypedDict, Any') !== -1);
    assert.strictEqual(r.warnings.length, 1);
    assert.ok(r.warnings[0].indexOf('Array vazio em "tags"') !== -1);
    var raiz = gen('[]');
    assert.strictEqual(raiz.ts, 'export type Root = unknown[];');
    assert.ok(raiz.py.indexOf('Root = list[Any]') !== -1);
    assert.ok(raiz.warnings[0].indexOf('na raiz') !== -1);
  } },
  { name: 'array dentro de array segue a mesma regra', fn: function () {
    var r = gen(JSON.stringify({ grade: [[1, 2], [3]] }));
    assert.ok(r.ts.indexOf('grade: number[][];') !== -1);
    assert.ok(r.py.indexOf('grade: list[list[int]]') !== -1);
    var vazio = gen(JSON.stringify({ grade: [[], []] }));
    assert.ok(vazio.ts.indexOf('grade: unknown[][]') !== -1);
    assert.ok(vazio.py.indexOf('grade: list[list[Any]]') !== -1);
  } },
  { name: 'array de objetos: nome do item é campo + Item', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ id: 1 }, { id: 2 }] }));
    assert.ok(r.ts.indexOf('itens: ItensItem[];') !== -1);
    assert.ok(r.ts.indexOf('export interface ItensItem {\n  id: number;\n}') !== -1);
    assert.ok(r.py.indexOf('itens: list[ItensItem]') !== -1);
    assert.ok(r.py.indexOf('class ItensItem(TypedDict):\n    id: int') !== -1);
  } },
  { name: 'objetos fundidos: campo ausente vira opcional, diferente de anulável', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ a: 1 }, { a: 2, b: 'x' }] }));
    assert.ok(r.ts.indexOf('a: number;\n  b?: string;') !== -1);
    assert.ok(r.py.indexOf('    a: int\n    b: NotRequired[str]') !== -1);
  } },
  { name: 'objetos fundidos: null em alguns vira obrigatório e anulável', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ a: 1, b: 'x' }, { a: null }] }));
    assert.ok(r.ts.indexOf('a: number | null;\n  b?: string;') !== -1);
    assert.ok(r.py.indexOf('    a: int | None\n    b: NotRequired[str]') !== -1);
  } },
  { name: 'objetos fundidos: campo opcional e anulável junto', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ a: 'x', c: 1 }, { a: null }] }));
    assert.ok(r.ts.indexOf('c?: number;') !== -1);
    assert.ok(r.py.indexOf('    a: str | None\n    c: NotRequired[int]') !== -1);
  } },
  { name: 'objetos aninhados iguais em itens do array são fundidos', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ end: { rua: 'a' } }, { end: { rua: 'b', cep: '89000-000' } }] }));
    assert.ok(r.ts.indexOf('end: Endereco;') === -1); // nome vem do campo: "end"
    assert.ok(r.ts.indexOf('end: End;') !== -1);
    assert.ok(r.ts.indexOf('export interface End {\n  rua: string;\n  cep?: string;\n}') !== -1);
    assert.ok(r.ts.indexOf('End2') === -1);
  } },
  { name: 'tipos mistos no mesmo campo viram união deduplicada na ordem de aparição', fn: function () {
    var r = gen(JSON.stringify([{ x: 'a' }, { x: 1 }, { x: 'b' }, { x: true }, { x: 1 }]));
    assert.ok(r.ts.indexOf('x: string | number | boolean;') !== -1);
    assert.ok(r.py.indexOf('x: str | int | bool') !== -1);
    var contagem = (r.ts.match(/\| string/g) || []).length;
    assert.strictEqual(contagem, 0, 'string aparece uma vez só');
  } },
  { name: 'união com objeto e primitivo no mesmo array', fn: function () {
    var r = gen(JSON.stringify({ itens: [{ a: 1 }, null] }));
    assert.ok(r.ts.indexOf('itens: (ItensItem | null)[];') !== -1);
    assert.ok(r.ts.indexOf('export interface ItensItem {\n  a: number;\n}') !== -1);
    assert.ok(r.py.indexOf('itens: list[ItensItem | None]') !== -1);
  } },
  { name: 'chave inválida sai entre aspas no TS e em TypedDict funcional no Python (só no objeto afetado)', fn: function () {
    var r = gen(JSON.stringify({ 'foo-bar': 1, ok: 2, class: 'x', '123abc': true, endereco: { rua: 'a', 'numero-casa': 5 }, outro: { ok: 1 } }));
    assert.ok(r.ts.indexOf('"foo-bar": number;') !== -1);
    assert.ok(r.ts.indexOf('class: string;') !== -1);
    assert.ok(r.ts.indexOf('"123abc": boolean;') !== -1);
    assert.ok(r.ts.indexOf('export interface Endereco {\n  rua: string;\n  "numero-casa": number;\n}') !== -1);
    assert.ok(r.py.indexOf('Root = TypedDict("Root", {"foo-bar": int, "ok": int, "class": str, "123abc": bool, "endereco": Endereco, "outro": Outro})') !== -1);
    assert.ok(r.py.indexOf('Endereco = TypedDict("Endereco", {"rua": str, "numero-casa": int})') !== -1);
    assert.ok(r.py.indexOf('class Outro(TypedDict):\n    ok: int') !== -1);
    assert.ok(r.py.indexOf('from typing import TypedDict') !== -1);
  } },
  { name: 'palavra reservada do Python como campo usa TypedDict funcional', fn: function () {
    var r = gen(JSON.stringify({ from: 'a', ok: 1 }));
    assert.ok(r.ts.indexOf('from: string;') !== -1);
    assert.ok(r.py.indexOf('from') !== -1 && r.py.indexOf('Root = TypedDict("Root", {"from": str, "ok": int})') !== -1);
    var flags = gen(JSON.stringify({ itens: [{ 'foo-bar': 1, extra: true }, { 'foo-bar': 2 }] }));
    assert.ok(flags.py.indexOf('ItensItem = TypedDict("ItensItem", {"foo-bar": int, "extra": NotRequired[bool]})') !== -1);
  } },
  { name: 'chave com acento ou espaço não quebra o código', fn: function () {
    var r = gen(JSON.stringify({ 'ação': 1, 'com espaço': 'x', normal: true }));
    assert.ok(r.ts.indexOf('"ação": number;') !== -1);
    assert.ok(r.ts.indexOf('"com espaço": string;') !== -1);
    assert.ok(r.py.indexOf('Root = TypedDict("Root", {"ação": int, "com espaço": str, "normal": bool})') !== -1);
  } },
  { name: 'raiz array gera tipo do item mais alias da raiz', fn: function () {
    var r = gen(JSON.stringify([{ id: 1 }, { id: 2, nome: 'x' }]));
    assert.ok(r.ts.indexOf('export type Root = RootItem[];') !== -1);
    assert.ok(r.ts.indexOf('export interface RootItem {\n  id: number;\n  nome?: string;\n}') !== -1);
    assert.ok(r.py.indexOf('Root = list[RootItem]') !== -1);
    assert.ok(r.py.indexOf('class RootItem(TypedDict):\n    id: int\n    nome: NotRequired[str]') !== -1);
    var prim = gen('[1, 2]');
    assert.strictEqual(prim.ts, 'export type Root = number[];');
    assert.ok(prim.py.indexOf('Root = list[int]') !== -1);
  } },
  { name: 'raiz primitiva gera alias', fn: function () {
    var r = gen('"abc"');
    assert.strictEqual(r.ts, 'export type Root = string;');
    assert.strictEqual(r.py, 'Root = str');
    var b = gen('true');
    assert.strictEqual(b.ts, 'export type Root = boolean;');
    assert.strictEqual(b.py, 'Root = bool');
  } },
  { name: 'colisão de nome de tipo ganha sufixo numérico determinístico', fn: function () {
    var r = gen(JSON.stringify({ endereco: { rua: 'a' }, outro: { endereco: { rua: 'b' }, terceiro: { endereco: { rua: 'c' } } } }));
    assert.ok(r.ts.indexOf('export interface Endereco {\n  rua: string;\n}') !== -1);
    assert.ok(r.ts.indexOf('endereco: Endereco2;') !== -1);
    assert.ok(r.ts.indexOf('export interface Endereco2 {\n  rua: string;\n}') !== -1);
    assert.ok(r.ts.indexOf('endereco: Endereco3;') !== -1);
    assert.ok(r.py.indexOf('class Endereco3(TypedDict):') !== -1);
    var again = gen(JSON.stringify({ endereco: { rua: 'a' }, outro: { endereco: { rua: 'b' } } }));
    assert.strictEqual(again.ts.indexOf('Endereco2') !== -1, true);
  } },
  { name: 'nome do tipo raiz é editável e sanitizado com aviso', fn: function () {
    var r = gen('{"a":1}', { rootName: 'resposta api' });
    assert.strictEqual(r.rootName, 'RespostaApi');
    assert.ok(r.ts.indexOf('export interface RespostaApi {') !== -1);
    assert.ok(r.py.indexOf('class RespostaApi(TypedDict):') !== -1);
    assert.ok(r.warnings[0].indexOf('"resposta api"') !== -1 && r.warnings[0].indexOf('"RespostaApi"') !== -1);
    var vazio = gen('{"a":1}', { rootName: '' });
    assert.strictEqual(vazio.rootName, 'Root');
    assert.ok(vazio.warnings[0].indexOf('vazio') !== -1);
    var padrao = gen('{"a":1}');
    assert.strictEqual(padrao.rootName, 'Root');
    assert.strictEqual(padrao.warnings.length, 0);
    var digitos = gen('{"a":1}', { rootName: '123' });
    assert.strictEqual(digitos.rootName, 'T123');
    assert.ok(/^[A-Za-z_][A-Za-z0-9_]*$/.test(digitos.rootName));
    var reservado = gen('{"a":1}', { rootName: 'false' });
    assert.notStrictEqual(reservado.rootName, 'False');
    assert.ok(/^[A-Za-z_][A-Za-z0-9_]*$/.test(reservado.rootName));
  } },
  { name: 'nomes de tipo derivados nunca colidem com o nome da raiz', fn: function () {
    var r = gen(JSON.stringify({ root: { a: 1 }, root2: { a: 2 } }), { rootName: 'Root' });
    assert.ok(r.ts.indexOf('root: Root2;') !== -1);
    assert.ok(r.ts.indexOf('export interface Root2 {') !== -1);
    var alias = gen(JSON.stringify([{ a: 1 }, { b: { c: 1 } }]), { rootName: 'RootItem' });
    assert.ok(alias.ts.indexOf('export type RootItem = RootItemItem[];') !== -1);
    assert.ok(alias.ts.indexOf('export interface RootItemItem {') !== -1);
  } },
  { name: 'JSON inválido retorna erro em português, sem lançar exceção', fn: function () {
    var r = j.generateTypes('{"a":');
    assert.strictEqual(r.ok, false);
    assert.ok(/^JSON inválido/.test(r.error));
    assert.strictEqual(r.ts, undefined);
    var vazio = j.generateTypes('   ');
    assert.strictEqual(vazio.ok, false);
    assert.ok(vazio.error.indexOf('cole um JSON') !== -1);
    var p = j.parseJson('{a:1}');
    assert.strictEqual(p.ok, false);
    assert.ok(p.error.indexOf('JSON inválido') !== -1);
    assert.strictEqual(j.parseJson('{"a":1}').ok, true);
    assert.doesNotThrow(function () { j.generateTypes('nao é json'); });
    assert.doesNotThrow(function () { j.generateTypes(undefined); });
  } },
  { name: 'erro de JSON mostra a posição quando o parser informa', fn: function () {
    var texto = '{\n  "a": 1,\n  "b": nope\n}';
    var comPos = j.jsonError(texto, new SyntaxError('Unexpected token n in JSON at position 19'));
    assert.ok(/^JSON inválido \(linha 3, coluna \d+\)/.test(comPos), comPos);
    assert.ok(comPos.indexOf('linha 3, coluna 8') !== -1, comPos);
    var comLinha = j.jsonError(texto, new SyntaxError('Expected double-quoted property name in JSON at position 19 (line 3 column 8)'));
    assert.ok(comLinha.indexOf('linha 3, coluna 8') !== -1, comLinha);
    var firefox = j.jsonError(texto, new SyntaxError('JSON.parse: expected double-quoted property name at line 3 column 8 of the JSON data'));
    assert.ok(firefox.indexOf('linha 3, coluna 8') !== -1, firefox);
    var semPos = j.jsonError('{a}', new SyntaxError('Expected property name'));
    assert.strictEqual(semPos, 'JSON inválido: Expected property name');
    var real = j.generateTypes('{\n  "a": 1,\n  "b": nope\n}');
    assert.strictEqual(real.ok, false);
    assert.ok(/^JSON inválido/.test(real.error));
  } },
  { name: 'objeto vazio gera tipos vazios válidos', fn: function () {
    var r = gen('{}');
    assert.ok(r.ts.indexOf('export interface Root {\n}') !== -1);
    assert.ok(r.py.indexOf('class Root(TypedDict):\n    pass') !== -1);
  } },
  { name: 'saída é determinística (mesma entrada, mesma saída)', fn: function () {
    var entrada = JSON.stringify({ b: 1, a: { c: [1, 'x'], d: null }, itens: [{ x: 1 }, { x: 2, y: true }] });
    var r1 = gen(entrada), r2 = gen(entrada);
    assert.strictEqual(r1.ts, r2.ts);
    assert.strictEqual(r1.py, r2.py);
  } },
  { name: 'página, home, README e sitemap batem com a ferramenta nova', fn: function () {
    var rootDir = path.join(__dirname, '..');
    var pagina = fs.readFileSync(path.join(rootDir, 'tools/json-tipos.html'), 'utf8');
    var js = fs.readFileSync(path.join(rootDir, 'assets/jsontipos.js'), 'utf8');
    var home = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    var readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
    var sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
    assert.ok(pagina.indexOf('rel="canonical" href="https://tecnologia.cenablumenau.com.br/tools/json-tipos.html"') !== -1);
    assert.ok(pagina.indexOf('application/ld+json') !== -1);
    assert.ok(pagina.indexOf('property="og:title"') !== -1);
    assert.ok(pagina.indexOf('<script src="../assets/jsontipos.js"></script>') !== -1);
    assert.ok(pagina.indexOf('id="entrada"') !== -1 && pagina.indexOf('id="raiz"') !== -1);
    assert.ok(pagina.indexOf('id="saida-ts"') !== -1 && pagina.indexOf('id="saida-py"') !== -1);
    assert.ok(pagina.indexOf('id="aba-ts"') !== -1 && pagina.indexOf('id="aba-py"') !== -1);
    // entrada do usuário nunca vira HTML
    assert.strictEqual(/innerHTML\s*=/.test(pagina), false);
    assert.strictEqual(/innerHTML\s*=/.test(js), false);
    assert.ok(js.indexOf("textContent = r.ts") !== -1 && js.indexOf("textContent = r.py") !== -1);
    // card na home, categoria dados
    assert.ok(home.indexOf('href="tools/json-tipos.html"') !== -1);
    var card = home.slice(home.indexOf('href="tools/json-tipos.html"') - 40, home.indexOf('href="tools/json-tipos.html"') + 400);
    assert.ok(card.indexOf('data-cat="dados"') !== -1);
    assert.ok(card.indexOf('<h3>JSON → TypeScript e Python</h3>') !== -1);
    // contagem: home (cards) e README batem
    var cardsHome = (home.match(/class="card[^"]*" href="(?:tools\/|mural\.html)/g) || []).length;
    assert.strictEqual(cardsHome, 21);
    assert.ok(home.indexOf('21 ferramentas no navegador') !== -1);
    var linhas = readme.split('\n').filter(function (l) { return /^\| .* \| `(?:tools\/|mural\.html)[^`]*` \|/.test(l); });
    assert.strictEqual(linhas.length, 21);
    assert.ok(readme.indexOf('= 21)') !== -1);
    assert.ok(readme.indexOf('| `tools/json-tipos.html` |') !== -1);
    assert.ok(sitemap.indexOf('<loc>https://tecnologia.cenablumenau.com.br/tools/json-tipos.html</loc>') !== -1);
  } },
];
