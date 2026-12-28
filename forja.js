// A Forja — acesso de membros (protótipo no navegador).
// ATENÇÃO: site estático não tem servidor; os usuários criados ficam
// salvos apenas neste navegador (localStorage) e a proteção é visual.
// Para acesso real de vários membros em aparelhos diferentes, ligar um
// backend (ex.: Apps Script + planilha, como o Controle de Passagens).

(function () {
  "use strict";

  var MASTER = {
    usuario: "HullBr",
    // SHA-256 de "a-forja:" + senha do master (a senha em si não fica no código)
    hash: "33af2aab55e12838994277760755099d7b33000487b4abf172e64883beaec6f5",
    papel: "master"
  };

  // Conteúdo da Forja: adicione vídeos/apostilas aqui.
  // { tipo: "video" | "apostila", titulo: "...", descricao: "...", url: "..." }
  var CONTEUDO = [];

  var CHAVE_USUARIOS = "aforja_usuarios";
  var CHAVE_SESSAO = "aforja_sessao";

  function lerUsuarios() {
    try { return JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || []; }
    catch (e) { return []; }
  }
  function salvarUsuarios(lista) {
    localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(lista));
  }

  function hashSenha(senha) {
    var dados = new TextEncoder().encode("a-forja:" + senha);
    return crypto.subtle.digest("SHA-256", dados).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    });
  }

  function acharUsuario(nome) {
    if (nome.toLowerCase() === MASTER.usuario.toLowerCase()) return MASTER;
    var lista = lerUsuarios();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].usuario.toLowerCase() === nome.toLowerCase()) return lista[i];
    }
    return null;
  }

  function ehAdmin(sessao) {
    return sessao && (sessao.papel === "master" || sessao.papel === "admin");
  }

  var elLogin = document.getElementById("forja-login");
  var elArea = document.getElementById("forja-area");
  var sessao = null;
  try { sessao = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)); } catch (e) { sessao = null; }

  function mostrarArea() {
    elLogin.hidden = true;
    elArea.hidden = false;
    document.getElementById("forja-quem").textContent = sessao.usuario;
    var rotulos = { master: "Master", admin: "Administrador", membro: "Membro" };
    document.getElementById("forja-papel").textContent = rotulos[sessao.papel] || sessao.papel;
    // Aba de usuários só aparece para master/administrador
    document.getElementById("aba-usuarios").hidden = !ehAdmin(sessao);
    if (!ehAdmin(sessao)) trocarAba("conteudo");
    montarConteudo();
    if (ehAdmin(sessao)) montarLista();
  }

  function montarConteudo() {
    var grade = document.getElementById("forja-conteudo");
    var vazio = document.getElementById("forja-vazio");
    grade.innerHTML = "";
    vazio.hidden = CONTEUDO.length > 0;
    CONTEUDO.forEach(function (item) {
      var cartao = document.createElement("article");
      cartao.className = "forja-cartao";
      var selo = item.tipo === "apostila" ? "Apostila" : "Vídeo";
      cartao.innerHTML =
        '<span class="forja-selo">' + selo + "</span>" +
        "<h3></h3><p></p>" +
        '<a class="botao botao-petroleo" target="_blank" rel="noopener">Abrir</a>';
      cartao.querySelector("h3").textContent = item.titulo;
      cartao.querySelector("p").textContent = item.descricao || "";
      cartao.querySelector("a").href = item.url;
      grade.appendChild(cartao);
    });
  }

  function montarLista() {
    var lista = document.getElementById("forja-lista");
    lista.innerHTML = "";
    var todos = [MASTER].concat(lerUsuarios());
    todos.forEach(function (u) {
      var li = document.createElement("li");
      var rotulos = { master: "Master", admin: "Administrador", membro: "Membro" };
      var texto = document.createElement("span");
      texto.textContent = u.usuario + " — " + (rotulos[u.papel] || u.papel);
      li.appendChild(texto);
      if (u.papel !== "master") {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "forja-remover";
        btn.textContent = "Remover";
        btn.addEventListener("click", function () {
          if (!confirm("Remover o usuário " + u.usuario + "?")) return;
          salvarUsuarios(lerUsuarios().filter(function (x) {
            return x.usuario.toLowerCase() !== u.usuario.toLowerCase();
          }));
          montarLista();
        });
        li.appendChild(btn);
      }
      lista.appendChild(li);
    });
  }

  function trocarAba(nome) {
    document.querySelectorAll(".forja-aba").forEach(function (aba) {
      aba.classList.toggle("ativa", aba.getAttribute("data-aba") === nome);
    });
    document.getElementById("painel-conteudo").hidden = nome !== "conteudo";
    document.getElementById("painel-usuarios").hidden = nome !== "usuarios";
  }
  document.querySelectorAll(".forja-aba").forEach(function (aba) {
    aba.addEventListener("click", function () {
      var nome = aba.getAttribute("data-aba");
      if (nome === "usuarios" && !ehAdmin(sessao)) return; // membro não acessa
      trocarAba(nome);
    });
  });

  document.getElementById("form-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nome = document.getElementById("login-usuario").value.trim();
    var senha = document.getElementById("login-senha").value;
    var erro = document.getElementById("login-erro");
    var usuario = acharUsuario(nome);
    hashSenha(senha).then(function (hash) {
      if (usuario && usuario.hash === hash) {
        sessao = { usuario: usuario.usuario, papel: usuario.papel };
        sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
        erro.hidden = true;
        mostrarArea();
      } else {
        erro.hidden = false;
      }
    });
  });

  document.getElementById("forja-sair").addEventListener("click", function () {
    sessao = null;
    sessionStorage.removeItem(CHAVE_SESSAO);
    elArea.hidden = true;
    elLogin.hidden = false;
    document.getElementById("form-login").reset();
  });

  document.getElementById("form-usuario").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!ehAdmin(sessao)) return; // só master/administrador cria usuários
    var nome = document.getElementById("novo-usuario").value.trim();
    var senha = document.getElementById("nova-senha").value;
    var papel = document.getElementById("novo-papel").value;
    var erro = document.getElementById("usuario-erro");
    var ok = document.getElementById("usuario-ok");
    erro.hidden = true; ok.hidden = true;
    if (!nome || !senha) return;
    if (acharUsuario(nome)) {
      erro.textContent = "Já existe um usuário com esse nome.";
      erro.hidden = false;
      return;
    }
    hashSenha(senha).then(function (hash) {
      var lista = lerUsuarios();
      lista.push({ usuario: nome, hash: hash, papel: papel });
      salvarUsuarios(lista);
      ok.textContent = "Usuário " + nome + " criado como " +
        (papel === "admin" ? "administrador" : "membro") + ".";
      ok.hidden = false;
      document.getElementById("form-usuario").reset();
      montarLista();
    });
  });

  if (sessao && acharUsuario(sessao.usuario)) mostrarArea();
})();
