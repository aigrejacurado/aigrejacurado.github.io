// Área restrita (Forja / BAE): exige login e permissão da área.
// Administrador acessa qualquer área.
(function () {
  "use strict";
  var area = document.currentScript.getAttribute("data-area"); // "forja" | "bae"
  var Auth = window.IgrejaAuth;

  // Conteúdo de cada área: { tipo: "video"|"apostila", titulo, descricao, url }
  var CONTEUDOS = { forja: [], bae: [] };
  var CONTEUDO = CONTEUDOS[area] || [];

  var elLogin = document.getElementById(area + "-login");
  var elArea = document.getElementById(area + "-area");

  function rotuloPermissoes(u) {
    if (u.permissoes.admin) return "Administrador";
    var partes = [];
    if (u.permissoes.forja) partes.push("Forja");
    if (u.permissoes.bae) partes.push("BAE");
    return partes.join(" + ") || "Sem áreas";
  }

  function mostrarArea(usuario) {
    elLogin.hidden = true;
    elArea.hidden = false;
    document.getElementById(area + "-quem").textContent = usuario.usuario;
    document.getElementById(area + "-papel").textContent = rotuloPermissoes(usuario);
    var grade = document.getElementById(area + "-conteudo");
    var vazio = document.getElementById(area + "-vazio");
    grade.innerHTML = "";
    vazio.hidden = CONTEUDO.length > 0;
    CONTEUDO.forEach(function (item) {
      var cartao = document.createElement("article");
      cartao.className = "forja-cartao";
      cartao.innerHTML =
        '<span class="forja-selo">' + (item.tipo === "apostila" ? "Apostila" : "Vídeo") + "</span>" +
        "<h3></h3><p></p>" +
        '<a class="botao botao-petroleo" target="_blank" rel="noopener">Abrir</a>';
      cartao.querySelector("h3").textContent = item.titulo;
      cartao.querySelector("p").textContent = item.descricao || "";
      cartao.querySelector("a").href = item.url;
      grade.appendChild(cartao);
    });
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
    var nome = document.getElementById("login-usuario").value;
    var senha = document.getElementById("login-senha").value;
    var erro = document.getElementById("login-erro");
    var semPermissao = document.getElementById("login-sem-permissao");
    erro.hidden = true; semPermissao.hidden = true;
    Auth.entrar(nome, senha).then(function (usuario) {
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
