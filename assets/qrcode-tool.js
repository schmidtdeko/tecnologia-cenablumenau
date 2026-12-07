/* Gerador de QR Code — usa qrcode-generator (MIT) vendido localmente em assets/qrcode.min.js */
function gerarQr(texto, tamanho) {
  if (!texto) return { ok: false, error: 'Digite um texto ou link.' };
  if (typeof qrcode === 'undefined') return { ok: false, error: 'Biblioteca de QR Code não carregou (assets/qrcode.min.js).' };
  try {
    var qr = qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    return { ok: true, qr: qr, modules: qr.getModuleCount() };
  } catch (e) {
    return { ok: false, error: 'Texto grande demais para um QR Code. Encurte o link. (' + (e && e.message || e) + ')' };
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var entrada = $('entrada'), canvas = $('qr'), saida = $('saida'), tamanho = $('tamanho');
    function desenhar() {
      var texto = entrada.value.trim();
      if (!texto) { saida.hidden = true; canvas.style.display = 'none'; return; }
      var r = gerarQr(texto);
      if (!r.ok) { saida.hidden = false; saida.className = 'out erro'; saida.textContent = r.error; canvas.style.display = 'none'; return; }
      var modulos = r.modules, margem = 4, escala = Math.max(4, Math.floor(parseInt(tamanho.value, 10) / (modulos + margem * 2)));
      var px = (modulos + margem * 2) * escala;
      canvas.width = px; canvas.height = px; canvas.style.display = 'block';
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#000000';
      for (var y = 0; y < modulos; y++) for (var x = 0; x < modulos; x++) {
        if (r.qr.isDark(y, x)) ctx.fillRect((x + margem) * escala, (y + margem) * escala, escala, escala);
      }
      saida.hidden = false; saida.className = 'out ok';
      saida.textContent = 'QR Code gerado: ' + modulos + '×' + modulos + ' módulos, nível M (recupera ~15% de dano).';
    }
    entrada.addEventListener('input', desenhar); tamanho.addEventListener('change', desenhar);
    $('btn-gerar').addEventListener('click', desenhar);
    $('btn-exemplo').addEventListener('click', function () { entrada.value = 'https://cenablumenau.com.br'; desenhar(); });
    $('btn-baixar').addEventListener('click', function () {
      if (canvas.style.display === 'none') return;
      var a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = 'qrcode.png'; a.click();
    });
    $('btn-limpar').addEventListener('click', function () { entrada.value = ''; saida.hidden = true; canvas.style.display = 'none'; });
  });
}
if (typeof module !== 'undefined') { module.exports = { gerarQr: gerarQr }; }
