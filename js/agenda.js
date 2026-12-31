/*
  Agenda da UPED: reuniões, eventos, campanhas, cursos e treinamentos num calendário só.
  Usada em educacao.html e comunica.html, e na Home só com os próximos. Cada página chama:
    Agenda.montar({ calendario, filtros, lista })   ou   Agenda.montar({ lista, proximos: 4 })
    Agenda.por('cursos' | 'educacao' | 'comunicados', documentos)
  Comunicado só entra com a data preenchida (dataEvento). O texto antigo de "quando" não vira data.
*/
const Agenda = (function () {
  const TIPOS = {
    reuniao: ['Reunião', 'Reuniões', 'ciano', 'equipe'], evento: ['Evento', 'Eventos', 'roxo', 'calendario'],
    campanha: ['Campanha', 'Campanhas', 'verde', 'coracao'],
    curso: ['Curso', 'Cursos', 'magenta', 'curso'], treinamento: ['Treinamento', 'Treinamentos', 'azul', 'treino'],
    outro: ['Comunicado', 'Comunicados', 'laranja', 'megafone'],
  };
  const MES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const fontes = {};
  let el = null, mes = null, dia = null, tipo = '', eventos = [];

  const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const http = u => /^https?:\/\//i.test(u || '') ? u : '';
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const data = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const diaMes = s => s.slice(8) + '/' + s.slice(5, 7);
  const ate = e => e.fim || e.data;
  // '8h às 12h' e '14:30' viram '08' e '14:30' para ordenar dentro do dia
  const inicioDe = e => { const h = /(\d{1,2})(?:[:h](\d{2}))?/.exec(e.ordem || e.hora || ''); return h ? h[1].padStart(2, '0') + (h[2] || '00') : ''; };
  const noDia = (e, d) => e.data <= d && ate(e) >= d;

  function juntar() {
    const cursos = (fontes.cursos || []).map(c => ({
      tipo: 'curso', data: c.dataInicio, fim: c.dataFim, titulo: c.titulo, hora: c.horario, local: c.local, texto: c.descricao,
      extra: [c.cargaHoraria && 'Carga horária: ' + c.cargaHoraria, c.instrutor && 'Facilitador: ' + c.instrutor],
      url: 'curso.html?id=' + encodeURIComponent(c.id), botao: c.inscricoesAbertas ? 'Ver e inscrever-se' : 'Ver curso',
    }));
    const treinos = (fontes.educacao || []).filter(i => i.tipo === 'treinamento').map(i => ({
      tipo: 'treinamento', data: i.data, titulo: i.titulo, hora: i.horario, local: i.local, texto: i.descricao,
      extra: [i.publico && 'Público: ' + i.publico, i.responsavel && 'Responsável: ' + i.responsavel],
      url: http(i.arquivoUrl), fora: true, botao: 'Mais informações',
    }));
    // O aviso automático de curso novo fica de fora: o próprio curso já está na agenda.
    const avisos = (fontes.comunicados || []).filter(c => c.dataEvento && c.tipo !== 'curso').map(c => ({
      tipo: TIPOS[c.tipo] ? c.tipo : 'outro', data: c.dataEvento, fim: c.dataFim, titulo: c.titulo, hora: horarioComunicado(c), ordem: c.horaInicio, local: c.local,
      texto: c.corpo, extra: [], url: http(c.link), fora: true, botao: 'Saiba mais',
    }));
    eventos = [...cursos, ...treinos, ...avisos].filter(e => data(e.data))
      .sort((a, b) => (a.data + inicioDe(a)).localeCompare(b.data + inicioDe(b)));
  }

  function linha(e, hoje) {
    const d = data(e.data), [nome, , cor] = TIPOS[e.tipo];
    return `<button type="button" class="agenda-linha c-${cor}${ate(e) < hoje ? ' passou' : ''}" data-evento="${eventos.indexOf(e)}">
      <span class="mini-dia"><strong>${String(d.getDate()).padStart(2, '0')}</strong>${MES[d.getMonth()]}</span>
      <span><b>${x(e.titulo)}</b>${x([e.fim > e.data && (e.data <= hoje && e.fim >= hoje ? 'Até ' : 'De ' + diaMes(e.data) + ' a ') + diaMes(e.fim), e.hora, e.local].filter(Boolean).join(' · '))}</span>
      <span class="etiqueta">${nome}</span></button>`;
  }

  function desenhar() {
    if (!el) return;
    const hoje = iso(new Date());
    if (el.proximos) {
      const lista = eventos.filter(e => ate(e) >= hoje).slice(0, el.proximos);
      el.lista.innerHTML = lista.length ? lista.map(e => linha(e, hoje)).join('') : '<p class="agenda-vazia">Nada marcado por enquanto.</p>';
      return;
    }
    const tipos = Object.keys(TIPOS).filter(t => eventos.some(e => e.tipo === t));
    if (!tipos.includes(tipo)) tipo = '';
    const vistos = eventos.filter(e => !tipo || e.tipo === tipo);
    const mesDeHoje = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    if (!mes) mes = mesDeHoje;
    const ano = mes.getFullYear(), m = mes.getMonth(), nomeMes = mes.toLocaleDateString('pt-BR', { month: 'long' });
    const inicio = iso(mes), fim = iso(new Date(ano, m + 1, 0));
    const doMes = vistos.filter(e => e.data <= fim && ate(e) >= inicio);

    el.filtros.innerHTML = tipos.length < 2 ? '' : [['', 'Tudo'], ...tipos.map(t => [t, TIPOS[t][1]])].map(([t, nome]) =>
      `<button type="button" class="agenda-filtro${t ? ' c-' + TIPOS[t][2] : ''}" data-tipo="${t}" aria-pressed="${t === tipo}">${t ? '<i></i>' : ''}${nome}</button>`).join('');

    const dias = Array.from({ length: new Date(ano, m + 1, 0).getDate() }, (_, n) => {
      const d = iso(new Date(ano, m, n + 1)), tem = doMes.filter(e => noDia(e, d));
      const classe = (tem.length ? 'tem' : '') + (d === hoje ? ' hoje-dia' : '');
      if (!tem.length) return `<span class="${classe}">${n + 1}</span>`;
      const cores = [...new Set(tem.map(e => TIPOS[e.tipo][2]))].slice(0, 3);
      return `<button type="button" class="${classe}" data-dia="${d}" aria-pressed="${d === dia}" aria-label="Dia ${n + 1}: ${x(tem.map(e => e.titulo).join(', '))}">${n + 1}<em>${cores.map(c => `<i class="c-${c}"></i>`).join('')}</em></button>`;
    }).join('');
    el.calendario.innerHTML = `
      <div class="cal-topo">
        <button type="button" data-mes="-1" aria-label="Mês anterior">${icone('voltar')}</button>
        <b>${nomeMes[0].toUpperCase() + nomeMes.slice(1)} de ${ano}${+mes === +mesDeHoje ? '' : '<button type="button" class="cal-hoje" data-mes="hoje">Voltar para hoje</button>'}</b>
        <button type="button" data-mes="1" aria-label="Próximo mês">${icone('ir')}</button>
      </div>
      <div class="cal-dias"><i>D</i><i>S</i><i>T</i><i>Q</i><i>Q</i><i>S</i><i>S</i>${'<span></span>'.repeat(mes.getDay())}${dias}</div>`;

    if (dia) {
      const d = data(dia);
      el.lista.innerHTML = `<p class="agenda-depois agenda-do-dia"><span>${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${dia < hoje ? ' (já passou)' : ''}</span><button type="button" data-todos>Ver o mês</button></p>`
        + vistos.filter(e => noDia(e, dia)).map(e => linha(e, hoje)).join('');
      return;
    }
    // Primeiro o que vem pela frente (com pouca coisa no mês, entram os próximos meses); depois o que já passou no mês.
    const vem = doMes.filter(e => ate(e) >= hoje), foi = doMes.filter(e => ate(e) < hoje).reverse();
    const depois = fim >= hoje && vem.length < 3 ? vistos.filter(e => e.data > fim).slice(0, 3 - vem.length) : [];
    const grupo = (titulo, itens) => itens.length ? (titulo ? `<p class="agenda-depois">${titulo}</p>` : '') + itens.map(e => linha(e, hoje)).join('') : '';
    el.lista.innerHTML = (doMes.length ? '' : `<p class="agenda-vazia">Nada marcado em ${nomeMes}.</p>`)
      + grupo('', vem) + grupo('Em seguida', depois) + grupo(`Já passou em ${nomeMes}`, foi);
  }

  function detalhes(e) {
    const de = s => data(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    const item = (ic, t) => t ? `<li>${icone(ic)}<span>${x(t)}</span></li>` : '';
    const quando = de(e.data) + (e.fim && e.fim !== e.data ? ' até ' + de(e.fim) : '');
    abrirFolha(e.titulo, elem(`<div class="agenda-detalhe c-${TIPOS[e.tipo][2]}"><span class="etiqueta">${TIPOS[e.tipo][0]}</span>
      <ul>${item('calendario', quando[0].toUpperCase() + quando.slice(1))}${item('relogio', e.hora)}${item('local', e.local)}${e.extra.filter(Boolean).map(t => item('equipe', t)).join('')}</ul>
      ${e.texto ? `<p>${x(e.texto)}</p>` : ''}
      ${e.url ? `<div class="folha-botoes"><a class="btn-reto" href="${x(e.url)}"${e.fora ? ' target="_blank" rel="noopener"' : ''}>${e.botao}</a></div>` : ''}</div>`));
  }

  function ligarCalendario() {
    el.calendario.addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      let volta;
      if (b.dataset.mes) {
        dia = null;
        mes = b.dataset.mes === 'hoje' ? null : new Date(mes.getFullYear(), mes.getMonth() + Number(b.dataset.mes), 1);
        volta = `[data-mes="${b.dataset.mes === 'hoje' ? 1 : b.dataset.mes}"]`;
      } else {
        dia = dia === b.dataset.dia ? null : b.dataset.dia;
        volta = `[data-dia="${b.dataset.dia}"]`;
      }
      desenhar();
      el.calendario.querySelector(volta)?.focus({ preventScroll: true });
    });
    el.filtros.addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      tipo = b.dataset.tipo; dia = null;
      desenhar();
      el.filtros.querySelector(`[data-tipo="${tipo}"]`)?.focus({ preventScroll: true });
    });
  }

  function montar(partes) {
    el = partes;
    if (el.calendario) ligarCalendario();
    el.lista.addEventListener('click', ev => {
      if (ev.target.closest('[data-todos]')) { dia = null; desenhar(); return; }
      const b = ev.target.closest('[data-evento]');
      if (b) detalhes(eventos[b.dataset.evento]);
    });
    desenhar();
  }

  function por(origem, docs) { fontes[origem] = docs.filter(d => d.ativo !== false); juntar(); desenhar(); }

  // Para o que a página ainda não carrega. Se falhar, a agenda mostra o resto.
  function carregar(...origens) {
    origens.forEach(o => db.collection(o).get()
      .then(s => por(o, s.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(e => console.error('Agenda,', o, e)));
  }
  return { montar, por, carregar };
})();
