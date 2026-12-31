// Busca da Home: procura em todas as áreas de uma vez.
// Os dados só são lidos do Firebase quando alguém clica no campo de busca, e cada
// parte aparece assim que chega: se uma falhar ou demorar, as outras continuam.
(function () {
  const campo = document.getElementById('buscaPortal');
  const caixa = document.getElementById('buscaResultado');
  const normalizar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const http = url => /^https?:\/\//i.test(url || '') ? url : '';

  // [coleção, área, título, texto em que procura, endereço]
  const FONTES = [
    ['pops', 'Protocolos e POPs', d => d.titulo, d => [d.categoria, d.descricao], d => http(d.arquivoUrl) || 'pops.html'],
    ['documentos', 'Documentos', d => d.titulo, d => [d.categoria, d.descricao, d.referencia], d => http(d.arquivoUrl) || 'documentos.html'],
    ['destaque', 'Documento em destaque', d => d.titulo, () => [], d => http(d.arquivoUrl) || 'index.html'],
    ['cursos', 'Curso', d => d.titulo, d => [d.descricao, d.instrutor, d.local], (d, id) => 'curso.html?id=' + encodeURIComponent(id)],
    ['educacao', 'Educação Permanente', d => d.titulo, d => [d.descricao, d.local, d.responsavel], d => http(d.arquivoUrl) || 'educacao.html#' + encodeURIComponent(d.tipo || '')],
    ['comunicados', 'Direção Comunica', d => d.titulo, d => [d.tipo ? d.corpo : '', quandoComunicado(d)], () => 'comunica.html'],
    ['alertas', 'Alerta de segurança', d => d.titulo, d => [d.corpo], () => 'qualidade.html'],
    ['ideias_publicas', 'Banco de Ideias', d => d.titulo, d => [d.descricao, d.setor], () => 'ideias.html'],
    ['contatos', 'Contatos', d => d.ramal ? `${d.nome}, ramal ${d.ramal}` : d.nome, d => [d.grupo, d.observacao, d.telefone], () => 'contatos.html'],
  ];
  const fixo = (titulo, area, texto, url) => ({ titulo, area, texto: normalizar(texto), url });
  // Os quadros da própria Home. Quem digita "aniversario" ou "cardapio" é levado até o quadro.
  const OUTROS_NOMES = { cardapio: 'comida almoco jantar sobremesa refeicao nutricao semana', bday: 'aniversario niver parabens', news: 'noticias novidades comunicados avisos', doc: 'documentos novo', 'agenda-home': 'calendario eventos reuniao reunioes campanhas cursos treinamentos datas' };
  function secoesDaHome() {
    return [...document.querySelectorAll('.acontece .dyn-card')].map(q => {
      const tipo = Object.keys(OUTROS_NOMES).find(t => q.classList.contains(t)) || '';
      q.id = q.id || 'quadro-' + tipo;
      return fixo(q.querySelector('.dyn-head').textContent.trim(), 'Nesta página', OUTROS_NOMES[tipo] || '', '#' + q.id);
    });
  }
  const itens = [
    ...[...document.querySelectorAll('.hub-card')].map(a => fixo(a.querySelector('h3').textContent, 'Área', a.querySelector('.hub-desc').textContent, a.getAttribute('href'))),
    fixo('Emitir certificado', 'Educação Permanente', 'certificados curso cpf validar', 'certificados.html'),
    fixo('Enviar uma ideia', 'Banco de Ideias', 'sugestao formulario', 'ideias.html#enviar'),
    fixo('Notificar um evento', 'Qualidade e Segurança', 'notificacao evento adverso quase-erro incidente formulario', 'qualidade.html#notificar'),
    ...secoesDaHome(),
  ];
  let faltam = -1; // -1: ainda não começou a ler

  function carregar() {
    if (faltam !== -1) return;
    faltam = FONTES.length;
    FONTES.forEach(([colecao, area, titulo, texto, url]) => {
      let contou = false;
      const pronto = () => { if (!contou) { contou = true; faltam--; } mostrar(); };
      setTimeout(pronto, 8000); // sem resposta: não segura a busca
      db.collection(colecao).get().then(snap => snap.docs.forEach(doc => {
        const d = doc.data();
        if (d.ativo !== false) itens.push(fixo(titulo(d) || '', area, texto(d).filter(Boolean).join(' '), url(d, doc.id)));
      })).catch(e => console.error('Busca, ' + colecao + ':', e)).then(pronto);
    });
  }

  function mostrar() {
    const termo = normalizar(campo.value.trim());
    if (termo.length < 2) { caixa.hidden = true; return; }
    // Primeiro quem tem o termo no título, depois quem só tem no texto. As palavras podem vir em qualquer ordem.
    const noTitulo = itens.filter(i => contem(normalizar(i.titulo), termo));
    const noTexto = itens.filter(i => !noTitulo.includes(i) && contem(normalizar(i.titulo) + ' ' + i.texto, termo));
    const achados = [...noTitulo, ...noTexto].slice(0, 8);
    const html = achados.map(i => `<a href="${esc(i.url)}"${http(i.url) ? ' target="_blank" rel="noopener"' : ''}><b>${esc(i.titulo)}</b><span>${esc(i.area)}</span></a>`).join('')
      + (faltam > 0 ? '<p>Procurando…</p>' : achados.length ? '' : '<p>Nada encontrado. Tente outra palavra.</p>');
    if (caixa.dataset.html !== html) { caixa.dataset.html = html; caixa.innerHTML = html; }
  }
  const procurar = () => { carregar(); caixa.hidden = false; mostrar(); };

  campo.addEventListener('focus', () => { carregar(); if (campo.value.trim()) procurar(); });
  campo.addEventListener('input', procurar);
  campo.addEventListener('keydown', e => {
    if (e.key === 'Escape') caixa.hidden = true;
    if (e.key === 'Enter') { const a = caixa.querySelector('a'); if (a && !caixa.hidden) a.click(); }
    if (e.key === 'ArrowDown') { const a = caixa.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
  });
  caixa.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    caixa.hidden = true;
    const quadro = a.getAttribute('href').startsWith('#') && document.querySelector(a.getAttribute('href'));
    if (!quadro) return;
    e.preventDefault(); campo.blur();
    quadro.classList.add('visto');
    quadro.scrollIntoView({ block: 'center', behavior: MOV() ? 'smooth' : 'auto' });
    setTimeout(() => pulsar(quadro), 500);
  });
  document.addEventListener('click', e => { if (!e.target.closest('.busca-caixa')) caixa.hidden = true; });
})();
