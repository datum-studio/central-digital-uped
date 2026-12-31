// Listas do painel: a linha inteira abre o item, e o resto (ocultar, excluir) fica dentro dele.
// Cada lista continua escrevendo a linha com os botões dela (.row-actions); aqui eles vão para o lugar certo:
//   .editar     vira o nome clicável; ocultar e excluir aparecem no fim do formulário
//   .principal  vira o nome clicável; os outros vão para os três pontinhos (cursos)
//   nenhum dos dois: só os três pontinhos
// O onclick de ocultar e excluir precisa devolver a promessa ("return excluirPop(...)").
(function () {
  const simples = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Sabe se a pessoa desistiu na janela "Tem certeza?"
  let desistiu = false;
  const perguntar = confirmar;
  confirmar = async (...a) => { const sim = await perguntar(...a); if (!sim) desistiu = true; return sim; }; // eslint-disable-line no-func-assign

  function porNoFormulario(botoes) {
    const chave = estado.form, form = chave && document.getElementById(FORMS[chave].el);
    if (!form || !botoes.length) return;
    const caixa = elem('<div class="form-mais"></div>');
    botoes.forEach(b => {
      const acao = b.acao || (b.acao = b.onclick);
      b.classList.add('quieto');
      const nome = b.textContent.trim();
      if (nome === 'Ocultar' || nome === 'Reativar') b.textContent = nome === 'Ocultar' ? 'Ocultar do site' : 'Mostrar no site';
      b.onclick = async ev => {
        desistiu = false;
        if (formSujo && !b.matches('.excluir') && !await confirmar('O que você digitou ainda não foi salvo.', 'Sair sem salvar')) return;
        await acao.call(b, ev);
        if (!desistiu && estado.form === chave) fecharForm(chave);
      };
      caixa.append(b);
    });
    form.append(caixa);
  }

  function arrumarLinha(r) {
    r.dataset.linha = 1;
    const acoes = r.querySelector(':scope>.row-actions');
    if (!acoes) return;
    const botoes = [...acoes.querySelectorAll('.btn-toggle')];
    const abrir = botoes.find(b => b.matches('.principal')) || botoes.find(b => b.matches('.editar'));
    const outros = botoes.filter(b => b !== abrir);
    // "Visível" é o normal: só o que está oculto precisa de etiqueta.
    r.querySelectorAll('.doc-meta>.status-visivel').forEach(p => {
      if (!/^Visível/.test(p.textContent.trim())) return;
      const antes = p.previousSibling;
      if (antes && antes.nodeType === 3) antes.data = antes.data.replace(/\s*·\s*$/, '');
      p.remove();
    });
    if (!abrir) { acoes.replaceChildren(tresPontinhos(outros)); return; }
    const titulo = r.querySelector('.doc-title'), nome = elem('<button type="button" class="linha-abrir"></button>');
    nome.append(...titulo.childNodes); titulo.append(nome);
    const dentro = !abrir.matches('.principal');
    const falhou = e => { console.error('Abrir item da lista:', e); mostrarAviso('Não foi possível abrir. Atualize a página e tente de novo.'); };
    nome.onclick = ev => {
      ev.stopPropagation();
      try {
        const p = abrir.onclick(ev);
        if (p && p.catch) p.catch(falhou);
        if (!dentro) return;
        if (!estado.form) throw new Error('o formulário não abriu');
        porNoFormulario(outros);
      } catch (e) { falhou(e); }
    };
    // Clique em qualquer ponto da linha, menos nos três pontinhos
    r.addEventListener('click', ev => { if (!ev.target.closest('button,a,.mais')) nome.click(); });
    r.classList.add('abre');
    acoes.replaceChildren(...(dentro || !outros.length ? [] : [tresPontinhos(outros)]), elem(`<span class="linha-seta" aria-hidden="true">${icone('ir')}</span>`));
  }

  // Busca por nome: em Acessos, sempre; nas outras listas, a partir de 8 itens.
  function arrumarBusca(lista) {
    const linhas = [...lista.querySelectorAll(':scope>.destaque-admin-row')];
    let barra = lista.previousElementSibling;
    if (!barra || !barra.matches('.lista-barra')) {
      if (!linhas.length || (linhas.length < 8 && lista.id !== 'listaAcessos')) return;
      barra = elem(`<div class="lista-barra"><span class="lista-busca">${icone('lupa')}<input type="search" placeholder="Buscar" aria-label="Buscar na lista"></span><button type="button" class="lista-aviso" aria-pressed="false" hidden></button><p class="doc-meta" role="status"></p></div>`);
      lista.before(barra);
      barra.querySelector('input').addEventListener('input', () => filtrar(lista, barra));
      barra.querySelector('.lista-aviso').onclick = ev => { const b = ev.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); filtrar(lista, barra); };
    }
    const faltam = linhas.filter(l => l.dataset.falta).length, aviso = barra.querySelector('.lista-aviso');
    aviso.hidden = !faltam;
    if (!faltam) aviso.setAttribute('aria-pressed', 'false');
    aviso.textContent = `${faltam} sem e-mail`;
    filtrar(lista, barra);
  }
  function filtrar(lista, barra) {
    const termo = simples(barra.querySelector('input').value.trim()), soFalta = barra.querySelector('.lista-aviso').getAttribute('aria-pressed') === 'true';
    let achou = 0;
    lista.querySelectorAll(':scope>.destaque-admin-row').forEach(l => {
      const fica = (!termo || simples(l.textContent + ' ' + (l.dataset.busca || '')).includes(termo)) && (!soFalta || !!l.dataset.falta);
      l.hidden = !fica; achou += fica;
    });
    barra.querySelector('[role=status]').textContent = termo && !achou ? 'Nada encontrado.' : '';
  }

  const listas = [...document.querySelectorAll('.admin-section [id^="lista"]')];
  const arrumar = lista => { lista.querySelectorAll(':scope>.destaque-admin-row:not([data-linha])').forEach(arrumarLinha); arrumarBusca(lista); };
  listas.forEach(l => { arrumar(l); new MutationObserver(() => arrumar(l)).observe(l, { childList: true }); });
})();

// ---- Acessos: a pessoa abre num painel ao lado (embaixo, no celular) ----
const painelAcesso = (function () {
  const d = document.getElementById('painelAcesso');
  let aberto = false, relogio;
  d.addEventListener('cancel', e => { e.preventDefault(); cancelarForm('acesso'); });
  d.addEventListener('close', () => { // fechado pelo próprio navegador: o painel precisa poder abrir de novo
    if (!aberto) return;
    aberto = false; formSujo = false; if (estado.form === 'acesso') fecharForm('acesso');
  });
  d.addEventListener('mousedown', e => { if (e.target === d) cancelarForm('acesso'); });
  return {
    get aberto() { return aberto; },
    mostrar(sim) {
      if (sim === aberto) return;
      aberto = sim; clearTimeout(relogio); d.classList.remove('saindo');
      if (sim) { if (!d.open) d.showModal(); d.querySelector('.folha-corpo').scrollTop = 0; return; }
      if (!MOV()) { d.close(); return; }
      d.classList.add('saindo'); relogio = setTimeout(() => { d.classList.remove('saindo'); d.close(); }, 200);
    },
  };
})();
