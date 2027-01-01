// Portal instalado como aplicativo. Nome, cor e ícones ficam em app.webmanifest e img/app/.
// De propósito, não há service worker: nada do portal fica guardado no aparelho para uso sem
// internet. Assim ninguém fica preso numa versão antiga, e nada que exige login sobra no celular.
(function () {
  const noApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  if (noApp) {
    // O aplicativo fica dias aberto em segundo plano e não tem botão de atualizar. Quem volta
    // depois de 10 minutos recebe a página de novo, menos se estiver no meio de um texto.
    let saiu = 0, escreveu = false;
    addEventListener('input', e => { if (e.target.type !== 'search') escreveu = true; }, true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { saiu = Date.now(); return; }
      if (saiu && Date.now() - saiu > 10 * 60000 && !escreveu && navigator.onLine && !document.querySelector('dialog[open]')) location.reload();
      saiu = 0;
    });
    return;
  }

  // Daqui para baixo, só o convite para instalar: páginas com menu, no celular.
  const menu = document.getElementById('menu');
  if (!menu || !document.querySelector('link[rel=manifest]') || typeof abrirFolha !== 'function') return;
  if (!matchMedia('(pointer: coarse) and (max-width: 900px)').matches) return;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let pedido = null; // o Android entrega aqui a janela de instalar
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; });

  const item = elem(`<button type="button" class="menu-app">${icone('celular')}Instalar no celular</button>`);
  menu.querySelector('.menu-pe').before(item);
  let faixaApp = null;
  const tirarFaixa = () => { if (faixaApp) faixaApp.remove(); faixaApp = null; guardar('localStorage', 'conviteApp', 'visto'); };
  addEventListener('appinstalled', () => { tirarFaixa(); item.remove(); avisar({ titulo: 'Pronto!', texto: 'Abra pelo ícone no seu celular.' }); });

  async function instalar() {
    if (pedido) { const p = pedido; pedido = null; p.prompt(); return; }
    const passos = iphone
      ? [`Toque em Compartilhar ${icone('compartilharIphone')}<small>Se não aparecer, toque antes nos três pontinhos.</small>`, 'Escolha <b>Adicionar à Tela de Início</b>', 'Toque em <b>Adicionar</b>']
      : ['Toque no menu do navegador, os três pontinhos ou risquinhos', 'Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>', 'Confirme em <b>Instalar</b> ou <b>Adicionar</b>'];
    const c = elem(`<div><ol class="app-passos">${passos.map(p => `<li><span>${p}</span></li>`).join('')}</ol>${iphone ? '<p>Na primeira vez, o app pede seu e-mail e senha.</p>' : ''}<div class="folha-botoes uma"><button class="btn-reto" data-ok>Entendi</button></div></div>`);
    const d = abrirFolha('Instalar no celular', c);
    c.querySelector('[data-ok]').onclick = () => d.fechar();
  }
  item.addEventListener('click', () => { menu.querySelector('.mv-fechar').click(); instalar(); });

  // Na Home, um convite que some quando a pessoa fecha.
  const abertura = document.querySelector('.abertura-home');
  if (!abertura || guardar('localStorage', 'conviteApp')) return;
  faixaApp = elem(`<section class="app-convite" aria-label="Instalar no celular"><img src="img/app/app-192.png" alt="" width="48" height="48"><p>Tenha o Portal UPED no seu celular</p><button type="button" class="btn-reto">Instalar</button><button type="button" class="mv-fechar" aria-label="Fechar">${icone('fechar')}</button></section>`);
  document.querySelector('main').prepend(faixaApp);
  faixaApp.querySelector('.btn-reto').addEventListener('click', instalar);
  faixaApp.querySelector('.mv-fechar').addEventListener('click', tirarFaixa);
})();
