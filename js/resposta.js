// Resposta aos cliques: todo botão que espera a internet mostra na hora que está trabalhando,
// não aceita o mesmo pedido duas vezes e, se demorar, a faixa no alto diz por quê.
// O visual fica em css/movimento.css. Não precisa mexer aqui para um botão novo:
// basta a função dele ser async e o nome começar por um dos verbos de ACOES.
const ACOES = [
  [/^salvar[A-Z]/, 'Salvando…'], [/^excluir[A-Z]/, 'Excluindo…'], [/^(alternar|mudarStatus)[A-Z]/, 'Atualizando…'],
  [/^emitir(Um|Todos)$/, 'Emitindo…'], [/^importarLote$/, 'Importando…'], [/^inscrever/, 'Enviando…'],
  [/^enviar(Ideia|Notificacao)$/, 'Enviando…'], [/^fazerCheckin$/, 'Confirmando…'], [/^buscar$/, 'Procurando…'],
  [/^validar$/, 'Conferindo…'], [/^(pedirSenha|reenviarLinkSenha)$/, 'Enviando…'], [/^sair$/, 'Saindo…'], [/^(trocar|pausar)Codigo$/, 'Salvando…'],
];

// ---- Faixa no alto: uma só, com o que está acontecendo ----
const faixa = (function () {
  const pedidos = new Map();
  let el;
  function mostrar() {
    const texto = [...pedidos.values()].pop();
    if (!texto && !el) return;
    if (!el) { el = elem('<div class="faixa-espera" role="status"><i class="girando"></i><span></span></div>'); document.body.append(el); }
    // Janelas abertas ficam na frente de tudo; a faixa vai para dentro delas para ser vista.
    const casa = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
    if (el.parentNode !== casa) casa.append(el);
    el.classList.toggle('aberta', !!texto);
    if (texto) el.lastElementChild.textContent = texto;
  }
  return { por(chave, texto) { pedidos.delete(chave); pedidos.set(chave, texto); mostrar(); }, tirar(chave) { if (pedidos.delete(chave)) mostrar(); } };
})();

const emEspera = new Set();

/** Mostra o botão trabalhando enquanto a tarefa não termina. Devolve o resultado dela. */
function esperar(botao, texto, tarefa) {
  const chave = {};
  let relogios = [], html = null;
  const base = texto.replace('…', '');
  function comecar() {
    if (botao && botao.isConnected) {
      botao.dataset.espera = +(botao.dataset.espera || 0) + 1;
      if (botao.dataset.espera === '1') {
        botao.style.minWidth = botao.offsetWidth + 'px';
        botao.setAttribute('aria-busy', 'true');
        if (botao.textContent.trim() && !botao.querySelector('img')) { html = botao.innerHTML; botao.textContent = texto; }
      }
    }
    relogios = [
      setTimeout(() => {
        const visivel = botao && botao.isConnected && botao.offsetParent;
        if (!navigator.onLine) faixa.por(chave, 'Sem internet. Não feche esta página.');
        else if (!visivel) faixa.por(chave, texto);
      }, 250),
      setTimeout(() => faixa.por(chave, navigator.onLine ? `${base}. A internet está lenta…` : 'Sem internet. Não feche esta página.'), 4000),
      setTimeout(() => faixa.por(chave, navigator.onLine ? 'Ainda tentando. Não feche esta página.' : 'Sem internet. Não feche esta página.'), 12000),
    ];
  }
  function parar() {
    relogios.forEach(clearTimeout); relogios = []; faixa.tirar(chave);
    if (!botao || !botao.dataset.espera) return;
    botao.dataset.espera -= 1;
    if (html !== null && botao.textContent === texto) botao.innerHTML = html; // se a ação já trocou o texto, vale o novo
    html = null;
    if (botao.dataset.espera === '0') { delete botao.dataset.espera; botao.removeAttribute('aria-busy'); botao.style.minWidth = ''; }
  }
  const eu = { parar, comecar };
  emEspera.add(eu); comecar();
  const fim = () => { emEspera.delete(eu); parar(); };
  let r;
  try { r = tarefa(); } catch (e) { fim(); throw e; }
  if (!r || !r.then) { fim(); return r; }
  return r.then(v => { fim(); return v; }, e => { fim(); throw e; });
}

