/* Favoritos do hub — funções puras (sem DOM e sem localStorage) */
function copiarFavs(favs) {
  var next = {};
  if (favs && typeof favs === 'object') Object.keys(favs).forEach(function (k) { next[k] = favs[k]; });
  return next;
}
function toggleFav(favs, href) {
  var next = copiarFavs(favs);
  if (next[href]) delete next[href]; else next[href] = 1;
  return next;
}
function removeFav(favs, href) {
  var next = copiarFavs(favs);
  delete next[href];
  return next;
}
if (typeof module !== 'undefined') { module.exports = { toggleFav: toggleFav, removeFav: removeFav }; }
