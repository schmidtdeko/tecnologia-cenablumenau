/* Biblioteca de prompts — cifrada com senha, sem servidor.
   Os prompts ficam em assets/prompts.enc (um token v1....). A senha
   destrava no navegador. A montagem gera um novo token para publicar. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  if (!$('btn-abrir')) return;

  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }
  function copiar(texto, botao) {
    function ok() { if (botao) { var antigo = botao.textContent; botao.textContent = 'Copiado!'; setTimeout(function () { botao.textContent = antigo; }, 1200); } }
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
  function mostrarErro(msg, id) {
    var el = $(id || 'erro');
    if (!el) return;
    el.textContent = msg; el.hidden = !msg;
  }

  function escapar(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var prompts = [];
  var itensEditor = [];
  var tokenArquivo = '';
  var senhaAtual = '';

  async function carregarToken() {
    try {
      var res = await fetch('../assets/prompts.enc', { cache: 'no-store' });
      if (!res.ok) return '';
      return (await res.text()).trim();
    } catch (e) { return ''; }
  }

  function atualizarStatusArquivo() {
    var el = $('status-arquivo');
    if (!el) return;
    if (tokenArquivo) {
      el.textContent = 'Arquivo cifrado encontrado. Digite a senha para abrir.';
    } else {
      el.textContent = 'Nenhum arquivo cifrado encontrado ainda. Use “Montar biblioteca” para criar.';
    }
  }

  function renderPromptCard(card) {
    var wrap = document.createElement('div');
    wrap.className = 'out';
    wrap.style.marginTop = '8px';
    var h = document.createElement('h3');
    h.textContent = card.title || 'Sem título';
    wrap.appendChild(h);
    if (card.tags && card.tags.length) {
      var p = document.createElement('p');
      p.className = 'hint';
      p.textContent = card.tags.join(' · ');
      wrap.appendChild(p);
    }
    var pre = document.createElement('pre');
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.margin = '8px 0 0';
    pre.textContent = card.prompt || '';
    wrap.appendChild(pre);
    var btn = document.createElement('button');
    btn.className = 'btn ghost btn-mini';
    btn.type = 'button';
    btn.textContent = 'Copiar prompt';
    btn.style.marginTop = '8px';
    btn.addEventListener('click', function () { copiar(card.prompt || '', btn); });
    wrap.appendChild(btn);
    return wrap;
  }

  function renderLista() {
    var box = $('lista-prompts');
    if (!box) return;
    box.textContent = '';
    var termo = ($('busca') && $('busca').value || '').trim().toLowerCase();
    var filtrados = prompts.filter(function (c) {
      if (!termo) return true;
      var texto = [c.title, c.prompt, (c.tags || []).join(' ')].join(' ').toLowerCase();
      return texto.indexOf(termo) > -1;
    });
    if (!filtrados.length) {
      var vazio = document.createElement('p');
      vazio.className = 'hint';
      vazio.textContent = prompts.length ? 'Nada encontrado.' : 'Nenhum prompt nesta biblioteca.';
      box.appendChild(vazio);
      return;
    }
    filtrados.forEach(function (c) { box.appendChild(renderPromptCard(c)); });
  }

  async function abrirBiblioteca(senha) {
    if (!tokenArquivo) throw new Error('Nenhum arquivo cifrado encontrado.');
    if (!window.Mural || !window.Mural.abrirRecado) throw new Error('A cifra não carregou. Recarregue a página.');
    var nota = await window.Mural.abrirRecado(tokenArquivo, senha);
    var dados = JSON.parse(nota.text);
    if (!Array.isArray(dados)) throw new Error('Arquivo inválido.');
    prompts = dados.map(function (x) {
      return {
        title: String((x && x.title) || ''),
        prompt: String((x && x.prompt) || ''),
        tags: Array.isArray(x && x.tags) ? x.tags.map(function (t) { return String(t); }) : []
      };
    });
    senhaAtual = senha;
    $('bloco-senha').hidden = true;
    $('bloco-biblioteca').hidden = false;
    $('btn-usar-atual').hidden = false;
    mostrarErro('', 'erro');
    renderLista();
    setTimeout(function () {
      var alvo = $('bloco-biblioteca');
      if (alvo) window.scrollTo({ top: Math.max(0, alvo.offsetTop - 70), behavior: 'smooth' });
    }, 50);
  }

  function travar() {
    prompts = [];
    senhaAtual = '';
    $('lista-prompts').textContent = '';
    $('bloco-biblioteca').hidden = true;
    $('bloco-senha').hidden = false;
    $('btn-usar-atual').hidden = true;
    if ($('senha')) $('senha').value = '';
  }

  /* editor */
  function renderEditor() {
    var box = $('lista-editor');
    if (!box) return;
    box.textContent = '';
    if (!itensEditor.length) {
      var vazio = document.createElement('p');
      vazio.className = 'hint';
      vazio.textContent = 'Nenhum prompt na lista ainda.';
      box.appendChild(vazio);
      return;
    }
    itensEditor.forEach(function (item, idx) {
      var wrap = document.createElement('div');
      wrap.className = 'out';
      wrap.style.marginTop = '8px';
      var h = document.createElement('h3');
      h.textContent = (idx + 1) + '. ' + (item.title || 'Sem título');
      wrap.appendChild(h);
      if (item.tags && item.tags.length) {
        var p = document.createElement('p');
        p.className = 'hint';
        p.textContent = item.tags.join(' · ');
        wrap.appendChild(p);
      }
      var pre = document.createElement('pre');
      pre.style.whiteSpace = 'pre-wrap';
      pre.style.margin = '8px 0 0';
      pre.textContent = item.prompt || '';
      wrap.appendChild(pre);
      var btn = document.createElement('button');
      btn.className = 'btn ghost btn-mini';
      btn.type = 'button';
      btn.textContent = 'Remover';
      btn.style.marginTop = '8px';
      btn.addEventListener('click', function () {
        itensEditor.splice(idx, 1);
        renderEditor();
      });
      wrap.appendChild(btn);
      box.appendChild(wrap);
    });
  }

  function adicionarItem() {
    mostrarErro('', 'erro-admin');
    var titulo = ($('titulo').value || '').trim();
    var prompt = ($('prompt').value || '').trim();
    var tags = ($('tags').value || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (!titulo && !prompt) {
      mostrarErro('Escreva ao menos um título ou um prompt.', 'erro-admin');
      return;
    }
    if (!prompt) {
      mostrarErro('O prompt não pode ficar vazio.', 'erro-admin');
      return;
    }
    itensEditor.push({ title: titulo, prompt: prompt, tags: tags });
    renderEditor();
    $('titulo').value = '';
    $('tags').value = '';
    $('prompt').value = '';
    toast('Prompt adicionado');
  }

  async function gerarArquivo() {
    mostrarErro('', 'erro-admin');
    var senha = ($('senha-admin').value || '').trim();
    if (!senha) { mostrarErro('Digite a senha da biblioteca.', 'erro-admin'); return; }
    if (senha.length < 8) { mostrarErro('Use uma senha com 8 caracteres ou mais.', 'erro-admin'); return; }
    if (!itensEditor.length) { mostrarErro('Adicione ao menos um prompt.', 'erro-admin'); return; }
    if (!window.Mural || !window.Mural.cifrarRecado) {
      mostrarErro('A cifra não carregou. Recarregue a página.', 'erro-admin'); return;
    }
    var btn = $('btn-gerar');
    var rotulo = btn.textContent;
    btn.disabled = true; btn.textContent = 'Cifrando…';
    try {
      var token = await window.Mural.cifrarRecado(
        { text: JSON.stringify(itensEditor), drawing: null, to: '', ts: Date.now() },
        senha
      );
      var saida = $('token-saida');
      saida.value = token;
      saida.hidden = false;
      setTimeout(function () {
        var alvo = saida;
        if (alvo) window.scrollTo({ top: Math.max(0, alvo.offsetTop - 70), behavior: 'smooth' });
      }, 50);
      var a = document.createElement('a');
      a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(token);
      a.download = 'prompts.enc';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('Arquivo gerado');
    } catch (e) {
      mostrarErro(String(e && e.message || e), 'erro-admin');
    } finally {
      btn.disabled = false; btn.textContent = rotulo;
    }
  }

  /* eventos */
  $('btn-abrir').addEventListener('click', async function () {
    mostrarErro('', 'erro');
    var senha = ($('senha').value || '').trim();
    if (!senha) { mostrarErro('Digite a senha.', 'erro'); return; }
    var btn = this;
    btn.disabled = true; var rotulo = btn.textContent; btn.textContent = 'Abrindo…';
    try {
      await abrirBiblioteca(senha);
    } catch (e) {
      mostrarErro(String(e && e.message || e), 'erro');
    } finally {
      btn.disabled = false; btn.textContent = rotulo;
    }
  });

  if ($('btn-travar')) $('btn-travar').addEventListener('click', travar);
  if ($('busca')) $('busca').addEventListener('input', renderLista);

  if ($('btn-add')) $('btn-add').addEventListener('click', adicionarItem);
  if ($('btn-limpar-editor')) $('btn-limpar-editor').addEventListener('click', function () {
    $('titulo').value = ''; $('tags').value = ''; $('prompt').value = '';
  });
  if ($('btn-gerar')) $('btn-gerar').addEventListener('click', gerarArquivo);
  if ($('btn-copiar-token')) $('btn-copiar-token').addEventListener('click', function () {
    var v = $('token-saida').value;
    if (v) copiar(v, this);
  });

  if ($('btn-usar-atual')) $('btn-usar-atual').addEventListener('click', function () {
    if (!prompts.length) { mostrarErro('Abra a biblioteca primeiro.', 'erro-admin'); return; }
    itensEditor = prompts.map(function (x) { return { title: x.title, prompt: x.prompt, tags: x.tags.slice() }; });
    if ($('senha-admin')) $('senha-admin').value = senhaAtual;
    renderEditor();
    toast('Biblioteca atual enviada para a montagem');
  });

  /* carga inicial */
  carregarToken().then(function (t) {
    tokenArquivo = t;
    atualizarStatusArquivo();
  });
})();
