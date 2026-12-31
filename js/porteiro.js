/*
  Portaria do portal. Roda no <head>, antes de a página aparecer.
    <script src="js/porteiro.js"></script>                        página só da equipe
    <script src="js/porteiro.js" data-aberta></script>            página aberta (certificados)
  A marca "equipe" só diz que este aparelho já entrou, para a página não piscar. Quem confere
  o login de verdade é js/auth.js, e quem protege os dados é o firestore.rules.
*/
(function (h, aberta) {
  const entrou = () => { try { return localStorage.getItem('equipe') === '1'; } catch (e) { return false; } };
  if (aberta) { if (!entrou()) h.classList.add('visitante'); return; }
  window.PAGINA_DA_EQUIPE = true;
  if (!entrou()) h.style.visibility = 'hidden'; // até js/auth.js conferir
  const fechar = () => { h.style.visibility = 'hidden'; location.replace('login.html'); };
  // Saiu em outra aba, ou apertou Voltar depois de sair: a página não pode continuar à mostra.
  addEventListener('storage', e => { if (e.key === 'equipe' && e.newValue !== '1') fechar(); });
  addEventListener('pageshow', e => { if (e.persisted && !entrou()) fechar(); });
})(document.documentElement, document.currentScript.hasAttribute('data-aberta'));
