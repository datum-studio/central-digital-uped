/**
 * Enviador de e-mails do Portal UPED.
 *
 * Publique este script como app da web (Implantar > Nova implantação >
 * Tipo: app da Web > Executar como: eu > Quem pode acessar: qualquer pessoa).
 * Copie o endereço gerado e cole em js/email-config.js, junto com a mesma CHAVE
 * definida abaixo. O passo a passo completo está no README do projeto.
 *
 * O script só envia dois modelos de mensagem, com texto fixo. Ninguém consegue
 * usá-lo para disparar conteúdo próprio: os dados recebidos entram apenas como
 * nome, curso, data e link, e passam por limpeza antes de ir para o e-mail.
 */

// Precisa ser idêntica à de js/email-config.js.
var CHAVE = 'Esse é um teste';

// Trava de segurança: máximo de mensagens por dia, somando os dois modelos.
var LIMITE_DIARIO = 120;

// E no máximo 5 a cada 6 horas para o mesmo endereço.
var LIMITE_POR_PESSOA = 5;

// Os botões do e-mail só abrem páginas do portal. Sem isto, um golpista poderia usar
// o remetente da UPED para mandar link falso.
var ENDERECOS = ['https://centraldigitaluped.datumstudio.com.br/', 'https://portaluped.datumstudio.com.br/'];

var UNIDADE = 'Unidade Pediátrica de Juazeiro — UPED';
var AZUL = '#1B2A5C';
var TEAL = '#0FA3AE';

function doGet() {
  return ContentService
    .createTextOutput('Enviador do Portal UPED no ar.')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000);
    var d = JSON.parse(e.postData.contents);
    if (d.chave !== CHAVE) return resposta(false, 'chave invalida');
    if (!ehEmail(d.para)) return resposta(false, 'destinatario invalido');
    if (enviadasHoje() >= LIMITE_DIARIO) return resposta(false, 'limite diario atingido');
    var pessoa = chaveDaPessoa(d.para), cache = CacheService.getScriptCache();
    var paraEla = Number(cache.get(pessoa)) || 0;
    if (paraEla >= LIMITE_POR_PESSOA) return resposta(false, 'limite deste endereco atingido');

    var nome = limpar(d.nome, 120);
    var curso = limpar(d.curso, 160);
    var link = limparLink(d.link);

    if (d.tipo === 'inscricao') {
      MailApp.sendEmail({
        to: d.para,
        subject: 'Inscrição confirmada — ' + curso,
        htmlBody: corpoInscricao(nome, curso, limpar(d.data, 40), limpar(d.horario, 40), limpar(d.local, 120), link),
        name: UNIDADE,
      });
    } else if (d.tipo === 'certificado') {
      MailApp.sendEmail({
        to: d.para,
        subject: 'Seu certificado está disponível — ' + curso,
        htmlBody: corpoCertificado(nome, curso, link),
        name: UNIDADE,
      });
    } else {
      return resposta(false, 'tipo desconhecido');
    }

    contar();
    cache.put(pessoa, String(paraEla + 1), 21600);
    return resposta(true, 'enviado');
  } catch (err) {
    console.error(err);
    return resposta(false, 'erro');
  } finally {
    trava.releaseLock();
  }
}

/* ---------- utilidades ---------- */

function resposta(ok, msg) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: ok, msg: msg }))
    .setMimeType(ContentService.MimeType.JSON);
}

function ehEmail(v) {
  return typeof v === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && v.length < 150;
}

// Tira qualquer marcação, para o texto recebido nunca virar HTML no e-mail, e separa
// endereços de site ("golpe.com"), para o leitor de e-mail não os transformar em link.
function limpar(v, max) {
  return String(v == null ? '' : v).replace(/[<>&"'\r\n]/g, ' ').replace(/:\/\/|www\./gi, ' ')
    .replace(/\.(?=[a-z])/gi, '. ').slice(0, max).trim();
}

function chaveDaPessoa(email) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(email).trim().toLowerCase());
  return 'para_' + Utilities.base64Encode(b);
}

function limparLink(v) {
  var s = String(v == null ? '' : v);
  return ENDERECOS.some(function (e) { return s.indexOf(e) === 0; }) && /^[^\s"'<>\\]+$/.test(s) && s.length < 400 ? s : '';
}

function chaveDoDia() {
  return 'enviadas_' + Utilities.formatDate(new Date(), 'America/Bahia', 'yyyy-MM-dd');
}

function enviadasHoje() {
  var p = PropertiesService.getScriptProperties().getProperty(chaveDoDia());
  return p ? parseInt(p, 10) : 0;
}

function contar() {
  PropertiesService.getScriptProperties().setProperty(chaveDoDia(), String(enviadasHoje() + 1));
}

/* ---------- modelos ---------- */

function moldura(titulo, miolo) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;background:#FAF7F0;padding:24px;">'
    + '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;'
    + 'box-shadow:0 4px 16px rgba(27,42,92,.08);">'
    + '<div style="background:' + AZUL + ';color:#fff;padding:20px 24px;">'
    + '<div style="font-size:18px;font-weight:bold;">' + titulo + '</div>'
    + '<div style="font-size:13px;opacity:.85;margin-top:2px;">' + UNIDADE + '</div></div>'
    + '<div style="padding:24px;color:#1B2A5C;font-size:15px;line-height:1.6;">' + miolo + '</div>'
    + '<div style="padding:16px 24px;background:#F8F9FC;color:#5B6786;font-size:12px;">'
    + 'Mensagem automática do Portal UPED. Não responda este e-mail.</div>'
    + '</div></div>';
}

function botao(link, texto) {
  if (!link) return '';
  return '<p style="margin:22px 0 6px;"><a href="' + link + '" '
    + 'style="background:' + TEAL + ';color:#fff;text-decoration:none;padding:12px 24px;'
    + 'border-radius:10px;font-weight:bold;display:inline-block;">' + texto + '</a></p>';
}

function linha(rotulo, valor) {
  return valor ? '<tr><td style="padding:4px 14px 4px 0;color:#5B6786;">' + rotulo
    + '</td><td style="padding:4px 0;"><b>' + valor + '</b></td></tr>' : '';
}

function corpoInscricao(nome, curso, data, horario, local, link) {
  var tabela = '<table style="margin:14px 0;border-collapse:collapse;font-size:14px;">'
    + linha('Curso', curso) + linha('Data', data) + linha('Horário', horario) + linha('Local', local)
    + '</table>';
  return moldura('Inscrição confirmada',
    '<p>Olá, ' + (nome || 'tudo bem') + '!</p>'
    + '<p>Sua inscrição foi confirmada.</p>' + tabela
    + '<p>No dia do curso, leve o crachá. A equipe confirma sua presença na chegada, '
    + 'e é isso que libera o seu certificado.</p>'
    + botao(link, 'Ver a página do curso'));
}

function corpoCertificado(nome, curso, link) {
  return moldura('Certificado disponível',
    '<p>Olá, ' + (nome || 'tudo bem') + '!</p>'
    + '<p>Seu certificado de participação em <b>' + curso + '</b> já pode ser baixado.</p>'
    + botao(link, 'Baixar meu certificado')
    + '<p style="font-size:13px;color:#5B6786;">Se o botão não abrir, entre no Portal UPED, '
    + 'vá em Educação Permanente e clique em Emitir certificado, informando o seu CPF.</p>');
}
