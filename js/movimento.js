// Movimentos do portal e navegação no celular. O visual fica em css/movimento.css.
// Cada bloco abaixo é um efeito e funciona sozinho: para tirar um, apague o bloco.
// Sem a classe "mov" no html (ver js/inicio.js) tudo continua funcionando, só que parado.
const MOV = () => document.documentElement.classList.contains('mov');
const elem = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const escMov = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const guardar = (tipo, chave, valor) => { try { return valor === undefined ? window[tipo].getItem(chave) : window[tipo].setItem(chave, valor); } catch (e) { return null; } };
// Busca: todas as palavras precisam aparecer, em qualquer ordem. Os dois textos já vêm sem acento.
const contem = (texto, termo) => termo.split(/\s+/).every(p => texto.includes(p));
const celular = matchMedia('(max-width: 900px)');

// ---- Aparelho que não sustenta o movimento: mede os primeiros quadros e, se engasgar, desliga ----
(function () {
  if (!MOV()) return;
  const tempos = []; let antes = 0;
  requestAnimationFrame(function quadro(t) {
    if (document.hidden) return;
    if (antes) tempos.push(t - antes);
    antes = t;
    if (tempos.length < 50) return requestAnimationFrame(quadro);
    if (tempos.sort((a, b) => a - b)[25] > 45) document.documentElement.classList.remove('mov');
  });
})();

// ---- Troca de ícone ----
function trocarIcone(alvo, nome) {
  const velho = alvo.querySelector('.icone');
  if (!velho) return;
  const novo = elem(icone(nome));
  if (!MOV()) { velho.replaceWith(novo); return; }
  const some = { opacity: 0, transform: 'scale(.5)' }, inteiro = { opacity: 1, transform: 'scale(1)' };
  velho.animate([inteiro, some], { duration: 130, easing: 'ease-in' }).finished.catch(() => {}).then(() => {
    velho.replaceWith(novo);
    novo.animate([some, inteiro], { duration: 220, easing: 'ease-out' });
  });
}

// ---- Círculo de confirmação que se desenha ----
function desenhoOk() {
  const svg = elem(`<svg class="ok-desenho" viewBox="0 0 120 120" aria-hidden="true"><circle class="onda" cx="60" cy="60" r="44"/><circle class="trilho" cx="60" cy="60" r="44"/>
    <circle class="arco" cx="60" cy="60" r="44" pathLength="100" transform="rotate(-90 60 60)"/><path class="risco" d="M41 61.5l12.5 12.5L80 47.5" pathLength="100"/></svg>`);
  if (!MOV()) return svg;
  const traco = (el, ms, curva) => { el.style.strokeDashoffset = 100; return el.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: ms, easing: curva, fill: 'forwards' }).finished; };
  const [arco, risco, onda] = ['.arco', '.risco', '.onda'].map(s => svg.querySelector(s));
  risco.style.strokeDashoffset = 100;
  requestAnimationFrame(async () => {
    try {
      await traco(arco, 520, 'cubic-bezier(.65,0,.35,1)');
      await traco(risco, 260, 'cubic-bezier(.3,.7,.2,1)');
      svg.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
      onda.animate([{ transform: 'scale(1)', opacity: .45 }, { transform: 'scale(1.42)', opacity: 0 }], { duration: 750, easing: 'ease-out' });
    } catch (e) { arco.style.strokeDashoffset = risco.style.strokeDashoffset = 0; }
  });
  return svg;
}
function pulsar(el) {
  if (!el || !MOV()) return;
  el.classList.remove('pulsa'); void el.offsetWidth; el.classList.add('pulsa');
  setTimeout(() => el.classList.remove('pulsa'), 1500);
}

