/*
  Um curso no painel, em três etapas: Inscrições, Check-in e Certificados.
  A lista atualiza sozinha: duas pessoas podem marcar presença ao mesmo tempo, cada uma no seu celular.
  Quem marca é a equipe. O check-in pelo celular do participante é uma opção, desligada de início.
*/
let etapaEscolhida = null;      // etapa que a pessoa abriu; vazia, vale a do momento
let pararDeOuvir = [];
let chegou = {};                // o que já veio do banco: { inscricoes, checkins, validacoes, certificados }
const ETAPAS = ['Inscrições', 'Check-in', 'Certificados'];

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
function estaPresente(p) { return p.presente || p.fezCheckin; }
// Código do certificado da pessoa neste curso, ou ''. Os antigos só aparecem em validacoes.
function codigoDe(p) {
  const antigo = codigoAntigo(cursoAbertoId, p.cpfHash);
  return (chegou.certificados || {})[p.cpfHash] || ((chegou.validacoes || {})[antigo] ? antigo : '');
}
function temCertificado(p) { return !!codigoDe(p); }
function semCertificado() { return inscritosLista.filter(p => estaPresente(p) && !temCertificado(p)); }

function momentoDoCurso(c) {
  const d = new Date(), hoje = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  if (!c.dataInicio || hoje < c.dataInicio) return 'antes';
  return hoje <= (c.dataFim || c.dataInicio) ? 'dia' : 'depois';
}

function etapaDoMomento(c) {
  const quando = momentoDoCurso(c), presentes = inscritosLista.filter(estaPresente).length;
  if (quando === 'depois') return presentes ? 2 : 1;
  if (quando === 'dia') return presentes && presentes === inscritosLista.length ? 2 : 1;
  return c.dataInicio || !presentes ? 0 : 1;
}

// ---- Lista ao vivo ----
function pararInscritos() {
  pararDeOuvir.forEach(parar => parar());
  pararDeOuvir = [];
}

function carregarInscritos() {
  pararInscritos();
  chegou = {};
  inscritosLista = [];
  const idCurso = cursoAbertoId;
  document.getElementById('etapas').innerHTML = '';
  document.getElementById('etapaPainel').innerHTML = '';
  document.getElementById('buscaInscrito').hidden = true;
  document.getElementById('listaInscritos').innerHTML = '<p class="doc-meta"><span class="carregando">Carregando…</span></p>';
  pararDeOuvir = ['inscricoes', 'checkins', 'validacoes', 'certificados'].map(colecao =>
    db.collection(colecao).where(...(colecao === 'certificados' ? ['cursos', 'array-contains', idCurso] : ['cursoId', '==', idCurso])).onSnapshot(snap => {
      if (cursoAbertoId !== idCurso) return;
      chegou[colecao] = colecao === 'validacoes'
        ? Object.fromEntries(snap.docs.map(d => [d.id, true]))
        : colecao === 'certificados'
        ? Object.fromEntries(snap.docs.map(d => [d.id, ((d.data().itens || []).find(i => i.cursoId === idCurso) || {}).codigo]))
        : snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (colecao === 'inscricoes') acertarVagas(idCurso, { total: snap.size });
      if (chegou.inscricoes && chegou.checkins && chegou.validacoes && chegou.certificados) { juntarInscritos(); desenharCurso(); }
    }, e => {
      if (cursoAbertoId !== idCurso) return;
      console.error('Erro ao carregar inscritos:', e);
      pararInscritos();
      document.getElementById('listaInscritos').innerHTML =
        `<p class="doc-meta">Não foi possível carregar (${esc(e.code || e.message)}).</p><button class="btn-toggle editar" onclick="carregarInscritos()">Tentar de novo</button>`;
    }));
}

