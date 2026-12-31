/*
  Divulgação de um curso: os dados da página (curso.html), a mensagem do WhatsApp e a imagem.
  Tudo sai do cadastro do curso. Usado no painel e na página do curso.
  O WhatsApp não lê os dados do curso na prévia do link (o site é estático): a prévia é a
  mesma para todos (img/visual/curso-previa.jpg) e os detalhes vão na mensagem e na imagem.
*/
// Datas por extenso. Na imagem o quadro é estreito, então vai a forma curta ("8 a 9 de janeiro").
const dataLida = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(iso + 'T12:00:00') : null;
const diaMesBr = (d, month = 'long') => d.toLocaleDateString('pt-BR', { day: 'numeric', month });
const semanaBr = d => d.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0];
const maiuscula = s => s[0].toUpperCase() + s.slice(1);
function datasDoCurso(c) {
  const i = dataLida(c.dataInicio), f = c.dataFim !== c.dataInicio && dataLida(c.dataFim);
  if (!i) return ['', ''];
  if (!f) return [`${maiuscula(semanaBr(i))}, ${diaMesBr(i)} de ${i.getFullYear()}`, `${maiuscula(semanaBr(i))}, ${diaMesBr(i)}`];
  const ano = i.getFullYear() === f.getFullYear() ? '' : ' de ' + i.getFullYear(), mesmoMes = !ano && i.getMonth() === f.getMonth();
  return [`De ${semanaBr(i)}, ${diaMesBr(i)}${ano}, até ${semanaBr(f)}, ${diaMesBr(f)} de ${f.getFullYear()}`,
    mesmoMes ? `${i.getDate()} a ${diaMesBr(f)}` : `${diaMesBr(i, 'short')} a ${diaMesBr(f, 'short')}`];
}

function dadosDoCurso(c) {
  const [data, dataCurta] = datasDoCurso(c);
  const a = c.assinatura1 || {}, igual = (x, y) => x && y && x.trim().toLowerCase() === y.trim().toLowerCase();
  return {
    data, dataCurta,
    horario: c.horario || '', carga: c.cargaHoraria || '', local: c.local || '',
    quem: c.instrutor || '',
    // Sem formação preenchida, vale o cargo da assinatura, se for da mesma pessoa.
    formacao: c.instrutorFormacao || (igual(a.nome, c.instrutor) ? (a.cargo || '').replace(/\s*[–-]\s*facilitador(a|\(a\))?\s*$/i, '') : ''),
    publico: c.publicoAlvo || '', temas: c.temas || '',
    vagas: Number(c.vagas) > 0 ? String(c.vagas) : '',
  };
}

// Os quadros de informação. Só aparece o que foi preenchido.
function quadrosDoCurso(c, curta) {
  const d = dadosDoCurso(c), carga = d.carga && 'Carga horária: ' + d.carga, vagas = d.vagas + (d.vagas === '1' ? ' vaga' : ' vagas');
  return [
    d.data && ['calendario', '', 'Data e horário', curta ? d.dataCurta : d.data, [d.horario, carga].filter(Boolean).join(' · ')],
    d.local && ['local', 'vermelho', 'Local', d.local, ''],
    d.quem && ['curso', 'verde', 'Facilitação', d.quem, d.formacao],
    d.publico && ['equipe', 'amarelo', 'Para quem', d.publico, d.vagas && vagas],
    d.vagas && !d.publico && ['equipe', 'amarelo', 'Vagas', d.vagas, ''],
    d.temas && ['lista', 'vermelho', 'Temas', d.temas, '', true],
  ].filter(Boolean);
}

function linkDoCurso(id) {
  return new URL('curso.html?id=' + encodeURIComponent(id), location.href).href;
}

function mensagemDoCurso(id, c) {
  const d = dadosDoCurso(c), linha = (nome, valor) => valor && `*${nome}:* ${valor}`;
  const info = [
    linha('Quando', [d.data, d.horario].filter(Boolean).join(', ')), linha('Onde', d.local),
    linha('Carga horária', d.carga), linha('Facilitação', [d.quem, d.formacao].filter(Boolean).join(', ')),
    linha('Para quem', d.publico), linha('Temas', d.temas), linha('Vagas', d.vagas),
  ].filter(Boolean).join('\n');
  return [`*${c.titulo || 'Curso'}*`, c.descricao, info, (c.inscricoesAbertas ? 'Inscreva-se:' : 'Saiba mais:') + '\n' + linkDoCurso(id)]
    .filter(Boolean).join('\n\n');
}

