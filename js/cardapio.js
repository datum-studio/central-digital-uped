/*
  Cardápio da semana: almoço e jantar de cada dia.
  cardapio/atual → dias: { segunda: { almoco: [itens], sobremesa, jantar: [itens], sobremesaJantar }, ... }
  Antes só existia "almoco", e a refeição era digitada como item ("ALMOÇO", "JANTAR").
  lerDiaCardapio entende os dois jeitos, então o que já estava cadastrado continua valendo.
*/
const REFEICAO = /^\s*(caf[eé]( da manh[aã])?|desjejum|colaç[aã]o|almo[cç]o|lanche( da tarde)?|jantar|janta|ceia)\s*:?\s*$/i;

function lerDiaCardapio(d) {
  const dia = { almoco: [], sobremesa: (d && d.sobremesa) || '', jantar: [], sobremesaJantar: (d && d.sobremesaJantar) || '' };
  let onde = dia.almoco;
  ((d && d.almoco) || []).forEach(item => {
    if (/^\s*janta/i.test(item) && REFEICAO.test(item)) { onde = dia.jantar; return; }
    if (/^\s*almo/i.test(item) && REFEICAO.test(item)) { onde = dia.almoco; if (!onde.length) return; }
    onde.push(item);
  });
  dia.jantar.push(...((d && d.jantar) || []));
  return dia;
}

function diaTemCardapio(d) {
  const x = lerDiaCardapio(d);
  return !!(x.almoco.length || x.sobremesa || x.jantar.length || x.sobremesaJantar);
}

// Itens de um dia, com o nome de cada refeição em destaque.
function itensDoDia(d) {
  const limpo = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const titulo = t => `<li class="refeicao">${limpo(t)}</li>`;
  const refeicao = (nome, itens, sobremesa) => !itens.length && !sobremesa ? '' :
    (itens.length && REFEICAO.test(itens[0]) ? '' : titulo(nome))
    + itens.map(x => REFEICAO.test(x) ? titulo(x.replace(':', '').trim().toLowerCase()) : `<li>${limpo(x)}</li>`).join('')
    + (sobremesa ? `<li><b>Sobremesa:</b> ${limpo(sobremesa)}</li>` : '');
  const x = lerDiaCardapio(d);
  return refeicao('Almoço', x.almoco, x.sobremesa) + refeicao('Jantar', x.jantar, x.sobremesaJantar);
}

// ---- Cadastro, no painel: um dia por vez ----
let cardapioDias = null;   // o que está na tela, dia por dia; vazio enquanto não carregou
let cardapioDia = null;

function montarFormularioCardapio() {
  cardapioDias = null;
  cardapioDia = DIAS[(new Date().getDay() + 6) % 7].key;
  document.getElementById('msgCardapio').textContent = '';
  carregarCardapioExistente();
}

async function carregarCardapioExistente() {
  const el = document.getElementById('diasCardapio'), salvar = document.getElementById('btnSalvarCardapio');
  salvar.hidden = true;
  el.innerHTML = '<p class="doc-meta"><span class="carregando">Carregando…</span></p>';
  try {
    const doc = await db.collection('cardapio').doc('atual').get();
    const dias = (doc.exists && doc.data().dias) || {};
    cardapioDias = Object.fromEntries(DIAS.map(d => [d.key, lerDiaCardapio(dias[d.key])]));
    salvar.hidden = false;
    desenharCardapio();
  } catch (e) {
    // Sem carregar, não deixa salvar: apagaria os dias que não apareceram.
    console.error('Erro ao carregar cardápio existente:', e);
    el.innerHTML = '<p class="doc-meta">Não foi possível carregar o cardápio.</p><button type="button" class="btn-toggle editar" onclick="carregarCardapioExistente()">Tentar de novo</button>';
  }
}

