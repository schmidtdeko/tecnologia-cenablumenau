/* Parser de expressão Cron — explica em português e calcula próximas execuções */
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
var MESES_ABREV = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
var DIAS_ABREV = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
function parseField(field, min, max, nomes) {
  var vals = {};
  if (field === '*') { for (var i = min; i <= max; i++) vals[i] = true; return { ok: true, values: vals }; }
  var partes = field.split(',');
  for (var p = 0; p < partes.length; p++) {
    var parte = partes[p], step = 1;
    if (parte.indexOf('/') !== -1) { var sp = parte.split('/'); parte = sp[0]; if (!/^\d+$/.test(sp[1])) return { ok: false, error: 'passo inválido em "' + partes[p] + '"' }; step = parseInt(sp[1], 10); if (!step || step < 1) return { ok: false, error: 'passo inválido em "' + partes[p] + '"' }; }
    var lo, hi;
    if (parte === '*') { lo = min; hi = max; }
    else if (parte.indexOf('-') !== -1) { var r = parte.split('-'); lo = toNum(r[0], nomes); hi = toNum(r[1], nomes); }
    else { lo = hi = toNum(parte, nomes); }
    if (lo === null || hi === null || lo < min || hi > max || lo > hi) return { ok: false, error: 'valor fora do intervalo (' + min + '–' + max + ') em "' + partes[p] + '"' };
    for (var v = lo; v <= hi; v += step) vals[v] = true;
  }
  return { ok: true, values: vals };
}
function toNum(s, nomes) {
  if (nomes && nomes[s.toLowerCase()] !== undefined) return nomes[s.toLowerCase()];
  if (!/^\d+$/.test(s)) return null;
  return parseInt(s, 10);
}
var ATALHOS = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
function parseCron(expr) {
  var raw = (expr || '').trim().toLowerCase();
  if (ATALHOS[raw]) raw = ATALHOS[raw];
  var campos = raw.split(/\s+/);
  if (campos.length === 6) campos = campos.slice(1); // com segundos: ignora o campo de segundos
  if (campos.length !== 5) return { ok: false, error: 'A expressão precisa de 5 campos: minuto hora dia-do-mês mês dia-da-semana.' };
  var defs = [
    { nome: 'minuto', min: 0, max: 59 }, { nome: 'hora', min: 0, max: 23 },
    { nome: 'dia do mês', min: 1, max: 31 }, { nome: 'mês', min: 1, max: 12, nomes: MESES_ABREV },
    { nome: 'dia da semana', min: 0, max: 7, nomes: DIAS_ABREV }
  ];
  var parsed = [];
  for (var i = 0; i < 5; i++) {
    var r = parseField(campos[i], defs[i].min, defs[i].max, defs[i].nomes);
    if (!r.ok) return { ok: false, error: 'Campo ' + defs[i].nome + ': ' + r.error };
    if (i === 4 && r.values[7]) { r.values[0] = true; delete r.values[7]; } // 7 = domingo
    parsed.push(r.values);
  }
  return { ok: true, fields: parsed, raw: raw };
}
function listaValores(vals, min, max) {
  var n = Object.keys(vals).length;
  if (n === max - min + 1) return 'todos';
  return Object.keys(vals).map(Number).sort(function (a, b) { return a - b; }).join(', ');
}
function descrever(expr) {
  var p = parseCron(expr);
  if (!p.ok) return { ok: false, error: p.error };
  var f = p.fields;
  var partes = [];
  var mins = Object.keys(f[0]).map(Number).sort(function (a, b) { return a - b; });
  var horas = Object.keys(f[1]).map(Number).sort(function (a, b) { return a - b; });
  if (mins.length === 1 && horas.length === 1) partes.push('às ' + String(horas[0]).padStart(2, '0') + ':' + String(mins[0]).padStart(2, '0'));
  else if (horas.length === 1) partes.push('na hora ' + horas[0] + ', aos minutos ' + listaValores(f[0], 0, 59));
  else partes.push('às ' + listaValores(f[1], 0, 23) + 'h, aos minutos ' + listaValores(f[0], 0, 59));
  var diasSemana = Object.keys(f[4]).map(Number).sort(function (a, b) { return a - b; });
  var meses = Object.keys(f[3]).map(Number).sort(function (a, b) { return a - b; });
  var diasMes = Object.keys(f[2]).map(Number).sort(function (a, b) { return a - b; });
  if (diasSemana.length < 7 && diasMes.length === 31) partes.push('somente ' + (diasSemana.length === 1 ? 'aos ' + DIAS[diasSemana[0]] + 's' : 'nos dias ' + diasSemana.map(function (d) { return DIAS[d]; }).join(', ')));
  else if (diasMes.length < 31 && diasSemana.length === 7) partes.push('somente no dia ' + diasMes.join(', ') + ' do mês');
  else if (diasMes.length < 31) partes.push('no dia ' + diasMes.join(', ') + ' do mês ou ' + (diasSemana.length === 1 ? 'à ' + DIAS[diasSemana[0]] : 'às ' + diasSemana.map(function (d) { return DIAS[d]; }).join(', ')));
  if (meses.length < 12) partes.push('somente em ' + meses.map(function (m) { return MESES[m - 1]; }).join(', '));
  if (diasSemana.length === 7 && diasMes.length === 31 && meses.length === 12) partes.push('todos os dias');
  var texto = 'Roda ' + partes.join(', ') + '.';
  return { ok: true, descricao: texto, fields: f };
}
function proximasExecucoes(expr, count, aPartirDe) {
  var p = parseCron(expr);
  if (!p.ok) return { ok: false, error: p.error };
  var f = p.fields, out = [];
  var d = aPartirDe ? new Date(aPartirDe) : new Date();
  d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
  var limite = 366 * 24 * 60; // até ~1 ano
  for (var i = 0; i < limite && out.length < (count || 5); i++) {
    var domOk = !!f[2][d.getDate()], dowOk = !!f[4][d.getDay()], mesOk = !!f[3][d.getMonth() + 1];
    var diaOk = (Object.keys(f[2]).length === 31 || Object.keys(f[4]).length === 7) ? (domOk && dowOk) : (domOk || dowOk);
    if (f[0][d.getMinutes()] && f[1][d.getHours()] && diaOk && mesOk) out.push(new Date(d));
    d.setMinutes(d.getMinutes() + 1);
  }
  return { ok: true, proximas: out };
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var entrada = $('entrada'), saida = $('saida');
    function fmt(d) {
      return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    function run() {
      var raw = entrada.value;
      if (!raw.trim()) { saida.hidden = true; return; }
      var d = descrever(raw);
      if (!d.ok) { saida.hidden = false; saida.className = 'out erro'; saida.textContent = 'Expressão inválida: ' + d.error; return; }
      var prox = proximasExecucoes(raw, 5);
      saida.hidden = false; saida.className = 'out ok';
      saida.innerHTML = '<h4>Quando roda</h4>' + d.descricao.replace(/</g, '&lt;') +
        '<h4 style="margin-top:14px">Próximas 5 execuções</h4>' + (prox.proximas.length ? prox.proximas.map(function (x) { return '• ' + fmt(x); }).join('\n') : 'nenhuma nos próximos 12 meses');
    }
    entrada.addEventListener('input', run);
    $('btn-exemplo').addEventListener('click', function () { entrada.value = '0 9 * * *'; run(); });
    document.querySelectorAll('[data-cron]').forEach(function (b) {
      b.addEventListener('click', function () { entrada.value = b.dataset.cron; run(); });
    });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; });
  });
}
if (typeof module !== 'undefined') { module.exports = { parseCron: parseCron, descrever: descrever, proximasExecucoes: proximasExecucoes }; }
