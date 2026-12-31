/*
  Boletim Epidemiológico — destaques e publicação
  ------------------------------------------------
  Os números vêm sozinhos do Sistema de Plantão e das planilhas (ver boletim.html).
  Aqui fica só o que quem cuida do Boletim escreve e decide, guardado na Central em
  boletins/{SE53_2026}: { semana, destaques, publicado, atualizadoEm, atualizadoPor }

  boletim.html           leitura: todo mundo, inclusive quem edita, vê só o que está publicado
  boletim.html?editar=1  edição: aberta pelo painel (Boletim), só para quem tem o módulo;
                         mostra todas as semanas completas e a barra de publicar
  Quem garante a permissão é o firestore.rules.
  Depende de js/firebase-config.js, js/auth.js e js/sessao.js.
*/
const publicacoes = {};        // { "SE53/2026": { destaques, publicado, ... } }
let editorBoletim = null;      // usuário logado, se puder publicar
let semanaAberta = null;
let destaquesSalvos = '';      // para saber se há texto ainda não salvo

const idBoletim = semana => semana.replace('/', '_');
const elB = id => document.getElementById(id);

// Pede a sessão e as publicações já no começo, em paralelo com os números.
const publicacaoPronta = (async () => {
  const querEditar = new URLSearchParams(location.search).get('editar') === '1';
  if (querEditar) { // aberto pelo painel: volta para ele
    const v = document.querySelector('.voltar-central');
    v.href = 'admin.html'; v.lastChild.textContent = 'Voltar para o painel';
    v.querySelector('svg').innerHTML = '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>';
  }
  const u = await montarSessao(querEditar ? [] : [{ area: 'boletim', rotulo: 'Editar boletim', href: 'boletim.html?editar=1' }]);
  if (ehAdministrador(u)) { document.body.classList.add('pode-imprimir'); elB('btnImprimir').style.display = ''; }
  if (querEditar && !u) { location.replace('login.html'); return; }
  if (querEditar && podeEditar('boletim', u)) editorBoletim = u;
  const colecao = db.collection('boletins');
  const snap = await (editorBoletim ? colecao : colecao.where('publicado', '==', true)).get();
  snap.docs.forEach(d => { publicacoes[d.id.replace('_', '/')] = d.data(); });
})().then(() => null, e => { console.error('Publicações do boletim:', e); return e; });

function semanaVisivel(semana) {
  return !!editorBoletim || publicacoes[semana]?.publicado === true;
}

function avisoBoletim(texto, tipo) {
  elB('pubMsg').textContent = texto;
  elB('pubMsg').className = 'publicar-msg ' + (tipo || '');
}

function erroBoletim(e) {
  return e.code === 'permission-denied'
    ? 'O Firebase não autorizou. Confira se as regras novas (firestore.rules) já foram publicadas no Console.'
    : 'Não foi possível concluir: ' + e.message;
}

async function iniciarPublicacao() {
  const erro = await publicacaoPronta;
  const semanas = Object.keys(prodMapGlobal)
    .filter(k => prodMapGlobal[k].records.length >= 14 && semanaVisivel(k))
    .sort((a, b) => chaveEpiOrdenavel(prodMapGlobal, b) - chaveEpiOrdenavel(prodMapGlobal, a));

  if (semanas.length === 0) {
    elB('loaderMsg').textContent = erro
      ? 'Não foi possível carregar o boletim agora. Tente de novo em alguns minutos.'
      : 'Nenhum boletim publicado ainda.';
    return;
  }

  if (editorBoletim) {
    elB('publicarBarra').style.display = 'block';
    elB('btnDiagnostico').style.display = '';
    elB('pubSemana').onchange = () => trocarSemana(elB('pubSemana').value);
    elB('destaquesTexto').readOnly = false;
    elB('destaquesTexto').classList.add('editavel');
    elB('destaquesTexto').placeholder = 'Escreva aqui os destaques da semana...';
    elB('destaquesTexto').addEventListener('input', () => {
      elB('destaquesImpressao').textContent = elB('destaquesTexto').value;
      avisoBoletim(temTextoNaoSalvo() ? 'Há texto ainda não salvo.' : '');
    });
    window.addEventListener('beforeunload', e => { if (temTextoNaoSalvo()) e.preventDefault(); });
    if (erro) avisoBoletim(erroBoletim(erro), 'err');
  }
  popularSeletorSemanas(prodMapGlobal, semanas[0]);
  renderizarSemana(semanas[0]);
}

