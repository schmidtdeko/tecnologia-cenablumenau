(function () {
  var canvas = document.getElementById('tela');
  var ctx = canvas.getContext('2d');

  var modo = 'matrix';
  var cor = '#39ff14';
  var vel = 1;
  var den = 1;
  var rodando = true;
  var t = 0;

  var fontSize = 14;
  var cols = 0, rows = 0;

  var charsMatrix = 'アァカサタナハマヤャラワガザダバパイィキシチニヒミリヰギジヂビピウゥクスツヌフムユュルグズヅブプエェケセテネヘメレヱゲゼデベペオォコソトノホモヨョロヲゴゾドボポヴッン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var charsOnda = ' .:-=+*#%@';
  var charsRuido = ' .`-_:;+*=#%@';

  var drops = [];
  var estrelas = [];

  function tamanhoFonte() { return Math.max(8, Math.round(18 - den * 4)); }

  function redimensionar() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    fontSize = tamanhoFonte();
    cols = Math.floor(canvas.width / fontSize);
    rows = Math.floor(canvas.height / fontSize);
    iniciar();
  }

  function iniciar() {
    drops = [];
    estrelas = [];
    if (modo === 'matrix') {
      for (var i = 0; i < cols; i++) drops.push(Math.random() * -rows);
    } else if (modo === 'estrelas') {
      var n = Math.floor(cols * rows * 0.03);
      for (var i = 0; i < n; i++) {
        estrelas.push({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random() * 1 + 0.1 });
      }
    }
  }

  function desenharMatrix() {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = cor;
    ctx.font = fontSize + 'px monospace';
    for (var i = 0; i < drops.length; i++) {
      var ch = charsMatrix[Math.floor(Math.random() * charsMatrix.length)];
      ctx.fillText(ch, i * fontSize, drops[i] * fontSize);
      if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) drops[i] = 0;
      drops[i] += vel;
    }
  }

  function desenharOndas() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontSize + 'px monospace';
    var tempo = t * 0.002 * vel;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = Math.sin(x * 0.15 + tempo * 2) + Math.sin(y * 0.12 + tempo * 1.7) + Math.sin((x + y) * 0.05 + tempo);
        var idx = Math.floor(((v + 3) / 6) * (charsOnda.length - 1));
        if (idx < 0) idx = 0;
        if (idx > charsOnda.length - 1) idx = charsOnda.length - 1;
        var alfa = 0.4 + (idx / (charsOnda.length - 1)) * 0.6;
        ctx.fillStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.fillText(charsOnda[idx], x * fontSize, (y + 1) * fontSize);
      }
    }
    ctx.globalAlpha = 1;
  }

  function desenharEstrelas() {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontSize + 'px monospace';
    var cx = canvas.width / 2, cy = canvas.height / 2;
    for (var i = 0; i < estrelas.length; i++) {
      var s = estrelas[i];
      s.z -= 0.005 * vel;
      if (s.z <= 0) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; }
      var px = (s.x / s.z) * cx + cx;
      var py = (s.y / s.z) * cy + cy;
      if (px < 0 || px > canvas.width || py < 0 || py > canvas.height) continue;
      var brilho = 1 - s.z;
      if (brilho < 0) brilho = 0;
      var idx = Math.floor(brilho * (charsOnda.length - 1));
      if (idx < 0) idx = 0;
      ctx.fillStyle = cor;
      ctx.globalAlpha = 0.3 + brilho * 0.7;
      ctx.fillText(charsOnda[idx] || '.', px, py);
    }
    ctx.globalAlpha = 1;
  }

  function desenharRuido() {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontSize + 'px monospace';
    var n = Math.floor(cols * rows * 0.15);
    for (var i = 0; i < n; i++) {
      var x = Math.floor(Math.random() * cols);
      var y = Math.floor(Math.random() * rows);
      var ch = charsRuido[Math.floor(Math.random() * charsRuido.length)];
      ctx.fillStyle = cor;
      ctx.globalAlpha = Math.random() * 0.8 + 0.2;
      ctx.fillText(ch, x * fontSize, (y + 1) * fontSize);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    t = now;
    if (rodando) {
      if (modo === 'matrix') desenharMatrix();
      else if (modo === 'ondas') desenharOndas();
      else if (modo === 'estrelas') desenharEstrelas();
      else if (modo === 'ruido') desenharRuido();
    }
    requestAnimationFrame(frame);
  }

  function bind() {
    var $ = function (id) { return document.getElementById(id); };
    $('modo').addEventListener('change', function (e) { modo = e.target.value; iniciar(); if (modo === 'matrix' || modo === 'estrelas') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height); } });
    $('cor').addEventListener('change', function (e) { cor = e.target.value; });
    $('vel').addEventListener('input', function (e) { vel = parseFloat(e.target.value); });
    $('den').addEventListener('input', function (e) { den = parseFloat(e.target.value); redimensionar(); });
    $('btn-pausa').addEventListener('click', function () {
      rodando = !rodando;
      this.textContent = rodando ? 'Pausar' : 'Continuar';
    });
    $('btn-baixar').addEventListener('click', function () {
      var a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'ascii-wallpaper.png';
      a.click();
    });
    $('btn-full').addEventListener('click', function (e) {
      e.preventDefault();
      if (!document.fullscreenElement) canvas.requestFullscreen && canvas.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    });
  }

  window.addEventListener('resize', redimensionar);
  document.addEventListener('DOMContentLoaded', function () {
    redimensionar();
    bind();
    requestAnimationFrame(frame);
  });
})();