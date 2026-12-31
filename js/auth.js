/*
  Central Digital UPED — Autenticação e acessos
  ---------------------------------------------
  Cada usuário autenticado tem um documento em /usuarios/{uid} com:
    { nome, email, papel, modulos: ["pops", "cursos", ...], ativo }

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
// O último uso vale para todas as abas do portal.
const sessaoParada = (() => {
  const LIMITE = 2 * 60 * 60 * 1000, CHAVE = 'ultimoUso';
  const ler = () => { try { return Number(localStorage.getItem(CHAVE)) || 0; } catch (e) { return 0; } };
  const marcar = () => { try { localStorage.setItem(CHAVE, Date.now()); } catch (e) {} };
  const venceu = () => { const t = ler(); return t > 0 && Date.now() - t > LIMITE; };
  let saindo = false;
  const conferir = () => {
    if (saindo || !auth.currentUser || !venceu()) return false;
    saindo = true;
    auth.signOut().then(() => { marcar(); location.reload(); }, e => { saindo = false; console.error('Sair:', e); });
    return true;
  };
  const uso = () => { if (!venceu() && Date.now() - ler() > 30000) marcar(); else conferir(); };
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(ev => addEventListener(ev, uso, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
  setInterval(conferir, 60000);
  return { venceu, marcar };
})();

// Retorna { uid, email, nome, papel } do usuário logado, ou null se não logado.
async function getUsuarioAtual() {
  return new Promise((resolve) => {
    auth.onAuthStateChanged(async (user) => {
      if (!user) return resolve(null);
      if (sessaoParada.venceu()) {
        await auth.signOut().catch(e => console.error('Sair:', e));
        sessaoParada.marcar();
        return resolve(null);
      }
      try {
        const doc = await db.collection("usuarios").doc(user.uid).get();
        if (!doc.exists) {
          resolve({ uid: user.uid, email: user.email, nome: user.email, papel: null });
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
  return auth.signOut();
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
