/*
  Painel: Metas de segurança do paciente (quadro de qualidade.html).
  Ficam num documento só, alertas/metas-seguranca: { ativo: false, metas: [{ texto, visivel }] }.
  Estão junto dos alertas para valer a regra do Firebase que já existe (módulo Qualidade).
  ativo: false impede que o documento apareça como alerta em qualquer lugar.
*/
const METAS_ID = 'metas-seguranca';
// As mesmas que estão escritas em qualidade.html, usadas até alguém salvar no painel.
const METAS_PADRAO = ['Identificação correta do paciente', 'Comunicação efetiva', 'Segurança na prescrição, no uso e na administração de medicamentos',
  'Cirurgia segura', 'Higiene das mãos', 'Redução do risco de quedas e de lesões por pressão'];
let metasSalvas = '';

const lerMetas = () => [...document.querySelectorAll('#listaDeMetas .ordem-item')].map(i => ({
  texto: i.querySelector('textarea').value.replace(/\s+/g, ' ').trim(), visivel: i.querySelector('.chave').getAttribute('aria-checked') === 'true',
}));
// A caixa cresce com o texto, para nada ficar cortado no celular
const alturaMetas = () => document.querySelectorAll('#listaDeMetas textarea').forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; });
addEventListener('resize', alturaMetas);
const marcarMetas = () => { formSujo = JSON.stringify(lerMetas()) !== metasSalvas; };

function linhaMeta(m) {
  const l = elem(`<div class="ordem-item meta-item"><button type="button" class="ordem-alca" aria-label="Mover: use as setas para cima e para baixo">${icone('alca')}</button>
    <textarea rows="1" maxlength="160" aria-label="Texto da meta" placeholder="Escreva a meta"></textarea>
    <button type="button" class="chave" role="switch" aria-label="Mostrar no site"><i></i></button></div>`);
  const campo = l.querySelector('textarea'), chave = l.querySelector('.chave');
  campo.value = m.texto;
  campo.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
  const por = sim => { chave.setAttribute('aria-checked', sim); l.classList.toggle('meta-oculta', !sim); };
  por(m.visivel !== false);
  chave.onclick = () => { por(chave.getAttribute('aria-checked') !== 'true'); marcarMetas(); };
  const excluir = elem('<button type="button" class="btn-toggle excluir">Excluir</button>');
  excluir.onclick = async () => {
    if (campo.value.trim() && !await confirmar(`Excluir "${campo.value.trim()}"?`, 'Excluir')) return;
    l.remove(); marcarMetas();
  };
  l.append(tresPontinhos([excluir]));
  return l;
}

async function carregarMetas() {
  const el = document.getElementById('metasPainel');
  document.getElementById('msgMetas').textContent = '';
  el.innerHTML = '<p class="doc-meta"><span class="carregando">Carregando…</span></p>';
  try {
    const doc = await db.collection('alertas').doc(METAS_ID).get();
    const salvas = doc.exists && Array.isArray(doc.data().metas) ? doc.data().metas : null;
    el.innerHTML = `<div class="ordem" id="listaDeMetas"></div>
      <button type="button" class="btn-toggle quieto" id="btnNovaMeta">+ Acrescentar meta</button>
      <div class="form-botoes"><button type="button" id="btnSalvarMetas" class="btn-novo" onclick="salvarMetas()">Salvar</button></div>`;
    const lista = document.getElementById('listaDeMetas');
    lista.append(...(salvas || METAS_PADRAO.map(texto => ({ texto, visivel: true }))).map(linhaMeta));
    alturaMetas(); document.fonts.ready.then(alturaMetas);
    metasSalvas = JSON.stringify(lerMetas());
    lista.addEventListener('input', alturaMetas);
    arrastarParaOrdenar(lista);
    ['input', 'keyup', 'pointerup'].forEach(t => lista.addEventListener(t, marcarMetas));
    document.getElementById('btnNovaMeta').onclick = () => { const l = linhaMeta({ texto: '', visivel: true }); lista.append(l); alturaMetas(); l.querySelector('textarea').focus(); };
  } catch (e) {
    // Sem carregar, não deixa salvar: apagaria as metas que não apareceram.
    console.error('Metas:', e);
    el.innerHTML = '<p class="doc-meta">Não foi possível carregar as metas.</p><button type="button" class="btn-toggle editar" onclick="carregarMetas()">Tentar de novo</button>';
  }
}

async function salvarMetas() {
  const msg = document.getElementById('msgMetas'), metas = lerMetas().filter(m => m.texto);
  try {
    await db.collection('alertas').doc(METAS_ID).set({
      titulo: 'Metas de segurança do paciente', ativo: false, metas,
      atualizadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      atualizadoPor: usuario.nome || usuario.email,
    });
    document.querySelectorAll('#listaDeMetas .ordem-item').forEach(l => { if (!l.querySelector('textarea').value.trim()) l.remove(); });
    metasSalvas = JSON.stringify(lerMetas()); formSujo = false;
    msg.textContent = 'Metas salvas.';
    msg.className = 'admin-msg ok';
  } catch (e) {
    msg.textContent = 'Erro ao salvar: ' + e.message;
    msg.className = 'admin-msg err';
  }
}
