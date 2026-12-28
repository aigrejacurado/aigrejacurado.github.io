// A Igreja — backend (Google Apps Script + planilha)
// Usuários, permissões e conteúdo (Forja / BAI / Enraizadas / Filmes)
// valendo em qualquer aparelho. Publique como App da Web:
// Implantar > Nova implantação > App da Web >
//   Executar como: Eu | Quem tem acesso: Qualquer pessoa
// Depois envie a URL /exec gerada para ligar o site nela.

var MASTER_USUARIO = "HullBr";
// SHA-256 de "a-forja:" + senha do administrador padrão (a mesma do site)
var MASTER_HASH = "33af2aab55e12838994277760755099d7b33000487b4abf172e64883beaec6f5";
var SESSAO_MINUTOS = 30;

function planilha() { return SpreadsheetApp.getActiveSpreadsheet(); }

function aba(nome, cabecalho) {
  var ss = planilha();
  var sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.appendRow(cabecalho);
  }
  return sh;
}
function abaUsuarios() {
  return aba("Usuarios", ["usuario", "hash", "forja", "bae", "enraizadas", "admin"]);
}
function abaConteudo() {
  return aba("Conteudo", ["id", "area", "tipo", "titulo", "descricao", "url"]);
}
function abaSessoes() {
  return aba("Sessoes", ["token", "usuario", "expira"]);
}

function hashSenha(senha) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, "a-forja:" + senha, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    var v = (b + 256) % 256;
    return (v < 16 ? "0" : "") + v.toString(16);
  }).join("");
}

function lerUsuarios() {
  var sh = abaUsuarios();
  var valores = sh.getDataRange().getValues();
  var lista = [{
    usuario: MASTER_USUARIO, hash: MASTER_HASH, master: true,
    permissoes: { forja: true, bae: true, enraizadas: true, admin: true }
  }];
  for (var i = 1; i < valores.length; i++) {
    if (!valores[i][0]) continue;
    lista.push({
      usuario: String(valores[i][0]), hash: String(valores[i][1]),
      permissoes: {
        forja: valores[i][2] === true || valores[i][2] === "TRUE",
        bae: valores[i][3] === true || valores[i][3] === "TRUE",
        enraizadas: valores[i][4] === true || valores[i][4] === "TRUE",
        admin: valores[i][5] === true || valores[i][5] === "TRUE"
      }
    });
  }
  return lista;
}
function acharUsuario(nome) {
  nome = String(nome || "").trim().toLowerCase();
  var todos = lerUsuarios();
  for (var i = 0; i < todos.length; i++) {
    if (todos[i].usuario.toLowerCase() === nome) return todos[i];
  }
  return null;
}
function publico(u) {
  return { usuario: u.usuario, master: !!u.master, permissoes: u.permissoes };
}

function criarSessao(usuario) {
  var token = Utilities.getUuid();
  abaSessoes().appendRow([token, usuario, Date.now() + SESSAO_MINUTOS * 60000]);
  return token;
}
function usuarioDaSessao(token) {
  if (!token) return null;
  var valores = abaSessoes().getDataRange().getValues();
  for (var i = valores.length - 1; i >= 1; i--) {
    if (valores[i][0] === token && Number(valores[i][2]) > Date.now()) {
      return acharUsuario(valores[i][1]);
    }
  }
  return null;
}
function exigirAdmin(token) {
  var u = usuarioDaSessao(token);
  if (!u || !u.permissoes.admin) throw new Error("Sem permissão de Administrador.");
  return u;
}
function exigirArea(token, area) {
  var u = usuarioDaSessao(token);
  if (!u || !(u.permissoes.admin || u.permissoes[area])) {
    throw new Error("Sem permissão para esta área.");
  }
  return u;
}