// A página do curso não lê os inscritos: ela vê só este número, e com ele fecha quando lota.
// Cada inscrição pelo link soma 1 sozinha; aqui entram as feitas pelo painel e os cursos antigos.
async function acertarVagas(id, { total, soSeFaltar } = {}) {
  if (!(Number((cursosCache[id] || {}).vagas) > 0)) return;
  try {
    const doc = await db.collection('vagas').doc(id).get();
    if (doc.exists && (soSeFaltar || doc.data().total === total)) return;
    total = (await db.collection('inscricoes').where('cursoId', '==', id).get()).size;
    const lote = db.batch();
    lote.set(db.collection('vagas').doc(id), { total });
    lote.set(db.collection('vagas_controle').doc(id), { total }, { merge: true });
    await lote.commit();
  } catch (e) { console.error('Vagas do curso:', e); }
}

function juntarInscritos() {
  const hora = t => t && t.toDate ? t.toDate() : null;
  const porHash = {};
  chegou.inscricoes.forEach(d => {
    porHash[d.cpfHash] = {
      id: d.id, nome: d.nome || '', cpfHash: d.cpfHash, email: d.email || '', setor: d.setor || '', cargo: d.cargo || '',
      inscrito: true, presente: d.presente === true, fezCheckin: false, quando: hora(d.presenteEm), por: d.presentePor || '',
    };
  });
  chegou.checkins.forEach(d => {
    const p = porHash[d.cpfHash] = porHash[d.cpfHash]
      || { id: null, nome: d.nome || '', cpfHash: d.cpfHash, email: '', setor: '', cargo: '', inscrito: false, presente: false };
    p.fezCheckin = true;
    p.idCheckin = d.id;
    if (!p.presente) p.quando = hora(d.em);
  });
  inscritosLista = Object.values(porHash).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

// ---- Etapas ----
function abrirEtapa(n) {
  etapaEscolhida = n;
  document.getElementById('msgInscritos').textContent = '';
  if (n === 2 && noPainel()) fecharInscManual();
  desenharCurso();
  const aba = document.querySelectorAll('#etapas button')[n];
  if (aba) aba.focus({ preventScroll: true });
}

// O mesmo quadro aparece no painel e, para quem cuida dos cursos, na página do curso.
// Lá não há lista: marcar presença e emitir levam ao painel, já na etapa certa.
const noPainel = () => typeof editarCurso === 'function';
function irAoPainel(etapa) {
  try { sessionStorage.setItem('etapaCurso', JSON.stringify([cursoAbertoId, etapa])); } catch (e) {}
  location.href = 'admin.html?area=cursos&curso=' + encodeURIComponent(cursoAbertoId);
}
function etapaPedida(id) {
  try {
    const [curso, etapa] = JSON.parse(sessionStorage.getItem('etapaCurso')) || [];
    sessionStorage.removeItem('etapaCurso');
    return curso === id ? etapa : null;
  } catch (e) { return null; }
}

function desenharCurso() {
  const c = cursosCache[cursoAbertoId] || {};
  const agora = etapaDoMomento(c), aberta = etapaEscolhida ?? agora;
  const total = inscritosLista.length, presentes = inscritosLista.filter(estaPresente).length;
  const faltam = semCertificado().length;
  const concluido = presentes > 0 && !faltam && momentoDoCurso(c) === 'depois';
  const pronta = [agora > 0, agora > 1, concluido];

  document.getElementById('etapas').innerHTML = ETAPAS.map((nome, i) => `
    <button type="button" class="etapa ${pronta[i] ? 'pronta' : ''}" aria-pressed="${i === aberta}" onclick="abrirEtapa(${i})">
      <span class="etapa-ic">${icone(['equipe', 'lista', 'certificado'][i])}${pronta[i] ? `<i>${icone('certo')}</i>` : ''}</span><b>${nome}</b>
    </button>`).join('');

  const p = [painelInscricoes, painelCheckin, painelCertificados][aberta](c, { total, presentes, faltam });
  const situacao = concluido ? 'Curso concluído' : aberta === 2 && presentes && !faltam ? 'Feito' : aberta === agora ? 'Agora' : pronta[aberta] ? 'Feito' : 'Depois';
  const parte = p.de ? Math.min(100, Math.round(p.numero / p.de * 100)) : 0;
  document.getElementById('etapaPainel').innerHTML = `
    <div class="etapa-texto">
      <span class="etapa-selo ${situacao === 'Agora' ? 'agora' : ''}">Etapa ${aberta + 1} de 3 · ${situacao}</span>
      <h4>${p.titulo}</h4>
      <p>${p.texto}</p>
      <div class="etapa-acoes">
        ${p.botao ? `<button type="button" class="btn-reto" onclick="${p.botao[1]}">${p.botao[2] ? icone(p.botao[2]) : ''}${p.botao[0]}</button>` : ''}
        ${p.mais.length ? `<span class="mais"><button type="button" class="mais-botao" aria-label="Mais opções" aria-expanded="false">${icone('pontos')}</button><span class="mais-lista" hidden>${p.mais.map(([t, acao, ic]) => `<button type="button" class="btn-toggle" onclick="${acao}">${icone(ic)}${t}</button>`).join('')}</span></span>` : ''}
      </div>
    </div>
    <div class="etapa-quadro ${['b-azul', 'b-amarelo', 'b-verde'][aberta]}">
      <p class="etapa-numero"><b>${p.numero}</b> <span>${p.legenda}</span></p>
      ${p.de ? `<span class="etapa-barra"><i style="width:${parte}%"></i></span>` : ''}
      ${p.chave ? `<div class="etapa-chave ${p.chave.atencao ? 'atencao' : ''}">
        <span><b id="chaveNome">${p.chave.nome}</b><small>${p.chave.texto}</small></span>
        <button type="button" class="chave" role="switch" aria-checked="${p.chave.ligada}" aria-labelledby="chaveNome" onclick="alternarCampoCurso('${esc(cursoAbertoId)}', '${p.chave.campo}', ${p.chave.ligada})"><i></i></button>
      </div>` : ''}
    </div>`;
  document.getElementById('buscaInscrito').hidden = total === 0;
  renderizarInscritos();
}

const EDITAR_CURSO = () => noPainel() ? [['Editar curso', `editarCurso('${esc(cursoAbertoId)}')`, 'formulario']] : [];

function painelInscricoes(c, n) {
  const abertas = c.inscricoesAbertas === true, antes = momentoDoCurso(c) === 'antes', vagas = Number(c.vagas) || 0, lotou = vagas > 0 && n.total >= vagas;
  if (abertas && lotou) return {
    titulo: 'Vagas esgotadas', texto: 'O link não aceita mais inscrições. Para abrir mais lugares, aumente as vagas em Editar curso.',
    botao: noPainel() ? ['Editar curso', `editarCurso('${esc(cursoAbertoId)}')`, 'formulario'] : ['Ver inscritos', 'irAoPainel(0)', 'lista'],
    mais: noPainel() ? [['Inscrever alguém', 'abrirInscManual()', 'mais'], ['Divulgar curso', `divulgarCurso('${esc(cursoAbertoId)}', cursosCache[cursoAbertoId])`, 'compartilhar']] : [],
    numero: n.total, de: vagas, legenda: `de ${plural(vagas, 'vaga', 'vagas')}`,
    chave: { nome: 'Inscrições', texto: 'Vagas esgotadas', ligada: true, campo: 'inscricoesAbertas' },
  };
  return {
    titulo: abertas ? 'Convide a equipe' : antes ? 'Abra as inscrições' : 'Inscrições encerradas',
    texto: abertas ? 'Envie a mensagem pronta. Cada pessoa se inscreve pelo link, com nome e CPF.' : antes ? 'Depois, envie o link para a equipe se inscrever.' : 'Quem chegar sem inscrição entra pela etapa Check-in.',
    botao: abertas ? ['Divulgar curso', `divulgarCurso('${esc(cursoAbertoId)}', cursosCache[cursoAbertoId])`, 'compartilhar'] : antes ? ['Abrir inscrições', `alternarCampoCurso('${esc(cursoAbertoId)}', 'inscricoesAbertas', false)`] : ['Ir para o check-in', 'abrirEtapa(1)'],
    mais: noPainel() ? [['Inscrever alguém', 'abrirInscManual()', 'mais'], ...EDITAR_CURSO()] : [['Ver inscritos', 'irAoPainel(0)', 'lista']],
    numero: n.total, de: vagas, legenda: vagas ? `de ${plural(vagas, 'vaga', 'vagas')}` : n.total === 1 ? 'inscrito' : 'inscritos',
    chave: { nome: 'Inscrições', texto: abertas ? 'Abertas' : 'Fechadas', ligada: abertas, campo: 'inscricoesAbertas' },
  };
}

function painelCheckin(c, n) {
  const pelo = c.checkinAberto === true, quando = momentoDoCurso(c), esquecido = pelo && quando !== 'dia';
  const todos = n.total > 0 && n.presentes === n.total;
  return {
    titulo: todos ? 'Todos chegaram' : 'Marque quem chegou',
    texto: `${quando === 'antes' ? 'No dia, confira' : 'Confira'} o crachá e toque em <b>Marcar presença</b> ao lado do nome.`,
    botao: !noPainel() ? ['Marcar presença', 'irAoPainel(1)', 'certo'] : todos ? ['Ir para os certificados', 'abrirEtapa(2)'] : ['Chegou sem inscrição', 'abrirInscManual(true)', 'mais'],
    mais: noPainel() ? [...(todos ? [['Chegou sem inscrição', 'abrirInscManual(true)', 'mais']] : []), ['Imprimir lista', 'imprimirPresenca()', 'documento'], ...EDITAR_CURSO()] : [],
    numero: n.presentes, de: n.total, legenda: `de ${n.total} presentes`,
    chave: {
      nome: 'Check-in pelo celular', ligada: pelo, campo: 'checkinAberto', atencao: esquecido,
      texto: esquecido ? 'Ligado fora do dia do curso' : pelo ? 'Cada um confirma pelo link' : 'Só a equipe marca',
    },
  };
}

function painelCertificados(c, n) {
  const emitidos = n.presentes - n.faltam, base = { mais: EDITAR_CURSO(), numero: emitidos, de: n.presentes, legenda: `de ${n.presentes} emitidos` };
  if (!n.presentes) return { ...base, titulo: 'Ainda não há presentes', texto: 'O certificado sai para quem teve a presença marcada.', botao: ['Ir para o check-in', 'abrirEtapa(1)'] };
  if (!(c.assinatura1 && c.assinatura1.img)) {
    return { ...base, titulo: 'Falta a assinatura', texto: 'Sem a assinatura do facilitador, o certificado não sai.', mais: [],
      botao: ['Colocar assinatura', noPainel() ? `editarCurso('${esc(cursoAbertoId)}')` : 'irAoPainel(2)'] };
  }
  if (!n.faltam) return { ...base, titulo: 'Certificados emitidos', texto: 'Cada pessoa baixa o seu em Certificados, com o CPF.', botao: null };
  return { ...base, titulo: 'Emita os certificados', texto: 'Cada presente baixa o seu com o CPF.',
    botao: [n.faltam === 1 ? 'Emitir 1 certificado' : `Emitir ${n.faltam} certificados`, noPainel() ? 'emitirTodos()' : 'irAoPainel(2)', 'certificado'] };
}

// ---- Lista ----
function renderizarInscritos() {
  const el = document.getElementById('listaInscritos');
  if (!chegou.inscricoes || !chegou.checkins || !chegou.validacoes || !chegou.certificados) return;
  if (!noPainel()) { el.innerHTML = ''; return; }
  const aberta = etapaEscolhida ?? etapaDoMomento(cursosCache[cursoAbertoId] || {});
  const busca = document.getElementById('buscaInscrito').value.trim();
  // O CPF não fica guardado, mas o CPF completo encontra a pessoa.
  const termo = normalizarTxt(busca), hash = /^[\d.\-\s]+$/.test(busca) && cpfValido(busca) ? cpfHash(busca) : null;
  const base = aberta === 2 ? inscritosLista.filter(estaPresente) : inscritosLista;
  const itens = base.filter(p => !termo || (hash ? p.cpfHash === hash : normalizarTxt(p.nome).includes(termo)));
  if (!itens.length) {
    el.innerHTML = `<p class="doc-meta">${!inscritosLista.length ? 'Ninguém inscrito ainda.' : termo ? 'Ninguém encontrado. Busque pelo nome ou pelo CPF completo.' : ''}</p>`;
    return;
  }
  el.innerHTML = itens.map(p => {
    const pres = estaPresente(p), cert = temCertificado(p), h = esc(p.cpfHash);
    const hora = p.quando ? ' ' + p.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    const quem = [!p.presente && p.fezCheckin ? 'pelo celular' : p.por ? 'por ' + p.por.split(' ')[0] : '', p.inscrito ? '' : 'sem inscrição'];
    const detalhe = [p.setor, p.cargo, aberta === 0 ? p.email : '', ...(pres ? quem : [])].filter(Boolean).map(esc).join(' · ');
    const acao = aberta === 1
      ? `<button type="button" class="btn-toggle marcar ${pres ? 'feito' : ''}" onclick="alternarPresenca('${h}')" aria-label="${pres ? 'Desmarcar' : 'Marcar'} presença de ${esc(p.nome)}">${pres ? icone('certo') + 'Presente' + hora : 'Marcar presença'}</button>`
      : aberta === 2
        ? (cert ? `<span class="status-pill status-visivel">Emitido</span><a class="btn-toggle editar" href="certificado.html?codigo=${encodeURIComponent(codigoDe(p))}" target="_blank" rel="noopener">Abrir</a>`
          : `<button type="button" class="btn-toggle editar" onclick="emitirUm('${h}')">Emitir</button>`)
        : (pres ? '<span class="status-pill status-visivel">Presente</span>' : '')
          + `<button type="button" class="btn-toggle quieto excluir" onclick="excluirInscrito('${h}')" aria-label="Excluir ${esc(p.nome)} do curso">Excluir</button>`;
    return `<div class="inscrito">
        <div><p class="doc-title">${esc(p.nome)}</p>${detalhe ? `<p class="doc-meta">${detalhe}</p>` : ''}</div>
        <div class="row-actions">${acao}</div>
      </div>`;
  }).join('');
}

// ---- Ações ----
async function alternarCampoCurso(id, campo, valor) {
  const msg = document.getElementById('msgInscritos');
  try {
    await db.collection('cursos').doc(id).update({ [campo]: !valor });
    if (cursosCache[id]) cursosCache[id][campo] = !valor;
    msg.textContent = '';
    desenharCurso();
    if (noPainel()) carregarListaCursos();
  } catch (e) {
    msg.textContent = 'Não foi possível alterar: ' + e.message;
    msg.className = 'admin-msg err';
  }
}

async function alternarPresenca(hashDoCpf) {
  const p = inscritosLista.find(x => x.cpfHash === hashDoCpf);
  if (!p) return;
  const vazio = firebase.firestore.FieldValue.delete();
  try {
    if (!estaPresente(p)) {
      await db.collection('inscricoes').doc(p.id).update({
        presente: true, presenteEm: firebase.firestore.FieldValue.serverTimestamp(), presentePor: usuario.nome || usuario.email || '',
      });
      const busca = document.getElementById('buscaInscrito');
      if (busca.value) { busca.value = ''; renderizarInscritos(); }
      return;
    }
    const extra = temCertificado(p) ? ' O certificado já emitido continua valendo.' : p.inscrito ? '' : ' Como não tem inscrição, a pessoa sai da lista.';
    if (!await confirmar(`Desmarcar a presença de ${p.nome}?${extra}`, 'Desmarcar')) return;
    if (p.fezCheckin) await db.collection('checkins').doc(p.idCheckin).delete();
    if (p.presente) await db.collection('inscricoes').doc(p.id).update({ presente: false, presenteEm: vazio, presentePor: vazio });
  } catch (e) {
    mostrarAviso('A presença não foi salva: ' + e.message);
  }
}

// Tira a pessoa do curso: inscrição, presença e certificado. Com isso o CPF pode se inscrever de novo.
async function excluirInscrito(hashDoCpf) {
  const p = inscritosLista.find(x => x.cpfHash === hashDoCpf), idCurso = cursoAbertoId;
  if (!p) return;
  const cert = temCertificado(p);
  if (cert && !ehAdministrador(usuario)) return mostrarAviso(`${p.nome} já tem certificado deste curso. Só um administrador pode excluir.`);
  const tambem = cert ? ' A presença e o certificado também são apagados, e o código do certificado deixa de valer.' : estaPresente(p) ? ' A presença também é apagada.' : '';
  if (!await confirmar(`Excluir ${p.nome} deste curso?${tambem} Não dá para desfazer.`, 'Excluir')) return;
  try {
    if (cert) await apagarCertificado(idCurso, hashDoCpf);
    const lote = db.batch();
    if (p.idCheckin) lote.delete(db.collection('checkins').doc(p.idCheckin));
    if (p.id) lote.delete(db.collection('inscricoes').doc(p.id));
    await lote.commit();
    avisar({ titulo: 'Excluído do curso', texto: p.nome });
  } catch (e) {
    mostrarAviso('Não foi possível excluir: ' + e.message);
  }
}

// O registro em "certificados" guarda todos os cursos da pessoa: sai só o deste curso.
function apagarCertificado(idCurso, hash) {
  return db.runTransaction(async t => {
    const ref = db.collection('certificados').doc(hash), doc = await t.get(ref);
    const itens = doc.exists ? doc.data().itens || [] : [], ficam = itens.filter(i => i.cursoId !== idCurso);
    const codigos = new Set([codigoAntigo(idCurso, hash), ...itens.filter(i => i.cursoId === idCurso).map(i => i.codigo)]);
    codigos.forEach(c => { if (c) t.delete(db.collection('validacoes').doc(c)); });
    if (!doc.exists || ficam.length === itens.length) return;
    if (ficam.length) t.update(ref, { itens: ficam, cursos: firebase.firestore.FieldValue.arrayRemove(idCurso) });
    else t.delete(ref);
  });
}

// Apaga o curso e tudo o que é dele. O curso sai por último: se a internet cair no meio,
// ele continua na lista e basta excluir de novo.
async function apagarCursoInteiro(id) {
  const doCurso = colecao => db.collection(colecao).where('cursoId', '==', id).get();
  await db.collection('cursos').doc(id).update({ inscricoesAbertas: false, checkinAberto: false });
  const [inscricoes, checkins, certificados] = await Promise.all([doCurso('inscricoes'), doCurso('checkins'),
    db.collection('certificados').where('cursos', 'array-contains', id).get()]);
  const pessoas = [...new Set([...inscricoes.docs, ...checkins.docs].map(d => d.data().cpfHash).concat(certificados.docs.map(d => d.id)))].filter(Boolean);
  for (let i = 0; i < pessoas.length; i += 10) await Promise.all(pessoas.slice(i, i + 10).map(h => apagarCertificado(id, h)));
  const refs = [...(await doCurso('validacoes')).docs, ...checkins.docs, ...inscricoes.docs].map(d => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const lote = db.batch();
    refs.slice(i, i + 400).forEach(r => lote.delete(r));
    await lote.commit();
  }
  const fim = db.batch();
  ['vagas', 'vagas_controle', 'cursos'].forEach(c => fim.delete(db.collection(c).doc(id)));
  await fim.commit();
}

// O aviso "Novo curso" do UPED News. Quem cuida só dos cursos não pode apagar: devolve false.
async function apagarAvisoDoCurso(id) {
  try {
    const avisos = (await db.collection('comunicados').where('tipo', '==', 'curso').get()).docs
      .filter(d => String(d.data().link || '').split('id=')[1] === encodeURIComponent(id));
    await Promise.all(avisos.map(d => d.ref.delete()));
    return true;
  } catch (e) { console.error('Aviso do curso:', e); return false; }
}

// Lista para imprimir, com espaço para assinar e linhas livres para quem chegar sem inscrição.
function imprimirPresenca() {
  const c = cursosCache[cursoAbertoId] || {};
  const janela = window.open('', '_blank');
  if (!janela) { mostrarAviso('O navegador bloqueou a janela de impressão. Libere os pop-ups deste site e tente de novo.'); return; }
  const linhas = [...inscritosLista, ...Array(5).fill({ nome: '' })].map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.nome)}</td>
    <td>${esc([p.setor, p.cargo].filter(Boolean).join(' · '))}</td><td>${estaPresente(p) ? 'Presente' : ''}</td><td></td></tr>`).join('');
  const quando = [dataBr(c.dataInicio) + (c.dataFim ? ' a ' + dataBr(c.dataFim) : ''), c.horario, c.local, c.cargaHoraria,
    c.instrutor && 'Facilitador: ' + c.instrutor].filter(Boolean).map(esc).join(' · ');
  janela.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Lista de presença: ${esc(c.titulo)}</title>
    <style>body{font:13px Arial,sans-serif;margin:24px;color:#1B2153}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 14px}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #8A90B0;padding:8px;text-align:left;height:18px}th{background:#E7EAFB}
    td:last-child{width:34%}tr{break-inside:avoid}</style></head><body>
    <h1>Lista de presença: ${esc(c.titulo)}</h1><p>Unidade Pediátrica de Juazeiro (UPED)<br>${quando}</p>
    <table><thead><tr><th>Nº</th><th>Nome</th><th>Setor e cargo</th><th>Presença</th><th>Assinatura</th></tr></thead><tbody>${linhas}</tbody></table>
    </body></html>`);
  janela.document.close();
  janela.focus();
  janela.print();
}

