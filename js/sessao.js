// Faixa de sessão das páginas públicas: mostra quem está logado e, para quem tem
// permissão naquela área, o atalho que abre a parte certa do painel.
// Depende de js/auth.js (getUsuarioAtual e podeEditar).

const NOMES_PAPEL = {
  admin: 'Administração',
  nutricao: 'Nutrição',
  educacao_permanente: 'Educação Permanente',
  direcao: 'Direção',
  rh: 'RH',
  qualidade: 'Qualidade',
  equipe: 'Equipe',
};

function escSessao(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/**
 * @param {Array} atalhos  [{ area: 'pops', rotulo: 'Editar esta página', href: opcional }, ...]
 *                         Só aparece o atalho do módulo liberado para a pessoa.
 */
async function montarSessao(atalhos) {
  const el = document.getElementById('sessao');
  if (!el) return null;
  let u = null;
  try { u = await getUsuarioAtual(); } catch (e) { console.error('Sessão:', e); }

  if (!u) {
    el.innerHTML = `<a class="header-card sessao-entrar" href="login.html"><svg class="icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 17 5-5-5-5" /> <path d="M15 12H3" /> <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /></svg>Entrar</a>`;
    return null;
  }

  const papel = u.ativo === false ? 'acesso bloqueado' : (NOMES_PAPEL[u.papel] || 'sem acesso liberado');
  const botoes = (atalhos || [])
    .filter(a => podeEditar(a.area, u))
    .map(a => `<a class="header-card sessao-acao" href="${escSessao(a.href || 'admin.html?area=' + encodeURIComponent(a.area))}">${escSessao(a.rotulo)}</a>`)
    .join('');

  const ola = document.getElementById('ola');
  if (ola) ola.textContent = `Olá, ${String(u.nome || u.email).split(' ')[0]}!`;

  // Os atalhos de edição ficam na abertura da página; onde não há esse espaço, ao lado do nome.
  const atalhosEl = document.getElementById('atalhos');
  if (atalhosEl) atalhosEl.innerHTML = botoes;

  el.innerHTML = `
    <div class="sessao-chip" title="Você está logado como ${escSessao(u.nome || u.email)}">
      <span class="sessao-nome">${escSessao(u.nome || u.email)}</span>
      <span class="sessao-papel">${escSessao(papel)}</span>
    </div>
    ${atalhosEl ? '' : botoes}
    ${modulosDoUsuario(u).length ? `<a class="header-card sessao-painel" href="admin.html"><svg class="icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="9" x="3" y="3" rx="1" /> <rect width="7" height="5" x="14" y="3" rx="1" /> <rect width="7" height="9" x="14" y="12" rx="1" /> <rect width="7" height="5" x="3" y="16" rx="1" /></svg>Painel</a>` : `<a class="header-card sessao-sair" href="login.html" onclick="logout().then(() => location.replace('login.html')); return false;"><svg class="icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 17 5-5-5-5" /> <path d="M21 12H9" /> <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /></svg>Sair</a>`}`;
  if (window.boasVindas) boasVindas(u); else addEventListener('load', () => window.boasVindas && boasVindas(u));
  if (el.querySelector('.sessao-painel')) avisarNovas(el.querySelector('.sessao-painel'), u);
  return u;
}

// Quantas notificações e ideias novas esperam por esta pessoa, no botão Painel.
async function avisarNovas(botao, u) {
  try {
    const areas = ['notificacoes', 'ideias'].filter(a => podeEditar(a, u));
    const partes = await Promise.all(areas.map(a => db.collection(a).where('status', '==', 'nova').get()));
    const total = partes.reduce((soma, snap) => soma + snap.size, 0);
    if (!total) return;
    const aviso = total === 1 ? '1 novidade no painel' : total + ' novidades no painel';
    botao.title = aviso;
    botao.insertAdjacentHTML('beforeend', ` <span class="sessao-novas" aria-label="${aviso}">${total > 99 ? '99+' : total}</span>`);
    if (typeof avisar !== 'function' || guardar('sessionStorage', 'novidades') === String(total)) return;
    guardar('sessionStorage', 'novidades', String(total));
    const NOME = { notificacoes: ['notificação nova', 'notificações novas', 'alerta'], ideias: ['ideia nova', 'ideias novas', 'ideia'] };
    areas.forEach((a, i) => { const n = partes[i].size; if (n) setTimeout(() => avisar({ titulo: `${n} ${NOME[a][n > 1 ? 1 : 0]}`, texto: 'Toque para ver no painel', icone: NOME[a][2], href: 'admin.html?area=' + a }), 900 + i * 700); });
  } catch (e) { console.error('Novidades do painel:', e); }
}