function desenharCardapio() {
  const nome = DIAS.find(d => d.key === cardapioDia).label, dia = cardapioDias[cardapioDia];
  const outros = DIAS.filter(d => d.key !== cardapioDia && diaTemCardapio(cardapioDias[d.key]));
  const bloco = (titulo, campo, sobremesa, exemplo) => `
    <div class="refeicao-bloco ${campo}">
      <h4 id="t-${campo}">${titulo}</h4>
      <label for="c-${campo}">Um item por linha</label>
      <textarea id="c-${campo}" rows="6" aria-describedby="t-${campo}" placeholder="${exemplo}" oninput="anotarCardapio('${campo}', this)">${esc(dia[campo].join('\n'))}</textarea>
      <label for="c-${sobremesa}">Sobremesa (opcional)</label>
      <input type="text" id="c-${sobremesa}" value="${esc(dia[sobremesa])}" oninput="anotarCardapio('${sobremesa}', this)">
    </div>`;
  document.getElementById('diasCardapio').innerHTML = `
    <div class="dias-semana" role="group" aria-label="Dia da semana">${DIAS.map(d => `
      <button type="button" class="dia-botao" data-dia="${d.key}" aria-pressed="${d.key === cardapioDia}" aria-label="${d.label}" onclick="abrirDiaCardapio('${d.key}')">${d.label.slice(0, 3)}<i></i></button>`).join('')}
    </div>
    <div class="dia-topo">
      <h4>${nome}</h4>
      ${outros.length ? `<span class="mais"><button type="button" class="mais-botao copiar-dia" aria-expanded="false">${icone('copiar')}Copiar de outro dia</button><span class="mais-lista" hidden>${outros.map(d => `<button type="button" class="btn-toggle" onclick="copiarDiaCardapio('${d.key}')">${d.label}</button>`).join('')}</span></span>` : ''}
    </div>
    <div class="refeicoes">
      ${bloco('Almoço', 'almoco', 'sobremesa', 'Arroz branco&#10;Feijão carioca&#10;Frango grelhado')}
      ${bloco('Jantar', 'jantar', 'sobremesaJantar', 'Sopa de legumes&#10;Cuscuz&#10;Ovos mexidos')}
    </div>`;
  document.querySelectorAll('.refeicoes textarea').forEach(crescer);
  marcarDiasCheios();
}

function crescer(caixa) {
  caixa.style.height = 'auto';
  caixa.style.height = caixa.scrollHeight + 4 + 'px';
}

function marcarDiasCheios() {
  document.querySelectorAll('.dia-botao').forEach(b => {
    const cheio = diaTemCardapio(cardapioDias[b.dataset.dia]);
    b.classList.toggle('cheio', cheio);
    b.title = cheio ? 'Preenchido' : 'Em branco';
  });
}

function anotarCardapio(campo, caixa) {
  const lista = campo === 'almoco' || campo === 'jantar';
  cardapioDias[cardapioDia][campo] = lista ? caixa.value.split('\n').map(s => s.trim()).filter(Boolean) : caixa.value.trim();
  if (lista) crescer(caixa);
  marcarDiasCheios();
}

function abrirDiaCardapio(dia) {
  cardapioDia = dia;
  desenharCardapio();
  document.querySelector(`.dia-botao[data-dia="${dia}"]`).focus({ preventScroll: true });
}

async function copiarDiaCardapio(de) {
  const para = cardapioDia, rotulo = k => DIAS.find(d => d.key === k).label.toLowerCase();
  if (diaTemCardapio(cardapioDias[para]) && !await confirmar(`Trocar o cardápio de ${rotulo(para)} pelo de ${rotulo(de)}?`, 'Trocar')) return;
  cardapioDias[para] = JSON.parse(JSON.stringify(cardapioDias[de]));
  formSujo = true;
  desenharCardapio();
}

async function salvarCardapio() {
  const msg = document.getElementById('msgCardapio');
  if (!cardapioDias) return;
  try {
    await db.collection('cardapio').doc('atual').set({
      dias: cardapioDias,
      semanaInicio: firebase.firestore.FieldValue.serverTimestamp(),
      atualizadoPor: usuario.nome || usuario.email,
    });
    formSujo = false;
    msg.textContent = 'Cardápio salvo.';
    msg.className = 'admin-msg ok';
  } catch (e) {
    msg.textContent = 'Erro ao salvar: ' + e.message;
    msg.className = 'admin-msg err';
  }
}
