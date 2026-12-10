/* Comum do hub: copiar link da página e atalho de teclado. */
(function () {
  'use strict';

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('show'); }, 1600);
  }

  function copiarLink() {
    var url = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        toast('Link copiado!');
      }).catch(function () {
        fallback(url);
      });
    } else {
      fallback(url);
    }
  }

  function fallback(url) {
    var ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('Link copiado!'); }
    catch (e) { toast('Não foi possível copiar'); }
    document.body.removeChild(ta);
  }

  function injetarBotao() {
    var head = document.querySelector('.tool-head');
    if (!head) return;
    if (document.querySelector('.btn-copiar-link')) return;
    if (/404/.test(document.title)) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn ghost btn-mini btn-copiar-link';
    btn.textContent = 'Copiar link';
    btn.title = 'Copiar link desta página (atalho: c)';
    btn.addEventListener('click', copiarLink);
    head.appendChild(btn);
  }

  document.addEventListener('DOMContentLoaded', injetarBotao);

  document.addEventListener('keydown', function (ev) {
    if (ev.defaultPrevented) return;
    if (ev.key !== 'c' && ev.key !== 'C') return;
    var el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    ev.preventDefault();
    copiarLink();
  });
})();
