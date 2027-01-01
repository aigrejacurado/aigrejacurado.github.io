// A Igreja — autenticação e permissões (Firebase).
// A sessão só existe depois do login no Firebase e as permissões são
// buscadas no Firestore a cada abertura de página. Nada de usuários,
// senhas ou permissões guardados no navegador: o que estiver no
// sessionStorage/localStorage não concede acesso a área nenhuma.
(function () {
  "use strict";

  var sessaoMemoria = null;

  // Limpa resquícios das versões antigas (login local) deste navegador.
  try {
    localStorage.removeItem("aigreja_usuarios");
    localStorage.removeItem("aforja_usuarios");
    localStorage.removeItem("aigreja_usuarios_removidos");
    sessionStorage.removeItem("aigreja_sessao");
  } catch (e) {}

  function emailDoUsuario(nome) {
    return (nome || "").trim().toLowerCase() + "@aigreja.local";
  }
  function chaveDoEmail(email) {
    return (email || "").split("@")[0].toLowerCase();
  }
  function guardarSessao(usuario) {
    sessaoMemoria = usuario;
    agendarLogoff();
    return usuario;
  }
  function sessaoAtual() {
    return sessaoMemoria;
  }

  function carregarPermissoes(chave, nomeDigitado) {
    return dbIgreja.collection("usuarios").doc(chave).get()
      .then(function (doc) {
        if (!doc.exists) return null;
        var dados = doc.data();
        var usuario = guardarSessao({
          usuario: dados.usuario || nomeDigitado || chave,
          permissoes: dados.permissoes ||
            { forja: false, bae: false, enraizadas: false, editor: false, admin: false },
          firebase: true
        });
        if (dados.senhaTemporaria) {
          return exigirTrocaSenha(usuario, chave);
        }
        return usuario;
      });
  }

  function entrar(nome, senha) {
    if (!window.authIgreja || !window.dbIgreja) return Promise.resolve(null);
    // Sessão só nesta aba do navegador: fechou a aba, precisa logar de novo.
    return authIgreja.setPersistence(firebase.auth.Auth.Persistence.SESSION)
      .catch(function () {})
      .then(function () {
        return authIgreja.signInWithEmailAndPassword(emailDoUsuario(nome), senha);
      })
      .then(function () {
        return carregarPermissoes((nome || "").trim().toLowerCase(), nome.trim());
      })
      .then(function (usuario) {
        if (!usuario) {
          // Conta existe no Authentication, mas sem cadastro/permissões:
          // não concede acesso e encerra a sessão.
          return authIgreja.signOut().catch(function () {}).then(function () {
            return null;
          });
        }
        return usuario;
      })
      .catch(function () { return null; });
  }

  // Restaura a sessão ao abrir uma página: confirma o login no Firebase
  // e busca as permissões atuais no Firestore (nunca do navegador).
  function restaurarSessao() {
    if (sessaoMemoria) return Promise.resolve(sessaoMemoria);
    if (!window.authIgreja || !window.dbIgreja) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var parar = authIgreja.onAuthStateChanged(function (user) {
        parar();
        if (!user) return resolve(null);
        carregarPermissoes(chaveDoEmail(user.email))
          .then(function (usuario) {
            if (!usuario) {
              return authIgreja.signOut().catch(function () {})
                .then(function () { resolve(null); });
            }
            resolve(usuario);
          })
          .catch(function () { resolve(null); });
      });
      setTimeout(function () { resolve(sessaoMemoria); }, 5000);
    });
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
        if (nova.length < 10) return falhar("A nova senha precisa de pelo menos 10 caracteres.");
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
    sessaoMemoria = null;
    try { sessionStorage.removeItem("aigreja_sessao"); } catch (e) {}
    if (window.authIgreja) authIgreja.signOut().catch(function () {});
  }

  // --- Firebase: usuários e conteúdo na nuvem ---
  function sessaoFirebase() {
    return !!(window.authIgreja && authIgreja.currentUser);
  }
  function aguardarFirebase() {
    return restaurarSessao().then(function (usuario) { return !!usuario; });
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
    var uid = null;
    return secundario.auth().createUserWithEmailAndPassword(emailDoUsuario(nome), senha)
      .then(function (cred) { uid = cred.user.uid; return secundario.auth().signOut(); })
      .then(function () { return secundario.delete(); })
      .then(function () {
        return dbIgreja.collection("usuarios").doc(nome.trim().toLowerCase())
          .set({ usuario: nome.trim(), descricao: descricao || "", permissoes: permissoes, senhaTemporaria: !!temporaria, uid: uid });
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
  // Gestão de usuários é exclusiva do Douglas, mesmo para quem tem
  // permissão de Administrador (que edita o conteúdo do site).
  function podeGerenciarUsuarios(usuario) {
    return !!(usuario && usuario.permissoes && usuario.permissoes.admin &&
      (usuario.usuario || "").trim().toLowerCase() === "douglas");
  }
  // Editor altera vídeos, apostilas e filmes em todas as áreas,
  // mas não cria nem altera usuários (isso é só do Douglas).
  function podeEditarConteudo(usuario) {
    return !!(usuario && usuario.permissoes &&
      (usuario.permissoes.admin || usuario.permissoes.editor));
  }
  function temPermissao(usuario, area) {
    return !!(usuario && usuario.permissoes &&
      (usuario.permissoes.admin || usuario.permissoes.editor ||
       usuario.permissoes[area]));
  }

  // Logoff automático após 5 minutos de inatividade
  var TEMPO_INATIVIDADE = 5 * 60 * 1000;
  var temporizador = null;
  var ultimoReset = 0;
  function agendarLogoff() {
    if (!sessaoMemoria) return;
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
    entrar: entrar,
    sair: sair,
    sessaoAtual: sessaoAtual,
    restaurarSessao: restaurarSessao,
    temPermissao: temPermissao,
    podeGerenciarUsuarios: podeGerenciarUsuarios,
    podeEditarConteudo: podeEditarConteudo,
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
