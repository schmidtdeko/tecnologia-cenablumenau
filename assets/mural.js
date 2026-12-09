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
    module.exports = { cifrarRecado: cifrarRecado, abrirRecado: abrirRecado, linkDoRecado: linkDoRecado, tokenDoLink: tokenDoLink, b64u: b64u, deB64u: deB64u };
  }
  if (typeof window !== 'undefined') {
    window.Mural = { cifrarRecado: cifrarRecado, abrirRecado: abrirRecado, linkDoRecado: linkDoRecado, tokenDoLink: tokenDoLink };
    if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', iniciar);
  }

  /* ---------- interface ---------- */
  function iniciar() {
    var $ = function (id) { return document.getElementById(id); };
    var canvas = $('desenho'), ctx = canvas ? canvas.getContext('2d') : null;
    var corAtual = '#00e676', espessura = 3, desenhando = false, temTinta = false, ultimo = null;
    var tokenAtual = '', linkAtual = '';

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
      temTinta = false;
      var aviso = $('aviso-desenho');
      if (aviso) aviso.hidden = false;
    }
    function pontoPos(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left) * canvas.width / r.width,
        y: (ev.clientY - r.top) * canvas.height / r.height
      };
    }
    function pincel() {
      ctx.strokeStyle = corAtual; ctx.fillStyle = corAtual;
      ctx.lineWidth = espessura; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    }
    function marcaTinta() {
      temTinta = true;
      var aviso = $('aviso-desenho');
      if (aviso) aviso.hidden = true;
    }
    function ponto(p) {
      pincel(); ctx.beginPath(); ctx.arc(p.x, p.y, espessura / 2, 0, Math.PI * 2); ctx.fill(); marcaTinta();
    }
    function traco(a, b) {
      pincel(); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); marcaTinta();
    }
    if (canvas && ctx) {
      limparTela();
      canvas.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
        desenhando = true; ultimo = pontoPos(ev); ponto(ultimo);
      });
      canvas.addEventListener('pointermove', function (ev) {
        if (!desenhando) return;
        var p = pontoPos(ev); traco(ultimo, p); ultimo = p;
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) {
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
        var desenho = temTinta ? canvas.toDataURL('image/webp', 0.6) : null;
        var token = await cifrarRecado({ text: texto, drawing: desenho, to: $('para').value }, senha);
        linkAtual = linkDoRecado(token);
        $('link-saida').value = linkAtual;
        $('saida').hidden = false;
        var tamanho = linkAtual.length;
        $('tamanho-link').textContent = 'link com ' + tamanho.toLocaleString('pt-BR') + ' caracteres';
        $('aviso-tamanho').hidden = tamanho <= 60000;
        $('senha').value = ''; $('senha2').value = '';
        $('saida').scrollIntoView({ block: 'nearest' });
      } catch (e) {
        mostrarErro(String(e && e.message || e));
      } finally {
        botao.disabled = false; botao.textContent = rotulo;
      }
    });

    $('btn-copiar-link').addEventListener('click', function () { if (linkAtual) copiar(linkAtual, this); });
    $('btn-abrir-link').addEventListener('click', function () {
      if (!linkAtual) return;
      /* mesma página: mudar só o # não recarrega, então abre o painel na mão */
      usarToken(tokenDoLink(linkAtual));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('btn-descartar').addEventListener('click', function () {
      $('saida').hidden = true;
      $('link-saida').value = '';
      linkAtual = '';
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
      if (nota.drawing && /^data:image\//.test(nota.drawing)) {
        var img = document.createElement('img');
        img.alt = 'Desenho do recado';
        img.src = nota.drawing;
        box.appendChild(img);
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
  }
})(typeof window !== 'undefined' ? window : globalThis);
