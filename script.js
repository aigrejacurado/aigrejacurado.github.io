// A Igreja — site dos membros
(function () {
  "use strict";

  // Ano atual no rodapé
  var ano = document.getElementById("ano");
  if (ano) ano.textContent = new Date().getFullYear();

  // Player do trailer oficial de "Uma Pitada de Açúcar" (Netflix, via YouTube)
  var abrir = document.getElementById("pitada-abrir");
  if (!abrir) return;

  var topo = document.getElementById("pitada-topo");
  var player = document.getElementById("pitada-player");
  var video = document.getElementById("pitada-video");
  var frame = document.getElementById("pitada-frame");
  var TRAILER_URL = "https://www.youtube-nocookie.com/embed/MzNh8bTjHBA?autoplay=1&rel=0";

  abrir.addEventListener("click", function () {
    frame.src = TRAILER_URL;
    topo.hidden = true;
    player.hidden = false;
  });

  document.getElementById("pitada-fechar").addEventListener("click", function () {
    if (document.fullscreenElement) document.exitFullscreen();
    frame.src = "";
    player.hidden = true;
    topo.hidden = false;
  });

  document.getElementById("pitada-tela-cheia").addEventListener("click", function () {
    if (document.fullscreenEnabled && video.requestFullscreen) {
      video.requestFullscreen().catch(function () { /* o player do YouTube tem o próprio botão */ });
    }
  });
})();
