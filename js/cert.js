// Utilitários de CPF e de código de certificado — usados no painel e nas páginas públicas.
// Não guardamos o CPF em lugar nenhum: ele vira um código (cpfHash) ainda no navegador,
// e é esse código que vai para o banco. Quem não souber o CPF não acha o certificado.

const SAL_UPED = 'central-digital-uped-2026';

function limparCpf(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

function formatarCpf(valor) {
  const d = limparCpf(valor).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

// Confere os dois dígitos verificadores. Evita erro de digitação que depois
// impediria a pessoa de achar o próprio certificado.
function cpfValido(valor) {
  const c = limparCpf(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += parseInt(c[i], 10) * ((t + 1) - i);
    let dig = (soma * 10) % 11;
    if (dig === 10) dig = 0;
    if (dig !== parseInt(c[t], 10)) return false;
  }
  return true;
}

// Hash determinístico de 128 bits (cyrb128). Não usa crypto.subtle de propósito:
// aquela API só funciona em https, e o portal pode rodar em http enquanto
// o certificado do domínio não sai.
function hash128(texto) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  const s = String(texto ?? '');
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0]
    .map(n => n.toString(16).padStart(8, '0')).join('');
}

function cpfHash(valor) {
  return hash128(limparCpf(valor) + '|' + SAL_UPED);
}

// Código impresso no certificado: sorteado. Não pode sair do CPF, porque quem visse
// o certificado conseguiria testar todos os CPFs até achar o da pessoa.
function novoCodigoCertificado() {
  const h = [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return 'UPED-' + h.slice(0, 3) + '-' + h.slice(3, 6) + '-' + h.slice(6, 9);
}

// Código dos certificados emitidos até 31/12/2026, que saía do CPF. Serve só para
// reconhecer os antigos; nunca usar em certificado novo.
function codigoAntigo(cursoId, hashDoCpf) {
  const bruto = hash128(cursoId + '|' + hashDoCpf).slice(0, 9).toUpperCase();
  return 'UPED-' + bruto.slice(0, 3) + '-' + bruto.slice(3, 6) + '-' + bruto.slice(6, 9);
}
