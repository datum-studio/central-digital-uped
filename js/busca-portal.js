// Busca da Home: procura em todas as áreas de uma vez.
// Os dados só são lidos do Firebase quando alguém clica no campo de busca.
(function () {
  const campo = document.getElementById('buscaPortal');
  const caixa = document.getElementById('buscaResultado');
  const normalizar = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const http = url => /^https?:\/\//i.test(url || '') ? url : '';

  // [coleção, área, título, texto em que procura, endereço]
  const FONTES = [
    ['pops', 'Protocolos e POPs', d => d.titulo, d => `${d.categoria} ${d.descricao}`, d => http(d.arquivoUrl) || 'pops.html'],
    ['documentos', 'Documentos', d => d.titulo, d => `${d.categoria} ${d.descricao} ${d.referencia}`, d => http(d.arquivoUrl) || 'documentos.html'],
    ['cursos', 'Curso', d => d.titulo, d => `${d.descricao} ${d.instrutor}`, (d, id) => 'curso.html?id=' + encodeURIComponent(id)],
    ['educacao', 'Educação Permanente', d => d.titulo, d => d.descricao, d => http(d.arquivoUrl) || 'educacao.html#' + encodeURIComponent(d.tipo || '')],
    ['comunicados', 'Direção Comunica', d => d.titulo, d => `${d.tipo ? d.corpo : ''} ${d.quando}`, () => 'comunica.html'],
    ['contatos', 'Contatos', d => d.ramal ? `${d.nome}, ramal ${d.ramal}` : d.nome, d => `${d.grupo} ${d.observacao} ${d.telefone}`, () => 'contatos.html'],
  ];
  const itens = [...document.querySelectorAll('.hub-card')].map(a => ({
    area: 'Área', titulo: a.querySelector('h3').textContent, texto: normalizar(a.querySelector('.hub-desc').textContent), url: a.getAttribute('href'),
  }));
  let leitura = null;

  function carregar() {
    leitura = leitura || Promise.all(FONTES.map(([colecao, area, titulo, texto, url]) =>
      db.collection(colecao).get().then(snap => snap.docs.forEach(doc => {
        const d = doc.data();
        if (d.ativo === false) return;
        itens.push({ area, titulo: titulo(d) || '', texto: normalizar(String(texto(d)).replace(/undefined|null/g, '')), url: url(d, doc.id) });
      })).catch(e => console.error('Busca, ' + colecao + ':', e))));
    return leitura;
  }

  async function procurar() {
    const termo = normalizar(campo.value.trim());
    if (termo.length < 2) { caixa.hidden = true; return; }
    caixa.hidden = false;
    if (!caixa.innerHTML) caixa.innerHTML = '<p>Procurando…</p>';
    await carregar();
    if (normalizar(campo.value.trim()) !== termo) return; // a pessoa já digitou outra coisa
    // Quem tem o termo no título vem antes de quem só tem no texto.
    const noTitulo = itens.filter(i => normalizar(i.titulo).includes(termo));
    const noTexto = itens.filter(i => !noTitulo.includes(i) && i.texto.includes(termo));
    const achados = [...noTitulo, ...noTexto].slice(0, 8);
    caixa.innerHTML = achados.length
      ? achados.map(i => `<a href="${esc(i.url)}"${http(i.url) ? ' target="_blank" rel="noopener"' : ''}><b>${esc(i.titulo)}</b><span>${esc(i.area)}</span></a>`).join('')
      : '<p>Nada encontrado. Tente outra palavra.</p>';
  }

  campo.addEventListener('focus', carregar, { once: true });
  campo.addEventListener('input', procurar);
  campo.addEventListener('keydown', e => {
    if (e.key === 'Escape') caixa.hidden = true;
    if (e.key === 'Enter') { const a = caixa.querySelector('a'); if (a && !caixa.hidden) a.click(); }
    if (e.key === 'ArrowDown') { const a = caixa.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.busca-caixa')) caixa.hidden = true; });
})();
