// Envio de e-mail pelo app da web do Apps Script.
// É sempre "melhor esforço": se falhar ou não estiver configurado, a inscrição
// e a emissão do certificado seguem normalmente. E-mail nunca trava o fluxo.

function emailLigado() {
  return typeof EMAIL_URL === 'string' && /^https:\/\//.test(EMAIL_URL);
}

function enviarEmail(dados) {
  if (!emailLigado()) return Promise.resolve(false);
  if (!dados || !dados.para || !/.+@.+\..+/.test(dados.para)) return Promise.resolve(false);
  // mode no-cors: o Apps Script redireciona a resposta e o navegador não deixa lê-la.
  // A mensagem chega do mesmo jeito; por isso não dependemos do retorno.
  return fetch(EMAIL_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ chave: EMAIL_CHAVE, ...dados }),
  }).then(() => true).catch(e => { console.error('E-mail não enviado:', e); return false; });
}

function emailInscricao({ para, nome, curso, data, horario, local, linkCurso }) {
  return enviarEmail({ tipo: 'inscricao', para, nome, curso, data, horario, local, link: linkCurso });
}

function emailCertificado({ para, nome, curso, linkCertificado }) {
  return enviarEmail({ tipo: 'certificado', para, nome, curso, link: linkCertificado });
}
