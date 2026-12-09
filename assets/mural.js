/* Mural privado — recado cifrado no link (AES-GCM 256 + PBKDF2, zero servidor).
   O texto, o desenho e o destinatário existem só dentro da cifra.
   A cifra viaja no fragmento (#) do link, e o navegador NÃO envia o fragmento
   ao servidor. Não guardamos nome, e-mail, conta nem data fora da cifra. */
(function (raiz) {
  'use strict';
  var VERSAO = 'v1';
  var ITERACOES = 250000;
  var cryptoApi = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;

  function utf8(s) { return new TextEncoder().encode(s); }
  function deUtf8(b) { return new TextDecoder().decode(b); }

  function b64u(bytes) {
    var arr = new Uint8Array(bytes), s = '', i;
    for (i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deB64u(txt) {
    var s = String(txt).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), arr = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  /* números inteiros em bytes, para o desenho ocupar pouco espaço no link */
  function varint(saida, n) {
    n = n >>> 0;
    do {
      var b = n & 127;
      n >>>= 7;
      if (n) b |= 128;
      saida.push(b);
    } while (n);
  }
  function lerVarint(bytes, pos) {
    var n = 0, mult = 1, b;
    do {
      if (pos >= bytes.length) return { v: 0, pos: pos };
      b = bytes[pos++];
      n += (b & 127) * mult;
      mult *= 128;
    } while (b & 128);
    return { v: n, pos: pos };
  }
  function zigzag(n) { return n < 0 ? (-n * 2 - 1) : n * 2; }
  function deZigzag(n) { return (n % 2) ? -(n + 1) / 2 : n / 2; }
  function corRgb(cor) {
    var h = String(cor || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 230, 118];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  /* desenho em traços: {w, h, t: [{c, w, p: [x, y, x, y…]}]} → "v2.<base64url>" */
  function empacotarDesenho(desenho) {
    var bytes = [2, desenho.w >> 8, desenho.w & 255, desenho.h >> 8, desenho.h & 255];
    desenho.t.forEach(function (s) {
      var rgb = corRgb(s.c);
      bytes.push(rgb[0], rgb[1], rgb[2], Math.max(1, Math.min(255, Math.round(s.w) || 1)));
      var n = s.p.length / 2;
      varint(bytes, n);
      var px = Math.round(s.p[0]), py = Math.round(s.p[1]);
      varint(bytes, px); varint(bytes, py);
      for (var i = 1; i < n; i++) {
        var x = Math.round(s.p[i * 2]), y = Math.round(s.p[i * 2 + 1]);
        varint(bytes, zigzag(x - px)); varint(bytes, zigzag(y - py));
        px = x; py = y;
      }
    });
    return 'v2.' + b64u(new Uint8Array(bytes));
  }

  function lerDesenho(dados) {
    if (!dados) return null;
    var s = String(dados);
    if (/^data:image\//.test(s)) return { tipo: 'img', src: s };
    if (s.indexOf('v2.') !== 0) return null;
    var b = deB64u(s.slice(3));
    if (b.length < 6 || b[0] !== 2) return null;
    var w = (b[1] << 8) | b[2], h = (b[3] << 8) | b[4], pos = 5, tracos = [];
    while (pos + 4 <= b.length) {
      var r = b[pos++], g = b[pos++], az = b[pos++], lw = b[pos++];
      var n = lerVarint(b, pos); pos = n.pos;
      if (!n.v) break;
      var cx = lerVarint(b, pos); pos = cx.pos;
      var cy = lerVarint(b, pos); pos = cy.pos;
      var pts = [cx.v, cy.v];
      for (var i = 1; i < n.v; i++) {
        var dx = lerVarint(b, pos); pos = dx.pos;
        var dy = lerVarint(b, pos); pos = dy.pos;
        cx.v += deZigzag(dx.v); cy.v += deZigzag(dy.v);
        pts.push(cx.v, cy.v);
      }
      tracos.push({ c: 'rgb(' + r + ',' + g + ',' + az + ')', w: lw, p: pts });
    }
    return { tipo: 'v2', w: w, h: h, t: tracos };
  }

  function desenharDesenho(canvas, desenho) {
    if (!canvas || !desenho || desenho.tipo !== 'v2') return;
    canvas.width = desenho.w; canvas.height = desenho.h;
    var c = canvas.getContext('2d');
    if (!c) return;
    c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
    desenho.t.forEach(function (s) {
      c.strokeStyle = s.c; c.fillStyle = s.c;
      c.lineWidth = s.w; c.lineCap = 'round'; c.lineJoin = 'round';
      var p = s.p, n = p.length / 2;
      if (n === 1) {
        c.beginPath(); c.arc(p[0], p[1], s.w / 2, 0, Math.PI * 2); c.fill();
        return;
      }
      c.beginPath(); c.moveTo(p[0], p[1]);
      for (var i = 1; i < n; i++) c.lineTo(p[i * 2], p[i * 2 + 1]);
      c.stroke();
    });
  }

  async function comprimir(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      var fluxo = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      return new Uint8Array(await new Response(fluxo).arrayBuffer());
    } catch (e) { return null; }
  }
  async function descomprimir(bytes) {
    var fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }

  async function derivarChave(senha, salt, iteracoes) {
    var base = await cryptoApi.subtle.importKey('raw', utf8(senha), 'PBKDF2', false, ['deriveKey']);
    return cryptoApi.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: iteracoes || ITERACOES, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }

  /* note = { text, drawing, to, ts } */
  async function cifrarRecado(note, senha) {
    if (!cryptoApi || !cryptoApi.subtle) throw new Error('Este navegador não tem WebCrypto.');
    if (!senha) throw new Error('Senha vazia.');
    var corpo = utf8(JSON.stringify({
      v: 1,
      t: String(note.text || ''),
      d: note.drawing ? String(note.drawing) : null,
      p: String(note.to || ''),
      ts: note.ts || Date.now()
    }));
    var zip = await comprimir(corpo);
    var flag = zip ? 1 : 0;
    var dados = zip || corpo;
    var salt = cryptoApi.getRandomValues(new Uint8Array(16));
    var iv = cryptoApi.getRandomValues(new Uint8Array(12));
    var chave = await derivarChave(senha, salt);
    var ct = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv: iv }, chave, dados);
    var out = new Uint8Array(1 + 16 + 12 + ct.byteLength);
    out[0] = flag;
    out.set(salt, 1);
    out.set(iv, 17);
    out.set(new Uint8Array(ct), 29);
    return VERSAO + '.' + b64u(out);
  }

  async function abrirRecado(token, senha) {
    if (!cryptoApi || !cryptoApi.subtle) throw new Error('Este navegador não tem WebCrypto.');
    var partes = String(token || '').trim().split('.');
    if (partes.length !== 2 || partes[0] !== VERSAO) throw new Error('Link inválido ou incompleto.');
    var bruto = deB64u(partes[1]);
    if (bruto.length < 30) throw new Error('Link inválido ou incompleto.');
    var flag = bruto[0];
    var salt = bruto.slice(1, 17);
    var iv = bruto.slice(17, 29);
    var ct = bruto.slice(29);
    var chave = await derivarChave(senha, salt);
    var plano;
    try {
      plano = await cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv: iv }, chave, ct);
    } catch (e) {
      throw new Error('Não abriu. Senha errada ou link alterado.');
    }
    var bytes = new Uint8Array(plano);
    if (flag === 1) bytes = await descomprimir(bytes);
    var dados = JSON.parse(deUtf8(bytes));
    return { text: dados.t || '', drawing: dados.d || null, to: dados.p || '', ts: dados.ts || null };
  }

  function linkDoRecado(token, base) {
    var origem = base || (typeof location !== 'undefined' ? location.origin + location.pathname : '');
    return origem + '#r=' + token;
  }

  function tokenDoLink(link) {
    var s = String(link || '').trim();
    var i = s.indexOf('#r=');
    if (i > -1) s = s.slice(i + 3);
    return s.replace(/^#/, '');
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cifrarRecado: cifrarRecado, abrirRecado: abrirRecado, linkDoRecado: linkDoRecado, tokenDoLink: tokenDoLink, b64u: b64u, deB64u: deB64u, empacotarDesenho: empacotarDesenho, lerDesenho: lerDesenho, desenharDesenho: desenharDesenho };
  }
  if (typeof window !== 'undefined') {
    window.Mural = { cifrarRecado: cifrarRecado, abrirRecado: abrirRecado, linkDoRecado: linkDoRecado, tokenDoLink: tokenDoLink, lerDesenho: lerDesenho, desenharDesenho: desenharDesenho };
    if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', iniciar);
  }

  /* ---------- interface ---------- */
  function iniciar() {
    var $ = function (id) { return document.getElementById(id); };
    /* o mural.js também vai embutido no arquivo baixado; lá não existe esta interface */
    if (!$('btn-criar')) return;
    var canvas = $('desenho'), ctx = canvas ? canvas.getContext('2d') : null;
    var corAtual = '#00e676', espessura = 3, desenhando = false, temTinta = false, ultimo = null;
    var tracos = [], atual = null, totalPontos = 0;
    var tokenAtual = '', linkAtual = '', fonteMural = '', tokenArquivo = '';

    function mostrarErro(msg) {
      var el = $('erro-criar');
      if (!el) return;
      el.textContent = msg;
      el.hidden = !msg;
    }
    function toast(msg) {
      var t = $('toast');
      if (!t) return;
      t.textContent = msg; t.classList.add('show');
      clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, 1600);
    }
    function copiar(texto, botao) {
      function ok() { if (botao) { var t = botao.textContent; botao.textContent = 'Copiado!'; setTimeout(function () { botao.textContent = t; }, 1200); } }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(ok, function () { copiaVelha(texto); ok(); });
      } else { copiaVelha(texto); ok(); }
    }
    function copiaVelha(texto) {
      var ta = document.createElement('textarea');
      ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }

    /* desenho */
    function limparTela() {
      if (!ctx) return;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      temTinta = false; tracos = []; atual = null; totalPontos = 0;
      var aviso = $('aviso-desenho');
      if (aviso) aviso.hidden = false;
    }
    function pontoPos(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left) * canvas.width / (r.width || canvas.width),
        y: (ev.clientY - r.top) * canvas.height / (r.height || canvas.height)
      };
    }
    /* a área de desenho tem 900 px de largura interna mas aparece com ~360 px
       no celular. O traço é medido em px de tela e convertido, senão fica fino. */
    function tracoPx() {
      var r = canvas.getBoundingClientRect();
      var escala = r.width ? canvas.width / r.width : 1;
      return Math.max(1, espessura * escala);
    }
    function pincel() {
      ctx.strokeStyle = corAtual; ctx.fillStyle = corAtual;
      ctx.lineWidth = tracoPx(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    }
    function marcaTinta() {
      temTinta = true;
      var aviso = $('aviso-desenho');
      if (aviso) aviso.hidden = true;
    }
    function ponto(p) {
      pincel(); ctx.beginPath(); ctx.arc(p.x, p.y, tracoPx() / 2, 0, Math.PI * 2); ctx.fill(); marcaTinta();
    }
    function traco(a, b) {
      pincel(); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); marcaTinta();
    }
    if (canvas && ctx) {
      limparTela();
      canvas.addEventListener('pointerdown', function (ev) {
        if (ev.isPrimary === false) return; /* ignora o segundo dedo e a palma */
        ev.preventDefault();
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
        desenhando = true; ultimo = pontoPos(ev);
        /* guarda o traço para o link: pontos em vez da imagem, senão o link fica enorme */
        atual = { c: corAtual, w: Math.round(tracoPx()), p: [ultimo.x, ultimo.y] };
        if (tracos.length < 4000) { tracos.push(atual); totalPontos += 1; } else { atual = null; }
        ponto(ultimo);
      });
      canvas.addEventListener('pointermove', function (ev) {
        if (!desenhando || ev.isPrimary === false) return;
        var p = pontoPos(ev);
        if (atual && totalPontos < 20000) {
          var dx = p.x - ultimo.x, dy = p.y - ultimo.y;
          if (dx * dx + dy * dy >= 9) { atual.p.push(p.x, p.y); totalPontos += 1; }
        }
        traco(ultimo, p); ultimo = p;
      });
      /* não usamos pointerleave: com o dedo preso na tela ele dispara ao
         encostar na borda e corta o traço. O fim é soltar ou perder o dedo. */
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (evt) {
        canvas.addEventListener(evt, function () { desenhando = false; });
      });
      $('btn-limpar-desenho').addEventListener('click', limparTela);
      document.querySelectorAll('[data-cor]').forEach(function (b) {
        b.addEventListener('click', function () {
          document.querySelectorAll('[data-cor]').forEach(function (x) { x.classList.remove('ativo'); });
          b.classList.add('ativo'); corAtual = b.dataset.cor;
        });
      });
      $('espessura').addEventListener('input', function () { espessura = parseInt(this.value, 10) || 3; });
    }

    /* criar recado */
    $('btn-criar').addEventListener('click', async function () {
      var botao = this;
      mostrarErro('');
      var texto = $('texto').value;
      var senha = $('senha').value;
      var senha2 = $('senha2').value;
      if (!texto.trim() && !temTinta) return mostrarErro('Escreva um recado ou faça um desenho.');
      if (senha.length < 12) return mostrarErro('A senha precisa de 12 caracteres ou mais. Ela é a única chave do recado.');
      if (senha !== senha2) return mostrarErro('As duas senhas não são iguais.');
      botao.disabled = true; var rotulo = botao.textContent; botao.textContent = 'Cifrando…';
      try {
        var desenho = exportarDesenho();
        var token = await cifrarRecado({ text: texto, drawing: desenho, to: $('para').value }, senha);
        tokenArquivo = '';
        var cortou = false;
        /* link curto é o ponto: se o desenho empurrar o link demais, ele sai do
           link e vive só no arquivo baixado */
        if (desenho && token.length > 1500) {
          tokenArquivo = token;
          token = await cifrarRecado({ text: texto, drawing: null, to: $('para').value }, senha);
          cortou = true;
        }
        linkAtual = linkDoRecado(token);
        $('link-saida').value = linkAtual;
        $('saida').hidden = false;
        var tamanho = linkAtual.length;
        $('tamanho-link').textContent = 'link com ' + tamanho.toLocaleString('pt-BR') + ' caracteres · cabe no WhatsApp';
        $('aviso-tamanho').hidden = !cortou;
        $('aviso-tamanho').textContent = cortou
          ? 'O desenho não coube num link curto. Ele vai no arquivo: clique em “Baixar recado” e mande o arquivo.'
          : '';
        $('qr-box').hidden = true;
        $('baixar-aviso').hidden = true;
        $('senha').value = ''; $('senha2').value = '';
        $('saida').scrollIntoView({ block: 'nearest' });
      } catch (e) {
        mostrarErro(String(e && e.message || e));
      } finally {
        botao.disabled = false; botao.textContent = rotulo;
      }
    });

    /* o desenho vai como lista de traços, não como imagem: um PNG de 900 px
       passa de 20.000 caracteres e não cabe num link. Isto cabe em centenas. */
    function exportarDesenho() {
      if (!temTinta || !canvas || !tracos.length) return null;
      return empacotarDesenho({ w: canvas.width, h: canvas.height, t: tracos });
    }

    $('btn-copiar-link').addEventListener('click', function () { if (linkAtual) copiar(linkAtual, this); });
    $('btn-abrir-link').addEventListener('click', function () {
      if (!linkAtual) return;
      /* mesma página: mudar só o # não recarrega, então abre o painel na mão */
      usarToken(tokenDoLink(linkAtual));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    /* QR do link, com a mesma biblioteca da ferramenta de QR do site */
    $('btn-qr').addEventListener('click', function () {
      var box = $('qr-box'), cv = $('qr-canvas'), aviso = $('qr-aviso');
      if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false;
      aviso.className = 'hint';
      if (!linkAtual) {
        cv.style.display = 'none';
        aviso.textContent = 'Crie o recado primeiro. O QR é feito a partir do link.';
        return;
      }
      if (typeof qrcode === 'undefined') {
        cv.style.display = 'none';
        aviso.textContent = 'A biblioteca de QR não carregou. Recarregue a página e tente de novo.';
        return;
      }
      if (linkAtual.length > 2800) {
        cv.style.display = 'none';
        aviso.textContent = 'Este link tem ' + linkAtual.length.toLocaleString('pt-BR') + ' caracteres. O QR ficaria denso demais para a câmera. Use “Baixar recado”.';
        return;
      }
      var qr;
      try {
        qr = qrcode(0, linkAtual.length > 400 ? 'L' : 'M');
        qr.addData(linkAtual);
        qr.make();
      } catch (e) {
        cv.style.display = 'none';
        aviso.textContent = 'O QR não coube. Use “Baixar recado”.';
        return;
      }
      var modulos = qr.getModuleCount(), margem = 4;
      var escala = Math.max(3, Math.floor(1000 / (modulos + margem * 2)));
      var px = (modulos + margem * 2) * escala;
      cv.width = px; cv.height = px; cv.style.display = 'block';
      var cx2 = cv.getContext('2d');
      cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, px, px);
      cx2.fillStyle = '#000';
      for (var y = 0; y < modulos; y++) for (var x = 0; x < modulos; x++) {
        if (qr.isDark(y, x)) cx2.fillRect((x + margem) * escala, (y + margem) * escala, escala, escala);
      }
      aviso.className = 'hint';
      aviso.textContent = linkAtual.length > 700
        ? 'QR denso (' + modulos + '×' + modulos + '). Leia com a câmera antes de enviar.'
        : 'QR com ' + modulos + '×' + modulos + ' módulos.';
      /* o bloco abre abaixo do botão; sem rolar, no celular parece que nada apareceu */
      try { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { box.scrollIntoView(); }
    });

    $('btn-baixar-qr').addEventListener('click', function () {
      var cv = $('qr-canvas');
      if (!cv || cv.style.display === 'none' || !cv.width) return;
      var a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = 'recado-qr.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('QR baixado');
    });

    /* arquivo pronto: o recado inteiro (ainda cifrado) num .html que abre sem rede */
    function montarArquivo(token, fonte) {
      /* o próprio mural.js contém a palavra </script> em strings: sem escapar,
         o navegador fecha a tag no meio do código e o arquivo não abre */
      fonte = String(fonte || '').replace(/<\/(script)/gi, '<\\/$1');
      return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="UTF-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<meta name="robots" content="noindex">\n<title>Recado cifrado</title>\n<style>' +
        'body{margin:0;padding:28px 18px;background:#0b0d0c;color:#e8e8e8;font:15px/1.55 system-ui,-apple-system,sans-serif}' +
        'main{max-width:640px;margin:0 auto}h1{font-size:22px;margin:0 0 8px}' +
        '.hint{color:#9aa39d;font-size:13px;margin:0 0 18px}label{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#9aa39d;margin:16px 0 6px}' +
        'input{width:100%;box-sizing:border-box;padding:12px;background:#121614;color:#e8e8e8;border:1px solid #2a322e;border-radius:2px;font-size:16px}' +
        'button{margin-top:12px;padding:12px 20px;background:#00e676;color:#000;border:0;border-radius:2px;font-weight:700;font-size:15px;cursor:pointer}' +
        '#recado{margin-top:22px;border-top:2px solid #00e676;padding-top:16px}#recado[hidden]{display:none}' +
        '#recado p{white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,monospace;font-size:14px}' +
        '#recado img,#recado canvas{max-width:100%;height:auto;border:1px solid #2a322e;background:#000}' +
        '.erro{color:#ff6b6b;font-size:14px}' +
        '</style>\n</head>\n<body>\n<main>\n<h1>Recado cifrado</h1>\n' +
        '<p class="hint">Este arquivo guarda o recado cifrado. Não precisa de internet e nada é enviado a servidor nenhum. Só abre com a senha combinada.</p>\n' +
        '<label for="senha">Senha do recado</label>\n<input id="senha" type="password" autocomplete="off" placeholder="a senha do grupo">\n' +
        '<button id="btn-abrir" type="button">Abrir recado</button>\n<p class="erro" id="erro" hidden></p>\n' +
        '<div id="recado" hidden></div>\n</main>\n<script>' + fonte + '</script>\n<script>\n' +
        'var TOKEN = ' + JSON.stringify(token) + ';\n' +
        '(function () {\n' +
        '  var $ = function (id) { return document.getElementById(id); };\n' +
        '  function mostrar(n) {\n' +
        '    var box = $("recado"); box.textContent = ""; box.hidden = false;\n' +
        '    var meta = []; if (n.to) meta.push("para: " + n.to); if (n.ts) meta.push(new Date(n.ts).toLocaleString("pt-BR"));\n' +
        '    if (meta.length) { var m = document.createElement("p"); m.textContent = meta.join(" · "); box.appendChild(m); }\n' +
        '    if (n.text) { var p = document.createElement("p"); p.textContent = n.text; box.appendChild(p); }\n' +
        '    if (n.drawing && window.Mural) { var d = window.Mural.lerDesenho(n.drawing);\n' +
        '      if (d && d.tipo === "img") { var img = document.createElement("img"); img.alt = "Desenho do recado"; img.src = d.src; box.appendChild(img); }\n' +
        '      else if (d) { var cv = document.createElement("canvas"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Desenho do recado"); window.Mural.desenharDesenho(cv, d); box.appendChild(cv); } }\n' +
        '  }\n' +
        '  $("btn-abrir").addEventListener("click", async function () {\n' +
        '    var b = this; $("erro").hidden = true;\n' +
        '    if (!window.Mural) { $("erro").textContent = "O abre-recado não carregou neste arquivo."; $("erro").hidden = false; return; }\n' +
        '    b.disabled = true; b.textContent = "Abrindo…";\n' +
        '    try { mostrar(await window.Mural.abrirRecado(TOKEN, $("senha").value)); $("senha").value = ""; }\n' +
        '    catch (e) { $("erro").textContent = String(e && e.message || e); $("erro").hidden = false; }\n' +
        '    finally { b.disabled = false; b.textContent = "Abrir recado"; }\n' +
        '  });\n' +
        '})();\n' +
        '</script>\n</body>\n</html>\n';
    }

    $('btn-baixar').addEventListener('click', function () {
      var aviso = $('baixar-aviso');
      if (!linkAtual && !tokenArquivo) return;
      if (!fonteMural) {
        aviso.className = 'out erro'; aviso.hidden = false;
        aviso.textContent = 'Não consegui montar o arquivo agora. Recarregue a página e tente de novo.';
        return;
      }
      var html = montarArquivo(tokenArquivo || tokenDoLink(linkAtual), fonteMural);
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'recado-cifrado.html';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      aviso.className = 'hint'; aviso.hidden = false;
      aviso.textContent = 'Arquivo baixado. Ele abre sem internet e pede a senha. Mande junto com a senha em caminhos separados.';
      toast('Arquivo do recado baixado');
    });

    $('btn-descartar').addEventListener('click', function () {
      $('saida').hidden = true;
      $('link-saida').value = '';
      $('qr-box').hidden = true;
      $('baixar-aviso').hidden = true;
      linkAtual = ''; tokenArquivo = '';
      $('texto').value = '';
      limparTela();
    });

    /* abrir recado */
    function mostrarPainel(mostrar) {
      $('painel-abrir').hidden = !mostrar;
    }
    function usarToken(tok) {
      tokenAtual = tok;
      mostrarPainel(!!tok);
      $('recado').hidden = true;
      $('erro-abrir').hidden = true;
      $('abrir-senha').value = '';
      if (tok) $('abrir-senha').focus();
    }

    var doHash = /^#r=(.+)$/.exec(window.location.hash || '');
    if (doHash) usarToken(doHash[1]);

    $('btn-colado').addEventListener('click', function () {
      var tok = tokenDoLink($('link-colado').value);
      if (!tok) { $('erro-colado').hidden = false; return; }
      $('erro-colado').hidden = true;
      usarToken(tok);
    });

    $('btn-abrir').addEventListener('click', async function () {
      var botao = this;
      $('erro-abrir').hidden = true;
      var senha = $('abrir-senha').value;
      if (!senha) { $('erro-abrir').textContent = 'Digite a senha do recado.'; $('erro-abrir').hidden = false; return; }
      botao.disabled = true; var rotulo = botao.textContent; botao.textContent = 'Abrindo…';
      try {
        var nota = await abrirRecado(tokenAtual, senha);
        desenharNota(nota);
        $('abrir-senha').value = '';
      } catch (e) {
        $('erro-abrir').textContent = String(e && e.message || e);
        $('erro-abrir').hidden = false;
      } finally {
        botao.disabled = false; botao.textContent = rotulo;
      }
    });

    function desenharNota(nota) {
      var box = $('recado');
      box.textContent = '';
      box.hidden = false;
      var meta = document.createElement('p');
      meta.className = 'meta';
      var partes = [];
      if (nota.to) partes.push('para: ' + nota.to);
      if (nota.ts) partes.push(new Date(nota.ts).toLocaleString('pt-BR'));
      meta.textContent = partes.join(' · ');
      if (partes.length) box.appendChild(meta);
      if (nota.text) {
        var p = document.createElement('p');
        p.textContent = nota.text;
        box.appendChild(p);
      }
      var desenho = lerDesenho(nota.drawing);
      if (desenho && desenho.tipo === 'img') {
        var img = document.createElement('img');
        img.alt = 'Desenho do recado';
        img.src = desenho.src;
        box.appendChild(img);
      } else if (desenho) {
        var tela = document.createElement('canvas');
        tela.className = 'recado-desenho';
        tela.setAttribute('role', 'img');
        tela.setAttribute('aria-label', 'Desenho do recado');
        desenharDesenho(tela, desenho);
        box.appendChild(tela);
      }
      var acoes = document.createElement('div');
      acoes.className = 'row';
      if (nota.text) {
        var bCopiar = document.createElement('button');
        bCopiar.type = 'button'; bCopiar.className = 'btn ghost btn-mini'; bCopiar.textContent = 'Copiar texto';
        bCopiar.addEventListener('click', function () { copiar(nota.text, bCopiar); });
        acoes.appendChild(bCopiar);
      }
      var bCofre = document.createElement('button');
      bCofre.type = 'button'; bCofre.className = 'btn ghost btn-mini'; bCofre.textContent = 'Guardar no cofre';
      bCofre.addEventListener('click', function () { guardarNoCofre(tokenAtual); toast('Guardado no cofre deste aparelho'); });
      acoes.appendChild(bCofre);
      if (window.location.hash) {
        var bLimpar = document.createElement('button');
        bLimpar.type = 'button'; bLimpar.className = 'btn ghost btn-mini'; bLimpar.textContent = 'Apagar o link do histórico';
        bLimpar.addEventListener('click', function () {
          history.replaceState(null, '', window.location.pathname + window.location.search);
          toast('Link apagado do histórico');
          bLimpar.disabled = true;
        });
        acoes.appendChild(bLimpar);
      }
      box.appendChild(acoes);
    }

    /* cofre local: guarda só a cifra, nunca o texto */
    function lerCofre() {
      try { return JSON.parse(localStorage.getItem('mural-cofre') || '[]'); } catch (e) { return []; }
    }
    function salvarCofre(lista) {
      try { localStorage.setItem('mural-cofre', JSON.stringify(lista.slice(0, 40))); } catch (e) {}
    }
    function guardarNoCofre(tok) {
      if (!tok) return;
      var lista = lerCofre();
      if (lista.some(function (i) { return i.t === tok; })) return;
      lista.unshift({ t: tok, at: Date.now() });
      salvarCofre(lista);
      pintarCofre();
    }
    function pintarCofre() {
      var box = $('cofre');
      if (!box) return;
      var lista = lerCofre();
      box.textContent = '';
      $('cofre-vazio').hidden = lista.length > 0;
      lista.forEach(function (item, i) {
        var linha = document.createElement('div');
        linha.className = 'cofre-item';
        var nome = document.createElement('span');
        nome.textContent = 'recado #' + (i + 1) + ' · ' + new Date(item.at).toLocaleDateString('pt-BR');
        var acoes = document.createElement('span');
        var abrir = document.createElement('button');
        abrir.type = 'button'; abrir.className = 'btn ghost btn-mini'; abrir.textContent = 'abrir';
        abrir.addEventListener('click', function () { usarToken(item.t); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        var fora = document.createElement('button');
        fora.type = 'button'; fora.className = 'btn ghost btn-mini'; fora.textContent = 'remover';
        fora.addEventListener('click', function () {
          var nova = lerCofre().filter(function (x) { return x.t !== item.t; });
          salvarCofre(nova); pintarCofre();
        });
        acoes.appendChild(abrir); acoes.appendChild(fora);
        linha.appendChild(nome); linha.appendChild(acoes);
        box.appendChild(linha);
      });
    }
    pintarCofre();
    if (doHash) setTimeout(function () { $('abrir-senha').focus(); }, 50);

    /* guarda o próprio código para embutir no arquivo baixado */
    var meuSrc = document.querySelector('script[src$="mural.js"]');
    if (meuSrc) {
      fetch(meuSrc.src).then(function (r) { return r.ok ? r.text() : ''; }).then(function (txt) {
        fonteMural = txt || '';
      }).catch(function () { fonteMural = ''; });
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
