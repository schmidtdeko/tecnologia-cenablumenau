/* Gerador de Pix copia-e-cola (BR Code / EMV) — funções puras + DOM */
var PIX_GUI = 'br.gov.bcb.pix';

/* CRC-16/CCITT-FALSE: polinômio 0x1021, inicial 0xFFFF, sem reflexão nem XOR final. */
function crc16(texto) {
  var s = String(texto == null ? '' : texto);
  var crc = 0xFFFF;
  for (var i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (var b = 0; b < 8; b++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      else crc = (crc << 1) & 0xFFFF;
    }
  }
  var hex = crc.toString(16).toUpperCase();
  while (hex.length < 4) hex = '0' + hex;
  return hex;
}

/* Só ASCII imprimível: tira acentos e símbolos, junta espaços. */
function semAcento(valor) {
  var s = valor === undefined || valor === null ? '' : String(valor);
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
  return s;
}

function campoPix(id, valor) {
  var v = String(valor);
  return id + (v.length < 10 ? '0' + v.length : String(v.length)) + v;
}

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

function normalizarChave(chave) {
  var s = chave === undefined || chave === null ? '' : String(chave).trim();
  if (!s) return { ok: false, error: 'Informe a chave Pix.' };
  if (s.length > 77) return { ok: false, error: 'Chave Pix longa demais (máximo 77 caracteres).' };
  var tel = s.replace(/[\s()\-]/g, '');
  if (/^\+55\d{10,11}$/.test(tel)) return { ok: true, chave: tel, tipo: 'telefone' };
  if (/\s/.test(s)) return { ok: false, error: 'A chave Pix não pode ter espaços.' };
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(s)) {
    return { ok: true, chave: s.toLowerCase(), tipo: 'EVP' };
  }
  if (/^[0-9.\-\/]+$/.test(s)) {
    var d = s.replace(/\D/g, '');
    if (d.length === 11) {
      if (/^(\d)\1+$/.test(d) || Number(d[9]) !== dvCpf(d.slice(0, 9)) || Number(d[10]) !== dvCpf(d.slice(0, 10))) {
        return { ok: false, error: 'CPF inválido (dígito verificador não confere).' };
      }
      return { ok: true, chave: d, tipo: 'CPF' };
    }
    if (d.length === 14) {
      if (/^(\d)\1+$/.test(d) || Number(d[12]) !== dvCnpj(d.slice(0, 12)) || Number(d[13]) !== dvCnpj(d.slice(0, 13))) {
        return { ok: false, error: 'CNPJ inválido (dígito verificador não confere).' };
      }
      return { ok: true, chave: d, tipo: 'CNPJ' };
    }
    return { ok: false, error: 'CPF tem 11 dígitos e CNPJ tem 14. Você digitou ' + d.length + '.' };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { ok: true, chave: s.toLowerCase(), tipo: 'e-mail' };
  return { ok: false, error: 'Chave Pix inválida. Use CPF, CNPJ, e-mail, telefone com +55 (ex.: +5547999999999) ou chave aleatória (EVP).' };
}

function normalizarValor(valor) {
  var s = valor === undefined || valor === null ? '' : String(valor).trim();
  if (!s) return { ok: true, valor: '' };
  s = s.replace(/R\$\s*/gi, '').replace(/\s+/g, '');
  var erroFormato = 'Valor inválido. Use só números, com até duas casas decimais, ex.: 12,50.';
  if (!s) return { ok: false, error: erroFormato };
  var temVirgula = s.indexOf(',') !== -1, temPonto = s.indexOf('.') !== -1;
  var num;
  if (temVirgula && temPonto) {
    if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s)) return { ok: false, error: erroFormato };
    num = s.replace(/\./g, '').replace(',', '.');
  } else if (temVirgula) {
    if (!/^\d+,\d{1,2}$/.test(s)) return { ok: false, error: erroFormato };
    num = s.replace(',', '.');
  } else {
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, error: erroFormato };
    num = s;
  }
  if (num.split('.')[0].length > 10) {
    return { ok: false, error: 'Valor grande demais para o padrão Pix (máximo 13 caracteres, ex.: 9999999999,99).' };
  }
  var n = Number(num);
  if (!isFinite(n) || n <= 0) return { ok: false, error: 'Valor inválido: precisa ser maior que zero.' };
  return { ok: true, valor: n.toFixed(2) };
}

