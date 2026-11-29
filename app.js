// ============================================================
//  Interfaz de la app de repaso B1
// ============================================================
(function () {
  'use strict';
  const E = B1.createEngine(window.VOCAB);
  const V = E.V;
  const KEY = 'repasoB1.state';
  const app = document.getElementById('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const gname = (gi) => (gi === 'repaso' ? 'Repaso' : gi === null ? 'Todas las palabras' : V.groups[gi].eu);
  const gsub = (gi) => (gi === 'repaso' || gi === null ? '' : V.groups[gi].es);

  // ---------- Guardado ----------
  function loadLocal() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(E.state)); } catch (e) {}
    if (window.Sync) Sync.save(E.state);
  }
  E.load(loadLocal());

  // ---------- Navegación ----------
  let view = { name: 'home' }, session = null;
  const stack = [];
  function go(name, data, push = true) { if (push) stack.push(view); view = Object.assign({ name }, data || {}); render(); window.scrollTo(0, 0); }
  function back() { view = stack.pop() || { name: 'home' }; render(); }
  function home() { stack.length = 0; view = { name: 'home' }; render(); }
  const header = (title, sub) => `<div class="top"><button class="back" data-a="back" aria-label="Volver">‹</button><h1>${esc(title)}${sub ? `<div class="mut small" style="font-weight:400">${esc(sub)}</div>` : ''}</h1></div>`;

  // ---------- Pantallas ----------
  const screens = {
    home() {
      const sk = E.currentStreak();
      const info = E.nextLessonInfo();
      return `
        <h1>Repaso B1</h1>
        <div class="panel streak"><b>${sk}</b><div><div style="font-weight:700">${sk === 1 ? 'día' : 'días'} de racha</div><div class="mut small">Mejor racha: ${E.state.streak.best}</div></div></div>
        <button class="btn primary" data-a="go" data-v="curso">Curso<small>${info.type === 'review' ? 'Hoy toca lección de repaso' : info.type === 'group' ? 'Lección ' + info.number + ' · ' + esc(gname(info.gi)) : 'Lecciones y grupos'}</small></button>
        <button class="btn" data-a="go" data-v="tops">Tops<small>${E.tops().length} palabras dominadas</small></button>
        <button class="btn" data-a="go" data-v="logros">Logros<small>${Object.keys(E.state.ach).length} conseguidos</small></button>
        <div class="foot sync" id="sync">${syncText()}</div>`;
    },

    curso() {
      const info = E.nextLessonInfo();
      const sub = info.type === 'review' ? 'Repaso de Tops (cada 14 lecciones)' : info.type === 'group' ? `Lección ${info.number} · ${gname(info.gi)}` : '¡Todos los grupos terminados!';
      return `${header('Curso')}
        <button class="btn primary" data-a="lesson" ${info.type === 'done' ? 'disabled' : ''}>Lecciones<small>${esc(sub)}</small></button>
        <button class="btn" data-a="go" data-v="grupos">Grupos<small>Repaso libre por grupo (puntúa)</small></button>
        ${info.type === 'group' ? `<div class="panel small mut">Semana ${info.week}, lección ${info.dayOfWeek} de 7. Grupos de esta semana: ${E.state.trio.map((g, i) => esc(gname(g)) + ' (' + (i === 0 ? 3 : 2) + ')').join(' · ')}</div>` : ''}`;
    },

    grupos() {
      const rows = V.groups.map((g) => {
        const p = E.groupProgress(g.i);
        const pct = Math.round((p.top / p.total) * 100);
        return `<button class="item" data-a="group" data-v="${g.i}"><div class="grow"><div class="t">${esc(g.eu)} ${p.inTrio ? '<span class="chip">esta semana</span>' : ''}${p.complete ? '<span class="chip or">completo</span>' : ''}</div><div class="mut small">${esc(g.es)} · ${p.top}/${p.total} en Top</div><div class="bar" style="margin-top:6px"><i class="or" style="width:${pct}%"></i></div></div></button>`;
      }).join('');
      const rep = E.state.repaso.length;
      return `${header('Grupos')}
        <button class="btn" data-a="free" data-v="all">Repasar todas las palabras<small>${V.ids.length} palabras</small></button>
        ${rep ? `<button class="item" data-a="free" data-v="repaso"><div class="grow"><div class="t">Repaso <span class="chip or">especial</span></div><div class="mut small">${rep} palabras que salieron de Top</div></div></button>` : ''}
        <div class="list">${rows}</div>`;
    },

    group() {
      const gi = view.gi, g = V.groups[gi], p = E.groupProgress(gi);
      const list = g.words.map((id) => {
        const s = E.status(id);
        return `<div class="item"><div class="grow"><div class="t">${esc(V.words[id].eu)}</div><div class="mut small">${esc(V.words[id].es)}</div></div>${s === 'top' ? '<span class="chip or">Top</span>' : s === 'repaso' ? '<span class="chip gr">Repaso</span>' : ''}<span class="score">${E.score(id)}</span></div>`;
      }).join('');
      return `${header(g.eu, g.es)}
        <div class="panel small">${p.top} en Top · ${p.active} en repaso · ${p.pending} pendientes</div>
        <button class="btn primary center" data-a="free" data-v="${gi}">Repasar este grupo</button>
        <div class="list">${list}</div>`;
    },

    cards() {
      const L = session, i = session.ci, id = L.cards[i], w = V.words[id];
      const last = i === L.cards.length - 1;
      const title = L.type === 'review' ? 'Lección de repaso' : L.type === 'free' ? 'Repaso · ' + gname(L.gi) : 'Lección ' + L.number;
      return `${header(title, L.type === 'group' ? gname(L.gi) : '')}
        <div class="wordcard"><div class="count">${i + 1} / ${L.cards.length}</div><div class="a">${esc(w.eu)}</div>
        ${session.hide && !session.shown ? `<button class="reveal" data-a="reveal">Toca para ver la traducción</button>` : `<div class="b">${esc(w.es)}</div>`}</div>
        <div class="row"><button class="btn center" data-a="prev" ${i === 0 ? 'disabled' : ''}>Anterior</button><button class="btn primary center" data-a="${last ? 'exam' : 'next'}">${last ? 'Empezar examen' : 'Siguiente'}</button></div>
        <label class="small mut" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-a="hide" ${session.hide ? 'checked' : ''}> Ocultar la traducción hasta tocar</label>
        ${!last ? `<button class="btn center" data-a="exam" style="font-size:15px;min-height:48px">Ir al examen</button>` : ''}`;
    },

    exam() {
      const L = session, q = L.questions[L.qi], picked = L.picked;
      const opts = q.options.map((o, k) => {
        let cls = '';
        if (picked !== null) { if (o === q.answer) cls = 'ok'; else if (k === picked) cls = 'ko'; }
        return `<button class="opt ${cls}" data-a="pick" data-v="${k}" ${picked !== null ? 'disabled' : ''}>${esc(o)}</button>`;
      }).join('');
      return `${header('Examen', `Pregunta ${L.qi + 1} de ${L.questions.length}`)}
        <div class="bar"><i style="width:${(L.qi / L.questions.length) * 100}%"></i></div>
        <div class="wordcard" style="min-height:180px"><div class="a">${esc(q.prompt)}</div></div>
        <div class="opts">${opts}</div>
        ${picked !== null ? `<button class="btn primary center" data-a="nextq">${L.qi === L.questions.length - 1 ? 'Ver resultado' : 'Siguiente'}</button>` : ''}`;
    },

    result() {
      const R = session.result;
      const rows = session.answers.map((a) => {
        const s = E.status(a.id);
        return `<div class="item"><div class="grow"><div class="t">${esc(V.words[a.id].eu)}</div><div class="mut small">${esc(V.words[a.id].es)}</div></div>${s === 'top' ? '<span class="chip or">Top</span>' : ''}<span class="score" style="color:${a.correct ? 'var(--ok)' : 'var(--ko)'}">${a.correct ? '+1' : '−1'}</span><span class="score mut">${E.score(a.id)}</span></div>`;
      }).join('');
      return `<h1>Resultado</h1>
        <div class="big">${R.ok} / ${R.total}</div>
        ${R.ok === R.total ? '<div class="panel" style="text-align:center;font-weight:700">¡Examen sin fallos!</div>' : ''}
        <div class="list">${rows}</div>
        <button class="btn primary center" data-a="afterResult">Continuar</button>`;
    },

    celebrate() {
      const c = session.celebs[0];
      return `<div style="height:20px"></div>
        <div class="celebrate">${c.kind === 'top'
          ? `<div class="k">NUEVO TOP</div><div class="w">${esc(V.words[c.id].eu)}</div><div style="font-size:20px;color:var(--orange)">${esc(V.words[c.id].es)}</div><div>¡Felicidades! Has conseguido un Top.</div>`
          : `<div class="k">NUEVO LOGRO</div><div class="w">${c.n}</div><div style="font-size:20px">${esc(c.label)}</div>`}</div>
        <button class="btn primary center" data-a="nextCeleb">Seguir</button>`;
    },

    tops() {
      const ids = E.tops();
      const byG = {};
      ids.forEach((id) => (byG[V.words[id].gi] = byG[V.words[id].gi] || []).push(id));
      const html = Object.keys(byG).map((gi) => `<h2>${esc(gname(+gi))}</h2><div class="list">${byG[gi].map((id) => `<div class="item"><div class="grow"><div class="t">${esc(V.words[id].eu)}</div><div class="mut small">${esc(V.words[id].es)}</div></div><span class="score">${E.score(id)}</span></div>`).join('')}</div>`).join('');
      return `${header('Tops', ids.length + ' palabras dominadas')}${html || '<div class="panel mut">Todavía no hay palabras en Top. ¡Llega a +3 en una palabra para conseguir la primera!</div>'}`;
    },

    logros() {
      const S = E.state, val = { streak: S.streak.best, tops: S.everTop, perfect: S.perfect };
      const blocks = E.ACHIEVEMENTS.map((a) => `<h2>${esc(a.label[0].toUpperCase() + a.label.slice(1))}</h2><div class="mut small">Ahora: ${val[a.kind]}</div><div class="ach">${a.steps.map((n) => `<div class="badge ${S.ach[a.kind + ':' + n] ? 'on' : ''}"><b>${n}</b>${S.ach[a.kind + ':' + n] ? 'conseguido' : 'pendiente'}</div>`).join('')}</div>`).join('');
      return `${header('Logros')}${blocks}<div style="height:8px"></div><button class="btn" data-a="go" data-v="stats">Estadísticas<small>Para el padre: días, aciertos y fallos</small></button>`;
    },

    stats() {
      const S = E.state;
      const days = Object.keys(S.log).sort().reverse();
      const tot = days.reduce((t, d) => ({ ok: t.ok + S.log[d].ok, ko: t.ko + S.log[d].ko, l: t.l + S.log[d].l, f: t.f + S.log[d].f }), { ok: 0, ko: 0, l: 0, f: 0 });
      const pct = tot.ok + tot.ko ? Math.round((tot.ok / (tot.ok + tot.ko)) * 100) : 0;
      const worst = Object.keys(S.words).filter((id) => V.words[id] && S.words[id].ko).sort((a, b) => S.words[b].ko - S.words[a].ko).slice(0, 15);
      return `${header('Estadísticas')}
        <div class="row"><div class="panel"><div class="mut small">Días estudiados</div><b style="font-size:26px">${days.length}</b></div><div class="panel"><div class="mut small">Lecciones</div><b style="font-size:26px">${S.lessons}</b></div><div class="panel"><div class="mut small">Aciertos</div><b style="font-size:26px">${pct}%</b></div></div>
        <h2>Registro de días</h2>
        <div class="panel" style="overflow-x:auto"><table><tr><th>Día</th><th class="n">Lecciones</th><th class="n">Libres</th><th class="n">Aciertos</th><th class="n">Fallos</th></tr>
        ${days.slice(0, 60).map((d) => `<tr><td>${d}</td><td class="n">${S.log[d].l}</td><td class="n">${S.log[d].f}</td><td class="n">${S.log[d].ok}</td><td class="n">${S.log[d].ko}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Sin datos todavía</td></tr>'}</table></div>
        <h2>Palabras más falladas</h2>
        <div class="list">${worst.map((id) => `<div class="item"><div class="grow"><div class="t">${esc(V.words[id].eu)}</div><div class="mut small">${esc(V.words[id].es)} · ${esc(gname(V.words[id].gi))}</div></div><span class="score" style="color:var(--ko)">${S.words[id].ko}✗</span><span class="score" style="color:var(--ok)">${S.words[id].ok}✓</span></div>`).join('') || '<div class="panel mut">Sin fallos todavía</div>'}</div>
        <h2>Progreso por grupo</h2>
        <div class="panel" style="overflow-x:auto"><table><tr><th>Grupo</th><th class="n">Top</th><th class="n">Repaso</th><th class="n">Pend.</th></tr>
        ${V.groups.map((g) => { const p = E.groupProgress(g.i); return `<tr><td>${esc(g.eu)}</td><td class="n">${p.top}/${p.total}</td><td class="n">${p.active}</td><td class="n">${p.pending}</td></tr>`; }).join('')}</table></div>
        <h2>Datos</h2>
        <div class="panel small mut">${syncText()}</div>
        ${window.Sync && Sync.enabled ? (Sync.user ? `<button class="btn" data-a="signout">Cerrar sesión<small>${esc(Sync.user.email || '')}</small></button>` : `<button class="btn primary" data-a="signin">Entrar con Google<small>Para compartir el progreso entre móvil y tablet</small></button>`) : ''}
        <div class="row"><button class="btn center" data-a="export">Exportar copia</button><button class="btn center" data-a="import">Importar copia</button></div>
        <button class="btn center" data-a="reset" style="color:var(--ko)">Borrar todo el progreso</button>`;
    },
  };

  function syncText() {
    if (!window.Sync || !Sync.enabled) return 'Progreso guardado en este dispositivo.';
    if (!Sync.user) return 'Sin sesión: el progreso solo está en este dispositivo.';
    return 'Sincronizado con la cuenta ' + esc(Sync.user.email || '') + (Sync.pending ? ' · guardando…' : '');
  }

  function render() { app.innerHTML = screens[view.name](); }

  // ---------- Sesiones de estudio ----------
  function begin(L) {
    session = Object.assign(L, { ci: 0, qi: 0, picked: null, answers: [], hide: localStorage.getItem('repasoB1.hide') === '1', shown: false });
    if (!L.cards.length) { alert('No hay palabras para repasar aquí.'); return; }
    go('cards');
  }
  function startExam() {
    if (!session.questions.length) { home(); return; }
    session.qi = 0; session.picked = null; go('exam', null, false);
  }
  function endExam() {
    session.result = E.finish(session, session.answers);
    session.celebs = session.result.newTops.map((id) => ({ kind: 'top', id })).concat(session.result.newAch.map((a) => Object.assign({ kind: 'ach' }, a)));
    save();
    go('result', null, false);
  }

  // ---------- Eventos ----------
  app.addEventListener('click', (e) => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const a = t.dataset.a, v = t.dataset.v;
    switch (a) {
      case 'back': if (view.name === 'cards' || view.name === 'exam') { if (!confirm('¿Salir? Se perderá esta lección.')) return; session = null; } back(); break;
      case 'go': go(v); break;
      case 'group': go('group', { gi: +v }); break;
      case 'lesson': begin(E.startLesson()); break;
      case 'free': begin(E.startFree(v === 'all' ? null : v === 'repaso' ? 'repaso' : +v)); break;
      case 'prev': session.ci--; session.shown = false; render(); break;
      case 'next': session.ci++; session.shown = false; render(); break;
      case 'reveal': session.shown = true; render(); break;
      case 'hide': session.hide = t.checked; localStorage.setItem('repasoB1.hide', t.checked ? '1' : '0'); render(); break;
      case 'exam': startExam(); break;
      case 'pick': {
        if (session.picked !== null) return;
        const q = session.questions[session.qi];
        session.picked = +v;
        session.answers.push({ id: q.id, correct: q.options[+v] === q.answer });
        render(); break;
      }
      case 'nextq': if (session.qi === session.questions.length - 1) endExam(); else { session.qi++; session.picked = null; render(); } break;
      case 'afterResult': if (session.celebs.length) go('celebrate', null, false); else { session = null; home(); } break;
      case 'nextCeleb': session.celebs.shift(); if (session.celebs.length) render(); else { session = null; home(); } break;
      case 'signin': Sync.signIn(); break;
      case 'signout': Sync.signOut(); break;
      case 'export': exportData(); break;
      case 'import': importData(); break;
      case 'reset':
        if (confirm('¿Seguro? Se borrará TODO el progreso (Tops, logros y estadísticas).') && confirm('Esta acción no se puede deshacer. ¿Borrar?')) { E.reset(); E.state.updatedAt = Date.now(); save(); home(); }
        break;
    }
  });

  function exportData() {
    const blob = new Blob([JSON.stringify(E.state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'repaso-b1-' + E.dayKey() + '.json'; a.click();
  }
  function importData() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; f.text().then((txt) => { try { const s = JSON.parse(txt); if (!s.words) throw 0; if (confirm('¿Sustituir el progreso actual por esta copia?')) { E.load(s); E.state.updatedAt = Date.now(); save(); home(); } } catch (e) { alert('El archivo no es una copia válida.'); } }); };
    inp.click();
  }

  // ---------- Sincronización (si está configurada) ----------
  window.addEventListener('b1-sync', (e) => {
    const remote = e.detail;
    if (remote && (remote.updatedAt || 0) > (E.state.updatedAt || 0) && !session) {
      E.load(remote); try { localStorage.setItem(KEY, JSON.stringify(E.state)); } catch (er) {}
    } else if ((E.state.updatedAt || 0) > ((remote && remote.updatedAt) || 0)) {
      Sync.save(E.state);
    }
    if (!session) render();
  });
  window.addEventListener('b1-sync-status', () => { if (!session && (view.name === 'home' || view.name === 'stats')) render(); });
  if (window.Sync) Sync.init();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