// ---- Pilha de avisos: avisar({ titulo, texto, icone, href }) ----
const avisar = (function () {
  const MAX = 3;
  let pilha, aberta = false;
  const vivos = () => [...pilha.querySelectorAll('.mv-aviso:not(.saindo)')];
  function arrumar() {
    const lista = vivos().reverse(); // o mais novo na frente
    let soma = 0;
    lista.forEach((a, k) => {
      a.style.zIndex = 10 - k; a.classList.toggle('atras', k > 0 && !aberta);
      a.style.transform = aberta ? `translateY(${-soma}px)` : `translateY(${-k * 13}px) scale(${1 - k * .06})`;
      a.style.opacity = aberta ? 1 : 1 - k * .1;
      soma += a.offsetHeight + 8;
    });
    pilha.style.height = lista.length ? (aberta ? soma - 8 : lista[0].offsetHeight) + 'px' : 0;
  }
  function sair(a) {
    if (!a.isConnected || a.classList.contains('saindo')) return;
    if (aberta) { setTimeout(() => sair(a), 2500); return; } // a pessoa está lendo
    a.classList.add('saindo'); a.style.opacity = 0;
    setTimeout(() => a.remove(), 400); arrumar();
  }
  const abrir = sim => { aberta = sim; arrumar(); };
  return function (m) {
    if (!pilha) {
      pilha = elem('<div class="avisos" role="status" popover="manual"></div>'); document.body.append(pilha);
      pilha.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') abrir(true); });
      pilha.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') abrir(false); });
      pilha.addEventListener('focusin', () => abrir(true)); pilha.addEventListener('focusout', () => abrir(false));
      // No celular, o primeiro toque abre a pilha; o segundo segue o aviso.
      pilha.addEventListener('click', e => { if (!aberta && vivos().length > 1) { e.preventDefault(); abrir(true); setTimeout(() => abrir(false), 6000); } });
    }
    if (pilha.showPopover) { if (pilha.matches(':popover-open')) pilha.hidePopover(); pilha.showPopover(); } // sempre por cima, até de janela aberta
    const a = elem(m.href ? `<a class="mv-aviso" href="${escMov(m.href)}"></a>` : '<div class="mv-aviso"></div>');
    a.append(m.icone ? elem(`<span class="disco">${icone(m.icone)}</span>`) : desenhoOk(), elem(`<span><b>${escMov(m.titulo)}</b>${m.texto ? `<small>${escMov(m.texto)}</small>` : ''}</span>`));
    a.style.transform = 'translateY(40px) scale(.96)'; a.style.opacity = 0;
    pilha.append(a); void a.offsetHeight;
    if (vivos().length > MAX) { const velho = vivos()[0]; velho.classList.add('saindo'); velho.style.opacity = 0; setTimeout(() => velho.remove(), 400); }
    arrumar();
    setTimeout(() => sair(a), m.href ? 9000 : Math.max(5000, 90 * (m.titulo + (m.texto || '')).length));
  };
})();

// ---- Painel inferior (janela no computador). Devolve o <dialog>, com fechar() ----
function abrirFolha(titulo, conteudo, aoFechar) {
  const antes = document.activeElement;
  const d = elem(`<dialog class="folha" aria-label="${escMov(titulo)}"><div class="folha-alca" aria-hidden="true"></div>
    <div class="folha-topo"><h2>${escMov(titulo)}</h2><button class="mv-fechar" aria-label="Fechar">${icone('fechar')}</button></div><div class="folha-corpo elastico"></div></dialog>`);
  d.querySelector('.folha-corpo').append(conteudo);
  let fechando = false;
  d.fechar = () => {
    if (fechando) return; fechando = true;
    const fim = () => { d.close(); d.remove(); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); if (aoFechar) aoFechar(); };
    if (!MOV()) return fim();
    d.style.transform = ''; d.classList.add('saindo'); setTimeout(fim, 210);
  };
  d.addEventListener('cancel', e => { e.preventDefault(); d.fechar(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('.mv-fechar')) d.fechar(); });
  // Puxar para baixo pela alça fecha
  let y0 = null, dy = 0;
  const alcas = [d.querySelector('.folha-alca'), d.querySelector('.folha-topo')];
  alcas.forEach(a => a.addEventListener('pointerdown', e => { if (e.target.closest('button') || innerWidth > 640) return; y0 = e.clientY; a.setPointerCapture(e.pointerId); }));
  d.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; });
  const solta = () => { if (y0 === null) return; y0 = null; if (dy > 90) { if (MOV()) { d.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(105%)' }], { duration: 200, easing: 'ease-in' }); } d.fechar(); } else { if (MOV()) d.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); d.style.transform = ''; } dy = 0; };
  d.addEventListener('pointerup', solta); d.addEventListener('pointercancel', solta);
  document.body.append(d); d.showModal();
  return d;
}

// Pergunta antes de algo sem volta: if (!await confirmar('Excluir?', 'Excluir')) return;
// Com "digitar", o botão só libera depois que a pessoa escreve a palavra pedida.
function confirmar(pergunta, botao = 'Confirmar', digitar = '') {
  return new Promise(resolver => {
    let sim = false;
    const c = elem(`<div><p>${escMov(pergunta)}</p>${digitar ? `<label class="folha-digitar">Para confirmar, escreva ${escMov(digitar)}<input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>` : ''}<div class="folha-botoes"><button class="btn-reto claro" data-nao>Cancelar</button><button class="btn-reto ${/^(Excluir|Bloquear)/.test(botao) ? 'perigo' : ''}" data-sim>${escMov(botao)}</button></div></div>`);
    const d = abrirFolha('Tem certeza?', c, () => resolver(sim));
    c.querySelector('[data-nao]').onclick = () => d.fechar();
    c.querySelector('[data-sim]').onclick = () => { sim = true; d.fechar(); };
    const campo = c.querySelector('input'), botaoSim = c.querySelector('[data-sim]');
    if (campo) {
      botaoSim.disabled = true;
      campo.oninput = () => { botaoSim.disabled = campo.value.trim().toUpperCase() !== digitar.toUpperCase(); };
    }
    (campo || c.querySelector('[data-nao]')).focus();
  });
}

// Recado que a pessoa precisa ler (um erro, por exemplo), no lugar do alert() do navegador.
function mostrarAviso(texto) {
  const c = elem(`<div><p>${escMov(texto)}</p><div class="folha-botoes uma"><button class="btn-reto" data-ok>Entendi</button></div></div>`);
  const d = abrirFolha('Atenção', c);
  c.querySelector('[data-ok]').onclick = () => d.fechar();
  c.querySelector('[data-ok]').focus();
}

// ---- Fim de lista elástico: em qualquer lista com rolagem própria e a classe "elastico" ----
(function () {
  document.querySelectorAll('.menu,.busca-resultado,.bday-list,.aniv-previa').forEach(el => el.classList.add('elastico'));
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.querySelectorAll) n.querySelectorAll('.bday-list').forEach(el => el.classList.add('elastico')); }))).observe(document.body, { childList: true, subtree: true });
  const listaDe = alvo => { const l = alvo.closest && alvo.closest('.elastico'); return l && l.scrollHeight > l.clientHeight + 2 ? l : null; };
  const passou = (l, d) => (d > 0 && l.scrollTop + l.clientHeight >= l.scrollHeight - 1) || (d < 0 && l.scrollTop <= 0);
  const puxar = (l, d) => { l.classList.remove('soltando'); l.classList.add('puxando'); l.style.setProperty('--puxa', -Math.sign(d) * 46 * (1 - Math.exp(-Math.abs(d) / 110)) + 'px'); };
  const soltar = l => { l.classList.remove('puxando'); l.classList.add('soltando'); setTimeout(() => l.classList.remove('soltando'), 520); };
  let lista = null, y = 0, excesso = 0, espera;
  addEventListener('touchstart', e => { lista = MOV() ? listaDe(e.target) : null; y = e.touches[0].clientY; excesso = 0; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!lista || e.target.closest('.ordem-alca')) return;
    const d = y - e.touches[0].clientY; y = e.touches[0].clientY;
    if (excesso || passou(lista, d)) { const novo = excesso + d; excesso = excesso && Math.sign(novo) !== Math.sign(excesso) ? 0 : novo; if (excesso) puxar(lista, excesso); }
  }, { passive: true });
  addEventListener('touchend', () => { if (lista && excesso) soltar(lista); lista = null; }, { passive: true });
  addEventListener('wheel', e => {
    const l = MOV() ? listaDe(e.target) : null;
    if (!l || !passou(l, e.deltaY) || l.dataset.solta) return;
    excesso = Math.max(-160, Math.min(160, excesso + e.deltaY)); puxar(l, excesso);
    clearTimeout(espera);
    espera = setTimeout(() => { excesso = 0; soltar(l); l.dataset.solta = 1; setTimeout(() => delete l.dataset.solta, 350); }, 90);
  }, { passive: true });
})();

