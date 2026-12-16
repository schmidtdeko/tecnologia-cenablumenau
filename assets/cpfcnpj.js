/* Validador e gerador de CPF e CNPJ — funções puras + DOM */
function soDigitos(valor) {
  var s = String(valor == null ? '' : valor).trim();
  if (!s) return { ok: false, erro: 'Digite um CPF ou CNPJ.' };
  if (!/^[0-9.\-\/\s]+$/.test(s)) return { ok: false, erro: 'Use só números, com ou sem máscara (pontos, traço e barra).' };
  return { ok: true, digitos: s.replace(/\D/g, '') };
}
function repetido(d) { return /^(\d)\1+$/.test(d); }
function dvCpf(base) {
  var soma = 0;
  for (var i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
  var r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}
function dvCnpj(base) {
  var pesos = base.length === 12
    ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  var soma = 0;
  for (var i = 0; i < base.length; i++) soma += Number(base[i]) * pesos[i];
  var r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}
function formatarCpf(d) { return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9, 11); }
function formatarCnpj(d) { return d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5, 8) + '/' + d.slice(8, 12) + '-' + d.slice(12, 14); }
function validarDocumento(valor) {
  var limpo = soDigitos(valor);
  if (!limpo.ok) return { ok: false, erro: limpo.erro };
  var d = limpo.digitos;
  if (d.length !== 11 && d.length !== 14) {
    return { ok: false, erro: 'CPF tem 11 dígitos e CNPJ tem 14. Você digitou ' + d.length + '.' };
  }
  var tipo = d.length === 11 ? 'CPF' : 'CNPJ';
  if (repetido(d)) return { ok: false, erro: 'Sequência repetida não é ' + tipo + ' válido.' };
  if (tipo === 'CPF') {
    if (Number(d[9]) !== dvCpf(d.slice(0, 9)) || Number(d[10]) !== dvCpf(d.slice(0, 10))) {
      return { ok: false, erro: 'Dígito verificador inválido para CPF.' };
    }
    return { ok: true, tipo: tipo, digitos: d, formatado: formatarCpf(d) };
  }
  if (Number(d[12]) !== dvCnpj(d.slice(0, 12)) || Number(d[13]) !== dvCnpj(d.slice(0, 13))) {
    return { ok: false, erro: 'Dígito verificador inválido para CNPJ.' };
  }
  return { ok: true, tipo: tipo, digitos: d, formatado: formatarCnpj(d) };
}
function aleatorio(n) {
  if (typeof crypto === 'undefined' || !crypto || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Aleatoriedade criptográfica indisponível neste navegador.');
  }
  var buf = new Uint8Array(1);
  var max = 256 - (256 % n);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < max) return buf[0] % n;
  }
}
function gerarCpf() {
  for (;;) {
    var base = '';
    for (var i = 0; i < 9; i++) base += aleatorio(10);
    if (repetido(base)) continue;
    var d1 = dvCpf(base);
    var d2 = dvCpf(base + d1);
    return formatarCpf(base + d1 + d2);
  }
}
function gerarCnpj() {
  for (;;) {
    var base = '';
    for (var i = 0; i < 12; i++) base += aleatorio(10);
    if (repetido(base)) continue;
    var d1 = dvCnpj(base);
    var d2 = dvCnpj(base + d1);
    return formatarCnpj(base + d1 + d2);
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var entrada = $('entrada'), saida = $('saida'), gerarOut = $('saida-gerar');
    function copiar(texto, btn) {
      function done() { if (btn) { var t = btn.textContent; btn.textContent = 'Copiado!'; setTimeout(function () { btn.textContent = t; }, 1200); } }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(done, function () { fallback(texto); done(); });
      else { fallback(texto); done(); }
    }
    function fallback(texto) {
      var ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
    function validar() {
      var r = validarDocumento(entrada.value);
      saida.hidden = false;
      saida.className = 'out ' + (r.ok ? 'ok' : 'erro');
      saida.textContent = '';
      var p = document.createElement('p');
      p.textContent = r.ok ? r.tipo + ' válido: ' + r.formatado : r.erro;
      saida.appendChild(p);
    }
    function gerar() {
      var cpf = gerarCpf(), cnpj = gerarCnpj();
      gerarOut.hidden = false;
      gerarOut.className = 'out ok';
      gerarOut.textContent = '';
      [['CPF', cpf], ['CNPJ', cnpj]].forEach(function (par) {
        var p = document.createElement('p');
        p.appendChild(document.createTextNode(par[0] + ': '));
        var code = document.createElement('code');
        code.textContent = par[1];
        p.appendChild(code);
        p.appendChild(document.createTextNode(' '));
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn ghost btn-mini';
        btn.textContent = 'copiar';
        btn.addEventListener('click', function () { copiar(par[1], btn); });
        p.appendChild(btn);
        gerarOut.appendChild(p);
      });
    }
    $('btn-validar').addEventListener('click', validar);
    entrada.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') validar(); });
    $('btn-gerar').addEventListener('click', gerar);
    $('btn-limpar').addEventListener('click', function () {
      entrada.value = ''; saida.hidden = true; saida.textContent = ''; gerarOut.hidden = true; gerarOut.textContent = '';
    });
  });
}
if (typeof module !== 'undefined') {
  module.exports = {
    soDigitos: soDigitos,
    validarDocumento: validarDocumento,
    formatarCpf: formatarCpf,
    formatarCnpj: formatarCnpj,
    gerarCpf: gerarCpf,
    gerarCnpj: gerarCnpj
  };
}
