// Comunicados: usados na Home (UPED News), em Direção Comunica e no painel.
// Coleção comunicados: { titulo, corpo, tipo, dataEvento, dataFim, horaInicio, horaFim, local, link, linkTexto, ativo, data }
// dataEvento ('AAAA-MM-DD') põe o comunicado na agenda. "quando" é o texto livre dos antigos.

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

// '14:00' -> '14h', '14:30' -> '14h30'
function horaCurta(h) {
  const m = /^(\d{2}):(\d{2})/.exec(h || '');
  return m ? Number(m[1]) + 'h' + (m[2] === '00' ? '' : m[2]) : '';
}
function horarioComunicado(d) {
  return horaCurta(d.horaInicio) + (d.horaInicio && d.horaFim ? ' às ' + horaCurta(d.horaFim) : '');
}
// '2026-01-08' -> 'quinta, 8 de janeiro'. O ano só aparece quando não é o atual.
function diaExtenso(iso, comAno) {
  const d = new Date(iso + 'T12:00:00'), ano = d.getFullYear();
  return d.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0] + ', ' + d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
    + ((comAno === undefined ? ano !== new Date().getFullYear() : comAno) ? ' de ' + ano : '');
}
function periodoExtenso(ini, fim) {
  const mesmoAno = ini.slice(0, 4) === fim.slice(0, 4);
  return `De ${diaExtenso(ini, mesmoAno ? false : true)}, até ${diaExtenso(fim)}`;
}
// 'Quinta, 8 de janeiro, 10h às 12h, Sala de Reuniões'. Os antigos mostram o texto que foi digitado.
function quandoComunicado(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.dataEvento || '');
  if (!m) return [d.quando, d.local].filter(Boolean).join(', ');
  if (d.dataFim > d.dataEvento) return [periodoExtenso(d.dataEvento, d.dataFim), horarioComunicado(d), d.local].filter(Boolean).join(', ');
  const dia = diaExtenso(d.dataEvento);
  return [dia[0].toUpperCase() + dia.slice(1), horarioComunicado(d), d.local].filter(Boolean).join(', ');
}