// ---- Lista que não cabe: some aos poucos embaixo e mostra uma seta até chegar ao fim ----
function mostrarQueTemMais(listas) {
  listas.forEach(l => {
    const ver = () => l.parentElement.classList.toggle('tem-mais', l.scrollHeight - l.clientHeight - l.scrollTop > 6);
    l.addEventListener('scroll', ver, { passive: true }); addEventListener('resize', ver); ver();
  });
}

// ---- Confete para quem faz aniversário hoje: uma vez quando o quadro aparece, e a cada toque no destaque ----
function festejar(quadro, destaque) {
  function confete() {
    if (!MOV() || quadro.querySelector('.confetes')) return;
    const cores = ['#F9B318', '#DE2029', '#92C03E', '#3842B4', '#24A9E1'], caixa = elem('<div class="confetes" aria-hidden="true"></div>'), alto = quadro.offsetHeight;
    quadro.append(caixa);
    for (let i = 0; i < 44; i++) {
      const p = document.createElement('i'), lado = Math.random() - .5;
      p.style.cssText = `left:${Math.random() * 100}%;background:${cores[i % 5]};border-radius:${i % 3 ? 2 : 9}px`;
      caixa.append(p);
      p.animate([{ transform: 'translate(0,-20px) rotate(0deg)', opacity: 1 }, { opacity: 1, offset: .75 }, { transform: `translate(${lado * 130}px,${alto * (.6 + Math.random() * .4)}px) rotate(${lado * 1400}deg)`, opacity: 0 }],
        { duration: 1700 + Math.random() * 1300, delay: Math.random() * 500, easing: 'cubic-bezier(.2,.5,.5,1)', fill: 'both' });
    }
    setTimeout(() => caixa.remove(), 3600);
  }
  destaque.addEventListener('click', () => { pulsar(destaque); confete(); });
  if (!window.IntersectionObserver) return;
  const olho = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { olho.disconnect(); setTimeout(confete, 350); } }, { threshold: .6 });
  olho.observe(destaque);
}