function temTextoNaoSalvo() {
  return !!editorBoletim && elB('destaquesTexto').value !== destaquesSalvos;
}

// Janela "Tem certeza?" no visual do portal (o Boletim não usa js/movimento.js). Visual em css/lista.css.
function perguntar(pergunta, botao) {
  return new Promise(resolver => {
    const d = document.createElement('dialog');
    d.className = 'pergunta';
    d.setAttribute('aria-labelledby', 'perguntaTitulo');
    d.innerHTML = '<h2 id="perguntaTitulo">Tem certeza?</h2><p></p><div><button type="button" data-nao>Cancelar</button><button type="button" data-sim></button></div>';
    d.querySelector('p').textContent = pergunta;
    d.querySelector('[data-sim]').textContent = botao;
    const fechar = sim => { d.close(); d.remove(); resolver(sim); };
    d.addEventListener('cancel', e => { e.preventDefault(); fechar(false); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-nao]')) fechar(false); else if (e.target.closest('[data-sim]')) fechar(true); });
    document.body.append(d); d.showModal(); d.querySelector('[data-nao]').focus();
  });
}

async function trocarSemana(semana) {
  if (temTextoNaoSalvo()) {
    elB('seSelector').value = elB('pubSemana').value = semanaAberta; // fica na semana até a pessoa responder
    if (!await perguntar('Os destaques desta semana ainda não foram salvos.', 'Trocar sem salvar')) return;
  }
  avisoBoletim('');
  renderizarSemana(semana);
}

// Chamada por renderizarSemana (boletim.html) a cada semana exibida.
function mostrarDestaques(semana) {
  semanaAberta = semana;
  destaquesSalvos = publicacoes[semana]?.destaques || '';
  elB('destaquesTexto').value = destaquesSalvos;
  elB('destaquesImpressao').textContent = destaquesSalvos;
  elB('seSelector').value = semana;
  if (editorBoletim) atualizarBarra();
}

function atualizarBarra() {
  elB('pubSemana').innerHTML = [...elB('seSelector').options].map(o =>
    `<option value="${o.value}">${o.value}${publicacoes[o.value]?.publicado ? ' (no site)' : ''}</option>`).join('');
  elB('pubSemana').value = semanaAberta;

  const p = publicacoes[semanaAberta];
  const noAr = p?.publicado === true;
  elB('pubEstado').textContent = noAr ? 'Publicado no site' : p ? 'Rascunho' : 'Ainda não publicado';
  elB('pubEstado').classList.toggle('no-ar', noAr);
  elB('btnRascunho').style.display = noAr ? 'none' : '';
  elB('btnTirar').style.display = noAr ? '' : 'none';
  elB('btnPublicar').textContent = noAr ? 'Atualizar no site' : 'Publicar no site';
}

async function gravarBoletim(publicado, destaques, mensagem) {
  const semana = semanaAberta;
  const controles = ['btnRascunho', 'btnPublicar', 'btnTirar', 'pubSemana', 'seSelector'];
  const travar = sim => {
    controles.forEach(id => { elB(id).disabled = sim; });
    elB('destaquesTexto').readOnly = sim;
  };
  travar(true);
  avisoBoletim('Salvando…');
  try {
    const dados = { semana, destaques, publicado, atualizadoPor: editorBoletim.nome || editorBoletim.email };
    await db.collection('boletins').doc(idBoletim(semana)).set({
      ...dados, atualizadoEm: firebase.firestore.FieldValue.serverTimestamp(),
    });
    publicacoes[semana] = dados;
    destaquesSalvos = destaques;
    atualizarBarra();
    avisoBoletim(mensagem, 'ok');
  } catch (e) {
    console.error('Salvar boletim:', e);
    avisoBoletim(erroBoletim(e), 'err');
  } finally {
    travar(false);
  }
}

async function salvarBoletim(publicar) {
  const texto = elB('destaquesTexto').value;
  if (publicar && !texto.trim() && !await perguntar('Os destaques da semana estão em branco.', 'Publicar assim mesmo')) return;
  return gravarBoletim(publicar, texto, publicar
    ? `${semanaAberta} está no site.`
    : 'Rascunho salvo. O público ainda não vê esta semana.');
}

async function tirarDoAr() {
  if (!await perguntar(`A ${semanaAberta} sai do site. O texto continua guardado como rascunho.`, 'Tirar do ar')) return;
  return gravarBoletim(false, elB('destaquesTexto').value, `${semanaAberta} saiu do site e ficou como rascunho.`);
}
