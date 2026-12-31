// Listas suspensas no visual do portal. O celular abre as dele com o tema da pessoa (claro ou
// escuro), por isso cada <select> ganha uma lista própria. O <select> continua na página, guarda
// o valor e dispara o "change" de sempre: o resto do código não muda. Visual em css/lista.css.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const simples = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const SETA = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const CERTO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  let n = 0;

  function nomeDe(sel) {
    if (sel.getAttribute('aria-label')) return sel.getAttribute('aria-label');
    const l = (sel.labels && sel.labels[0]) || (sel.previousElementSibling && sel.previousElementSibling.tagName === 'LABEL' ? sel.previousElementSibling : null);
    return l ? l.textContent.replace(/[:*]\s*$/, '').trim() : 'Escolha uma opção';
  }

  function vestir(sel) {
    if (sel.dataset.lista || sel.multiple) return;
    sel.dataset.lista = '1';
    const id = 'lista' + (++n);
    const b = document.createElement('div');
    b.className = 'lista-botao'; b.tabIndex = 0;
    b.setAttribute('role', 'combobox'); b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = `<span></span>${SETA}`;
    sel.classList.add('lista-nativa'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.after(b);

    const atualizar = () => {
      const o = sel.options[sel.selectedIndex];
      b.firstChild.textContent = o ? o.textContent : '';
      b.setAttribute('aria-label', `${nomeDe(sel)}: ${o ? o.textContent.trim() : 'nenhuma opção'}`);
      b.setAttribute('aria-disabled', sel.disabled); b.tabIndex = sel.disabled ? -1 : 0;
      b.hidden = sel.hidden || sel.style.display === 'none';
    };
    // O código da página muda o valor direto (select.value = ...): a lista precisa acompanhar.
    ['value', 'selectedIndex'].forEach(p => {
      const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, p);
      Object.defineProperty(sel, p, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); atualizar(); } });
    });
    sel.addEventListener('change', atualizar);
    sel.addEventListener('focus', () => b.focus());
    sel.form && sel.form.addEventListener('reset', () => setTimeout(atualizar));
    new MutationObserver(atualizar).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'style', 'selected'] });

    b.addEventListener('click', () => { if (!sel.disabled) abrir(sel, b, id); });
    b.addEventListener('keydown', e => {
      if (sel.disabled) return;
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) || (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault(); abrir(sel, b, id, e.key.length === 1 && e.key !== ' ' ? e.key : '');
      }
    });
    atualizar();
  }

  function abrir(sel, b, id, letra) {
    const ops = [...sel.options], celular = innerWidth <= 640;
    const d = document.createElement('dialog');
    d.className = 'lista-janela' + (celular ? ' embaixo' : ''); d.setAttribute('aria-label', nomeDe(sel));
    d.innerHTML = `${celular ? `<p class="lista-titulo">${esc(nomeDe(sel))}</p>` : ''}<ul id="${id}" role="listbox" tabindex="-1" aria-label="${esc(nomeDe(sel))}">${ops.map((o, i) =>
      `<li id="${id}-${i}" role="option" aria-selected="${i === sel.selectedIndex}" ${o.disabled ? 'aria-disabled="true"' : ''}><span>${esc(o.textContent)}</span>${i === sel.selectedIndex ? CERTO : ''}</li>`).join('')}</ul>`;
    document.body.append(d);
    const ul = d.querySelector('ul'), itens = [...ul.children];
    let marcado = Math.max(0, sel.selectedIndex), busca = '', relogio;
    const marcar = (i, rolar = true) => {
      itens[marcado] && itens[marcado].classList.remove('marcado');
      marcado = Math.max(0, Math.min(itens.length - 1, i));
      if (!itens[marcado]) return;
      itens[marcado].classList.add('marcado'); ul.setAttribute('aria-activedescendant', itens[marcado].id);
      if (rolar) itens[marcado].scrollIntoView({ block: 'nearest' });
    };
    const digitar = k => {
      clearTimeout(relogio); relogio = setTimeout(() => { busca = ''; }, 700); busca += simples(k);
      const i = ops.findIndex(o => simples(o.textContent.trim()).startsWith(busca)); if (i >= 0) marcar(i);
    };
    let fechado = false;
    const fechar = () => {
      if (fechado) return; fechado = true;
      removeEventListener('resize', fechar); removeEventListener('scroll', rolou, true);
      d.close(); d.remove(); b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true });
    };
    const rolou = e => { if (!celular && !d.contains(e.target)) fechar(); };
    const escolher = i => {
      if (!ops[i] || ops[i].disabled) return;
      const mudou = i !== sel.selectedIndex;
      fechar();
      if (!mudou) return;
      sel.selectedIndex = i;
      sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
    };
    d.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
    d.addEventListener('click', e => { const li = e.target.closest('li'); if (li) escolher(itens.indexOf(li)); else if (e.target === d) fechar(); });
    ul.addEventListener('pointermove', e => { const li = e.pointerType === 'mouse' && e.target.closest('li'); if (li) marcar(itens.indexOf(li), false); });
    ul.addEventListener('keydown', e => {
      const passo = { ArrowDown: marcado + 1, ArrowUp: marcado - 1, Home: 0, End: itens.length - 1, PageDown: marcado + 8, PageUp: marcado - 8 }[e.key];
      if (passo !== undefined) { e.preventDefault(); marcar(passo); }
      else if (e.key === 'Enter' || (e.key === ' ' && !busca)) { e.preventDefault(); escolher(marcado); }
      else if (e.key === 'Tab') { e.preventDefault(); fechar(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); digitar(e.key); }
    });
    d.showModal(); b.setAttribute('aria-expanded', 'true');
    if (!celular) {
      const r = b.getBoundingClientRect(), abaixo = innerHeight - r.bottom - 14, acima = r.top - 14, sobe = abaixo < 240 && acima > abaixo;
      d.style.minWidth = r.width + 'px'; d.style.maxHeight = Math.min(380, sobe ? acima : abaixo) + 'px';
      d.style.left = Math.max(8, Math.min(r.left, innerWidth - d.offsetWidth - 8)) + 'px';
      d.style.top = (sobe ? r.top - d.offsetHeight - 6 : r.bottom + 6) + 'px';
    }
    ul.focus({ preventScroll: true }); marcar(marcado); if (letra) digitar(letra);
    addEventListener('resize', fechar); addEventListener('scroll', rolou, true);
  }

  const todos = raiz => { if (raiz.matches && raiz.matches('select')) vestir(raiz); if (raiz.querySelectorAll) raiz.querySelectorAll('select').forEach(vestir); };
  todos(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(todos))).observe(document.body, { childList: true, subtree: true });
})();
