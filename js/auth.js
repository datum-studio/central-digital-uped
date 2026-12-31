/*
  Central Digital UPED — Autenticação e acessos
  ---------------------------------------------
  Cada usuário autenticado tem um documento em /usuarios/{uid} com:
    { nome, email, papel, modulos: ["pops", "cursos", ...], ativo }
  O portal é só da equipe: quem tem cadastro ativo lê tudo; "modulos" diz o que a pessoa edita.

  papel "admin" acessa tudo e é o único que abre a tela Acessos (admin.html), onde
  as pessoas são cadastradas. Para os demais vale a lista "modulos". Cadastros
  antigos, sem essa lista, continuam valendo pelo papel (nutricao, rh, direcao...).
*/

// O portal não abre dentro de outro site: evita que alguém o use de isca para cliques.
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.self.location.href; } catch (e) { console.error(e); }
}

// Computador do setor é de todo mundo: depois de 2 horas sem uso, a sessão termina sozinha.
// Só não termina no aparelho em que a pessoa marcou "Continuar conectado" ao entrar.
// O último uso vale para todas as abas do portal.
const sessaoParada = (() => {
  const LIMITE = 2 * 60 * 60 * 1000, CHAVE = 'ultimoUso';
  const ler = () => { try { return Number(localStorage.getItem(CHAVE)) || 0; } catch (e) { return 0; } };
  const marcar = () => { try { localStorage.setItem(CHAVE, Date.now()); } catch (e) {} };
  const manter = () => { try { return localStorage.getItem('manterConectado') === '1'; } catch (e) { return false; } };
  const venceu = () => { if (manter()) return false; const t = ler(); return t > 0 && Date.now() - t > LIMITE; };
  let saindo = false;
  const conferir = () => {
    if (saindo || !auth.currentUser || !venceu()) return false;
    saindo = true;
    logout().then(() => { marcar(); location.reload(); }, e => { saindo = false; console.error('Sair:', e); });
    return true;
  };
  const uso = () => { if (!venceu() && Date.now() - ler() > 30000) marcar(); else conferir(); };
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev => addEventListener(ev, uso, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
  setInterval(conferir, 60000);
  return { venceu, marcar };
})();

// Retorna { uid, email, nome, papel } do usuário logado, ou null se não logado.
// Lê o cadastro uma vez por página, mesmo que várias partes perguntem.
let usuarioDaPagina = null;
function getUsuarioAtual() {
  return usuarioDaPagina || (usuarioDaPagina = lerUsuarioAtual());
}
function lerUsuarioAtual() {
  return new Promise((resolve) => {
    const parar = auth.onAuthStateChanged(async (user) => {
      parar();
      if (!user) return resolve(null);
      if (sessaoParada.venceu()) {
        await logout().catch(e => console.error('Sair:', e));
        sessaoParada.marcar();
        return resolve(null);
      }
      try {
        const doc = await db.collection("usuarios").doc(user.uid).get();
        if (!doc.exists) {
          resolve({ uid: user.uid, email: user.email, nome: user.email, papel: null, semCadastro: true });
        } else {
          resolve({ uid: user.uid, email: user.email, ...doc.data() });
        }
      } catch (e) {
        console.error("Erro ao buscar papel do usuário:", e);
        resolve({ uid: user.uid, email: user.email, nome: user.email, papel: null, falhou: true }); // sem resposta do servidor
      }
    });
  });
}

// Marca do aparelho lida por js/porteiro.js. Não dá acesso a nada: só evita a página piscar.
function marcarAparelho(entrou, manter) {
  try {
    if (entrou) localStorage.setItem('equipe', '1'); else localStorage.removeItem('equipe');
    if (entrou && manter) localStorage.setItem('manterConectado', '1');
    else if (manter !== undefined) localStorage.removeItem('manterConectado');
  } catch (e) {}
}

// Páginas da equipe: sem login, sem cadastro ou bloqueado, vai para a tela de entrada.
async function conferirEntrada() {
  const u = await getUsuarioAtual();
  const pode = !!u && !u.semCadastro && u.ativo !== false;
  if (pode || (u && u.falhou)) { // sem internet, a página abre, mas o banco não entrega nada
    if (pode) marcarAparelho(true);
    document.documentElement.style.visibility = '';
    document.documentElement.classList.remove('visitante');
    return;
  }
  marcarAparelho(false);
  if (window.PAGINA_DA_EQUIPE) location.replace('login.html');
  else document.documentElement.classList.add('visitante');
}

async function login(email, senha) {
  sessaoParada.marcar();
  return auth.signInWithEmailAndPassword(email, senha);
}

// Link do Firebase para a pessoa criar ou trocar a senha. Vale por cerca de 1 hora.
async function enviarLinkSenha(email) {
  auth.languageCode = "pt-BR";
  return auth.sendPasswordResetEmail(email);
}

async function logout() {
  await auth.signOut();
  marcarAparelho(false, false);
}

// Primeiro acesso com o código da equipe. O papel e os módulos são fixos: a regra do banco recusa
// qualquer outra coisa e confere o código, que o site não conhece.
async function criarAcesso({ nome, email, senha, codigo }) {
  sessaoParada.marcar();
  let user, nova = true;
  try {
    ({ user } = await auth.createUserWithEmailAndPassword(email, senha));
  } catch (e) {
    if (e.code !== 'auth/email-already-in-use') throw e;
    // Conta que ficou sem cadastro (a internet caiu no meio): com a senha certa, continua daqui.
    try { ({ user } = await auth.signInWithEmailAndPassword(email, senha)); } catch (e2) { throw e; }
    nova = false;
  }
  const ref = db.collection('usuarios').doc(user.uid);
  try {
    if (!nova) {
      const doc = await ref.get();
      if (doc.exists) return doc.data();
    }
    const dados = { nome, email: user.email, papel: 'equipe', modulos: [], ativo: true, codigo };
    await ref.set({ ...dados, criadoEm: firebase.firestore.FieldValue.serverTimestamp() });
    return dados;
  } catch (e) {
    // Código errado: a conta não pode ficar solta, senão o e-mail ficaria preso.
    if (nova) await user.delete().catch(err => console.error('Conta sem cadastro:', err));
    await logout().catch(() => {});
    throw e;
  }
}

// Módulos do portal (espelha firestore.rules). Para criar um módulo novo, some uma
// linha aqui e use pode("nome", [papéis]) na regra da coleção dele.
//   nome:   como aparece na tela Acessos
//   papeis: quem já tinha acesso pelo papel antigo (vale só para quem ainda não tem
//           a lista "modulos" gravada; admin acessa tudo sempre)
// Os nomes são os mesmos dos cards da Home e do painel.
const MODULOS = {
  pops: { nome: "Protocolos e POPs", papeis: ["educacao_permanente"] },
  documentos: { nome: "Documentos Institucionais", papeis: ["direcao"] },
  cursos: { nome: "Cursos e certificados", papeis: [], aviso: "mostra dados dos inscritos" },
  educacao: { nome: "Treinamentos e materiais", papeis: ["educacao_permanente"] },
  qualidade: { nome: "Alertas e indicadores de qualidade", papeis: ["qualidade"] },
  notificacoes: { nome: "Notificações recebidas", papeis: ["qualidade", "direcao"], aviso: "relatos sigilosos" },
  boletim: { nome: "Boletim Epidemiológico", papeis: ["direcao"] },
  comunicados: { nome: "Direção Comunica e UPED News", papeis: ["direcao"] },
  ideias: { nome: "Banco de Ideias", papeis: ["direcao"], aviso: "mostra o contato de quem enviou" },
  contatos: { nome: "Contatos", papeis: ["rh", "direcao"] },
  destaque: { nome: "Documento em Destaque", papeis: ["direcao", "educacao_permanente"] },
  aniversariantes: { nome: "Aniversariantes do Mês", papeis: ["rh"] },
  cardapio: { nome: "Cardápio de Hoje", papeis: ["nutricao"] },
};

// Lista de módulos que a pessoa acessa. Recebe o usuário de getUsuarioAtual().
function modulosDoUsuario(u) {
  if (!u || u.ativo === false) return [];
  const todos = Object.keys(MODULOS);
  if (u.papel === "admin") return todos;
  if (Array.isArray(u.modulos)) return todos.filter((m) => u.modulos.includes(m));
  return todos.filter((m) => MODULOS[m].papeis.includes(u.papel));
}

function ehAdministrador(u) {
  return !!u && u.papel === "admin" && u.ativo !== false;
}

// Passe o usuário inteiro, não só o papel: podeEditar("pops", usuario).
function podeEditar(area, u) {
  if (area === "acessos") return ehAdministrador(u);
  return modulosDoUsuario(u).includes(area);
}

// login.html e admin.html cuidam da própria entrada; as páginas com js/porteiro.js passam por aqui.
if (window.PAGINA_DA_EQUIPE || document.documentElement.classList.contains('visitante')) conferirEntrada();