function montarPayload(entrada) {
  var e = entrada || {};
  var avisos = [];
  var k = normalizarChave(e.chave);
  if (!k.ok) return { ok: false, error: k.error };

  var nomeBruto = e.nome === undefined || e.nome === null ? '' : String(e.nome);
  var cidadeBruta = e.cidade === undefined || e.cidade === null ? '' : String(e.cidade);
  var descricaoBruta = e.descricao === undefined || e.descricao === null ? '' : String(e.descricao);
  var nome = semAcento(nomeBruto);
  var cidade = semAcento(cidadeBruta);
  var descricao = semAcento(descricaoBruta);
  if (!nome) return { ok: false, error: 'Informe o nome do recebedor.' };
  if (!cidade) return { ok: false, error: 'Informe a cidade do recebedor.' };

  var mexeuAcento = nome !== nomeBruto.trim() || cidade !== cidadeBruta.trim() || descricao !== descricaoBruta.trim();
  if (mexeuAcento) avisos.push('Acentos e símbolos foram removidos do payload (o padrão aceita só ASCII).');
  if (nome.length > 25) {
    nome = nome.slice(0, 25).trim();
    avisos.push('Nome truncado em 25 caracteres (limite do padrão Pix).');
  }
  if (cidade.length > 15) {
    cidade = cidade.slice(0, 15).trim();
    avisos.push('Cidade truncada em 15 caracteres (limite do padrão Pix).');
  }
  if (descricao.length > 40) {
    descricao = descricao.slice(0, 40).trim();
    avisos.push('Descrição truncada em 40 caracteres.');
  }

  var v = normalizarValor(e.valor);
  if (!v.ok) return { ok: false, error: v.error };

  var base = campoPix('00', PIX_GUI) + campoPix('01', k.chave);
  var antes = descricao.length;
  while (descricao && base.length + 4 + descricao.length > 99) {
    descricao = descricao.slice(0, -1).trim();
  }
  if (descricao.length < antes) {
    avisos.push('Descrição reduzida para caber no campo do Pix (limite de 99 caracteres).');
  }
  var conta = base + (descricao ? campoPix('02', descricao) : '');

  var corpo = campoPix('00', '01') +
    campoPix('26', conta) +
    campoPix('52', '0000') +
    campoPix('53', '986') +
    (v.valor ? campoPix('54', v.valor) : '') +
    campoPix('58', 'BR') +
    campoPix('59', nome) +
    campoPix('60', cidade) +
    campoPix('62', campoPix('05', '***')) +
    '6304';
  return {
    ok: true,
    payload: corpo + crc16(corpo),
    campos: { chave: k.chave, tipoChave: k.tipo, nome: nome, cidade: cidade, valor: v.valor, descricao: descricao },
    avisos: avisos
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
    var chave = $('chave'), nome = $('nome'), cidade = $('cidade'), valor = $('valor'), descricao = $('descricao');
    var erro = $('erro'), avisos = $('avisos'), saida = $('saida'), canvas = $('qr');

    function esconderSaida() {
      saida.hidden = true; saida.textContent = '';
      if (canvas) canvas.style.display = 'none';
    }

    function desenharQr(texto) {
      if (!canvas) return;
      if (typeof qrcode === 'undefined') { canvas.style.display = 'none'; return; }
      try {
        var qr = qrcode(0, 'M');
        qr.addData(texto);
        qr.make();
        var modulos = qr.getModuleCount(), margem = 4, escala = Math.max(4, Math.floor(360 / (modulos + margem * 2)));
        var px = (modulos + margem * 2) * escala;
        canvas.width = px; canvas.height = px; canvas.style.display = 'block';
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, px, px);
        ctx.fillStyle = '#000000';
        for (var y = 0; y < modulos; y++) for (var x = 0; x < modulos; x++) {
          if (qr.isDark(y, x)) ctx.fillRect((x + margem) * escala, (y + margem) * escala, escala, escala);
        }
      } catch (e) {
        canvas.style.display = 'none';
      }
    }

    function gerar() {
      erro.hidden = true; erro.textContent = '';
      var r = montarPayload({
        chave: chave.value, nome: nome.value, cidade: cidade.value,
        valor: valor.value, descricao: descricao.value
      });
      if (!r.ok) {
        esconderSaida();
        erro.hidden = false;
        erro.textContent = r.error;
        return;
      }
      saida.hidden = false;
      saida.textContent = r.payload;
      if (r.avisos.length) {
        avisos.hidden = false;
        avisos.textContent = r.avisos.join('\n');
      } else {
        avisos.hidden = true; avisos.textContent = '';
      }
      desenharQr(r.payload);
    }

    $('btn-gerar').addEventListener('click', gerar);
    $('btn-exemplo').addEventListener('click', function () {
      chave.value = 'pagamentos@exemplo.com';
      nome.value = 'Loja Exemplo';
      cidade.value = 'Blumenau';
      valor.value = '12,50';
      descricao.value = 'Pedido 123';
      gerar();
    });
    $('btn-limpar').addEventListener('click', function () {
      chave.value = ''; nome.value = ''; cidade.value = ''; valor.value = ''; descricao.value = '';
      erro.hidden = true; erro.textContent = '';
      avisos.hidden = true; avisos.textContent = '';
      esconderSaida();
    });
    $('btn-copiar').addEventListener('click', function () {
      if (saida.textContent) copyText(saida.textContent, $('btn-copiar'));
    });
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    crc16: crc16,
    semAcento: semAcento,
    campoPix: campoPix,
    normalizarChave: normalizarChave,
    normalizarValor: normalizarValor,
    montarPayload: montarPayload
  };
}
