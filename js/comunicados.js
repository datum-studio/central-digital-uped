// Comunicados: usados na Home (UPED News), em Direção Comunica e no painel.
// Coleção comunicados: { titulo, corpo, tipo, quando, link, linkTexto, ativo, data }

const TIPOS_COMUNICADO = {
  comunicado: 'Comunicado',
  aviso: 'Aviso',
  reuniao: 'Reunião',
  evento: 'Evento',
  campanha: 'Campanha',
  curso: 'Novo curso',
};

function escCom(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Avisos antigos não têm tipo. Os de curso novo são reconhecidos pelo título.
function tipoComunicado(d) {
  if (TIPOS_COMUNICADO[d.tipo]) return d.tipo;
  return /^Novo curso: /.test(d.titulo || '') ? 'curso' : 'comunicado';
}

// Texto pronto para a página. Os avisos antigos guardavam HTML (o link do curso):
// deles só passam o texto e os links http(s); o resto da marcação é descartado.
function corpoComunicado(d) {
  if (d.tipo) {
    const link = /^https?:\/\//i.test(d.link || '')
      ? ` <a href="${escCom(d.link)}" target="_blank" rel="noopener">${escCom(d.linkTexto || 'Saiba mais')}</a>` : '';
    return escCom(d.corpo) + link;
  }
  const limpar = no => [...no.childNodes].map(n => {
    if (n.nodeType === 3) return escCom(n.data);
    if (n.nodeName === 'BR') return '\n';
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.nodeName)) return '';
    const url = n.nodeName === 'A' ? n.getAttribute('href') || '' : '';
    return /^https?:\/\//i.test(url) ? `<a href="${escCom(url)}">${limpar(n)}</a>` : limpar(n);
  }).join('');
  return limpar(new DOMParser().parseFromString(d.corpo || '', 'text/html').body);
}

// Na Home, texto comprido vira um começo; o resto se lê em Direção Comunica.
function resumoComunicado(d) {
  const texto = String(d.corpo || '');
  if (!d.tipo || texto.length <= 160) return corpoComunicado(d);
  return escCom(texto.slice(0, 150).replace(/\s+\S*$/, '')) + '… <a href="comunica.html">Ler tudo</a>';
}