// ---- Imagem 1080 x 1350, desenhada na hora ----
async function imagemDoCurso(id, c) {
  const abrir = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Imagem não carregou: ' + src)); i.src = src; });
  const [logo, mascote] = await Promise.all([abrir('img/boletim/logo.png'), abrir('img/visual/mel.webp'),
    ...['700 60px "Barlow Condensed"', '500 30px Figtree', '800 30px Figtree'].map(f => document.fonts.load(f).catch(() => {}))]);
  const tela = document.createElement('canvas'); tela.width = 1080; tela.height = 1350;
  const x = tela.getContext('2d');
  const AZUL = '#3842B4', AMARELO = '#F9B318', TINTA = '#1B2153', SUAVE = '#4B5270';
  const titulo = n => `700 ${n}px "Barlow Condensed","Arial Narrow",sans-serif`, corpo = (n, peso = 500) => `${peso} ${n}px Figtree,"Segoe UI",sans-serif`;
  const caixa = (l, t, w, h, r, cor) => { x.fillStyle = cor; x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); };
  // Quebra o texto em linhas; passando do limite, a última termina em reticências.
  const quebrar = (texto, larg, max) => {
    const linhas = [''];
    String(texto).split(/\s+/).filter(Boolean).forEach(p => {
      const junto = (linhas[linhas.length - 1] + ' ' + p).trim();
      if (x.measureText(junto).width <= larg || !linhas[linhas.length - 1]) linhas[linhas.length - 1] = junto; else linhas.push(p);
    });
    const cortou = linhas.length > max, fica = linhas.slice(0, max);
    return fica.map((l, i) => {
      let t = l, fim = cortou && i === max - 1 ? '…' : '';
      while (t.length > 1 && x.measureText(t + fim).width > larg) { t = t.includes(' ') ? t.slice(0, t.lastIndexOf(' ')) : t.slice(0, -1); fim = '…'; }
      return t.replace(fim ? /[\s,.;:]+$/ : /$^/, '') + fim;
    });
  };
  const escrever = (linhas, l, t, alt) => linhas.forEach((s, i) => x.fillText(s, l, t + i * alt));
  x.textBaseline = 'top';

  x.fillStyle = '#F2F4FD'; x.fillRect(0, 0, 1080, 1350);
  x.drawImage(logo, 412, 26, 256, 171);

  // Faixa amarela: selo, nome, descrição e mascote
  const topo = 236, alto = 520;
  caixa(50, topo, 980, alto, 44, AMARELO);
  x.save(); x.beginPath(); x.roundRect(50, topo, 980, alto, 44); x.clip();
  x.fillStyle = '#FFC747'; x.beginPath(); x.arc(900, topo + 170, 270, 0, 7); x.fill(); x.restore();
  const am = 545, lm = am * mascote.width / mascote.height;
  x.drawImage(mascote, 1062 - lm, topo + alto + 14 - am, lm, am);
  const selo = c.inscricoesAbertas ? 'Inscrições abertas' : 'Curso UPED';
  x.font = corpo(28, 800);
  caixa(94, topo + 42, x.measureText(selo).width + 48, 56, 28, '#DE2029');
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(selo, 118, topo + 71); x.textBaseline = 'top';
  let n = 86, linhas;
  do { x.font = titulo(n); linhas = quebrar(c.titulo || 'Curso', 545, 9); n -= 4; } while (n > 46 && (linhas.length > (n > 58 ? 2 : 3) || linhas.some(l => l.endsWith('…'))));
  n += 4; linhas = quebrar(c.titulo || 'Curso', 545, 4);
  x.fillStyle = AZUL; escrever(linhas, 94, topo + 122, n);
  const yDesc = topo + 122 + linhas.length * n + 20;
  if (c.descricao) {
    // Letra de 28 a 22, a maior em que a descrição cabe
    let m = 30, desc;
    do { m -= 2; x.font = corpo(m); desc = quebrar(c.descricao, 500, Math.floor((topo + alto - 30 - yDesc) / (m * 1.34))); } while (m > 22 && desc.length && desc[desc.length - 1].endsWith('…'));
    x.fillStyle = TINTA; escrever(desc, 94, yDesc, m * 1.34);
  }

  // Quadros: dois por linha; o de temas, ou o que sobrar sozinho, ocupa a linha toda
  const todos = quadrosDoCurso(c, true), qs = todos.filter(q => !q[5]).slice(0, 4), temas = todos.find(q => q[5]);
  const filas = []; qs.forEach((q, i) => i % 2 ? filas[filas.length - 1].push(q) : filas.push([q]));
  if (temas) filas.push([temas]);
  const COR = { '': AZUL, vermelho: '#DE2029', verde: '#92C03E', amarelo: AMARELO };
  const vao = 14, base = 1144, yQ = topo + alto + 28, hQ = Math.min(140, (base - yQ - vao * (filas.length - 1)) / Math.max(1, filas.length));
  for (let f = 0; f < filas.length; f++) {
    const w = filas[f].length === 2 ? 483 : 980, t = yQ + f * (hQ + vao);
    for (let k = 0; k < filas[f].length; k++) {
      const [ic, cor, nome, valor, sob] = filas[f][k], l = 50 + k * (w + vao);
      caixa(l, t, w, hQ, 26, '#DCE0F0'); caixa(l + 2, t + 2, w - 4, hQ - 4, 24, '#fff');
      caixa(l + 20, t + (hQ - 66) / 2, 66, 66, 18, COR[cor]);
      const cIc = /verde|amarelo/.test(cor) ? TINTA : '#fff';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="${cIc}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[ic]}</svg>`;
      x.drawImage(await abrir('data:image/svg+xml,' + encodeURIComponent(svg)), l + 34, t + (hQ - 38) / 2, 38, 38);
      const lt = l + 104, lw = w - 122;
      x.font = corpo(27, 800); const v = quebrar(valor, lw, 2);
      x.font = corpo(23); const s = sob && v.length === 1 ? quebrar(sob, lw, 1) : []; // cabem três linhas no quadro
      let y = t + (hQ - (28 + v.length * 33 + s.length * 30)) / 2;
      x.font = corpo(22); x.fillStyle = SUAVE; x.fillText(nome, lt, y); y += 28;
      x.font = corpo(27, 800); x.fillStyle = TINTA; escrever(v, lt, y, 33); y += v.length * 33;
      x.font = corpo(23); x.fillStyle = SUAVE; escrever(s, lt, y + 2, 30);
    }
  }

  // Rodapé com QR code
  caixa(50, 1162, 980, 160, 30, AZUL);
  const qr = qrcode(0, 'M'); qr.addData(linkDoCurso(id)); qr.make();
  const m = qr.getModuleCount(), p = Math.floor(132 / (m + 2)), lado = p * m, folga = (140 - lado) / 2;
  caixa(880, 1172, 140, 140, 18, '#fff'); x.fillStyle = TINTA;
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (qr.isDark(i, j)) x.fillRect(880 + folga + j * p, 1172 + folga + i * p, p, p);
  x.fillStyle = '#fff'; x.font = titulo(54); x.fillText(c.inscricoesAbertas ? 'Faça sua inscrição' : 'Saiba mais', 90, 1188);
  x.font = corpo(27); x.fillText('Toque no link ou aponte a câmera', 90, 1254);
  return new Promise((ok, erro) => tela.toBlob(b => b ? ok(b) : erro(new Error('Imagem vazia')), 'image/png'));
}

