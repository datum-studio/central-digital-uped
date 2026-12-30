// Barra do topo (menu no celular) e data na abertura da Home.
(function () {
  const botao = document.querySelector('.menu-botao');
  const menu = document.getElementById('menu');
  if (botao && menu) {
    const abrir = sim => { menu.classList.toggle('aberto', sim); botao.setAttribute('aria-expanded', sim); };
    botao.addEventListener('click', () => abrir(!menu.classList.contains('aberto')));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('aberto')) { abrir(false); botao.focus(); }
    });
  }

  const el = document.getElementById('dataHoje');
  if (!el) return;
  function mostrar() {
    const agora = new Date();
    const data = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    el.textContent = `${data[0].toUpperCase() + data.slice(1)}, ${hora}`;
  }
  mostrar();
  setInterval(mostrar, 15000);
})();
