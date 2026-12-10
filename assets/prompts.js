/* Biblioteca de prompts — aberta de propósito, sem servidor.
   Os prompts ficam em assets/prompts.enc (um token v1....), que só esconde o
   conteúdo de quem baixa o arquivo solto. A biblioteca abre sozinha: nenhuma
   senha é pedida a quem lê. Para trocar os prompts, peça a regeneração do
   arquivo — não há editor nesta página. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  if (!$('lista-prompts')) return;

  /* chave interna fixa: não é segredo do leitor, é só o que abre o .enc.
     O site é estático e nada é enviado a servidor. */
  var CHAVE_INTERNA = 'biblioteca-2026';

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
  function mostrarErro(msg) {
    var el = $('erro');
    if (!el) return;
    el.textContent = msg; el.hidden = !msg;
  }

  var prompts = [];

  async function carregarToken() {
    try {
      var res = await fetch('../assets/prompts.enc', { cache: 'no-store' });
      if (!res.ok) return '';
      return (await res.text()).trim();
    } catch (e) { return ''; }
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

  async function abrirBiblioteca(token, senha) {
    if (!token) throw new Error('Nenhum arquivo de prompts encontrado.');
    if (!window.Mural || !window.Mural.abrirRecado) throw new Error('O abre-arquivo não carregou. Recarregue a página.');
    var nota = await window.Mural.abrirRecado(token, senha);
    var dados = JSON.parse(nota.text);
    if (!Array.isArray(dados)) throw new Error('Arquivo inválido.');
    prompts = dados.map(function (x) {
      return {
        title: String((x && x.title) || ''),
        prompt: String((x && x.prompt) || ''),
        tags: Array.isArray(x && x.tags) ? x.tags.map(function (t) { return String(t); }) : []
      };
    });
    $('bloco-biblioteca').hidden = false;
    mostrarErro('');
    renderLista();
    setTimeout(function () {
      var alvo = $('bloco-biblioteca');
      if (alvo) window.scrollTo({ top: Math.max(0, alvo.offsetTop - 70), behavior: 'smooth' });
    }, 50);
  }

  if ($('busca')) $('busca').addEventListener('input', renderLista);

  /* carga inicial: abre sozinha, sem pedir senha */
  carregarToken().then(async function (t) {
    try {
      await abrirBiblioteca(t, CHAVE_INTERNA);
    } catch (e) {
      mostrarErro(String(e && e.message || e));
    }
  });
})();