// ---- Carrossel com profundidade: devolve { ir, passo } e avisa quando muda ----
function carrossel(raiz, inicio, aoMudar) {
  const cartoes = [...raiz.querySelectorAll('.roda-cartao')], N = cartoes.length;
  let atual = inicio || 0, x0 = null, arrastou = false;
  const lugar = i => { const k = ((i - atual) % N + N) % N; return k > N / 2 ? k - N : k; };
  function arrumar() {
    const l = cartoes[0].offsetWidth || 140;
    const forma = k => { const a = Math.abs(k); return `translateX(${k * l * .8 - Math.sign(k) * (a > 1 ? l * .15 * (a - 1) : 0)}px) scale(${Math.max(.4, 1 - a * .17)})`; };
    cartoes.forEach((c, i) => {
      const k = lugar(i), a = Math.abs(k), antes = c.dataset.k === undefined ? k : +c.dataset.k;
      if (Math.abs(k - antes) > Math.max(2, N / 2)) { c.style.transition = 'none'; c.style.transform = forma(k + Math.sign(k)); c.style.opacity = 0; void c.offsetWidth; c.style.transition = ''; }
      c.dataset.k = k;
      c.style.transform = forma(k);
      const desfoque = a && a < 3 ? `blur(${a * 1.8}px)` : 'none', figura = c.querySelector('.roda-figura');
      (figura || c).style.filter = desfoque; // na turma de mascotes o nome da área fica sempre nítido
      c.style.opacity = a > 2 ? 0 : a > 1 ? .6 : 1;
      c.style.visibility = a > 3 ? 'hidden' : '';
      c.style.zIndex = 10 - a;
      c.tabIndex = -1; c.setAttribute('aria-hidden', a > 0);
    });
    if (aoMudar) aoMudar(atual, cartoes[atual]);
  }
  const ir = i => { atual = (i % N + N) % N; arrumar(); };
  cartoes.forEach((c, i) => c.addEventListener('click', e => { if (arrastou || i !== atual) { e.preventDefault(); e.stopPropagation(); } if (!arrastou && i !== atual) ir(i); }));
  raiz.addEventListener('pointerdown', e => { x0 = e.clientX; arrastou = false; });
  raiz.addEventListener('dragstart', e => e.preventDefault());
  raiz.addEventListener('pointermove', e => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) > 36) { x0 = null; arrastou = true; ir(atual + (d < 0 ? 1 : -1)); } });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => raiz.addEventListener(t, () => { x0 = null; }));
  raiz.tabIndex = 0;
  raiz.addEventListener('keydown', e => { if (e.key === 'ArrowRight') ir(atual + 1); if (e.key === 'ArrowLeft') ir(atual - 1);
    const lista = /^Arrow(Up|Down)$/.test(e.key) && cartoes[atual].querySelector('.roda-lista'); if (lista) { e.preventDefault(); lista.scrollTop += e.key === 'ArrowDown' ? 60 : -60; } if (e.key === 'Enter' && cartoes[atual].href) cartoes[atual].click(); });
  arrumar();
  addEventListener('resize', arrumar);
  return { ir, passo: n => ir(atual + n) };
}

// ---- Cartão que cresce até virar a página seguinte ----
function expandirPara(cartao, url) {
  const bloco = cartao.querySelector('.hub-bloco') || cartao, r = bloco.getBoundingClientRect();
  const cor = getComputedStyle(cartao.matches('.agenda-linha') ? document.querySelector('.abertura') : bloco).backgroundColor;
  const fundo = elem('<div class="expande"></div>'); fundo.style.background = cor; document.body.append(fundo);
  const op = { duration: 300, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'forwards' };
  fundo.style.transformOrigin = '0 0';
  fundo.animate([{ transform: `translate(${r.left}px,${r.top}px) scale(${r.width / innerWidth},${r.height / innerHeight})` }, { transform: 'none' }], op);
  const img = bloco.querySelector('img');
  let copia;
  if (img) {
    const m = img.getBoundingClientRect(), alto = celular.matches ? 182 : 300, larg = m.width * alto / m.height;
    copia = img.cloneNode(); copia.className = 'expande-mascote'; copia.removeAttribute('style');
    copia.style.cssText = `left:0;top:0;width:${larg}px;height:${alto}px;max-width:none`;
    document.body.append(copia);
    const fim = celular.matches ? [innerWidth - larg - 12, 72] : [Math.min(innerWidth - 40, innerWidth / 2 + 600) - larg, 90];
    copia.animate([{ transform: `translate(${m.left}px,${m.top}px) scale(${m.height / alto})` }, { transform: `translate(${fim[0]}px,${fim[1]}px) scale(1)` }], op);
  }
  guardar('sessionStorage', 'cartao', Date.now());
  setTimeout(() => { location.href = url; if (window.abrindoPagina) window.abrindoPagina(); }, 140); // a página já vem vindo enquanto o cartão cresce
  setTimeout(() => { fundo.remove(); if (copia) copia.remove(); }, 20000);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a.hub-card, a.roda-cartao, a.agenda-linha[href^="curso.html"]');
  if (!a || e.defaultPrevented || !MOV() || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); expandirPara(a, a.href);
});
addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('.expande,.expande-mascote').forEach(x => x.remove()); });

// Mesma ideia dentro da página: o cartão de categoria cresce até virar a lista completa.
function trocarCrescendo(cartao, trocar, acharNovo) {
  if (!MOV() || !document.startViewTransition || !cartao) return trocar();
  cartao.style.viewTransitionName = 'cartao';
  const t = document.startViewTransition(() => { cartao.style.viewTransitionName = ''; trocar(); const n = acharNovo(); if (n) n.style.viewTransitionName = 'cartao'; });
  t.finished.finally(() => { const n = acharNovo(); if (n) n.style.viewTransitionName = ''; });
}

