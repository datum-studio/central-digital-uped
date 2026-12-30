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
    // Depois de entrar, a pessoa volta para a página em que estava.
    const aqui = location.pathname.split('/').pop() + location.search;
    const volta = /^(index\.html)?$/.test(aqui) ? '' : '?volta=' + encodeURIComponent(aqui);
    el.innerHTML = `<a class="header-card sessao-entrar" href="login.html${volta}">Entrar</a>`;
    return null;
  }

  const papel = u.ativo === false ? 'acesso bloqueado' : (NOMES_PAPEL[u.papel] || 'sem acesso liberado');
  const botoes = (atalhos || [])
    .filter(a => podeEditar(a.area, u))
    .map(a => `<a class="header-card sessao-acao" href="${escSessao(a.href || 'admin.html?area=' + encodeURIComponent(a.area))}">${escSessao(a.rotulo)}</a>`)
    .join('');

  el.innerHTML = `
    <div class="sessao-chip" title="Você está logado como ${escSessao(u.nome || u.email)}">
      <span class="sessao-nome">${escSessao(u.nome || u.email)}</span>
      <span class="sessao-papel">${escSessao(papel)}</span>
    </div>
    ${botoes}
    <a class="header-card sessao-painel" href="admin.html">Painel</a>`;
  return u;
}
