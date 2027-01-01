// Área restrita (Forja / BAI): só após autenticação e com a permissão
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
      lista.push({ id: "vaga-" + tipo + "-" + i, tipo: tipo,
                   titulo: rotulo + " " + i + " — em breve", descricao: "", url: "" });
    }
    return lista;
  }
  var CONTEUDOS = {
    forja: { videos: vagas("video", "Vídeo de treinamento", 1),
             apostilas: vagas("apostila", "Apostila", 1) },
    bae:   { videos: vagas("video", "Vídeo da aula", 1),
             apostilas: vagas("apostila", "Apostila", 1) },
    enraizadas: { videos: vagas("video", "Vídeo", 1),
                  apostilas: vagas("apostila", "Apostila", 1) }
  };
  var CONTEUDO = CONTEUDOS[area] || { videos: [], apostilas: [] };
  var CHAVE_CONTEUDO = "aigreja_conteudo_" + area;
  var usuarioAtual = null;
  var editandoItem = null;

  function lerPersonalizados() {
    try { return JSON.parse(localStorage.getItem(CHAVE_CONTEUDO)) || []; }
    catch (e) { return []; }
  }
  function salvarPersonalizados(lista) {
    localStorage.setItem(CHAVE_CONTEUDO, JSON.stringify(lista));
  }
  var CHAVE_REMOVIDOS = "aigreja_removidos_" + area;
  function lerRemovidos() {
    try { return JSON.parse(localStorage.getItem(CHAVE_REMOVIDOS)) || []; }
    catch (e) { return []; }
  }
  // Mantém só formatação segura na descrição (negrito, itálico etc.)
  function limparHtml(html) {
    var doc = new DOMParser().parseFromString(html || "", "text/html");
    var permitidas = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1, P: 1, UL: 1, OL: 1, LI: 1, A: 1 };
    (function limpar(no) {
      Array.from(no.childNodes).forEach(function (filho) {
        if (filho.nodeType === 1) {
          if (filho.tagName === "DIV") {
            // Editor gera DIV por linha: vira parágrafo, mantendo as quebras
            var paragrafo = document.createElement("p");
            paragrafo.innerHTML = filho.innerHTML;
            filho.replaceWith(paragrafo);
            limpar(paragrafo);
            return;
          }
          if (filho.tagName === "SPAN" || filho.tagName === "FONT") {
            // Mantém o conteúdo formatado dentro do span, sem perder espaços
            var frag = document.createDocumentFragment();
            while (filho.firstChild) frag.appendChild(filho.firstChild);
            filho.replaceWith(frag);
            limpar(no);
            return;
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
        }
      });
    })(doc.body);
    return doc.body.innerHTML.trim();
  }
  // Converte link de compartilhamento do Drive para incorporação
  function converterDrive(url, tipo) {
    var m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) {
      return tipo === "video"
        ? "https://drive.google.com/file/d/" + m[1] + "/preview"
        : "https://drive.google.com/file/d/" + m[1] + "/view";
    }
    var yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
    if (yt && tipo === "video") return "https://www.youtube-nocookie.com/embed/" + yt[1] + "?rel=0";
    return url;
  }

  var elLogin = document.getElementById(area + "-login");
  var elArea = document.getElementById(area + "-area");

  function rotuloPermissoes(u) {
    if (u.permissoes.admin) return "Administrador";
    if (u.permissoes.editor) return "Editor";
    var partes = [];
    if (u.permissoes.forja) partes.push("Forja");
    if (u.permissoes.bae) partes.push("BAI");
    if (u.permissoes.enraizadas) partes.push("Enraizadas");
    return partes.join(" + ") || "Sem áreas";
  }

  function cartao(item) {
    var el = document.createElement("article");
    el.className = "forja-cartao" + (item.url ? "" : " area-em-breve");
    var selo = item.tipo === "apostila" ? "Apostila" : "Vídeo";
    el.innerHTML =
      '<span class="forja-selo">' + selo + "</span>" +
      "<h3></h3><div class=\"cartao-descricao\"></div>" +
      '<div class="player" hidden><div class="player-video">' +
      '<iframe src="" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
      "</div></div>";
    el.querySelector("h3").textContent = item.titulo;
    var desc = el.querySelector(".cartao-descricao");
    if (item.descricao) desc.innerHTML = limparHtml(item.descricao);
    else desc.textContent = item.url ? "" : "Em breve, novidades por aqui!";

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
    if (usuarioAtual && Auth.podeEditarConteudo(usuarioAtual)) {
      var editar = document.createElement("button");
      editar.type = "button";
      editar.className = "admin-editar area-remover";
      editar.textContent = "Editar";
      editar.addEventListener("click", function () { iniciarEdicao(item); });
      el.appendChild(editar);
      var remover = document.createElement("button");
      remover.type = "button";
      remover.className = "forja-remover area-remover";
      remover.textContent = "Remover";
      remover.addEventListener("click", function () {
        if (!confirm("Remover \"" + item.titulo + "\" da página?")) return;
        if (item.nuvem) {
          Auth.excluirConteudoFirebase(item.id).then(function () {
            conteudoNuvem = conteudoNuvem.filter(function (x) { return x.id !== item.id; });
            mostrarArea(usuarioAtual);
          });
          return;
        }
        alert("Só é possível remover itens salvos na nuvem. Esta é uma vaga \"Em breve\" fixa da página.");
      });
      el.appendChild(remover);
    }
    return el;
  }

  function montar(idGrade, itens) {
    var grade = document.getElementById(idGrade);
    grade.innerHTML = "";
    itens.forEach(function (item) { grade.appendChild(cartao(item)); });
  }

  var conteudoNuvem = []; // itens do Firebase (null = ainda não carregou)
  function carregarNuvem() {
    return Auth.aguardarFirebase().then(function (logado) {
      if (!logado) return null;
      return Auth.listarConteudoFirebase(area);
    }).then(function (itens) {
      if (itens) {
        conteudoNuvem = itens.map(function (x) {
          x.personalizado = true; x.nuvem = true; return x;
        });
        if (usuarioAtual) mostrarArea(usuarioAtual);
      }
    });
  }

  function mostrarArea(usuario) {
    usuarioAtual = usuario;
    elLogin.hidden = true;
    elArea.hidden = false;
    // Formulário de adicionar conteúdo: Editor ou Administrador
    document.getElementById("form-conteudo").hidden = !Auth.podeEditarConteudo(usuario);
    document.getElementById(area + "-quem").textContent = usuario.usuario;
    document.getElementById(area + "-papel").textContent = rotuloPermissoes(usuario);
    var personalizados = conteudoNuvem;
    var removidos = [];
    var vagasVideos = CONTEUDO.videos.filter(function (x) { return removidos.indexOf(x.id) < 0; });
    var vagasApostilas = CONTEUDO.apostilas.filter(function (x) { return removidos.indexOf(x.id) < 0; });
    var videos = personalizados.filter(function (x) { return x.tipo === "video"; });
    var apostilas = personalizados.filter(function (x) { return x.tipo === "apostila"; });
    montar(area + "-videos", videos.concat(vagasVideos.slice(videos.length)));
    montar(area + "-apostilas", apostilas.concat(vagasApostilas.slice(apostilas.length)));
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

  function iniciarEdicao(item) {
    editandoItem = item;
    document.getElementById("conteudo-form-titulo").textContent = "Editar vídeo ou apostila";
    document.getElementById("conteudo-tipo").value = item.tipo;
    document.getElementById("conteudo-titulo").value =
      item.personalizado ? item.titulo : "";
    document.getElementById("conteudo-descricao").innerHTML =
      item.descricao ? limparHtml(item.descricao) : "";
    document.getElementById("conteudo-url").value = item.url || "";
    document.getElementById("conteudo-salvar").textContent = "Salvar na nuvem";
    document.getElementById("conteudo-cancelar").hidden = false;
    document.getElementById("form-conteudo").scrollIntoView({ behavior: "smooth" });
  }
  function cancelarEdicaoConteudo() {
    editandoItem = null;
    document.getElementById("form-conteudo").reset();
    document.getElementById("conteudo-descricao").innerHTML = "";
    document.getElementById("conteudo-form-titulo").textContent = "Adicionar vídeo ou apostila";
    document.getElementById("conteudo-salvar").textContent = "Salvar na nuvem";
    document.getElementById("conteudo-cancelar").hidden = true;
  }
  document.getElementById("conteudo-cancelar")
    .addEventListener("click", cancelarEdicaoConteudo);

  document.getElementById("form-conteudo").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!usuarioAtual || !Auth.podeEditarConteudo(usuarioAtual)) return;
    var tipo = document.getElementById("conteudo-tipo").value;
    var titulo = document.getElementById("conteudo-titulo").value.trim();
    var descricao = limparHtml(document.getElementById("conteudo-descricao").innerHTML);
    var urlBruta = document.getElementById("conteudo-url").value.trim();
    var erro = document.getElementById("conteudo-erro");
    var ok = document.getElementById("conteudo-ok");
    erro.hidden = true; ok.hidden = true;
    if (!titulo || !/^https:\/\//i.test(urlBruta)) {
      erro.textContent = "Informe o título e um link válido (começando com https://).";
      erro.hidden = false;
      return;
    }
    var lista = lerPersonalizados();
    var registro = {
      id: editandoItem && editandoItem.personalizado
        ? editandoItem.id : Date.now().toString(36),
      tipo: tipo,
      titulo: titulo,
      descricao: descricao,
      url: converterDrive(urlBruta, tipo),
      personalizado: true
    };
    if (editandoItem && editandoItem.personalizado) {
      lista = lista.map(function (x) { return x.id === registro.id ? registro : x; });
    } else {
      if (editandoItem) {
        // Editando uma vaga "Em breve": ela sai e entra o item editado
        var removidos = lerRemovidos();
        removidos.push(editandoItem.id);
        localStorage.setItem(CHAVE_REMOVIDOS, JSON.stringify(removidos));
      }
      lista.push(registro);
    }
    if (!Auth.sessaoFirebase()) {
      erro.textContent = "Entre com um usuário Editor ou Administrador para salvar. Nada é salvo neste aparelho.";
      erro.hidden = false;
      return;
    }
    var itemNuvem = {
      id: editandoItem && editandoItem.nuvem ? editandoItem.id : null,
      area: area, tipo: tipo, titulo: titulo, descricao: descricao,
      url: converterDrive(urlBruta, tipo),
      criadoEm: editandoItem && editandoItem.criadoEm ? editandoItem.criadoEm : Date.now()
    };
    Auth.salvarConteudoFirebase(itemNuvem).then(function () {
      ok.textContent = (tipo === "video" ? "Vídeo" : "Apostila") + " \"" + titulo +
        "\" salvo e sincronizado com a nuvem.";
      ok.hidden = false;
      cancelarEdicaoConteudo();
      conteudoNuvem = [];
      carregarNuvem();
    }).catch(function () {
      erro.textContent = "Não consegui salvar na nuvem. Confira a conexão e tente de novo — nada foi salvo neste aparelho.";
      erro.hidden = false;
    });
  });

  document.querySelectorAll(".editor-barra button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var cmd = btn.getAttribute("data-cmd");
      document.getElementById("conteudo-descricao").focus();
      if (cmd === "createLink") {
        var url = prompt("Endereço do link (https://...):");
        if (url && /^https:\/\//i.test(url)) document.execCommand("createLink", false, url);
      } else {
        document.execCommand(cmd, false, null);
      }
    });
  });

  // Abas Vídeos / Apostilas
  document.querySelectorAll(".area-aba").forEach(function (aba) {
    aba.addEventListener("click", function () {
      document.querySelectorAll(".area-aba").forEach(function (outra) {
        outra.classList.toggle("ativa", outra === aba);
        outra.setAttribute("aria-selected", outra === aba ? "true" : "false");
      });
      var videos = aba.getAttribute("data-aba") === "videos";
      document.getElementById(area + "-videos").hidden = !videos;
      document.getElementById(area + "-apostilas").hidden = videos;
    });
  });

  Auth.restaurarSessao().then(function (usuario) {
    tentarMostrar(usuario);
    carregarNuvem();
  });
})();
