/* JSON → TypeScript / Python (TypedDict) — funções puras + DOM */
var PY_KEYWORDS = ['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield'];
var PY_KEYWORDS_SET = {};
PY_KEYWORDS.forEach(function (k) { PY_KEYWORDS_SET[k] = true; });
var TS_IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
var PY_IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

function toPascalCase(s) {
  var parts = String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(function (p) { return p.length > 0; });
  var out = parts.map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join('');
  if (!out) return '';
  if (/^[0-9]/.test(out)) out = 'T' + out;
  return out;
}

function sanitizeTypeName(input) {
  var raw = input === undefined || input === null ? '' : String(input).trim();
  if (!raw) return { name: 'Root', changed: true, reason: 'vazio' };
  var name = toPascalCase(raw);
  if (!name) return { name: 'Root', changed: true, reason: 'invalido' };
  if (PY_KEYWORDS_SET[name]) name = name + 'Tipo';
  if (name !== raw) return { name: name, changed: true, reason: 'ajustado' };
  return { name: name, changed: false, reason: '' };
}

function kindOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  var t = typeof v;
  if (t === 'string') return 'string';
  if (t === 'boolean') return 'bool';
  if (t === 'number') return Number.isInteger(v) ? 'int' : 'float';
  if (t === 'object') return 'object';
  return 'any';
}

function typeSig(t) {
  if (t.kind === 'array') return 'array<' + typeSig(t.element) + '>';
  if (t.kind === 'union') return 'union<' + t.types.map(typeSig).join(',') + '>';
  if (t.kind === 'object') return 'object:' + t.name;
  return t.kind;
}

function unionOf(list) {
  var flat = [];
  list.forEach(function (t) {
    if (t.kind === 'union') t.types.forEach(function (x) { flat.push(x); });
    else flat.push(t);
  });
  for (var i = 0; i < flat.length; i++) {
    if (flat[i].kind === 'any') return { kind: 'any' }; // unknown/Any absorve os demais
  }
  var hasFloat = flat.some(function (t) { return t.kind === 'float'; });
  var out = [], seen = {};
  flat.forEach(function (t) {
    if (t.kind === 'int' && hasFloat) return; // int + float colapsa para float/number
    var sig = typeSig(t);
    if (seen[sig]) return;
    seen[sig] = true;
    out.push(t);
  });
  if (out.length === 1) return out[0];
  return { kind: 'union', types: out };
}

function uniqueName(ctx, base) {
  var name = base && base.length ? base : 'Tipo';
  if (PY_KEYWORDS_SET[name]) name = name + 'Tipo';
  if (!PY_IDENT.test(name)) name = 'Tipo';
  var candidate = name, n = 2;
  while (ctx.used[candidate]) { candidate = name + n; n++; }
  ctx.used[candidate] = true;
  return candidate;
}

function inferMergedObject(items, base, path, ctx) {
  var name = uniqueName(ctx, base);
  var desc = { kind: 'object', name: name, fields: [] };
  ctx.types.push(desc);
  var keys = [], info = {};
  items.forEach(function (item) {
    Object.keys(item).forEach(function (key) {
      if (!info[key]) { info[key] = { count: 0, values: [] }; keys.push(key); }
      info[key].count++;
      info[key].values.push(item[key]);
    });
  });
  keys.forEach(function (key) {
    var entry = info[key];
    var fieldBase = toPascalCase(key) || 'Tipo';
    var fieldPath = path ? path + '.' + key : key;
    desc.fields.push({
      key: key,
      type: inferValues(entry.values, fieldBase, fieldPath, ctx),
      optional: entry.count < items.length
    });
  });
  return desc;
}

function inferValues(values, base, path, ctx) {
  if (values.length === 1) return inferValue(values[0], base, path, ctx);
  var kinds = values.map(kindOf);
  if (kinds.every(function (k) { return k === 'object'; })) {
    return inferMergedObject(values, base, path, ctx);
  }
  if (kinds.every(function (k) { return k === 'array'; })) {
    var elems = [];
    values.forEach(function (arr) { arr.forEach(function (el) { elems.push(el); }); });
    if (!elems.length) {
      ctx.empty.push(path);
      return { kind: 'array', element: { kind: 'any' } };
    }
    return { kind: 'array', element: inferValues(elems, base + 'Item', path + '[]', ctx) };
  }
  return unionOf(values.map(function (v) { return inferValue(v, base, path, ctx); }));
}

function inferArrayOf(arr, base, path, ctx) {
  if (!arr.length) {
    ctx.empty.push(path);
    return { kind: 'array', element: { kind: 'any' } };
  }
  return { kind: 'array', element: inferValues(arr, base + 'Item', path + '[]', ctx) };
}

function inferValue(value, base, path, ctx) {
  var k = kindOf(value);
  if (k === 'object') return inferMergedObject([value], base, path, ctx);
  if (k === 'array') return inferArrayOf(value, base, path, ctx);
  return { kind: k };
}

