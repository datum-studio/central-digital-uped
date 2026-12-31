/*
  Certificados dos cursos feitos em sites próprios (PIO e Febris)
  ---------------------------------------------------------------
  Cada site guarda os inscritos na planilha dele e responde por um endereço do Google.
  Aqui a Central só pergunta: nada é copiado para o Firebase. O certificado abre no site do curso.
  Curso novo feito do mesmo jeito: some uma linha em CURSOS_EXTERNOS, com a API_URL do config.js dele.
*/
const CURSOS_EXTERNOS = [
  {
    nome: 'Punção Intraóssea (PIO)', carga: '1 hora', data: '28/11/2026',
    site: 'https://datum-studio.github.io/pio-uped/certificado.html',
    api: 'https://script.google.com/macros/s/AKfycbw_ImftI8WuLueBYuUxaC9dz03tU52lAeBbbLBMEeqtSgWQRlE4pzpDbpRfQM2XG2cD/exec',
  },
  {
    nome: 'Doenças Infecciosas e Febris', carga: '2 horas', data: '01/12/2026',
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
