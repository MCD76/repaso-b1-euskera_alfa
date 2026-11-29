// ============================================================
//  Motor de la app de repaso B1 — reglas de la especificación v4
//  (sin interfaz: se puede probar con Node)
// ============================================================
(function (root) {
  'use strict';

  const ACTIVE_SIZE = 20;      // palabras fijas del repaso de una lección
  const EXAM_SIZE = 10;        // preguntas por examen
  const TOP_SCORE = 3;         // puntuación para pasar a Top
  const WEEK = [0, 1, 2, 0, 1, 2, 0]; // reparto 3-2-2 (posición en el trío)
  const REVIEW_EVERY = 14;     // lección de repaso cada 14 lecciones de grupo

  const ACHIEVEMENTS = [
    { kind: 'streak', label: 'días seguidos', steps: [1, 5, 10, 20, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000] },
    { kind: 'tops', label: 'palabras en Top', steps: [10, 25, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000] },
    { kind: 'perfect', label: 'exámenes sin fallos', steps: [1, 5, 10, 20, 30, 50, 75, 100, 150, 200] },
  ];

  // ---------- Vocabulario ----------
  function buildVocab(rows) {
    const groups = [], gidx = {}, words = {};
    rows.forEach((r) => {
      if (!(r.g in gidx)) {
        gidx[r.g] = groups.length;
        const m = r.g.match(/^(.*?)\s*\((.*)\)\s*$/);
        groups.push({ i: groups.length, name: r.g, eu: m ? m[1] : r.g, es: m ? m[2] : '', words: [] });
      }
      const gi = gidx[r.g];
      const id = gi + '|' + r.eu;
      words[id] = { id, gi, eu: r.eu, es: r.es };
      groups[gi].words.push(id);
    });
    return { groups, words, ids: Object.keys(words) };
  }

  // ---------- Utilidades ----------
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function sample(a, n, rnd) { return shuffle(a, rnd).slice(0, n); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function prevDay(key) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); }

  function newState() {
    return {
      v: 1, updatedAt: 0,
      words: {},          // id -> {s: puntuación, st: 'top'|'repaso'|undefined, ok, ko, ever}
      active: {},         // gi -> [ids] (las 20 fijas de cada grupo)
      trio: [],           // grupos activos esta semana [3 lecciones, 2, 2]
      nextG: 0,           // siguiente grupo a introducir (orden del Excel, cíclico)
      weekLesson: 0,      // 0..6 dentro de la semana
      groupLessons: 0,    // lecciones de grupo completadas
      reviewDue: false,   // toca lección de repaso
      lessons: 0,         // total de lecciones (grupo + repaso)
      streak: { cur: 0, best: 0, last: null },
      perfect: 0, everTop: 0,
      ach: {},            // 'streak:5' -> fecha
      repaso: [],         // grupo especial Repaso
      log: {},            // fecha -> {l: lecciones, f: repasos libres, ok, ko}
    };
  }

  function createEngine(rows, opts) {
    opts = opts || {};
    const V = buildVocab(rows);
    const rnd = opts.random || Math.random;
    const now = opts.now || (() => new Date());
    let S = newState();

    const W = (id) => (S.words[id] || (S.words[id] = { s: 0, ok: 0, ko: 0 }));
    const st = (id) => (S.words[id] ? S.words[id].st : undefined);
    const score = (id) => (S.words[id] ? S.words[id].s : 0);

    // ---------- Grupos y rotación ----------
    function groupComplete(gi) { return V.groups[gi].words.every((id) => st(id) === 'top' || st(id) === 'repaso'); }
    function pending(gi) { return V.groups[gi].words.filter((id) => !st(id)); }

    function fillActive(gi) {
      const list = (S.active[gi] || []).filter((id) => !st(id));
      for (const id of V.groups[gi].words) {
        if (list.length >= ACTIVE_SIZE) break;
        if (!st(id) && !list.includes(id)) list.push(id);
      }
      S.active[gi] = list;
      return list;
    }

    function nextGroup() {
      const n = V.groups.length;
      for (let k = 0; k < n; k++) {
        const gi = (S.nextG + k) % n;
        if (!groupComplete(gi) && !S.trio.includes(gi)) { S.nextG = (gi + 1) % n; return gi; }
      }
      return null;
    }

    function ensureTrio() {
      S.trio = S.trio.filter((gi) => !groupComplete(gi));
      while (S.trio.length < 3) { const g = nextGroup(); if (g === null) break; S.trio.push(g); fillActive(g); }
    }

    function reviewPool() {
      return V.ids.filter((id) => st(id) === 'top' || st(id) === 'repaso');
    }

    // ---------- Puntuación ----------
    function becomeTop(id, ev) {
      const w = W(id);
      if (w.st === 'repaso') S.repaso = S.repaso.filter((x) => x !== id);
      w.st = 'top';
      if (!w.ever) { w.ever = true; S.everTop++; }
      const gi = V.words[id].gi;
      if (S.active[gi]) { S.active[gi] = S.active[gi].filter((x) => x !== id); fillActive(gi); }
      ev.newTops.push(id);
    }

    function fallFromTop(id, ev) {
      const w = W(id), gi = V.words[id].gi;
      const completeBefore = groupComplete(gi);
      if (completeBefore) {            // su grupo ya terminó → grupo Repaso
        w.st = 'repaso';
        if (!S.repaso.includes(id)) S.repaso.push(id);
        ev.toRepaso.push(id);
      } else {                         // vuelve a las 20 de su grupo
        delete w.st;
        let list = (S.active[gi] || []).filter((x) => x !== id);
        if (list.length >= ACTIVE_SIZE) {
          let hi = 0; list.forEach((x, i) => { if (score(x) > score(list[hi])) hi = i; });
          list.splice(hi, 1);          // la de mayor puntuación vuelve a pendientes
        }
        list.push(id);
        S.active[gi] = list;
        ev.backToGroup.push(id);
      }
    }

    function applyAnswer(id, correct, ev) {
      const w = W(id);
      if (correct) { w.s++; w.ok++; } else { w.s = Math.max(0, w.s - 1); w.ko++; }
      w.last = dayKey(now());
      if (correct && w.s >= TOP_SCORE && w.st !== 'top') becomeTop(id, ev);
      else if (!correct && w.st === 'top' && w.s < TOP_SCORE) fallFromTop(id, ev);
    }

    // ---------- Preguntas (4 opciones, ambos sentidos) ----------
    function makeQuestion(id) {
      const w = V.words[id];
      const dir = rnd() < 0.5 ? 'eu' : 'es';           // idioma de la pregunta
      const ansKey = dir === 'eu' ? 'es' : 'eu';
      const answer = w[ansKey];
      const used = new Set([answer.toLowerCase(), w[dir].toLowerCase()]);
      const opts = [answer];
      const pools = [shuffle(V.groups[w.gi].words, rnd), shuffle(V.ids, rnd)];
      for (const pool of pools) {
        for (const oid of pool) {
          if (opts.length >= 4) break;
          const t = V.words[oid][ansKey];
          if (!used.has(t.toLowerCase())) { used.add(t.toLowerCase()); opts.push(t); }
        }
      }
      return { id, prompt: w[dir], options: shuffle(opts, rnd), answer };
    }

    // Examen: prioriza las palabras con menos puntuación y más fallos
    function pickExam(ids, n) {
      const weighted = ids.map((id) => {
        const w = S.words[id] || { s: 0, ko: 0 };
        return { id, k: rnd() * (1 + w.ko * 0.5) / (1 + Math.max(0, w.s)) };
      });
      weighted.sort((a, b) => b.k - a.k);
      return weighted.slice(0, n).map((x) => x.id).map(makeQuestion);
    }

    // ---------- Lecciones ----------
    function nextLessonInfo() {
      ensureTrio();
      if (S.reviewDue && reviewPool().length === 0) S.reviewDue = false;
      if (S.reviewDue) return { type: 'review', number: S.lessons + 1 };
      if (!S.trio.length) return { type: 'done', number: S.lessons + 1 };
      const gi = S.trio[WEEK[S.weekLesson] % S.trio.length];
      return { type: 'group', gi, number: S.lessons + 1, week: Math.floor(S.groupLessons / 7) + 1, dayOfWeek: S.weekLesson + 1 };
    }

    function startLesson() {
      const info = nextLessonInfo();
      if (info.type === 'group') {
        const cards = fillActive(info.gi).slice();
        return Object.assign(info, { cards, questions: pickExam(cards, EXAM_SIZE) });
      }
      if (info.type === 'review') {
        const pool = reviewPool();
        return Object.assign(info, { cards: sample(pool, ACTIVE_SIZE, rnd), questions: sample(pool, EXAM_SIZE, rnd).map(makeQuestion) });
      }
      return info;
    }

    function startFree(gi) {           // repaso libre desde Grupos (gi = null → todas)
      let cards, pool;
      if (gi === 'repaso') { cards = S.repaso.slice(); pool = cards; }
      else if (gi === null || gi === undefined) { cards = V.ids.slice(); pool = V.ids.filter((id) => st(id) !== 'top'); }
      else { cards = V.groups[gi].words.slice(); pool = cards.filter((id) => st(id) !== 'top'); }
      if (!pool.length) pool = cards;
      return { type: 'free', gi, cards, questions: pickExam(pool, Math.min(EXAM_SIZE, pool.length)) };
    }

    // Se llama al terminar el examen. answers: [{id, correct}]
    function finish(lesson, answers) {
      const ev = { newTops: [], toRepaso: [], backToGroup: [], newAch: [] };
      answers.forEach((a) => applyAnswer(a.id, a.correct, ev));
      const ok = answers.filter((a) => a.correct).length;
      const today = dayKey(now());
      const log = S.log[today] || (S.log[today] = { l: 0, f: 0, ok: 0, ko: 0 });
      log.ok += ok; log.ko += answers.length - ok;

      if (lesson.type === 'free') log.f++;
      else {
        log.l++; S.lessons++;
        if (lesson.type === 'review') S.reviewDue = false;
        if (lesson.type === 'group') {
          S.groupLessons++; S.weekLesson++;
          if (S.weekLesson >= 7) { S.weekLesson = 0; S.trio.shift(); }
          if (S.groupLessons % REVIEW_EVERY === 0) S.reviewDue = true;
        }
      }
      ensureTrio();

      // racha (cuentan lecciones y repasos libres)
      const sk = S.streak;
      if (sk.last !== today) { sk.cur = sk.last === prevDay(today) ? sk.cur + 1 : 1; sk.last = today; sk.best = Math.max(sk.best, sk.cur); }
      if (answers.length >= EXAM_SIZE && ok === answers.length) S.perfect++;

      // logros
      const val = { streak: sk.cur, tops: S.everTop, perfect: S.perfect };
      ACHIEVEMENTS.forEach((a) => a.steps.forEach((n) => {
        const key = a.kind + ':' + n;
        if (val[a.kind] >= n && !S.ach[key]) { S.ach[key] = today; ev.newAch.push({ key, n, label: a.label }); }
      }));
      S.updatedAt = Date.now();
      return Object.assign(ev, { ok, total: answers.length });
    }

    function currentStreak() {
      const sk = S.streak, today = dayKey(now());
      return sk.last === today || sk.last === prevDay(today) ? sk.cur : 0;
    }

    function groupProgress(gi) {
      const ws = V.groups[gi].words;
      const top = ws.filter((id) => st(id) === 'top').length;
      const rep = ws.filter((id) => st(id) === 'repaso').length;
      const act = (S.active[gi] || []).length;
      return { total: ws.length, top, repaso: rep, active: act, pending: ws.length - top - rep - act, inTrio: S.trio.includes(gi), complete: groupComplete(gi) };
    }

    return {
      V, ACHIEVEMENTS, TOP_SCORE,
      get state() { return S; },
      load(s) { S = Object.assign(newState(), s || {}); ensureTrio(); },
      reset() { S = newState(); ensureTrio(); },
      nextLessonInfo, startLesson, startFree, finish, reviewPool, groupProgress, currentStreak,
      tops: () => V.ids.filter((id) => st(id) === 'top'),
      status: st, score, dayKey,
    };
  }

  root.B1 = { createEngine, newState, dayKey };
  if (typeof module !== 'undefined') module.exports = root.B1;
})(typeof window !== 'undefined' ? window : globalThis);
