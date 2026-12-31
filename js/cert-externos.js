/*
  Certificados dos cursos feitos em sites próprios (PIO e Febris)
  ---------------------------------------------------------------
  Cada site guarda os inscritos na planilha dele e responde por um endereço do Google.
  Aqui a Central só pergunta: nada é copiado para o Firebase. O PDF sai em certificado.html?curso=ID&c=CÓDIGO, igual ao do site
  do curso: a arte fica em js/cert-arte-ID.js e as assinaturas vêm na resposta, junto com o certificado.
*/
const CURSOS_EXTERNOS = [
  {
    id: 'pio', nome: 'Punção Intraóssea (PIO)', evento: 'Capacitação em Punção Intraóssea – UPED 2026', arquivo: 'Certificado_PIO_UPED_',
    carga: '1 hora', data: '28/11/2026',
    site: 'https://datum-studio.github.io/pio-uped/certificado.html',
    api: 'https://script.google.com/macros/s/AKfycbw_ImftI8WuLueBYuUxaC9dz03tU52lAeBbbLBMEeqtSgWQRlE4pzpDbpRfQM2XG2cD/exec',
  },
  {
    id: 'febris', nome: 'Doenças Infecciosas e Febris', evento: 'Capacitação em Doenças Infecciosas e Febris – UPED 2026', arquivo: 'Certificado_Febris_UPED_',
    carga: '2 horas', data: '01/12/2026',
    site: 'https://datum-studio.github.io/capacitacoes-uped/febris/certificado.html',
    api: 'https://script.google.com/macros/s/AKfycbzFJfpvlqUqg6yKuuWYQm042NXhT7QHLnH2W2-DhNUfgtBL_K0m6Lk0WlVDBS-UKmd-Sg/exec',
  },
];

// O Google às vezes demora; depois de 20 segundos, desiste daquele curso.
async function perguntarExterno(url, opcoes) {
  const corte = new AbortController(), relogio = setTimeout(() => corte.abort(), 20000);
  try {
    const r = await fetch(url, { ...opcoes, cache: 'no-store', signal: corte.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(relogio); }
}

/** Devolve, para cada curso: { curso, codigo, nome } | { curso, aviso } | { curso, falhou } | { curso } (não achou). */
function certificadosExternos(cpf) {
  const corpo = JSON.stringify({ action: 'certificado', cpf: String(cpf).replace(/\D/g, '') });
  return Promise.all(CURSOS_EXTERNOS.map(async curso => {
    try {
      const r = await perguntarExterno(curso.api, { method: 'POST', body: corpo });
      if (r.ok && r.codigo) return { curso, codigo: String(r.codigo), nome: r.nome || '' };
      // Inscrito, mas ainda sem certificado: vale contar o motivo.
      if (r.codigo === 'NAO_LIBERADO' || r.codigo === 'SEM_PRESENCA') return { curso, aviso: r.erro || 'Certificado ainda não liberado.' };
      return { curso };
    } catch (e) {
      console.error('Certificado externo,', curso.nome, e);
      return { curso, falhou: true };
    }
  }));
}

/** Procura um código nos dois sites. { achou, falhou } */
async function validarExterno(codigo) {
  let falhou = false;
  const partes = await Promise.all(CURSOS_EXTERNOS.map(async curso => {
    try {
      const r = await perguntarExterno(curso.api + '?' + new URLSearchParams({ action: 'validar', codigo }));
      return r.valido ? r : null;
    } catch (e) { console.error('Validar,', curso.nome, e); falhou = true; return null; }
  }));
  return { achou: partes.find(Boolean) || null, falhou };
}

/** Busca um certificado pelo código. Devolve os dados com as assinaturas, ou { erro }. */
async function certificadoExterno(curso, codigo) {
  const r = await perguntarExterno(curso.api, { method: 'POST', body: JSON.stringify({ action: 'certificado', codigo }) });
  if (!r.ok) return { erro: r.erro || 'Certificado não encontrado.' };
  if (!r.assinaturas || !r.assinaturas.instrutor || !r.assinaturas.diretora) return { erro: 'As assinaturas não chegaram. Tente de novo.' };
  return r;
}

// Mesmas medidas do gerarPDF dos sites do PIO e da Febris. Usa FONTES, qrPng e carregarImg de certificado.html.
async function gerarPDFExterno(c, curso) {
  await new Promise((ok, err) => {
    const s = document.createElement('script');
    s.src = `js/cert-arte-${curso.id}.js`; s.onload = ok; s.onerror = () => err(new Error('A arte do certificado não carregou'));
    document.head.append(s);
  });
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('Baloo2-ExtraBold.ttf', FONTES.baloo); doc.addFont('Baloo2-ExtraBold.ttf', 'Baloo', 'bold');
  doc.addFileToVFS('Nunito-Regular.ttf', FONTES.nunito); doc.addFont('Nunito-Regular.ttf', 'Nunito', 'normal');
  doc.addFileToVFS('Nunito-Bold.ttf', FONTES.nunitoB); doc.addFont('Nunito-Bold.ttf', 'Nunito', 'bold');
  doc.setProperties({ title: 'Certificado – ' + c.nome, subject: curso.evento, author: 'UPED – Educação Permanente em Saúde', creator: 'Datum Studio' });
  doc.addImage(ARTE_EXTERNA, 'JPEG', 0, 0, 297, 210, 'fundo', 'FAST');

  doc.setFont('Baloo', 'bold'); doc.setTextColor(56, 66, 180);
  let tam = 32; doc.setFontSize(tam);
  while (doc.getTextWidth(c.nome) > 225 && tam > 18) { tam -= 1; doc.setFontSize(tam); }
  doc.text(c.nome, 148.5, 102, { align: 'center' });
  doc.setFont('Nunito', 'normal'); doc.setFontSize(11.5); doc.setTextColor(100, 100, 108);
  doc.text(`${c.categoria}  ·  ${c.conselho}`, 148.5, 110, { align: 'center' });

  for (const p of [{ k: 'instrutor', cx: 95, base: 180.5, maxH: 30, maxW: 60 }, { k: 'diretora', cx: 190, base: 178.5, maxH: 24, maxW: 48 }]) {
    const im = await carregarImg(c.assinaturas[p.k]);
    let h = p.maxH, w = h * im.width / im.height;
    if (w > p.maxW) { w = p.maxW; h = w * im.height / im.width; }
    doc.addImage(c.assinaturas[p.k], 'PNG', p.cx - w / 2, p.base - h, w, h, 'ass_' + p.k);
  }

  // O QR continua no endereço do curso, para o PDF sair igual aos que já foram baixados.
  doc.addImage(qrPng(curso.site + '?v=' + encodeURIComponent(c.codigo)), 'PNG', 17, 157, 22, 22, 'qr');
  doc.setFont('Nunito', 'bold'); doc.setFontSize(7); doc.setTextColor(35, 31, 32);
  doc.text('CÓDIGO DE AUTENTICIDADE', 28, 182.5, { align: 'center' });
  doc.setFont('Nunito', 'normal'); doc.setFontSize(8.5);
  doc.text(c.codigo, 28, 186.5, { align: 'center' });
  doc.setFontSize(7); doc.setTextColor(120, 120, 128);
  doc.text('Verifique a autenticidade pelo QR Code ou em ' + curso.site.replace(/^https?:\/\//, ''), 148.5, 196.2, { align: 'center' });
  return { doc, arq: curso.arquivo + c.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_') + '.pdf' };
}