// ---- Menu lateral, abas embaixo, busca embaixo, título que encolhe e botão flutuante ----
(function () {
  const menu = document.getElementById('menu'), barra = document.querySelector('.barra'), raiz = document.documentElement;
  if (!menu || !barra) return;
  const ICONE_AREA = { 'pops.html': 'documento', 'documentos.html': 'manual', 'educacao.html': 'curso', 'qualidade.html': 'escudo', 'boletim.html': 'relatorio', 'comunica.html': 'megafone', 'ideias.html': 'ideia', 'contatos.html': 'telefone' };
  const lateral = matchMedia('(max-width: 1270px)');
  const botao = document.querySelector('.menu-botao');
  const veu = elem('<div class="mv-veu"></div>'); barra.append(veu);
  menu.prepend(elem(`<div class="menu-topo"><span>Áreas</span><button class="mv-fechar" aria-label="Fechar o menu">${icone('fechar')}</button></div>`));
  menu.append(elem('<div class="menu-pe"><img src="img/visual/logo.svg" alt="UPED, Unidade Pediátrica de Juazeiro" width="150" height="83"><span>Developed by Datum Studio</span></div>')); // no celular, faz as vezes do rodapé
  const atualizarIcones = () => menu.querySelectorAll('a:not(.menu-inicio)').forEach(a => {
    const i = a.querySelector('.icone');
    if (lateral.matches && !i) a.prepend(elem(icone(ICONE_AREA[a.getAttribute('href')] || 'documento'))); else if (!lateral.matches && i) i.remove();
  });
  let quemAbriu = null, aberto = false, vigia = null;
  function abrirMenu(sim) {
    if (sim === aberto) return;
    aberto = sim;
    if (sim) quemAbriu = document.activeElement;
    menu.classList.toggle('aberto', sim); veu.classList.toggle('aberto', sim); barra.classList.toggle('com-menu', sim);
    [...document.body.children].forEach(x => { if (x !== barra && x.tagName !== 'SCRIPT') x.inert = sim; });
    [...barra.firstElementChild.children].forEach(x => { if (x !== menu) x.inert = sim; });
    if (botao) { botao.setAttribute('aria-expanded', sim); trocarIcone(botao, sim ? 'fechar' : 'menu'); }
    document.body.style.overflow = sim ? 'hidden' : '';
    // No Android, o botão voltar do aparelho fecha o menu em vez de sair da página
    if (sim && window.CloseWatcher) { vigia = new CloseWatcher(); vigia.onclose = () => { vigia = null; abrirMenu(false); }; } else if (vigia) { vigia.destroy(); vigia = null; }
    if (sim) menu.querySelector('.mv-fechar').focus(); else if (quemAbriu) quemAbriu.focus({ preventScroll: true });
  }
  if (botao) botao.addEventListener('click', () => abrirMenu(true));
  veu.addEventListener('click', () => abrirMenu(false));
  menu.querySelector('.mv-fechar').addEventListener('click', () => abrirMenu(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') abrirMenu(false); });
  addEventListener('pagehide', () => abrirMenu(false));
  lateral.addEventListener('change', () => { abrirMenu(false); atualizarIcones(); }); atualizarIcones();

  // Abas
  raiz.classList.add('com-doca');
  const aqui = location.pathname.split('/').pop() || 'index.html';
  const aba = (href, ic, nome) => `<a href="${href}"${href === aqui ? ' aria-current="page"' : ''}>${icone(ic)}${nome}</a>`;
  const doca = elem(`<div class="doca"><div class="doca-busca"></div><nav class="abas" aria-label="Atalhos">${aba('index.html', 'casa', 'Início')}${aba('pops.html', 'documento', 'Protocolos')}${aba('educacao.html', 'curso', 'Educação')}${aba('contatos.html', 'telefone', 'Contatos')}<button type="button">${icone('menu')}Menu</button></nav></div>`);
  document.body.append(doca);
  doca.querySelector('button').addEventListener('click', () => abrirMenu(true));

  // A busca da página muda de lugar no celular: sai da abertura e vai para perto do dedão
  const busca = document.querySelector('.abertura .busca-caixa'), lugar = document.createComment('busca'), dentro = doca.firstElementChild;
  if (busca) {
    busca.before(lugar);
    const mover = () => { if (celular.matches) dentro.append(busca); else lugar.after(busca); raiz.classList.toggle('com-doca-busca', celular.matches); };
    mover(); celular.addEventListener('change', mover);
    const campo = busca.querySelector('input'), principal = document.querySelector('main');
    campo.addEventListener('input', () => { if (celular.matches && campo.id === 'busca' && campo.value && principal.getBoundingClientRect().top > 90) principal.scrollIntoView({ behavior: MOV() ? 'smooth' : 'auto' }); });
  }
  if (window.visualViewport) {
    const ajustar = () => {
      const falta = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop), sim = celular.matches && falta > 120 && visualViewport.scale < 1.05;
      raiz.classList.toggle('com-teclado', sim); doca.style.setProperty('--teclado', (sim ? falta : 0) + 'px');
    };
    visualViewport.addEventListener('resize', ajustar); visualViewport.addEventListener('scroll', ajustar);
  }

  // Título grande que encolhe e vai para a barra; a busca se recolhe ao descer e volta ao subir
  const h1 = document.querySelector('.abertura h1');
  // Na barra cabe pouco: as áreas usam o nome curto do menu; a Home e os cursos, o título da página
  const atualNoMenu = menu.querySelector('a[aria-current]:not(.menu-inicio)');
  const curto = () => atualNoMenu && atualNoMenu.getAttribute('href') === aqui ? atualNoMenu.textContent.trim() : h1.textContent.trim();
  const titulo = h1 && elem(`<span class="barra-titulo" aria-hidden="true">${escMov(curto())}</span>`);
  if (titulo) {
    document.querySelector('.barra-logo').after(titulo);
    new MutationObserver(() => { titulo.textContent = curto(); medir(); }).observe(h1, { childList: true, characterData: true, subtree: true });
  }
  let ini = 0, fim = 1, yAntes = scrollY, marcado = false;
  function medir() {
    if (!h1) return;
    titulo.style.fontSize = '';
    if (titulo.scrollWidth > titulo.clientWidth && titulo.clientWidth) titulo.style.fontSize = Math.max(15, Math.floor(19 * titulo.clientWidth / titulo.scrollWidth)) + 'px';
    const topo = h1.offsetParent ? h1.getBoundingClientRect().top + scrollY : 0; ini = Math.max(0, topo - barra.offsetHeight - 40); fim = topo - barra.offsetHeight + h1.offsetHeight * .8;
    desenhar();
  }
  function desenhar() {
    marcado = false;
    if (!celular.matches) return;
    const y = scrollY;
    raiz.style.setProperty('--p', Math.max(0, Math.min(1, (y - ini) / Math.max(1, fim - ini))).toFixed(3));
    if (Math.abs(y - yAntes) > 8) {
      const recolher = y > yAntes && y > 160 && !doca.contains(document.activeElement);
      doca.classList.toggle('recolhida', recolher); raiz.classList.toggle('doca-recolhida', recolher); yAntes = y;
    }
  }
  addEventListener('scroll', () => { if (!marcado) { marcado = true; requestAnimationFrame(desenhar); } }, { passive: true });
  addEventListener('resize', medir); addEventListener('load', medir); medir();
  const sessao = document.getElementById('sessao'); if (sessao) new MutationObserver(medir).observe(sessao, { childList: true, subtree: true });

  // Botão flutuante com painel inferior. Não aparece onde o formulário já está na página.
  if (!/^(ideias|qualidade|curso|certificado|certificados)\.html$/.test(aqui)) {
    const mais = elem(`<button class="flutuante" aria-label="Enviar ideia, notificar evento ou achar um ramal">${icone('mais')}</button>`);
    document.body.append(mais);
    mais.addEventListener('click', () => {
      const op = (href, ic, t, s) => `<a class="folha-opcao" href="${href}"><span class="disco">${icone(ic)}</span><span><b>${t}</b><small>${s}</small></span></a>`;
      trocarIcone(mais, 'fechar');
      abrirFolha('O que você quer fazer?', elem(`<div>${op('ideias.html#enviar', 'ideia', 'Enviar uma ideia', 'Vai direto para a Direção')}${op('qualidade.html#notificar', 'alerta', 'Notificar um evento', 'Só a Qualidade e a Direção leem')}${op('contatos.html', 'telefone', 'Achar um ramal', 'Setores e serviços de apoio')}</div>`), () => trocarIcone(mais, 'mais'));
    });
  }
})();

// ---- Home no celular: a turma de mascotes vira carrossel ----
(function () {
  const turma = document.querySelector('.abertura-home .turma'), cards = [...document.querySelectorAll('a.hub-card')];
  if (!turma || !cards.length) return;
  const roda = elem(`<div class="roda roda-turma" role="group" aria-label="Áreas do portal, com os mascotes">${cards.map(c => {
    const cor = [...c.querySelector('.hub-bloco').classList].find(k => k.startsWith('b-'));
    return `<a class="roda-cartao ${cor}" href="${c.getAttribute('href')}" ><span class="roda-figura"><img src="${c.querySelector('img').getAttribute('src')}" alt=""></span><b>${escMov(c.querySelector('h3').textContent)}</b></a>`;
  }).join('')}</div>`);
  turma.after(roda);
  carrossel(roda, 0);
})();

// ---- Home: cada pessoa põe os cartões na ordem que quiser, arrastando ----
(function () {
  const grade = document.querySelector('.hub-grid'), titulo = grade && grade.previousElementSibling;
  if (!titulo || !titulo.matches('.secao')) return;
  const padrao = [...grade.children], chave = c => c.getAttribute('href');
  const aplicar = ordem => grade.append(...[...ordem.map(h => padrao.find(c => chave(c) === h)).filter(Boolean), ...padrao.filter(c => !ordem.includes(chave(c)))]);
  try { const salva = JSON.parse(guardar('localStorage', 'ordemAreas')); if (Array.isArray(salva)) aplicar(salva); } catch (e) {}
  const linha = elem('<div class="secao-linha"></div>'); titulo.before(linha);
  const abrir = elem(`<button class="btn-organizar">${icone('ordenar')}Organizar</button>`);
  linha.append(titulo, abrir);

  abrir.addEventListener('click', () => {
    const c = elem(`<div><p>Arraste para pôr na frente o que você mais usa.</p><div class="ordem">${[...grade.children].map(k => {
      const cor = [...k.querySelector('.hub-bloco').classList].find(x => x.startsWith('b-')), nome = escMov(k.querySelector('h3').textContent);
      return `<div class="ordem-item" data-href="${chave(k)}"><span class="foto ${cor}"><img src="${k.querySelector('img').getAttribute('src')}" alt=""></span><b>${nome}</b><button class="ordem-alca" aria-label="Mover ${nome}: use as setas para cima e para baixo">${icone('alca')}</button></div>`;
    }).join('')}</div><div class="folha-botoes"><button class="btn-reto claro" data-padrao>Ordem original</button><button class="btn-reto" data-salvar>Salvar</button></div></div>`);
    const lista = c.querySelector('.ordem'), d = abrirFolha('Organizar as áreas', c);
    arrastarParaOrdenar(lista);
    c.querySelector('[data-padrao]').onclick = () => lista.append(...padrao.map(p => lista.querySelector(`[data-href="${chave(p)}"]`)));
    c.querySelector('[data-salvar]').onclick = e => {
      const ordem = [...lista.children].map(i => i.dataset.href);
      guardar('localStorage', 'ordemAreas', JSON.stringify(ordem)); aplicar(ordem); pulsar(e.currentTarget);
      setTimeout(() => { d.fechar(); avisar({ titulo: 'Ordem salva', texto: 'Vale só neste aparelho' }); }, MOV() ? 650 : 0);
    };
  });
})();

// Arrastar que levanta: o item segue o dedo e a lista abre espaço
function arrastarParaOrdenar(lista) {
  let pego = null, yIni = 0, ordem = [], passo = 0, de = 0, para = 0, dy = 0, topo = 0, meios = [];
  lista.addEventListener('pointerdown', e => {
    const it = e.target.closest('.ordem-item');
    if (!it || pego || e.target.closest('textarea,.chave,.mais') || (e.pointerType !== 'mouse' && !e.target.closest('.ordem-alca'))) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    lista.setPointerCapture(e.pointerId);
    pego = it; yIni = e.clientY; dy = 0; ordem = [...lista.children]; passo = it.offsetHeight + 8; de = para = ordem.indexOf(it);
    topo = it.offsetTop; meios = ordem.map(el => el.offsetTop + el.offsetHeight / 2); // as linhas podem ter alturas diferentes
    it.classList.add('levantado');
  });
  lista.addEventListener('pointermove', e => {
    if (!pego) return;
    dy = e.clientY - yIni; pego.style.translate = `0 ${dy}px`;
    const meio = meios[de] + dy; para = de;
    while (para < ordem.length - 1 && dy > 0 && meio > meios[para + 1] - passo / 2) para++;
    while (para > 0 && dy < 0 && meio < meios[para - 1] + passo / 2) para--;
    ordem.forEach((el, i) => { if (el !== pego) { const d = i > de && i <= para ? -passo : i < de && i >= para ? passo : 0; el.style.translate = d ? `0 ${d}px` : ''; } });
  });
  const largar = () => {
    if (!pego) return;
    const item = pego; pego = null;
    const nova = ordem.filter(el => el !== item); nova.splice(para, 0, item);
    ordem.forEach(el => { el.style.transition = 'none'; el.style.translate = ''; });
    lista.append(...nova);
    item.style.translate = `0 ${topo + dy - item.offsetTop}px`; void lista.offsetHeight; // continua onde estava na tela
    ordem.forEach(el => { el.style.transition = ''; });
    item.classList.remove('levantado'); item.style.translate = '';
  };
  lista.addEventListener('pointerup', largar); lista.addEventListener('pointercancel', largar);
  lista.addEventListener('keydown', e => {
    const it = e.target.closest('.ordem-item'), sobe = e.key === 'ArrowUp';
    if (!it || !e.target.closest('.ordem-alca') || !(sobe || e.key === 'ArrowDown')) return;
    e.preventDefault();
    const outro = sobe ? it.previousElementSibling : it.nextElementSibling;
    if (outro) { if (sobe) outro.before(it); else outro.after(it); e.target.focus(); }
  });
}

// ---- Três pontinhos ----
function tresPontinhos(botoes) {
  const m = elem(`<span class="mais"><button type="button" class="mais-botao" aria-label="Mais opções" aria-expanded="false">${icone('pontos')}</button><span class="mais-lista" hidden></span></span>`);
  m.lastElementChild.append(...botoes);
  return m;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.mais-botao');
  document.querySelectorAll('.mais-botao[aria-expanded=true]').forEach(x => { if (x !== b) { x.setAttribute('aria-expanded', false); x.nextElementSibling.hidden = true; } });
  if (!b) return;
  const l = b.nextElementSibling, abrir = l.hidden;
  l.hidden = !abrir; b.setAttribute('aria-expanded', abrir);
  if (abrir) { const chao = innerHeight - (celular.matches && document.querySelector('.doca') ? 140 : 12); l.classList.remove('acima'); l.classList.toggle('acima', l.getBoundingClientRect().bottom > chao); }
});
addEventListener('keydown', e => { if (e.key === 'Escape') { const b = document.querySelector('.mais-botao[aria-expanded=true]'); if (b) { b.click(); b.focus(); } } });