function tsType(t) {
  switch (t.kind) {
    case 'string': return 'string';
    case 'int': case 'float': return 'number';
    case 'bool': return 'boolean';
    case 'null': return 'null';
    case 'any': return 'unknown';
    case 'object': return t.name;
    case 'union': return t.types.map(tsType).join(' | ');
    case 'array': {
      var el = tsType(t.element);
      if (t.element.kind === 'union') el = '(' + el + ')';
      return el + '[]';
    }
  }
  return 'unknown';
}

function tsKey(key) { return TS_IDENT.test(key) ? key : JSON.stringify(key); }

function pyType(t) {
  switch (t.kind) {
    case 'string': return 'str';
    case 'int': return 'int';
    case 'float': return 'float';
    case 'bool': return 'bool';
    case 'null': return 'None';
    case 'any': return 'Any';
    case 'object': return t.name;
    case 'union': return t.types.map(pyType).join(' | ');
    case 'array': return 'list[' + pyType(t.element) + ']';
  }
  return 'Any';
}

function pyKeyValid(key) { return PY_IDENT.test(key) && !PY_KEYWORDS_SET[key]; }

function collectPyFlags(defs, rootType) {
  var flags = { typedDict: defs.length > 0, notRequired: false, any: false };
  function walk(t) {
    if (!t) return;
    if (t.kind === 'any') flags.any = true;
    if (t.kind === 'array') walk(t.element);
    if (t.kind === 'union') t.types.forEach(walk);
  }
  defs.forEach(function (d) {
    d.fields.forEach(function (f) {
      if (f.optional) flags.notRequired = true;
      walk(f.type);
    });
  });
  walk(rootType);
  return flags;
}

function renderTypeScript(defs, alias, rootName) {
  var blocks = [];
  if (alias) blocks.push('export type ' + rootName + ' = ' + tsType(alias) + ';');
  defs.forEach(function (d) {
    if (!d.fields.length) { blocks.push('export interface ' + d.name + ' {\n}'); return; }
    var lines = d.fields.map(function (f) {
      return '  ' + tsKey(f.key) + (f.optional ? '?' : '') + ': ' + tsType(f.type) + ';';
    });
    blocks.push('export interface ' + d.name + ' {\n' + lines.join('\n') + '\n}');
  });
  return blocks.join('\n\n');
}

function renderPython(defs, alias, rootName) {
  var flags = collectPyFlags(defs, alias);
  var blocks = [];
  var imports = [];
  if (flags.typedDict) imports.push('TypedDict');
  if (flags.notRequired) imports.push('NotRequired');
  if (flags.any) imports.push('Any');
  if (imports.length) blocks.push('from typing import ' + imports.join(', '));
  if (alias) blocks.push(rootName + ' = ' + pyType(alias));
  defs.forEach(function (d) {
    var classOk = d.fields.every(function (f) { return pyKeyValid(f.key); });
    if (classOk) {
      if (!d.fields.length) { blocks.push('class ' + d.name + '(TypedDict):\n    pass'); return; }
      var lines = d.fields.map(function (f) {
        var t = pyType(f.type);
        if (f.optional) t = 'NotRequired[' + t + ']';
        return '    ' + f.key + ': ' + t;
      });
      blocks.push('class ' + d.name + '(TypedDict):\n' + lines.join('\n'));
    } else {
      var parts = d.fields.map(function (f) {
        var t = pyType(f.type);
        if (f.optional) t = 'NotRequired[' + t + ']';
        return JSON.stringify(f.key) + ': ' + t;
      });
      blocks.push(d.name + ' = TypedDict(' + JSON.stringify(d.name) + ', {' + parts.join(', ') + '})');
    }
  });
  return blocks.join('\n\n');
}

function jsonError(input, err) {
  var text = String(input);
  var msg = err && err.message ? err.message : String(err);
  var line = null, col = null, pos = null;
  var m = /line (\d+) column (\d+)/i.exec(msg);
  if (m) { line = parseInt(m[1], 10); col = parseInt(m[2], 10); }
  if ((m = /position (\d+)/i.exec(msg))) {
    pos = parseInt(m[1], 10);
    if (line === null) {
      var before = text.slice(0, pos);
      var lines = before.split('\n');
      line = lines.length;
      col = lines[lines.length - 1].length + 1;
    }
  }
  var where = line !== null ? ' (linha ' + line + ', coluna ' + col + ')' : '';
  return 'JSON inválido' + where + ': ' + msg;
}

function parseJson(input) {
  var text = input === undefined || input === null ? '' : String(input);
  if (!text.trim()) return { ok: false, error: 'JSON inválido: cole um JSON antes de gerar os tipos.' };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: jsonError(text, e) };
  }
}

