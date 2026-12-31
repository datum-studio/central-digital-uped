// Roda antes de a página aparecer. Decide se ela pode ter movimento (classe "mov" no html).
// Fica sem movimento quando a pessoa pediu isso no aparelho, quando o aparelho é fraco
// ou economiza dados. Para ver a versão simples: abra a página com ?movimento=nao no fim.
(function (h) {
  var n = navigator;
  var calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || n.deviceMemory <= 2 || n.hardwareConcurrency <= 2
    || (n.connection && n.connection.saveData) || /movimento=nao/.test(location.search);
  if (!calmo) h.classList.add('mov');
  // Mudou a opção no aparelho com a página aberta: para na hora.
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', function (e) { if (e.matches) h.classList.remove('mov'); });
  try {
    if (Date.now() - sessionStorage.getItem('cartao') < 5000) h.classList.add('vem-do-cartao');
    sessionStorage.removeItem('cartao');
  } catch (e) {}
})(document.documentElement);
