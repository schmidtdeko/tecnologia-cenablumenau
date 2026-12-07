/* Conversor de timestamp/epoch — funções puras + wiring do DOM */
var TZ = 'America/Sao_Paulo';
function epochToDate(epoch, unit) {
  var ms = unit === 's' ? epoch * 1000 : epoch;
  return new Date(ms);
}
function formatInTZ(date, tz) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(date);
}
function dateToEpoch(date) { return Math.floor(date.getTime() / 1000); }
function describeEpoch(epoch, unit) {
  var d = epochToDate(epoch, unit);
  if (isNaN(d.getTime())) throw new Error('Epoch inválido.');
  return {
    iso: d.toISOString(),
    saoPaulo: formatInTZ(d, TZ),
    utc: formatInTZ(d, 'UTC'),
    epochSeconds: Math.floor(d.getTime() / 1000),
    epochMillis: d.getTime()
  };
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var $ = function (id) { return document.getElementById(id); };
    var epIn = $('epoch'), epOut = $('epoch-out'), dtIn = $('data'), dtOut = $('data-out');
    function showEpoch() {
      var raw = epIn.value.trim();
      if (!raw) { epOut.hidden = true; return; }
      try {
        var unit = document.querySelector('input[name="unidade"]:checked').value;
        var d = describeEpoch(Number(raw), unit);
        epOut.hidden = false; epOut.className = 'out ok';
        epOut.innerHTML = '<h4>Resultado</h4>'
          + 'São Paulo: ' + d.saoPaulo + '\nUTC:       ' + d.utc + '\nISO:       ' + d.iso
          + '\nEpoch s:   ' + d.epochSeconds + '\nEpoch ms:  ' + d.epochMillis;
      } catch (e) {
        epOut.hidden = false; epOut.className = 'out erro'; epOut.textContent = 'Epoch inválido.';
      }
    }
    $('btn-epoch').addEventListener('click', showEpoch);
    $('btn-agora').addEventListener('click', function () {
      epIn.value = String(Math.floor(Date.now() / 1000));
      document.querySelector('input[name="unidade"][value="s"]').checked = true;
      showEpoch();
    });
    $('btn-data').addEventListener('click', function () {
      var v = dtIn.value;
      if (!v) { dtOut.hidden = false; dtOut.className = 'out erro'; dtOut.textContent = 'Escolha uma data e hora.'; return; }
      var d = new Date(v);
      dtOut.hidden = false; dtOut.className = 'out ok';
      dtOut.textContent = 'Epoch (s):  ' + dateToEpoch(d) + '\nEpoch (ms): ' + d.getTime() + '\nISO:        ' + d.toISOString();
    });
    $('btn-limpar').addEventListener('click', function () {
      epIn.value = ''; dtIn.value = ''; epOut.hidden = true; dtOut.hidden = true;
    });
  });
}
if (typeof module !== 'undefined') { module.exports = { epochToDate: epochToDate, formatInTZ: formatInTZ, dateToEpoch: dateToEpoch, describeEpoch: describeEpoch }; }