function generateTypes(input, options) {
  options = options || {};
  var parsed = parseJson(input);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  var rawName = options.rootName === undefined || options.rootName === null ? 'Root' : options.rootName;
  var rn = sanitizeTypeName(rawName);
  var ctx = { used: {}, types: [], empty: [] };
  var warnings = [];
  if (rn.changed) {
    if (rn.reason === 'vazio') warnings.push('Nome do tipo raiz vazio; usando "' + rn.name + '".');
    else if (rn.reason === 'invalido') warnings.push('Nome do tipo raiz sem letras válidas; usando "' + rn.name + '".');
    else warnings.push('Nome do tipo raiz "' + String(rawName) + '" ajustado para "' + rn.name + '".');
  }
  var value = parsed.value;
  var isObjectRoot = kindOf(value) === 'object';
  var alias = null;
  if (!isObjectRoot) ctx.used[rn.name] = true;
  var rootType = inferValue(value, rn.name, '', ctx);
  if (!isObjectRoot) alias = rootType;
  ctx.empty.forEach(function (p) {
    var where = p ? ' em "' + p + '"' : ' na raiz';
    var w = 'Array vazio' + where + ': o tipo do elemento não pôde ser inferido (unknown no TypeScript, Any no Python).';
    if (warnings.indexOf(w) === -1) warnings.push(w);
  });
  return {
    ok: true,
    rootName: rn.name,
    ts: renderTypeScript(ctx.types, alias, rn.name),
    py: renderPython(ctx.types, alias, rn.name),
    warnings: warnings
  };
}

function copyText(text, btn) {
  function done() {
    if (btn) {
      var t = btn.textContent;
      btn.textContent = 'Copiado!';
      setTimeout(function () { btn.textContent = t; }, 1200);
    }
  }
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () { fallback(); done(); });
  } else { fallback(); done(); }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var entrada = $('entrada'), raiz = $('raiz'), erro = $('erro'), avisos = $('avisos');
    var painelTs = $('painel-ts'), painelPy = $('painel-py');
    var saidaTs = $('saida-ts'), saidaPy = $('saida-py');
    var abaTs = $('aba-ts'), abaPy = $('aba-py');
    var exemplo = '{\n' +
      '  "id": 42,\n' +
      '  "nome": "Wes",\n' +
      '  "ativo": true,\n' +
      '  "score": 9.5,\n' +
      '  "endereco": {"rua": "Rua XV", "cidade": "Blumenau", "complemento": null},\n' +
      '  "faixas": [\n' +
      '    {"titulo": "Use Somebody (Wes edit)", "ano": 2026, "bpm": 128},\n' +
      '    {"titulo": "B-Day", "ano": 2026, "bpm": null, "feat": ["Milbratz"]}\n' +
      '  ],\n' +
      '  "tags": []\n' +
      '}';

    function esconderSaida() {
      painelTs.hidden = true; painelPy.hidden = true;
      saidaTs.textContent = ''; saidaPy.textContent = '';
      avisos.hidden = true; avisos.textContent = '';
    }

    function mostrarAba(qual) {
      var ts = qual === 'ts';
      abaTs.classList.toggle('ativo', ts);
      abaPy.classList.toggle('ativo', !ts);
      if (!saidaTs.textContent && !saidaPy.textContent) return;
      painelTs.hidden = !ts;
      painelPy.hidden = ts;
    }

    function gerar() {
      erro.hidden = true; erro.textContent = '';
      var r = generateTypes(entrada.value, { rootName: raiz.value });
      if (!r.ok) {
        esconderSaida();
        erro.hidden = false;
        erro.textContent = r.error;
        return;
      }
      saidaTs.textContent = r.ts;
      saidaPy.textContent = r.py;
      painelTs.hidden = false; painelPy.hidden = true;
      abaTs.classList.add('ativo'); abaPy.classList.remove('ativo');
      if (r.warnings.length) {
        avisos.hidden = false;
        avisos.textContent = r.warnings.join('\n');
      } else {
        avisos.hidden = true; avisos.textContent = '';
      }
    }

    $('btn-gerar').addEventListener('click', gerar);
    $('btn-exemplo').addEventListener('click', function () {
      entrada.value = exemplo; raiz.value = 'Root'; gerar();
    });
    $('btn-limpar').addEventListener('click', function () {
      entrada.value = ''; raiz.value = 'Root';
      erro.hidden = true; erro.textContent = '';
      esconderSaida();
    });
    $('btn-copiar-ts').addEventListener('click', function () {
      if (saidaTs.textContent) copyText(saidaTs.textContent, $('btn-copiar-ts'));
    });
    $('btn-copiar-py').addEventListener('click', function () {
      if (saidaPy.textContent) copyText(saidaPy.textContent, $('btn-copiar-py'));
    });
    abaTs.addEventListener('click', function () { mostrarAba('ts'); });
    abaPy.addEventListener('click', function () { mostrarAba('py'); });
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    generateTypes: generateTypes,
    parseJson: parseJson,
    jsonError: jsonError,
    sanitizeTypeName: sanitizeTypeName,
    toPascalCase: toPascalCase
  };
}
