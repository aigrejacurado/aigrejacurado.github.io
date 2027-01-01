// Filmes Indicados — cadeado interno de administração.
// Administrador adiciona, edita e remove filmes (inclusive os já
// publicados e as vagas "Em breve"). Alterações ficam neste navegador.
(function () {
  "use strict";
  var Auth = window.IgrejaAuth;
  var CHAVE = "aigreja_filmes_admin";
  var grade = document.querySelector(".filmes");
  var editando = null; // { tipo: "existente"|"personalizado", indice/id, cartao }

  function ler() {
    try {
      return JSON.parse(localStorage.getItem(CHAVE)) ||
        { personalizados: [], editados: {}, removidos: [] };
    } catch (e) { return { personalizados: [], editados: {}, removidos: [] }; }
  }
  function salvar(dados) { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  function ehAdmin() {
    var u = Auth.sessaoAtual();
    return !!(u && u.permissoes.admin);
  }

  function converterDrive(url) {
    var m = (url || "").match(/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) return "https://drive.google.com/file/d/" + m[1] + "/preview";
    var yt = (url || "").match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
    if (yt) return "https://www.youtube-nocookie.com/embed/" + yt[1] + "?rel=0";
    return url;
  }
  function limparHtml(html) {
    var doc = new DOMParser().parseFromString(html || "", "text/html");
    var permitidas = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1, P: 1, UL: 1, OL: 1, LI: 1, A: 1 };
    (function limpar(no) {
      Array.from(no.childNodes).forEach(function (filho) {
        if (filho.nodeType !== 1) return;
        if (filho.tagName === "DIV") {
          var p = document.createElement("p");
          p.innerHTML = filho.innerHTML;
          filho.replaceWith(p); limpar(p); return;
        }
        if (filho.tagName === "SPAN" || filho.tagName === "FONT") {
          var frag = document.createDocumentFragment();
          while (filho.firstChild) frag.appendChild(filho.firstChild);
          filho.replaceWith(frag); limpar(no); return;
        }
        if (!permitidas[filho.tagName]) {
          filho.replaceWith(document.createTextNode(" " + filho.textContent + " "));
          return;
        }
        Array.from(filho.attributes).forEach(function (attr) {
          var manter = filho.tagName === "A" && attr.name === "href" &&
                       /^https:\/\//i.test(attr.value);
          if (!manter) filho.removeAttribute(attr.name);
        });
        if (filho.tagName === "A") { filho.target = "_blank"; filho.rel = "noopener"; }
        limpar(filho);
      });
    })(doc.body);
    return doc.body.innerHTML.trim();
  }

  function ligarPlayer(cartao) {
    var abrir = cartao.querySelector("[data-embed], [data-trailer]");
    var topo = cartao.querySelector(".filme-topo");
    var player = cartao.querySelector(".player");
    var frame = cartao.querySelector("iframe");
    var temVideo = abrir && ((abrir.getAttribute("data-embed") || "").trim() ||
                             (abrir.getAttribute("data-trailer") || "").trim());
    if (!abrir) return;
    abrir.disabled = !temVideo;
    var rotulo = abrir.querySelector("span");
    if (rotulo) rotulo.textContent = temVideo ? "Assistir" : "Em breve";
    if (abrir.dataset.ligado) return;
    abrir.dataset.ligado = "1";
    abrir.addEventListener("click", function () {
      var url = abrir.getAttribute("data-embed") ||
        ("https://www.youtube-nocookie.com/embed/" +
          abrir.getAttribute("data-trailer") + "?autoplay=1&rel=0");
      frame.title = abrir.getAttribute("data-titulo") || "Filme";
      frame.src = url;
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
      var video = cartao.querySelector(".player-video");
      if (document.fullscreenEnabled && video.requestFullscreen) {
        video.requestFullscreen().catch(function () {});
      }
    });
  }

  function aplicarNoCartao(cartao, filme) {
    cartao.querySelector("h2").textContent = filme.titulo;
    var corpo = cartao.querySelector(".filme-corpo");
    corpo.querySelectorAll("p, .cartao-descricao").forEach(function (el) { el.remove(); });
    var desc = document.createElement("div");
    desc.className = "cartao-descricao";
    desc.innerHTML = limparHtml(filme.descricao);
    corpo.appendChild(desc);
    var abrir = cartao.querySelector("[data-embed], [data-trailer]");
    abrir.setAttribute("data-embed", filme.url || "");
    abrir.removeAttribute("data-trailer");
    abrir.setAttribute("data-titulo", filme.titulo);
    cartao.classList.toggle("filme-em-breve", !filme.url);
    ligarPlayer(cartao);
  }

  function dadosDoCartao(cartao) {
    var abrir = cartao.querySelector("[data-embed], [data-trailer]");
    var corpo = cartao.querySelector(".filme-corpo").cloneNode(true);
    var h2 = corpo.querySelector("h2"); if (h2) h2.remove();
    corpo.querySelectorAll(".filme-admin-acoes").forEach(function (el) { el.remove(); });
    return {
      titulo: cartao.querySelector("h2").textContent.trim(),
      descricao: corpo.innerHTML.trim(),
      url: abrir ? (abrir.getAttribute("data-embed") || "") : ""
    };
  }

  function cartaoPersonalizado(filme) {
    var cartao = document.createElement("article");
    cartao.className = "filme";
    cartao.innerHTML =
      '<div class="filme-topo"><button class="btn-assistir" type="button" data-embed="" data-titulo="">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>' +
      "<span>Assistir</span></button></div>" +
      '<div class="player" hidden><div class="player-barra">' +
      '<button class="btn-acao btn-tela-cheia" type="button">⛶ Tela cheia</button>' +
      '<button class="btn-acao btn-fechar" type="button">✕ Fechar</button></div>' +
      '<div class="player-video"><iframe title="" src="" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>' +
      '<div class="filme-corpo"><h2></h2></div>';
    aplicarNoCartao(cartao, filme);
    return cartao;
  }

  function botoesAdmin(cartao, ref) {
    var corpo = cartao.querySelector(".filme-corpo");
    var caixa = document.createElement("div");
    caixa.className = "filme-admin-acoes";
    var editar = document.createElement("button");
    editar.type = "button"; editar.className = "admin-editar"; editar.textContent = "Editar";
    editar.addEventListener("click", function () { iniciarEdicao(cartao, ref); });
    var remover = document.createElement("button");
    remover.type = "button"; remover.className = "forja-remover"; remover.textContent = "Remover";
    remover.addEventListener("click", function () {
      var titulo = cartao.querySelector("h2").textContent.trim();
      if (!confirm('Remover "' + titulo + '" da página?')) return;
      if (!Auth.sessaoFirebase()) {
        alert("Entre como Douglas (administrador da nuvem) para excluir.");
        return;
      }
      if (ref.tipo === "existente") {
        Auth.salvarConteudoFirebase({
          area: "filmes", tipo: "fixo-removido-" + ref.indice,
          titulo: titulo, descricao: "", url: ""
        }).then(carregarNuvem);
      } else {
        Auth.excluirConteudoFirebase(ref.id).then(carregarNuvem);
      }
      cartao.remove();
      if (editando && editando.cartao === cartao) cancelarEdicao();
    });
    caixa.appendChild(editar);
    caixa.appendChild(remover);
    corpo.appendChild(caixa);
  }

  var filmesNuvem = null;
  function carregarNuvem() {
    if (!window.dbIgreja) return;
    Auth.listarConteudoFirebase("filmes").then(function (itens) {
      if (itens) { filmesNuvem = itens; montar(); }
    });
  }
  var fixosOriginais = Array.from(
    grade.querySelectorAll(".filme:not(.filme-personalizado)")
  ).map(function (cartao) { return cartao.cloneNode(true); });

  function montar() {
    var nuvem = filmesNuvem || [];
    var editados = {}, removidos = [], personalizados = [];
    nuvem.forEach(function (item) {
      var m;
      if ((m = /^fixo-(\d+)$/.exec(item.tipo || ""))) editados[m[1]] = item;
      else if ((m = /^fixo-removido-(\d+)$/.exec(item.tipo || ""))) removidos.push(Number(m[1]));
      else personalizados.push(item);
    });
    grade.innerHTML = "";
    fixosOriginais.forEach(function (original, indice) {
      if (removidos.indexOf(indice) >= 0) return;
      var cartao = original.cloneNode(true);
      grade.appendChild(cartao);
      if (editados[indice]) aplicarNoCartao(cartao, editados[indice]);
      else ligarPlayer(cartao);
      if (ehAdmin()) botoesAdmin(cartao, { tipo: "existente", indice: indice,
                                          id: editados[indice] ? editados[indice].id : null });
    });
    personalizados.forEach(function (filme) {
      var cartao = cartaoPersonalizado(filme);
      cartao.classList.add("filme-personalizado");
      grade.appendChild(cartao);
      if (ehAdmin()) botoesAdmin(cartao, { tipo: "personalizado", id: filme.id });
    });
    document.getElementById("form-filme").hidden = !ehAdmin();
  }

  function iniciarEdicao(cartao, ref) {
    editando = { tipo: ref.tipo, indice: ref.indice, id: ref.id, cartao: cartao };
    var filme = dadosDoCartao(cartao);
    document.getElementById("filme-form-titulo").textContent = "Editar filme";
    document.getElementById("filme-titulo").value =
      cartao.classList.contains("filme-em-breve") && ref.tipo === "existente" ? "" : filme.titulo;
    document.getElementById("filme-descricao").innerHTML = limparHtml(filme.descricao);
    document.getElementById("filme-url").value = filme.url;
    document.getElementById("filme-salvar").textContent = "Salvar na nuvem";
    document.getElementById("filme-cancelar").hidden = false;
    document.getElementById("form-filme").scrollIntoView({ behavior: "smooth" });
  }
  function cancelarEdicao() {
    editando = null;
    document.getElementById("form-filme").reset();
    document.getElementById("filme-descricao").innerHTML = "";
    document.getElementById("filme-form-titulo").textContent = "Adicionar filme";
    document.getElementById("filme-salvar").textContent = "Salvar na nuvem";
    document.getElementById("filme-cancelar").hidden = true;
  }
  document.getElementById("filme-cancelar").addEventListener("click", cancelarEdicao);

  document.getElementById("form-filme").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!ehAdmin()) return;
    var titulo = document.getElementById("filme-titulo").value.trim();
    var descricao = limparHtml(document.getElementById("filme-descricao").innerHTML);
    var urlBruta = document.getElementById("filme-url").value.trim();
    var erro = document.getElementById("filme-erro");
    var ok = document.getElementById("filme-ok");
    erro.hidden = true; ok.hidden = true;
    if (!titulo || (urlBruta && !/^https:\/\//i.test(urlBruta))) {
      erro.textContent = "Informe o título e um link válido (https://), ou deixe o link em branco para vaga Em breve.";
      erro.hidden = false;
      return;
    }
    if (!Auth.sessaoFirebase()) {
      erro.textContent = "Entre como Douglas (administrador da nuvem) para salvar. Nada é salvo neste aparelho.";
      erro.hidden = false;
      return;
    }
    var itemNuvem = {
      id: editando && editando.id && editando.id.length > 12 ? editando.id : null,
      area: "filmes",
      tipo: editando && editando.tipo === "existente" ? "fixo-" + editando.indice : "video",
      titulo: titulo,
      descricao: descricao, url: converterDrive(urlBruta)
    };
    Auth.salvarConteudoFirebase(itemNuvem).then(function () {
      ok.textContent = 'Filme "' + titulo + '" salvo e sincronizado com a nuvem.';
      ok.hidden = false;
      cancelarEdicao();
      carregarNuvem();
    }).catch(function () {
      erro.textContent = "Não consegui salvar na nuvem. Confira a conexão e tente de novo — nada foi salvo neste aparelho.";
      erro.hidden = false;
    });
  });

  // Cadeado: abre login (ou o formulário, se já for administrador)
  document.getElementById("filmes-cadeado").addEventListener("click", function () {
    if (ehAdmin()) {
      document.getElementById("form-filme").hidden = false;
      document.getElementById("form-filme").scrollIntoView({ behavior: "smooth" });
    } else {
      var login = document.getElementById("filmes-login");
      login.hidden = !login.hidden;
      if (!login.hidden) login.scrollIntoView({ behavior: "smooth" });
    }
  });
  document.getElementById("form-filmes-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    Auth.entrar(
      document.getElementById("filmes-usuario").value,
      document.getElementById("filmes-senha").value
    ).then(function (usuario) {
      var erro = document.getElementById("filmes-login-erro");
      if (!usuario || !usuario.permissoes.admin) { erro.hidden = false; return; }
      erro.hidden = true;
      document.getElementById("filmes-login").hidden = true;
      montar();
      document.getElementById("form-filme").scrollIntoView({ behavior: "smooth" });
    });
  });
  document.getElementById("filmes-sair").addEventListener("click", function () {
    Auth.sair();
    location.reload();
  });

  document.querySelectorAll(".editor-barra button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var cmd = btn.getAttribute("data-cmd");
      document.getElementById("filme-descricao").focus();
      if (cmd === "createLink") {
        var url = prompt("Endereço do link (https://...):");
        if (url && /^https:\/\//i.test(url)) document.execCommand("createLink", false, url);
      } else {
        document.execCommand(cmd, false, null);
      }
    });
  });

  montar();
  carregarNuvem();
  Auth.restaurarSessao().then(function () { montar(); });
})();
