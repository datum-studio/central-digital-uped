// Protocolos e POPs e Documentos Institucionais: as duas páginas funcionam igual.
//   Sem busca: um quadro por categoria (o título já abre o documento) e as últimas atualizações.
//   Com busca ou categoria escolhida: a lista completa, com descrição e versão.
// Categoria nova cadastrada no painel ganha quadro sozinha. Para dar cor e ícone
// próprios a ela, some uma linha em VISUAL_CATEGORIAS.
const VISUAL_CATEGORIAS = [
  // [trecho do nome, sem acento, cor, ícone]
  ['sala vermelha', 'vermelho', 'chama'], ['classificacao', 'azul', 'risco'], ['consultorio', 'verde', 'estetoscopio'],
  ['medica', 'amarelo', 'remedio'], ['coleta', 'roxo', 'tubo'], ['procedimento', 'marrom', 'curativo'],
  ['isolamento', 'cinza', 'mascara'], ['higien', 'verde', 'maos'], ['ccih', 'ciano', 'maos'],
  ['assistencia', 'azul', 'pulso'], ['enfermagem', 'verde', 'estetoscopio'], ['seguranca', 'roxo', 'escudo'],
  ['nutricao', 'laranja', 'nutricao'], ['administrativ', 'cinza', 'administrativo'],
  ['norma', 'azul', 'normas'], ['regimento', 'marinho', 'manual'], ['organograma', 'verde', 'organograma'],
  ['fluxo', 'laranja', 'fluxo'], ['formulario', 'roxo', 'formulario'], ['plano', 'vermelho', 'plano'],
  ['contrato', 'marinho', 'contrato'], ['manua', 'ciano', 'manual'], ['relatorio', 'magenta', 'relatorio'],
  ['memorando', 'amarelo', 'memorando'], ['oficio', 'vermelho', 'documento'], ['modelo', 'ciano', 'modelo'],
];
const CORES_LIVRES = ['azul', 'verde', 'laranja', 'roxo', 'vermelho', 'ciano', 'magenta', 'marrom'];

