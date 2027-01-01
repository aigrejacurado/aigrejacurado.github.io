// A Igreja — autenticação e permissões (protótipo no navegador).
// Áreas: "forja", "bae" e "admin". Administrador acessa tudo.
// Usuários criados ficam no localStorage deste navegador; para valer em
// todos os aparelhos é preciso um backend (Apps Script + planilha).
(function () {
  "use strict";

  var MASTER = {
    usuario: "HullBr",
    hash: "33af2aab55e12838994277760755099d7b33000487b4abf172e64883beaec6f5",
    permissoes: { forja: true, bae: true, enraizadas: true, admin: true },
    master: true
  };

  var CHAVE_USUARIOS = "aigreja_usuarios";
  var CHAVE_SESSAO = "aigreja_sessao";

  function normalizar(u) {
    if (!u.permissoes) {
      // Migra o formato antigo (papel: membro/admin/master)
      u.permissoes = {
        forja: true,
        bae: u.papel === "admin" || u.papel === "master",
        enraizadas: u.papel === "admin" || u.papel === "master",
        admin: u.papel === "admin" || u.papel === "master"
      };
      delete u.papel;
    }
    return u;
  }

  function lerUsuarios() {
    var lista = [];
    try { lista = JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || []; } catch (e) {}
    if (!lista.length) {
      // Migra usuários criados na primeira versão da Forja
      try { lista = JSON.parse(localStorage.getItem("aforja_usuarios")) || []; } catch (e) {}
    }
    return lista.map(normalizar);
  }
  function salvarUsuarios(lista) {
    localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(lista.map(normalizar)));
  }
  // Usuários padrão (valem em qualquer aparelho)
  var PADROES = [
    MASTER,
    { usuario: "george", hash: "a09036fe4e350d8ebb1474f886f86b4f098c4ea89ec1cd2bac8d3e681db52a91", padrao: true,
      permissoes: { forja: true, bae: true, enraizadas: true, admin: false } }
  ];
  function todosUsuarios() {
    var salvos = lerUsuarios();
    var removidos = [];
    try { removidos = JSON.parse(localStorage.getItem("aigreja_usuarios_removidos")) || []; }
    catch (e) {}
    var nomes = salvos.map(function (u) { return u.usuario.toLowerCase(); });
    var padroes = PADROES.filter(function (u) {
      return nomes.indexOf(u.usuario.toLowerCase()) < 0 &&
             removidos.indexOf(u.usuario.toLowerCase()) < 0;
    });
    return padroes.concat(salvos);
  }

  function acharUsuario(nome) {
    nome = (nome || "").trim().toLowerCase();
    var todos = todosUsuarios();
    for (var i = 0; i < todos.length; i++) {
      if (todos[i].usuario.toLowerCase() === nome) return todos[i];
    }
    return null;
  }

  function hashSenha(senha) {
    var dados = new TextEncoder().encode("a-forja:" + senha);
    return crypto.subtle.digest("SHA-256", dados).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    });
  }

  function emailDoUsuario(nome) {
    return (nome || "").trim().toLowerCase() + "@aigreja.local";
  }
  function guardarSessao(usuario) {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({
      usuario: usuario.usuario, permissoes: usuario.permissoes,
      master: !!usuario.master, padrao: !!usuario.padrao,
      firebase: !!usuario.firebase
    }));
    agendarLogoff();
    return usuario;
  }
  function entrarLocal(nome, senha) {
    var usuario = acharUsuario(nome);
    return hashSenha(senha).then(function (hash) {
      if (!usuario || usuario.hash !== hash) return null;
      return guardarSessao(usuario);
    });
  }
  function entrar(nome, senha) {
    // 1) Tenta o Firebase (usuários valem em qualquer aparelho)
    if (window.authIgreja && window.dbIgreja) {
      return authIgreja.signInWithEmailAndPassword(emailDoUsuario(nome), senha)
        .then(function (cred) {
          var chave = (nome || "").trim().toLowerCase();
          return dbIgreja.collection("usuarios").doc(chave).get()
            .then(function (doc) {
              var dados = doc.exists ? doc.data() : {};
              var usuario = guardarSessao({
                usuario: dados.usuario || nome.trim(),
                permissoes: dados.permissoes ||
                  { forja: false, bae: false, enraizadas: false, admin: false },
                firebase: true
              });
              if (dados.senhaTemporaria) {
                return exigirTrocaSenha(usuario, chave);
              }
              return usuario;
            });
        })
        .catch(function () { return null; });
    }
    return Promise.resolve(null);
  }

  function exigirTrocaSenha(usuario, chave) {
    return new Promise(function (resolve) {
      var fundo = document.createElement("div");
      fundo.style.cssText = "position:fixed;inset:0;background:rgba(3,39,46,.92);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem";
      fundo.innerHTML =
        '<form style="background:#fff;color:#063C46;border-radius:18px;padding:1.6rem;max-width:380px;width:100%;font-family:Inter,system-ui,sans-serif">' +
        '<h2 style="margin:0 0 .4rem">Defina sua nova senha</h2>' +
        '<p style="margin:0 0 1rem">Sua senha é temporária. Crie uma nova para continuar.</p>' +
        '<label>Nova senha<br><input id="troca-nova" type="password" autocomplete="new-password" style="width:100%;padding:.7rem;margin:.3rem 0 .8rem;border:1px solid #b9d6da;border-radius:10px"></label>' +
        '<label>Repita a nova senha<br><input id="troca-confirma" type="password" autocomplete="new-password" style="width:100%;padding:.7rem;margin:.3rem 0 .8rem;border:1px solid #b9d6da;border-radius:10px"></label>' +
        '<p id="troca-erro" style="color:#b3261e" hidden></p>' +
        '<button type="submit" style="width:100%;padding:.85rem;border:0;border-radius:999px;background:#063C46;color:#fff;font-weight:700;cursor:pointer">Salvar nova senha</button></form>';
      document.body.appendChild(fundo);
      fundo.querySelector("form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var nova = fundo.querySelector("#troca-nova").value;
        var conf = fundo.querySelector("#troca-confirma").value;
        var erro = fundo.querySelector("#troca-erro");
        function falhar(msg) { erro.textContent = msg; erro.hidden = false; }
        if (nova.length < 6) return falhar("A nova senha precisa de pelo menos 6 caracteres.");
        if (nova !== conf) return falhar("As senhas não conferem.");
        authIgreja.currentUser.updatePassword(nova)
          .then(function () {
            return dbIgreja.collection("usuarios").doc(chave)
              .set({ senhaTemporaria: false }, { merge: true });
          })
          .then(function () { fundo.remove(); resolve(usuario); })
          .catch(function () { falhar("Não consegui trocar. Saia, entre de novo e tente outra vez."); });
      });
    });
  }
  function sair() {
    sessionStorage.removeItem(CHAVE_SESSAO);
    if (window.authIgreja) authIgreja.signOut().catch(function () {});
  }
  function sessaoAtual() {
    try {
      var s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO));
      if (!s) return null;
      if (s.permissoes) return s;
      return acharUsuario(s.usuario);
    } catch (e) { return null; }
  }

  // --- Firebase: usuários e conteúdo na nuvem ---
  function sessaoFirebase() {
    return !!(window.authIgreja && authIgreja.currentUser);
  }
  function aguardarFirebase() {
    return new Promise(function (resolve) {
      if (!window.authIgreja) return resolve(false);
      if (authIgreja.currentUser) return resolve(true);
      var parar = authIgreja.onAuthStateChanged(function (u) {
        parar(); resolve(!!u);
      });
      setTimeout(function () { resolve(!!authIgreja.currentUser); }, 3000);
    });
  }
  function listarUsuariosFirebase() {
    if (!window.dbIgreja) return Promise.resolve([]);
    return dbIgreja.collection("usuarios").get().then(function (snap) {
      var lista = [];
      snap.forEach(function (doc) {
        var d = doc.data();
        lista.push({ usuario: d.usuario || doc.id, descricao: d.descricao || "", permissoes: d.permissoes, firebase: true });
      });
      return lista;
    }).catch(function () { return []; });
  }
  function criarUsuarioFirebase(nome, senha, permissoes, temporaria, descricao) {
    // App secundário para não deslogar o administrador
    var secundario = firebase.initializeApp(window.FIREBASE_CONFIG, "secundario-" + Date.now());
    return secundario.auth().createUserWithEmailAndPassword(emailDoUsuario(nome), senha)
      .then(function () { return secundario.auth().signOut(); })
      .then(function () { return secundario.delete(); })
      .then(function () {
        return dbIgreja.collection("usuarios").doc(nome.trim().toLowerCase())
          .set({ usuario: nome.trim(), descricao: descricao || "", permissoes: permissoes, senhaTemporaria: !!temporaria });
      });
  }
  function salvarPermissoesFirebase(nome, permissoes, descricao) {
    return dbIgreja.collection("usuarios").doc(nome.trim().toLowerCase())
      .set({ usuario: nome.trim(), descricao: descricao || "", permissoes: permissoes }, { merge: true });
  }
  function exigirTrocaSenhaFirebase(nome) {
    return dbIgreja.collection("usuarios").doc(nome.trim().toLowerCase())
      .set({ senhaTemporaria: true }, { merge: true });
  }
  function excluirUsuarioFirebase(nome) {
    return dbIgreja.collection("usuarios").doc(nome.trim().toLowerCase()).delete();
  }
  function listarConteudoFirebase(area) {
    if (!window.dbIgreja) return Promise.resolve(null);
    return dbIgreja.collection("conteudo").where("area", "==", area).get()
      .then(function (snap) {
        var itens = [];
        snap.forEach(function (doc) {
          var d = doc.data(); d.id = doc.id; itens.push(d);
        });
        itens.sort(function (a, b) { return (a.criadoEm || 0) - (b.criadoEm || 0); });
        return itens;
      }).catch(function () { return null; });
  }
  function salvarConteudoFirebase(item) {
    var dados = { area: item.area, tipo: item.tipo, titulo: item.titulo,
                  descricao: item.descricao || "", url: item.url || "",
                  criadoEm: item.criadoEm || Date.now() };
    if (item.id && item.id.length > 12) {
      return dbIgreja.collection("conteudo").doc(item.id).set(dados, { merge: true })
        .then(function () { return item.id; });
    }
    return dbIgreja.collection("conteudo").add(dados)
      .then(function (ref) { return ref.id; });
  }
  function excluirConteudoFirebase(id) {
    return dbIgreja.collection("conteudo").doc(id).delete();
  }
  function temPermissao(usuario, area) {
    return !!(usuario && usuario.permissoes &&
      (usuario.permissoes.admin || usuario.permissoes[area]));
  }

  // Logoff automático após 5 minutos de inatividade
  var TEMPO_INATIVIDADE = 5 * 60 * 1000;
  var temporizador = null;
  var ultimoReset = 0;
  function agendarLogoff() {
    if (!sessaoAtual()) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(function () {
      sair();
      alert("Sessão encerrada por inatividade (5 minutos). Faça login novamente.");
      location.reload();
    }, TEMPO_INATIVIDADE);
  }
  ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"].forEach(function (evento) {
    document.addEventListener(evento, function () {
      var agora = Date.now();
      if (agora - ultimoReset < 5000) return; // no máximo 1 reset a cada 5s
      ultimoReset = agora;
      agendarLogoff();
    }, { passive: true });
  });
  agendarLogoff();

  // Formulário preenchido e não salvo: avisa ao sair (nada fica no aparelho)
  var formularioSujo = false;
  document.addEventListener("input", function (ev) {
    if (ev.target.closest && ev.target.closest("#form-conteudo, #form-usuario, #form-filme")) {
      formularioSujo = true;
    }
  });
  document.addEventListener("submit", function () { formularioSujo = false; });
  window.addEventListener("beforeunload", function (ev) {
    if (formularioSujo) { ev.preventDefault(); ev.returnValue = ""; }
  });

  window.IgrejaAuth = {
    MASTER: MASTER,
    lerUsuarios: lerUsuarios,
    salvarUsuarios: salvarUsuarios,
    todosUsuarios: todosUsuarios,
    acharUsuario: acharUsuario,
    hashSenha: hashSenha,
    entrar: entrar,
    sair: sair,
    sessaoAtual: sessaoAtual,
    temPermissao: temPermissao,
    sessaoFirebase: sessaoFirebase,
    aguardarFirebase: aguardarFirebase,
    listarUsuariosFirebase: listarUsuariosFirebase,
    criarUsuarioFirebase: criarUsuarioFirebase,
    salvarPermissoesFirebase: salvarPermissoesFirebase,
    excluirUsuarioFirebase: excluirUsuarioFirebase,
    exigirTrocaSenhaFirebase: exigirTrocaSenhaFirebase,
    listarConteudoFirebase: listarConteudoFirebase,
    salvarConteudoFirebase: salvarConteudoFirebase,
    excluirConteudoFirebase: excluirConteudoFirebase
  };
})();
