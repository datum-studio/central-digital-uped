// Data na abertura da Home. O menu do topo fica em js/movimento.js.
(function () {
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