// ---- Janela "Divulgar curso" ----
function divulgarCurso(id, c) {
  if (!c) return;
  const toque = matchMedia('(pointer: coarse)').matches, nome = (c.titulo || 'curso').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png';
  const corpo = elem(`<div class="divulgar">
    <div class="divulgar-arte" role="status"><span class="carregando">Montando…</span></div>
    <div>
      ${c.ativo === false ? '<p class="divulgar-aviso">Este curso está oculto do site.</p>' : c.inscricoesAbertas ? '' : '<p class="divulgar-aviso">As inscrições estão fechadas.</p>'}
      <label for="divulgarTexto">Mensagem</label>
      <textarea id="divulgarTexto"></textarea>
      <div class="divulgar-botoes">
        <button type="button" class="btn-reto principal" data-zap>${icone('mensagem')}Enviar no WhatsApp</button>
        <button type="button" class="btn-reto claro" data-texto>${icone('copiar')}Copiar texto</button>
        <button type="button" class="btn-reto claro" data-link>${icone('link')}Copiar link</button>
        <button type="button" class="btn-reto claro principal" data-imagem disabled>${toque ? icone('compartilhar') + 'Enviar imagem' : 'Baixar imagem'}</button>
      </div>
    </div></div>`);
  const texto = corpo.querySelector('textarea'), botao = s => corpo.querySelector(`[data-${s}]`), arte = corpo.querySelector('.divulgar-arte');
  texto.value = mensagemDoCurso(id, c);
  const copiar = async (b, t, pronto) => {
    if (!await copiarTexto(t)) return mostrarAviso('Não foi possível copiar. O link é: ' + linkDoCurso(id));
    const antes = b.innerHTML; if (b.dataset.feito) return;
    b.dataset.feito = 1; b.innerHTML = icone('certo') + pronto;
    setTimeout(() => { b.innerHTML = antes; delete b.dataset.feito; }, 2200);
  };
  botao('zap').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(texto.value), '_blank', 'noopener');
  botao('texto').onclick = e => copiar(e.currentTarget, texto.value, 'Copiado');
  botao('link').onclick = e => copiar(e.currentTarget, linkDoCurso(id), 'Copiado');
  let url = '';
  abrirFolha('Divulgar curso', corpo, () => { if (url) URL.revokeObjectURL(url); url = null; });
  imagemDoCurso(id, c).then(blob => {
    if (url === null) return;
    url = URL.createObjectURL(blob);
    arte.innerHTML = `<img src="${url}" alt="Imagem de divulgação do curso">`;
    const arquivo = new File([blob], nome, { type: 'image/png' }), b = botao('imagem');
    b.disabled = false;
    b.onclick = () => {
      // No celular, abre a lista de aplicativos com a imagem e a mensagem juntas.
      if (toque && navigator.canShare && navigator.canShare({ files: [arquivo] })) return navigator.share({ files: [arquivo], text: texto.value }).catch(() => {});
      const a = elem(`<a href="${url}" download="${nome}"></a>`); document.body.append(a); a.click(); a.remove();
    };
  }).catch(e => { console.error('Imagem do curso:', e); arte.textContent = 'A imagem não carregou.'; });
}
