// Área restrita (Forja / BAE): só após autenticação e com a permissão
// da área (Administrador acessa qualquer uma). Vídeos tocam no player
// embutido; apostilas abrem em nova aba. Vagas sem URL mostram "Em breve".
(function () {
  "use strict";
  var area = document.currentScript.getAttribute("data-area"); // "forja" | "bae"
  var Auth = window.IgrejaAuth;

  // Para publicar: preencha titulo, descricao e url da vaga.
  // Vídeo: url do Drive em /preview ou do YouTube em /embed.
  // Apostila: link do PDF/Drive.
  function vagas(tipo, rotulo, qtd) {
    var lista = [];
    for (var i = 1; i <= qtd; i++) {
      lista.push({ tipo: tipo, titulo: rotulo + " " + i + " — em breve", descricao: "", url: "" });
    }
    return lista;
  }
  var CONTEUDOS = {
    forja: { videos: vagas("video", "Vídeo de treinamento", 6),
             apostilas: vagas("apostila", "Apostila", 6) },
    bae:   { videos: vagas("video", "Vídeo da aula", 6),
             apostilas: vagas("apostila", "Apostila", 6) }
  };
  var CONTEUDO = CONTEUDOS[area] || { videos: [], apostilas: [] };

  var elLogin = document.getElementById(area + "-login");
  var elArea = document.getElementById(area + "-area");

  function rotuloPermissoes(u) {
    if (u.permissoes.admin) return "Administrador";
    var partes = [];
    if (u.permissoes.forja) partes.push("Forja");
    if (u.permissoes.bae) partes.push("BAE");
    return partes.join(" + ") || "Sem áreas";
  }

  function cartao(item) {
    var el = document.createElement("article");
    el.className = "forja-cartao" + (item.url ? "" : " area-em-breve");
    var selo = item.tipo === "apostila" ? "Apostila" : "Vídeo";
    el.innerHTML =
      '<span class="forja-selo">' + selo + "</span>" +
      "<h3></h3><p></p>" +
      '<div class="player" hidden><div class="player-video">' +
      '<iframe src="" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
      "</div></div>";
    el.querySelector("h3").textContent = item.titulo;
    el.querySelector("p").textContent = item.descricao ||
      (item.url ? "" : "Em breve, novidades por aqui!");

    var botao = document.createElement(item.tipo === "apostila" && item.url ? "a" : "button");
    botao.className = "botao botao-petroleo";
    if (!item.url) {
      botao.textContent = "Em breve";
      botao.disabled = true;
    } else if (item.tipo === "apostila") {
      botao.textContent = "Abrir apostila";
      botao.href = item.url;
      botao.target = "_blank";
      botao.rel = "noopener";
    } else {
      botao.type = "button";
      botao.textContent = "▶ Assistir";
      botao.addEventListener("click", function () {
        var player = el.querySelector(".player");
        var frame = el.querySelector("iframe");
        if (player.hidden) {
          frame.title = item.titulo;
          frame.src = item.url;
          player.hidden = false;
          botao.textContent = "✕ Fechar";
        } else {
          frame.src = "";
          player.hidden = true;
          botao.textContent = "▶ Assistir";
        }
      });
    }
    el.appendChild(botao);
    return el;
  }

  function montar(idGrade, itens) {
    var grade = document.getElementById(idGrade);
    grade.innerHTML = "";
    itens.forEach(function (item) { grade.appendChild(cartao(item)); });
  }

  function mostrarArea(usuario) {
    elLogin.hidden = true;
    elArea.hidden = false;
    document.getElementById(area + "-quem").textContent = usuario.usuario;
    document.getElementById(area + "-papel").textContent = rotuloPermissoes(usuario);
    montar(area + "-videos", CONTEUDO.videos);
    montar(area + "-apostilas", CONTEUDO.apostilas);
  }

  function tentarMostrar(usuario) {
    if (usuario && Auth.temPermissao(usuario, area)) {
      mostrarArea(usuario);
      return true;
    }
    return false;
  }

  document.getElementById("form-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var erro = document.getElementById("login-erro");
    var semPermissao = document.getElementById("login-sem-permissao");
    erro.hidden = true; semPermissao.hidden = true;
    Auth.entrar(
      document.getElementById("login-usuario").value,
      document.getElementById("login-senha").value
    ).then(function (usuario) {
      if (!usuario) { erro.hidden = false; return; }
      if (!tentarMostrar(usuario)) semPermissao.hidden = false;
    });
  });

  document.getElementById(area + "-sair").addEventListener("click", function () {
    Auth.sair();
    elArea.hidden = true;
    elLogin.hidden = false;
    document.getElementById("form-login").reset();
  });

  tentarMostrar(Auth.sessaoAtual());
})();
