/* Cartão de escambo — oferta direta, sem servidor, sem conta.
   O cartão (o que dou, o que quero, cidade, contato) viaja no fragmento do
   link. Se houver senha, ele vai cifrado (AES-GCM, igual ao mural); sem
   senha, vai em Base64URL legível por quem tiver o link. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  if (!$('btn-gerar')) return;

  function toast(msg) {
    var t = $('toast'); if (!t) return;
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
  function mostrarErro(msg) {
    var el = $('erro-criar');
    if (!el) return;
    el.textContent = msg; el.hidden = !msg;
  }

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
  function b64uStr(s) { return b64u(new TextEncoder().encode(s)); }
  function deB64uStr(s) { return new TextDecoder().decode(deB64u(s)); }

  function montarCartao() {
    return {
      o: $('ofereco').value.trim(),
      q: $('quero').value.trim(),
      c: $('cidade').value.trim(),
      k: $('contato').value.trim(),
      ts: Date.now()
    };
  }

  function mostrarCartao(card, box) {
    box.textContent = '';
    function linha(rotulo, valor) {
      if (!valor) return;
      var p = document.createElement('p');
      var b = document.createElement('strong');
      b.textContent = rotulo + ': ';
      p.appendChild(b);
      p.appendChild(document.createTextNode(valor));
      box.appendChild(p);
    }
    linha('Ofereço', card.o);
    linha('Procuro', card.q);
    linha('Cidade / região', card.c);
    linha('Contato', card.k);
    if (card.ts) {
      var p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Gerado em ' + new Date(card.ts).toLocaleString('pt-BR');
      box.appendChild(p);
    }
  }

  var linkAtual = '';
  var ultimoCartao = null;

  $('btn-gerar').addEventListener('click', async function () {
    mostrarErro('');
    var botao = this;
    var card = montarCartao();
    if (!card.o && !card.q) return mostrarErro('Escreva o que você oferece ou o que procura.');
    var senha = $('senha').value;
    if (senha && senha.length < 12) return mostrarErro('Senha curta: use 12 caracteres ou mais, ou deixe em branco.');
    botao.disabled = true; var rotulo = botao.textContent; botao.textContent = 'Gerando…';
    try {
      var link;
      if (senha) {
        if (!window.Mural || !window.Mural.cifrarRecado) throw new Error('A cifra não carregou. Recarregue a página.');
        var token = await window.Mural.cifrarRecado({ text: JSON.stringify(card), drawing: null, to: '', ts: card.ts }, senha);
        link = location.origin + location.pathname + '#r=' + token;
      } else {
        link = location.origin + location.pathname + '#d=' + b64uStr(JSON.stringify(card));
      }
      linkAtual = link;
      $('link-saida').value = link;
      $('saida').hidden = false;
      $('tamanho-link').textContent = 'cartão com ' + link.length.toLocaleString('pt-BR') + ' caracteres';
      $('qr-box').hidden = true;
      $('senha').value = '';
      $('saida').scrollIntoView({ block: 'nearest' });
    } catch (e) {
      mostrarErro(String(e && e.message || e));
    } finally {
      botao.disabled = false; botao.textContent = rotulo;
    }
  });

  $('btn-exemplo').addEventListener('click', function () {
    $('ofereco').value = 'Pedal de overdrive, cabo de 5 m, violão nylon';
    $('quero').value = 'Afinador, capo, estante de partitura';
    $('cidade').value = 'Blumenau / Vale do Itajaí';
    $('contato').value = '(47) 99999-9999';
  });

  $('btn-copiar').addEventListener('click', function () {
    if (linkAtual) copiar(linkAtual, this);
  });

  $('btn-qr').addEventListener('click', function () {
    var box = $('qr-box'), cv = $('qr-canvas'), aviso = $('qr-aviso');
    if (!box.hidden) { box.hidden = true; return; }
    box.hidden = false;
    aviso.className = 'hint';
    if (!linkAtual) {
      cv.style.display = 'none';
      aviso.textContent = 'Gere o cartão primeiro. O QR é feito a partir do link.';
      return;
    }
    if (typeof qrcode === 'undefined') {
      cv.style.display = 'none';
      aviso.textContent = 'A biblioteca de QR não carregou. Recarregue a página.';
      return;
    }
    if (linkAtual.length > 2800) {
      cv.style.display = 'none';
      aviso.textContent = 'Este link tem ' + linkAtual.length.toLocaleString('pt-BR') + ' caracteres. O QR ficaria denso demais. Use “Copiar link”.';
      return;
    }
    var qr;
    try {
      qr = qrcode(0, linkAtual.length > 400 ? 'L' : 'M');
      qr.addData(linkAtual);
      qr.make();
    } catch (e) {
      cv.style.display = 'none';
      aviso.textContent = 'O QR não coube. Use “Copiar link”.';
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
    aviso.textContent = 'QR com ' + modulos + '×' + modulos + ' módulos.';
    try { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { box.scrollIntoView(); }
  });

  $('btn-baixar-qr').addEventListener('click', function () {
    var cv = $('qr-canvas');
    if (!cv || cv.style.display === 'none' || !cv.width) return;
    var a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = 'escambo-qr.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('QR baixado');
  });

  $('btn-limpar').addEventListener('click', function () {
    $('ofereco').value = ''; $('quero').value = ''; $('cidade').value = ''; $('contato').value = ''; $('senha').value = '';
    $('saida').hidden = true; $('link-saida').value = ''; $('qr-box').hidden = true;
    linkAtual = '';
    mostrarErro('');
  });

  function lerCartaoDeLink(link, senha) {
    var s = String(link || '').trim();
    var i = s.indexOf('#');
    var frag = i > -1 ? s.slice(i + 1) : s;
    if (/^r=/.test(frag)) {
      var token = frag.slice(2);
      if (!window.Mural || !window.Mural.abrirRecado) throw new Error('A cifra não carregou. Recarregue a página.');
      if (!senha) throw new Error('Este cartão é cifrado: digite a senha.');
      return window.Mural.abrirRecado(token, senha).then(function (nota) {
        return JSON.parse(nota.text);
      });
    }
    if (/^d=/.test(frag)) {
      return Promise.resolve(JSON.parse(deB64uStr(frag.slice(2))));
    }
    if (/^v1\./.test(frag)) {
      if (!window.Mural || !window.Mural.abrirRecado) throw new Error('A cifra não carregou.');
      if (!senha) throw new Error('Este cartão é cifrado: digite a senha.');
      return window.Mural.abrirRecado(frag, senha).then(function (nota) {
        return JSON.parse(nota.text);
      });
    }
    throw new Error('Link inválido ou incompleto.');
  }

  $('btn-ler').addEventListener('click', async function () {
    var botao = this;
    var box = $('cartao-recebido');
    var acoes = $('acoes-recebido');
    box.hidden = true; acoes.hidden = true; box.textContent = '';
    var link = $('link-colado').value;
    var senha = $('senha-colado').value;
    if (!link.trim()) { mostrarErro('Cole o link do cartão recebido.'); return; }
    botao.disabled = true; var rotulo = botao.textContent; botao.textContent = 'Lendo…';
    try {
      var card = await lerCartaoDeLink(link, senha);
      ultimoCartao = card;
      box.hidden = false;
      mostrarCartao(card, box);
      acoes.hidden = false;
      $('senha-colado').value = '';
      setTimeout(function () { window.scrollTo({ top: Math.max(0, box.offsetTop - 70), behavior: 'smooth' }); }, 50);
    } catch (e) {
      mostrarErro(String(e && e.message || e));
    } finally {
      botao.disabled = false; botao.textContent = rotulo;
    }
  });

  $('btn-responder').addEventListener('click', function () {
    if (!ultimoCartao) return;
    $('quero').value = ultimoCartao.o || '';
    $('ofereco').value = '';
    $('cidade').value = ultimoCartao.c || '';
    $('contato').value = '';
    $('ofereco').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Preenchi “procuro” com o que a pessoa oferece');
  });

  /* leitura automática se o cartão vier no próprio link */
  var hash = window.location.hash || '';
  if (/^#d=/.test(hash)) {
    try {
      var card = JSON.parse(deB64uStr(hash.slice(3)));
      ultimoCartao = card;
      var box = $('cartao-recebido');
      box.hidden = false;
      mostrarCartao(card, box);
      $('acoes-recebido').hidden = false;
      setTimeout(function () { window.scrollTo({ top: Math.max(0, box.offsetTop - 70), behavior: 'auto' }); }, 80);
    } catch (e) {}
  } else if (/^#r=/.test(hash)) {
    $('link-colado').value = location.href;
    setTimeout(function () {
      var campo = $('senha-colado');
      window.scrollTo({ top: Math.max(0, $('link-colado').offsetTop - 70), behavior: 'auto' });
      try { campo.focus(); } catch (e) {}
    }, 80);
  }
})();
