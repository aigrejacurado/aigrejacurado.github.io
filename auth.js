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

  function entrar(nome, senha) {
    var usuario = acharUsuario(nome);
    return hashSenha(senha).then(function (hash) {
      if (!usuario || usuario.hash !== hash) return null;
      sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ usuario: usuario.usuario }));
      agendarLogoff();
      return usuario;
    });
  }
  function sair() { sessionStorage.removeItem(CHAVE_SESSAO); }
  function sessaoAtual() {
    try {
      var s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO));
      return s ? acharUsuario(s.usuario) : null;
    } catch (e) { return null; }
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
    temPermissao: temPermissao
  };
})();