// "Tem certeza?" aberto: quem espera agora é a pessoa, então nada de "Excluindo…" ainda.
const confirmarSemEspera = confirmar;
confirmar = async function (...a) { // eslint-disable-line no-func-assign
  const parados = [...emEspera]; parados.forEach(p => p.parar());
  const sim = await confirmarSemEspera(...a);
  if (sim) parados.forEach(p => { if (emEspera.has(p)) p.comecar(); });
  return sim;
};

// ---- Liga a resposta em todas as funções dos botões ----
(function () {
  const rodando = new Set();
  Object.keys(window).forEach(nome => {
    const acao = ACOES.find(([r]) => r.test(nome)), f = window[nome];
    if (!acao || typeof f !== 'function') return;
    window[nome] = function (...args) {
      const pedido = nome + '|' + args.filter(a => typeof a !== 'function').join('|');
      if (rodando.has(pedido)) return; // já está fazendo isso
      const ev = window.event, alvo = ev && ev.target && ev.target.closest ? ev.target : null;
      let botao = alvo && alvo.closest('button,a');
      if (!botao && ev && ev.type === 'keydown') { const b = document.querySelectorAll(`[onclick^="${nome}("]`); if (b.length === 1) botao = b[0]; }
      rodando.add(pedido);
      const solta = () => rodando.delete(pedido);
      let r;
      try { r = esperar(botao, acao[1], () => f.apply(this, args)); } catch (e) { solta(); throw e; }
      if (r && r.then) r.then(solta, solta); else solta();
      return r;
    };
  });
})();

// ---- Listas que demoram a carregar dizem por quê ----
setTimeout(() => document.querySelectorAll('.carregando').forEach(e => { e.textContent = navigator.onLine ? 'Ainda carregando. A internet está lenta…' : 'Sem internet. Confira a conexão.'; }), 6000);

// ---- Troca de página: começa a buscar no toque e avisa se demorar ----
(function () {
  const daqui = a => a && a.href && a.origin === location.origin && /\.html$/.test(a.pathname) && a.target !== '_blank' && !a.hasAttribute('download') && !(a.pathname === location.pathname && (a.hash || a.search === location.search));
  const buscadas = new Set(), economia = navigator.connection && navigator.connection.saveData;
  const adiantar = e => {
    const a = e.target.closest && e.target.closest('a');
    if (economia || !daqui(a) || !/^http/.test(location.protocol) || buscadas.has(a.pathname)) return;
    buscadas.add(a.pathname);
    const l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.href; document.head.append(l);
  };
  document.addEventListener('pointerover', adiantar, { passive: true });
  document.addEventListener('touchstart', adiantar, { passive: true }); // também liga o :active no iPhone
  let t1, t2;
  const chave = {};
  window.abrindoPagina = () => {
    clearTimeout(t1); clearTimeout(t2);
    t1 = setTimeout(() => faixa.por(chave, navigator.onLine ? 'Abrindo…' : 'Sem internet. Confira a conexão.'), 500);
    t2 = setTimeout(() => faixa.por(chave, navigator.onLine ? 'Abrindo. A internet está lenta…' : 'Sem internet. Confira a conexão.'), 4000);
    setTimeout(limpar, 20000);
  };
  const limpar = () => { clearTimeout(t1); clearTimeout(t2); faixa.tirar(chave); };
  addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (daqui(e.target.closest && e.target.closest('a'))) window.abrindoPagina();
  });
  addEventListener('pageshow', e => { if (e.persisted) { limpar(); document.querySelectorAll('.expande,.expande-mascote').forEach(x => x.remove()); } });
  // Quem acabou de entrar vê a confirmação na página que abrir.
  window.boasVindas = u => {
    const quando = +guardar('sessionStorage', 'entrou') || 0;
    guardar('sessionStorage', 'entrou', 0);
    if (Date.now() - quando < 60000) avisar({ titulo: `Olá, ${String(u.nome || u.email).split(' ')[0]}!`, texto: 'Você entrou.' });
  };
})();
