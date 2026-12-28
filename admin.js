// Área Administrativa — gestão de usuários (só permissão Administrador).
(function () {
  "use strict";
  var Auth = window.IgrejaAuth;
  var elLogin = document.getElementById("admin-login");
  var elArea = document.getElementById("admin-area");
  var editando = null; // nome do usuário em edição

  function rotulo(u) {
    if (u.master) return "Administrador (padrão)";
    var partes = [];
    if (u.permissoes.forja) partes.push("Forja");
    if (u.permissoes.bae) partes.push("BAI");
    if (u.permissoes.enraizadas) partes.push("As Enraizadas");
    if (u.permissoes.admin) partes.push("Administrador");
    return partes.join(" + ") || "Sem permissões";
  }

  function mostrarArea(usuario) {
    elLogin.hidden = true;
    elArea.hidden = false;
    document.getElementById("admin-quem").textContent = usuario.usuario;
    document.getElementById("admin-papel").textContent = "Administrador";
    montarLista();
  }

  var usuariosNuvem = [];
  function montarLista() {
    Auth.aguardarFirebase().then(function (logado) {
      if (!logado) return;
      return Auth.listarUsuariosFirebase().then(function (lista) {
        usuariosNuvem = lista;
        desenharLista();
      });
    });
    desenharLista();
  }
  function desenharLista() {
    var lista = document.getElementById("admin-lista");
    lista.innerHTML = "";
    var locais = Auth.todosUsuarios();
    var nomesNuvem = usuariosNuvem.map(function (u) { return u.usuario.toLowerCase(); });
    var todos = locais.filter(function (u) {
      return u.master || nomesNuvem.indexOf(u.usuario.toLowerCase()) < 0;
    }).concat(usuariosNuvem.filter(function (u) {
      // HullBr já aparece como administrador padrão: não duplicar
      return u.usuario.toLowerCase() !== "hullbr" && u.usuario.toLowerCase() !== "douglas";
    }));
    todos.forEach(function (u) {
      var li = document.createElement("li");
      var texto = document.createElement("span");
      texto.textContent = u.usuario + " — " + rotulo(u);
      li.appendChild(texto);
      if (!u.master && u.usuario.toLowerCase() !== "hullbr" && u.usuario.toLowerCase() !== "douglas") {
        var acoes = document.createElement("span");
        acoes.className = "admin-acoes";
        var btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "admin-editar";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", function () { iniciarEdicao(u); });
        var btnRemover = document.createElement("button");
        btnRemover.type = "button";
        btnRemover.className = "forja-remover";
        btnRemover.textContent = "Excluir";
        btnRemover.addEventListener("click", function () {
          if (!confirm("Excluir o usuário " + u.usuario + "?")) return;
          Auth.salvarUsuarios(Auth.lerUsuarios().filter(function (x) {
            return x.usuario.toLowerCase() !== u.usuario.toLowerCase();
          }));
          if (u.padrao) {
            var removidos = [];
            try { removidos = JSON.parse(localStorage.getItem("aigreja_usuarios_removidos")) || []; }
            catch (e) {}
            removidos.push(u.usuario.toLowerCase());
            localStorage.setItem("aigreja_usuarios_removidos", JSON.stringify(removidos));
          }
          if (u.firebase && !Auth.sessaoFirebase()) {
            alert("Este usuário está na nuvem. Entre como HullBr para excluí-lo de verdade.");
            return;
          }
          if (editando === u.usuario) cancelarEdicao();
          if (u.firebase) {
            Auth.excluirUsuarioFirebase(u.usuario)
              .then(function () {
                usuariosNuvem = usuariosNuvem.filter(function (x) {
                  return x.usuario.toLowerCase() !== u.usuario.toLowerCase();
                });
                desenharLista();
                montarLista();
              })
              .catch(function () {
                alert("Não consegui excluir " + u.usuario + " da nuvem. Saia e entre como HullBr e tente de novo.");
              });
            return;
          }
          montarLista();
        });
        acoes.appendChild(btnEditar);
        acoes.appendChild(btnRemover);
        li.appendChild(acoes);
      }
      lista.appendChild(li);
    });
  }

  function iniciarEdicao(u) {
    editando = u.usuario;
    document.getElementById("form-titulo").textContent = "Editar usuário";
    document.getElementById("novo-usuario").value = u.usuario;
    document.getElementById("nova-senha").value = "";
    document.getElementById("senha-dica").textContent = "(deixe em branco para manter a atual)";
    document.getElementById("perm-forja").checked = !!u.permissoes.forja;
    document.getElementById("perm-bae").checked = !!u.permissoes.bae;
    document.getElementById("perm-enraizadas").checked = !!u.permissoes.enraizadas;
    document.getElementById("perm-admin").checked = !!u.permissoes.admin;
    document.getElementById("btn-salvar").textContent = "Salvar alterações";
    document.getElementById("btn-cancelar").hidden = false;
    document.getElementById("form-usuario").scrollIntoView({ behavior: "smooth" });
  }

  function cancelarEdicao() {
    editando = null;
    document.getElementById("form-usuario").reset();
    document.getElementById("form-titulo").textContent = "Criar usuário";
    document.getElementById("senha-dica").textContent = "";
    document.getElementById("btn-salvar").textContent = "Criar usuário";
    document.getElementById("btn-cancelar").hidden = true;
  }
  document.getElementById("btn-cancelar").addEventListener("click", cancelarEdicao);

  document.getElementById("form-usuario").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var atual = Auth.sessaoAtual();
    if (!Auth.temPermissao(atual, "admin")) return;
    var nome = document.getElementById("novo-usuario").value.trim();
    var senha = document.getElementById("nova-senha").value;
    var permissoes = {
      forja: document.getElementById("perm-forja").checked,
      bae: document.getElementById("perm-bae").checked,
      enraizadas: document.getElementById("perm-enraizadas").checked,
      admin: document.getElementById("perm-admin").checked
    };
    var erro = document.getElementById("usuario-erro");
    var ok = document.getElementById("usuario-ok");
    erro.hidden = true; ok.hidden = true;
    if (!nome) return;

    var existente = Auth.acharUsuario(nome);
    if (!editando && existente) {
      erro.textContent = "Já existe um usuário com esse nome.";
      erro.hidden = false;
      return;
    }
    if (editando && existente && existente.usuario.toLowerCase() !== editando.toLowerCase()) {
      erro.textContent = "Já existe outro usuário com esse nome.";
      erro.hidden = false;
      return;
    }
    if (!editando && !senha) {
      erro.textContent = "Informe uma senha para o novo usuário.";
      erro.hidden = false;
      return;
    }

    var salvar = function (hash) {
      var lista = Auth.lerUsuarios();
      if (editando) {
        lista = lista.map(function (x) {
          if (x.usuario.toLowerCase() !== editando.toLowerCase()) return x;
          return { usuario: nome, hash: hash || x.hash, permissoes: permissoes };
        });
        ok.textContent = "Usuário " + nome + " atualizado.";
      } else {
        lista.push({ usuario: nome, hash: hash, permissoes: permissoes });
        ok.textContent = "Usuário " + nome + " criado.";
      }
      Auth.salvarUsuarios(lista);
      ok.hidden = false;
      cancelarEdicao();
      montarLista();
    };

    if (Auth.sessaoFirebase()) {
      var acao;
      var jaNaNuvem = usuariosNuvem.some(function (u) {
        return u.usuario.toLowerCase() === nome.toLowerCase();
      });
      if (!editando || (senha && !jaNaNuvem)) {
        acao = Auth.criarUsuarioFirebase(nome, senha, permissoes);
      } else if (senha) {
        erro.textContent = "Troca de senha de usuário da nuvem é feita no console do Firebase; aqui você altera as permissões.";
        erro.hidden = false;
        return;
      } else {
        acao = Auth.salvarPermissoesFirebase(nome, permissoes);
      }
      acao.then(function () {
        ok.textContent = "Usuário " + nome + (editando ? " atualizado" : " criado") +
          " na nuvem (vale em todos os aparelhos).";
        ok.hidden = false;
        cancelarEdicao();
        montarLista();
      }).catch(function (e) {
        erro.textContent = "Não consegui salvar na nuvem: " +
          (e && e.code === "auth/email-already-in-use"
            ? "já existe um usuário com esse nome." : "confira a conexão e tente de novo.");
        erro.hidden = false;
      });
      return;
    }
    if (senha) Auth.hashSenha(senha).then(salvar);
    else salvar(null);
  });


  // Sincroniza usuários criados neste computador (antes da nuvem):
  // pede a senha de cada um (o site só guarda a senha embaralhada)
  document.getElementById("btn-sincronizar").addEventListener("click", function () {
    var ok = document.getElementById("sincronizar-ok");
    ok.hidden = true;
    if (!Auth.sessaoFirebase()) {
      alert("Entre como HullBr (administrador da nuvem) para sincronizar.");
      return;
    }
    var nomesNuvem = usuariosNuvem.map(function (u) { return u.usuario.toLowerCase(); });
    var pendentes = Auth.lerUsuarios().filter(function (u) {
      return nomesNuvem.indexOf(u.usuario.toLowerCase()) < 0;
    });
    if (!pendentes.length) {
      ok.textContent = "Nada para sincronizar: todos os usuários deste computador já estão na nuvem.";
      ok.hidden = false;
      return;
    }
    var fila = pendentes.slice();
    var feitos = [];
    (function proximo() {
      if (!fila.length) {
        ok.textContent = "Sincronizados para a nuvem: " + feitos.join(", ") +
          ". Agora eles entram em qualquer aparelho.";
        ok.hidden = false;
        montarLista();
        return;
      }
      var u = fila.shift();
      var senha = prompt("Senha do usuário " + u.usuario +
        " (a mesma que ele usa, ou uma nova):");
      if (!senha) { proximo(); return; }
      Auth.criarUsuarioFirebase(u.usuario, senha, u.permissoes)
        .then(function () { feitos.push(u.usuario); proximo(); })
        .catch(function () {
          alert("Não consegui sincronizar " + u.usuario + ". Seguindo para o próximo.");
          proximo();
        });
    })();
  });


  // Sincroniza conteúdo criado neste computador (antes da nuvem)
  document.getElementById("btn-sincronizar-conteudo").addEventListener("click", function () {
    var ok = document.getElementById("sincronizar-ok");
    ok.hidden = true;
    if (!Auth.sessaoFirebase()) {
      alert("Entre como HullBr (administrador da nuvem) para sincronizar.");
      return;
    }
    var itens = [];
    ["forja", "bae", "enraizadas"].forEach(function (area) {
      try {
        (JSON.parse(localStorage.getItem("aigreja_conteudo_" + area)) || [])
          .forEach(function (x) {
            itens.push({ area: area, tipo: x.tipo, titulo: x.titulo,
                         descricao: x.descricao || "", url: x.url || "" });
          });
      } catch (e) {}
    });
    try {
      var filmes = JSON.parse(localStorage.getItem("aigreja_filmes_admin")) || {};
      (filmes.personalizados || []).forEach(function (x) {
        itens.push({ area: "filmes", tipo: "video", titulo: x.titulo,
                     descricao: x.descricao || "", url: x.url || "" });
      });
      Object.keys(filmes.editados || {}).forEach(function (k) {
        var x = filmes.editados[k];
        if (x && x.titulo) itens.push({ area: "filmes", tipo: "video",
          titulo: x.titulo, descricao: x.descricao || "", url: x.url || "" });
      });
    } catch (e) {}
    if (!itens.length) {
      ok.textContent = "Nada para sincronizar: nenhum vídeo, apostila ou filme criado neste computador.";
      ok.hidden = false;
      return;
    }
    if (!confirm("Enviar " + itens.length + " item(ns) deste computador para a nuvem?")) return;
    var feitos = 0, falhas = 0;
    var fila = itens.slice();
    (function proximo() {
      if (!fila.length) {
        ok.textContent = "Conteúdo sincronizado: " + feitos + " item(ns) na nuvem" +
          (falhas ? ", " + falhas + " falha(s)." : ". Agora aparece em todos os aparelhos.");
        ok.hidden = false;
        return;
      }
      Auth.salvarConteudoFirebase(fila.shift())
        .then(function () { feitos++; proximo(); })
        .catch(function () { falhas++; proximo(); });
    })();
  });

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
      if (!Auth.temPermissao(usuario, "admin")) { semPermissao.hidden = false; return; }
      mostrarArea(usuario);
    });
  });

  document.getElementById("admin-sair").addEventListener("click", function () {
    Auth.sair();
    elArea.hidden = true;
    elLogin.hidden = false;
    document.getElementById("form-login").reset();
  });

  var sessao = Auth.sessaoAtual();
  if (sessao && Auth.temPermissao(sessao, "admin")) mostrarArea(sessao);
})();
