// A Igreja — site dos membros
(function () {
  "use strict";

  // Ano atual no rodapé
  var ano = document.getElementById("ano");
  if (ano) ano.textContent = new Date().getFullYear();

  // Players dos trailers oficiais (Netflix, via YouTube)
  document.querySelectorAll(".filme").forEach(function (cartao) {
    var abrir = cartao.querySelector("[data-trailer], [data-embed]");
    if (!abrir) return;

    // Vaga "Em breve": sem vídeo preenchido, botão desativado.
    // Ao preencher data-embed ou data-trailer, o player ativa sozinho.
    var temVideo = (abrir.getAttribute("data-embed") || "").trim() ||
                   (abrir.getAttribute("data-trailer") || "").trim();
    if (!temVideo) {
      abrir.disabled = true;
      var rotulo = abrir.querySelector("span");
      if (rotulo) rotulo.textContent = "Em breve";
      return;
    }
    abrir.disabled = false;

    var topo = cartao.querySelector(".filme-topo");
    var player = cartao.querySelector(".player");
    var video = cartao.querySelector(".player-video");
    var frame = cartao.querySelector("iframe");

    abrir.addEventListener("click", function () {
      frame.title = abrir.getAttribute("data-titulo") || "Trailer oficial";
      frame.src = abrir.getAttribute("data-embed") ||
        ("https://www.youtube-nocookie.com/embed/" +
          abrir.getAttribute("data-trailer") + "?autoplay=1&rel=0");
      topo.hidden = true;
      player.hidden = false;
    });

    cartao.querySelector(".btn-fechar").addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      frame.src = "";
      player.hidden = true;
      topo.hidden = false;
    });

    cartao.querySelector(".btn-tela-cheia").addEventListener("click", function () {
      if (document.fullscreenEnabled && video.requestFullscreen) {
        video.requestFullscreen().catch(function () { /* o player do YouTube tem o próprio botão */ });
      }
    });
  });
})();
