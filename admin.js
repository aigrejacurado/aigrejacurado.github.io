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
    if (u.permissoes.enraizadas) partes.push("Enraizadas");
    if (u.permissoes.editor) partes.push("Editor");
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
  var DESCRICOES_PADRAO = { douglas: "Administrador Geral", george: "Líder de Jovens" };
  function descricaoDe(u) {
    return u.descricao || DESCRICOES_PADRAO[u.usuario.toLowerCase()] || "—";
  }
  function desenharLista() {
    var corpo = document.getElementById("admin-lista");
    var termo = (document.getElementById("pesquisa-usuario").value || "")
      .trim().toLowerCase();
    corpo.innerHTML = "";
    usuariosNuvem.forEach(function (u) {
      var direitos = rotulo(u);
      var textoBusca = (u.usuario + " " + descricaoDe(u) + " " + direitos).toLowerCase();
      if (termo && textoBusca.indexOf(termo) < 0) return;
      var tr = document.createElement("tr");
      [u.usuario, descricaoDe(u), direitos].forEach(function (valor, i) {
        var td = document.createElement("td");
        td.textContent = valor;
        if (i === 0) td.style.fontWeight = "700";
        tr.appendChild(td);
      });
      var tdAcoes = document.createElement("td");
      if (u.usuario.toLowerCase() !== "douglas") {
        var btnEditar = document.createElement("button");
        btnEditar.type = "button"; btnEditar.className = "admin-editar";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", function () { iniciarEdicao(u); });
        var btnRemover = document.createElement("button");
        btnRemover.type = "button"; btnRemover.className = "forja-remover";
        btnRemover.textContent = "Excluir";
        btnRemover.addEventListener("click", function () {
          if (!confirm("Excluir o usuário " + u.usuario + "?")) return;
          if (!Auth.sessaoFirebase()) {
            alert("Entre como Douglas (administrador da nuvem) para excluir.");
            return;
          }
          if (editando === u.usuario) cancelarEdicao();
          Auth.excluirUsuarioFirebase(u.usuario).then(function () {
            usuariosNuvem = usuariosNuvem.filter(function (x) {
              return x.usuario.toLowerCase() !== u.usuario.toLowerCase();
            });
            desenharLista(); montarLista();
          }).catch(function () {
            alert("Não consegui excluir " + u.usuario + " da nuvem.");
          });
        });
        var btnTroca = document.createElement("button");
        btnTroca.type = "button"; btnTroca.className = "admin-editar";
        btnTroca.textContent = "Trocar senha";
        btnTroca.title = "Obriga o usuário a definir uma nova senha no próximo acesso";
        btnTroca.addEventListener("click", function () {
          if (!confirm("Obrigar " + u.usuario + " a trocar a senha no próximo acesso?")) return;
          Auth.exigirTrocaSenhaFirebase(u.usuario).then(function () {
            alert("Pronto. No próximo acesso, " + u.usuario + " terá que definir uma nova senha antes de entrar.");
          }).catch(function () {
            alert("Não consegui marcar a troca de senha. Tente de novo.");
          });
        });
        tdAcoes.appendChild(btnEditar);
        tdAcoes.appendChild(document.createTextNode(" "));
        tdAcoes.appendChild(btnTroca);
        tdAcoes.appendChild(document.createTextNode(" "));
        tdAcoes.appendChild(btnRemover);
      } else {
        var btnEditarD = document.createElement("button");
        btnEditarD.type = "button"; btnEditarD.className = "admin-editar";
        btnEditarD.textContent = "Editar";
        btnEditarD.addEventListener("click", function () { iniciarEdicao(u); });
        tdAcoes.appendChild(btnEditarD);
      }
      tr.appendChild(tdAcoes);
      corpo.appendChild(tr);
    });
    if (!corpo.children.length) {
      var trVazio = document.createElement("tr");
      var tdVazio = document.createElement("td");
      tdVazio.colSpan = 4;
      tdVazio.textContent = "Nenhum usuário encontrado.";
      trVazio.appendChild(tdVazio);
      corpo.appendChild(trVazio);
    }
  }
  document.getElementById("pesquisa-usuario")
    .addEventListener("input", desenharLista);

  function iniciarEdicao(u) {
    editando = u.usuario;
    document.getElementById("form-titulo").textContent = "Editar usuário";
    document.getElementById("novo-usuario").value = u.usuario;
    document.getElementById("nova-descricao").value = descricaoDe(u) === "—" ? "" : descricaoDe(u);
    document.getElementById("nova-senha").value = "";
    document.getElementById("senha-dica").textContent = "(deixe em branco para manter a atual)";
    document.getElementById("perm-forja").checked = !!u.permissoes.forja;
    document.getElementById("perm-bae").checked = !!u.permissoes.bae;
    document.getElementById("perm-enraizadas").checked = !!u.permissoes.enraizadas;
    document.getElementById("perm-editor").checked = !!u.permissoes.editor;
    document.getElementById("perm-admin").checked = !!u.permissoes.admin;
    document.getElementById("btn-salvar").textContent = "Salvar na nuvem";
    document.getElementById("btn-cancelar").hidden = false;
    document.getElementById("form-usuario").scrollIntoView({ behavior: "smooth" });
  }

  function cancelarEdicao() {
    editando = null;
    document.getElementById("form-usuario").reset();
    document.getElementById("form-titulo").textContent = "Criar usuário";
    document.getElementById("senha-dica").textContent = "";
    document.getElementById("btn-salvar").textContent = "Salvar na nuvem";
    document.getElementById("btn-cancelar").hidden = true;
  }
  document.getElementById("btn-cancelar").addEventListener("click", cancelarEdicao);
  document.getElementById("btn-gerar-senha").addEventListener("click", function () {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    var senha = "";
    var buf = new Uint32Array(10);
    crypto.getRandomValues(buf);
    buf.forEach(function (n) { senha += chars[n % chars.length]; });
    var campo = document.getElementById("nova-senha");
    campo.type = "text";
    campo.value = senha;
    document.getElementById("senha-temporaria").checked = true;
    campo.select();
  });

  document.getElementById("form-usuario").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var atual = Auth.sessaoAtual();
    if (!Auth.podeGerenciarUsuarios(atual)) return;
    var nome = document.getElementById("novo-usuario").value.trim();
    var descricao = document.getElementById("nova-descricao").value.trim();
    var senha = document.getElementById("nova-senha").value;
    var permissoes = {
      forja: document.getElementById("perm-forja").checked,
      bae: document.getElementById("perm-bae").checked,
      enraizadas: document.getElementById("perm-enraizadas").checked,
      editor: document.getElementById("perm-editor").checked,
      admin: document.getElementById("perm-admin").checked
    };
    var erro = document.getElementById("usuario-erro");
    var ok = document.getElementById("usuario-ok");
    erro.hidden = true; ok.hidden = true;
    if (!nome) return;

    var existente = usuariosNuvem.filter(function (u) {
      return u.usuario.toLowerCase() === nome.toLowerCase();
    })[0];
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
    if (!editando && senha.length < 10) {
      erro.textContent = "A senha do novo usuário precisa de pelo menos 10 caracteres (ou use Gerar senha temporária).";
      erro.hidden = false;
      return;
    }


    if (!Auth.sessaoFirebase()) {
      erro.textContent = "Entre como Douglas (administrador da nuvem) para salvar. Nada é salvo neste aparelho.";
      erro.hidden = false;
      return;
    }
    var acao;
    var jaNaNuvem = usuariosNuvem.some(function (u) {
      return u.usuario.toLowerCase() === nome.toLowerCase();
    });
    if (!editando || (senha && !jaNaNuvem)) {
      acao = Auth.criarUsuarioFirebase(nome, senha, permissoes, document.getElementById("senha-temporaria").checked, descricao);
    } else if (senha) {
      erro.textContent = "Troca de senha de usuário da nuvem é feita no console do Firebase; aqui você altera as permissões.";
      erro.hidden = false;
      return;
    } else {
      acao = Auth.salvarPermissoesFirebase(nome, permissoes, descricao);
    }
    acao.then(function () {
      ok.textContent = "Usuário " + nome + " salvo e sincronizado com a nuvem.";
      ok.hidden = false;
      cancelarEdicao();
      montarLista();
    }).catch(function (e) {
      erro.textContent = "Não consegui salvar na nuvem: " +
        (e && e.code === "auth/email-already-in-use"
          ? "já existe um usuário com esse nome." : "confira a conexão e tente de novo.");
      erro.hidden = false;
    });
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
      if (!Auth.podeGerenciarUsuarios(usuario)) { semPermissao.hidden = false; return; }
      mostrarArea(usuario);
    });
  });

  document.getElementById("admin-sair").addEventListener("click", function () {
    Auth.sair();
    elArea.hidden = true;
    elLogin.hidden = false;
    document.getElementById("form-login").reset();
  });

  Auth.restaurarSessao().then(function (sessao) {
    if (sessao && Auth.podeGerenciarUsuarios(sessao)) mostrarArea(sessao);
  });
})();