function montarBiblioteca({ colecao, vazio, complemento }) {
  const raiz = document.getElementById('biblioteca');
  const busca = document.getElementById('busca');
  let docs = [];
  let categoriaAtiva = '';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalizar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const linkSeguro = url => /^https?:\/\//i.test(url || '') ? url : '';
  const categoriaDe = d => d.categoria || 'Sem categoria';
  const dataDe = d => d.atualizadoEm ? d.atualizadoEm.toLocaleDateString('pt-BR') : '';
  const ehNovo = d => d.atualizadoEm && (new Date() - d.atualizadoEm) / 86400000 <= 7;
  const titulo = d => linkSeguro(d.arquivoUrl)
    ? `<a href="${esc(d.arquivoUrl)}" target="_blank" rel="noopener">${esc(d.titulo)}</a>` : esc(d.titulo);

  function categorias() {
    return [...new Set(docs.map(categoriaDe))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  function visual(categoria) {
    const nome = normalizar(categoria);
    const achado = VISUAL_CATEGORIAS.find(v => nome.includes(v[0]));
    if (achado) return { cor: achado[1], icone: achado[2] };
    return { cor: CORES_LIVRES[categorias().indexOf(categoria) % CORES_LIVRES.length], icone: 'documento' };
  }

  function quadros() {
    const recentes = docs.filter(d => d.atualizadoEm).sort((a, b) => b.atualizadoEm - a.atualizadoEm).slice(0, 5);
    const lateral = recentes.length ? `
      <aside class="lateral">
        <section class="bloco cheio b-azul">
          <h2 class="bloco-titulo">Últimas atualizações</h2>
          ${recentes.map(d => `<p class="recente"><span>${titulo(d)}</span><span class="recente-data">${dataDe(d)}${ehNovo(d) ? ' <b class="badge-new">Novo</b>' : ''}</span></p>`).join('')}
        </section>
      </aside>` : '';
    return '<div class="duas-colunas"><div class="cat-grid">' + categorias().map(c => {
      const lista = docs.filter(d => categoriaDe(d) === c);
      const v = visual(c);
      return `
        <section class="bloco cat c-${v.cor}">
          <span class="disco">${icone(v.icone)}</span>
          <h2 class="bloco-titulo">${esc(c)}</h2>
          <ul>${lista.slice(0, 5).map(d => `<li>${titulo(d)}</li>`).join('')}</ul>
          <button class="ver-mais" data-cat="${esc(c)}">Ver todos (${lista.length})${icone('ir')}</button>
        </section>`;
    }).join('') + '</div>' + lateral + '</div>';
  }

  function lista(termo) {
    const filtrados = docs.filter(d => (!categoriaAtiva || categoriaDe(d) === categoriaAtiva)
      && (!termo || contem(normalizar(`${d.titulo} ${d.categoria || ''} ${d.descricao || ''} ${d.referencia || ''}`), termo)));
    const abas = ['', ...categorias()].map(c =>
      `<button class="dia-tab ${c === categoriaAtiva ? 'dia-tab-ativa' : ''}" data-cat="${esc(c)}">${esc(c || 'Todas')}</button>`).join('');
    const cards = filtrados.map(d => {
      const link = linkSeguro(d.arquivoUrl);
      const extra = complemento(d);
      return `
        <div class="pop-card c-${visual(categoriaDe(d)).cor}">
          <div class="pop-topo">
            <span class="pop-categoria">${esc(categoriaDe(d))}</span>
            ${ehNovo(d) ? '<span class="badge-new">Novo</span>' : ''}
          </div>
          <h3 class="doc-title">${esc(d.titulo)}</h3>
          ${d.descricao ? `<p class="pop-desc">${esc(d.descricao)}</p>` : ''}
          <p class="doc-meta">${extra ? esc(extra) + ' · ' : ''}Atualizado em ${dataDe(d)}</p>
          ${link ? `<a class="btn-block" href="${esc(link)}" target="_blank" rel="noopener">Abrir documento</a>` : '<p class="doc-meta">Sem link disponível.</p>'}
        </div>`;
    }).join('');
    return `<div class="pops-filtros"><button class="dia-tab" data-inicio>${icone('voltar')}Voltar para as categorias</button>${abas}</div>
      <p class="doc-meta contagem" role="status">${filtrados.length} de ${docs.length} documento(s)</p>`
      + (cards ? `<div class="pops-grid">${cards}</div>` : '<p class="doc-meta">Nada encontrado para essa busca. Tente outra palavra ou outra categoria.</p>');
  }

  // A categoria aberta fica no histórico: o voltar do aparelho volta aos quadros, não sai da página.
  let emLista = false;
  const doHistorico = () => { const h = history.state || {}; emLista = 'lista' in h; categoriaAtiva = h.lista || ''; };
  doHistorico();
  addEventListener('popstate', () => { doHistorico(); busca.value = ''; renderizar(); });
  function renderizar() {
    const termo = normalizar(busca.value.trim());
    if (docs.length === 0) { raiz.innerHTML = `<p class="doc-meta">${vazio}</p>`; return; }
    raiz.innerHTML = emLista || termo ? lista(termo) : quadros();
  }

  raiz.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (!('inicio' in b.dataset) && !('cat' in b.dataset)) return; // três pontinhos
    if ('inicio' in b.dataset) {
      if (emLista) return history.back();
      categoriaAtiva = ''; busca.value = '';
    } else {
      history[emLista ? 'replaceState' : 'pushState']({ lista: b.dataset.cat }, '');
      emLista = true; categoriaAtiva = b.dataset.cat;
    }
    trocarCrescendo(b.closest('.cat'), () => {
      renderizar();
      if (raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView();
    }, () => raiz.querySelector('.pops-grid'));
  });
  busca.addEventListener('input', renderizar);

  db.collection(colecao).get().then(snap => {
    docs = snap.docs
      .map(doc => { const d = doc.data(); return { ...d, atualizadoEm: d.atualizadoEm?.toDate ? d.atualizadoEm.toDate() : null }; })
      .filter(d => d.ativo !== false)
      .sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'pt-BR'));
    renderizar();
  }).catch(e => {
    console.error('Erro ao carregar ' + colecao + ':', e);
    raiz.innerHTML = `<p class="doc-meta">Não foi possível carregar (${esc(e.code || e.message)}).</p>`;
  });
}