function doPost(e) {
  var saida;
  try {
    var req = JSON.parse(e.postData.contents);
    saida = { ok: true, resultado: executar(req) };
  } catch (err) {
    saida = { ok: false, erro: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(saida))
    .setMimeType(ContentService.MimeType.JSON);
}

function executar(req) {
  switch (req.acao) {
    case "login": {
      var u = acharUsuario(req.usuario);
      if (!u || u.hash !== hashSenha(req.senha || "")) {
        throw new Error("Usuário ou senha incorretos.");
      }
      return { token: criarSessao(u.usuario), usuario: publico(u) };
    }
    case "eu": {
      var eu = usuarioDaSessao(req.token);
      return eu ? publico(eu) : null;
    }
    case "listarUsuarios": {
      exigirAdmin(req.token);
      return lerUsuarios().map(publico);
    }
    case "salvarUsuario": {
      exigirAdmin(req.token);
      var nome = String(req.usuario || "").trim();
      if (!nome) throw new Error("Informe o usuário.");
      if (nome.toLowerCase() === MASTER_USUARIO.toLowerCase()) {
        throw new Error("O administrador padrão não pode ser alterado.");
      }
      var sh = abaUsuarios();
      var valores = sh.getDataRange().getValues();
      var linha = -1;
      for (var i = 1; i < valores.length; i++) {
        if (String(valores[i][0]).toLowerCase() === nome.toLowerCase()) linha = i + 1;
      }
      var p = req.permissoes || {};
      if (linha < 0) {
        if (!req.senha) throw new Error("Informe uma senha para o novo usuário.");
        sh.appendRow([nome, hashSenha(req.senha), !!p.forja, !!p.bae, !!p.enraizadas, !!p.admin]);
      } else {
        var hash = req.senha ? hashSenha(req.senha) : valores[linha - 1][1];
        sh.getRange(linha, 1, 1, 6)
          .setValues([[nome, hash, !!p.forja, !!p.bae, !!p.enraizadas, !!p.admin]]);
      }
      return publico(acharUsuario(nome));
    }
    case "excluirUsuario": {
      exigirAdmin(req.token);
      var nomeEx = String(req.usuario || "").trim().toLowerCase();
      if (nomeEx === MASTER_USUARIO.toLowerCase()) {
        throw new Error("O administrador padrão não pode ser excluído.");
      }
      var shU = abaUsuarios();
      var vals = shU.getDataRange().getValues();
      for (var j = 1; j < vals.length; j++) {
        if (String(vals[j][0]).toLowerCase() === nomeEx) shU.deleteRow(j + 1);
      }
      return true;
    }
    case "listarConteudo": {
      exigirArea(req.token, req.area);
      var shC = abaConteudo();
      var linhas = shC.getDataRange().getValues();
      var itens = [];
      for (var k = 1; k < linhas.length; k++) {
        if (linhas[k][1] === req.area) {
          itens.push({ id: String(linhas[k][0]), area: linhas[k][1], tipo: linhas[k][2],
                       titulo: linhas[k][3], descricao: linhas[k][4], url: linhas[k][5] });
        }
      }
      return itens;
    }
    case "salvarConteudo": {
      exigirAdmin(req.token);
      var shS = abaConteudo();
      var dados = shS.getDataRange().getValues();
      var id = req.id || Utilities.getUuid();
      var registro = [id, req.area, req.tipo, req.titulo, req.descricao || "", req.url || ""];
      var achou = -1;
      for (var m = 1; m < dados.length; m++) {
        if (String(dados[m][0]) === String(id)) achou = m + 1;
      }
      if (achou < 0) shS.appendRow(registro);
      else shS.getRange(achou, 1, 1, 6).setValues([registro]);
      return { id: id };
    }
    case "excluirConteudo": {
      exigirAdmin(req.token);
      var shE = abaConteudo();
      var linhasE = shE.getDataRange().getValues();
      for (var n = 1; n < linhasE.length; n++) {
        if (String(linhasE[n][0]) === String(req.id)) shE.deleteRow(n + 1);
      }
      return true;
    }
    default:
      throw new Error("Ação desconhecida: " + req.acao);
  }
}