async function emitirUm(hashDoCpf) {
  const p = inscritosLista.find(x => x.cpfHash === hashDoCpf);
  if (p) await emitirPara([p], `Emitir o certificado de ${p.nome}?${emailLigado() && p.email ? ' O aviso vai para o e-mail da pessoa.' : ''}`);
}

// Só para quem está presente e ainda não tem: ninguém recebe o e-mail duas vezes.
async function emitirTodos() {
  const lista = semCertificado();
  if (lista.length) await emitirPara(lista, `Emitir ${plural(lista.length, 'certificado', 'certificados')}?${emailLigado() && lista.some(p => p.email) ? ' Quem tem e-mail será avisado.' : ''}`);
}

async function emitirPara(lista, pergunta) {
  const msg = document.getElementById('msgInscritos'), curso = cursosCache[cursoAbertoId] || {};
  const diz = (texto, tipo) => { msg.textContent = texto; msg.className = 'admin-msg ' + tipo; };
  if (!(curso.assinatura1 && curso.assinatura1.img)) return diz('Falta a assinatura do curso.', 'err');
  if (!await confirmar(pergunta, 'Emitir')) return;
  try {
    for (let i = 0; i < lista.length; i += 200) await gravarCertificados(lista.slice(i, i + 200));
    diz(lista.length === 1 ? `Certificado de ${lista[0].nome} emitido.` : `${lista.length} certificados emitidos. Já dá para baixar com o CPF.`, 'ok');
  } catch (e) {
    diz('Erro ao emitir: ' + e.message, 'err');
  }
}