async function copiarTexto(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch (e) {
    const t = elem('<textarea style="position:fixed;opacity:0"></textarea>'); t.value = texto; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}

// ---- O que aparece depois que a página já carregou: listas do painel, documentos e confirmações ----
(function () {
  let ultimo = null;
  document.addEventListener('click', e => { ultimo = e.target.closest('button') || ultimo; }, true);
  function arrumar(raiz) {
    // Documentos: copiar o link ou compartilhar
    raiz.querySelectorAll('.pop-card:not([data-pronto])').forEach(c => {
      c.dataset.pronto = 1;
      const link = c.querySelector('a.btn-block'), topo = c.querySelector('.pop-topo');
      if (!link || !topo) return;
      const copiar = elem(`<button type="button">${icone('copiar')}Copiar link</button>`);
      copiar.onclick = async ev => { ev.stopPropagation(); if (await copiarTexto(link.href)) { trocarIcone(copiar, 'certo'); setTimeout(() => { document.body.click(); trocarIcone(copiar, 'copiar'); }, 750); avisar({ titulo: 'Link copiado', texto: c.querySelector('.doc-title').textContent }); } };
      const lista = [copiar];
      if (navigator.share) { const b = elem(`<button type="button">${icone('compartilhar')}Compartilhar</button>`); b.onclick = () => navigator.share({ title: c.querySelector('.doc-title').textContent, url: link.href }).catch(() => {}); lista.push(b); }
      topo.append(tresPontinhos(lista));
    });
    // Formulários enviados pela equipe
    raiz.querySelectorAll('.notif-ok:not([data-pronto])').forEach(n => { n.dataset.pronto = 1; n.prepend(desenhoOk()); n.scrollIntoView({ block: 'nearest', behavior: MOV() ? 'smooth' : 'auto' }); });
  }
  arrumar(document);
  new MutationObserver(ms => {
    const vistos = new Set();
    ms.forEach(m => {
      const alvo = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (!alvo) return;
      if (m.type === 'childList' && m.addedNodes.length) arrumar(alvo);
      const msg = m.type === 'childList' && alvo.closest('.admin-msg.ok:not(#aviso)'); // só este aviso aparece; o texto na página fica escondido (css)
      if (msg && msg.textContent && !vistos.has(msg)) {
        vistos.add(msg);
        pulsar(msg); if (ultimo && ultimo.offsetParent) pulsar(ultimo);
        const t = msg.textContent;
        avisar(t.length > 44 ? { titulo: 'Pronto', texto: t } : { titulo: t });
      }
    });
  }).observe(document.body, { childList: true, subtree: true });
})();

// ---- Movimentos ao rolar: blocos sobem, títulos entram em foco, mascotes flutuam ----
(function () {
  if (!MOV() || !window.IntersectionObserver) return;
  const paginaPublica = document.querySelector('.abertura');
  if (!paginaPublica) return;
  const ver = new IntersectionObserver(es => es.forEach(e => {
    if (e.target.matches('.surge,.letras')) { if (e.isIntersecting) { e.target.classList.add('visto'); ver.unobserve(e.target); } }
    else e.target.classList.toggle('flutua', e.isIntersecting);
  }), { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.hub-card,.dyn-card,main>*>.bloco,.lateral>.bloco,.convite,.calendario,.notif-form').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return; // o que já está na tela não se esconde
    const irmaos = [...el.parentElement.children].indexOf(el) % 4;
    el.style.setProperty('--espera', (celular.matches ? 0 : irmaos * .07) + 's'); el.classList.add('surge'); ver.observe(el);
  });
  document.querySelectorAll('main .secao,.faixa .secao,.convite h2').forEach(h => {
    if (h.children.length || h.closest('.notif-form')) return;
    let i = 0; const texto = h.textContent.trim();
    h.innerHTML = `<span class="so-leitor">${escMov(texto)}</span><span class="letras" aria-hidden="true">${texto.split(/\s+/).map(p => `<span>${[...p].map(l => `<i style="--i:${i++}">${escMov(l)}</i>`).join('')}</span>`).join(' ')}</span>`;
    ver.observe(h.querySelector('.letras'));
  });
  setTimeout(() => document.querySelectorAll('.abertura-mascote img,.convite img').forEach(m => ver.observe(m)), 1400);
})();

// ---- "Voltar para…": se a pessoa veio daquela página, volta a ela como estava (busca, aba e altura) ----
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-voltar]');
  if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
  let veio = ''; try { const r = new URL(document.referrer); if (r.origin === location.origin) veio = r.pathname; } catch (x) {}
  if (history.length > 1 && veio === a.pathname) { e.preventDefault(); history.back(); }
});
