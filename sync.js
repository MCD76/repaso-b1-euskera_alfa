// ============================================================
//  Sincronización en la nube (Firebase: Google + Firestore)
//  Solo se activa si config.js tiene FIREBASE_CONFIG.
//  Guarda el progreso en  usuarios/{uid}  como un único documento.
// ============================================================
(function () {
  'use strict';
  const cfg = window.FIREBASE_CONFIG;
  const VER = '10.12.2';
  const Sync = { enabled: !!cfg, user: null, pending: false };
  window.Sync = Sync;
  if (!cfg) { Sync.init = Sync.save = Sync.signIn = Sync.signOut = () => {}; return; }

  let db = null, auth = null, unsub = null, timer = null, lastSaved = 0;
  const status = () => window.dispatchEvent(new Event('b1-sync-status'));
  const load = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });

  Sync.init = async function () {
    try {
      const base = 'https://www.gstatic.com/firebasejs/' + VER + '/';
      await load(base + 'firebase-app-compat.js');
      await Promise.all([load(base + 'firebase-auth-compat.js'), load(base + 'firebase-firestore-compat.js')]);
      firebase.initializeApp(cfg);
      auth = firebase.auth(); db = firebase.firestore();
      try { db.enablePersistence({ synchronizeTabs: true }); } catch (e) {}
      auth.getRedirectResult().catch(() => {});
      auth.onAuthStateChanged((u) => {
        Sync.user = u; status();
        if (unsub) { unsub(); unsub = null; }
        if (!u) return;
        unsub = db.collection('usuarios').doc(u.uid).onSnapshot((snap) => {
          if (snap.metadata.hasPendingWrites) return;
          const d = snap.data();
          let remote = null;
          if (d && d.json) { try { remote = JSON.parse(d.json); } catch (e) {} }
          if (remote && remote.updatedAt === lastSaved) return;
          window.dispatchEvent(new CustomEvent('b1-sync', { detail: remote }));
        });
      });
    } catch (e) { console.warn('Sync no disponible', e); }
  };

  Sync.save = function (state) {
    if (!db || !Sync.user) return;
    Sync.pending = true; status();
    clearTimeout(timer);
    timer = setTimeout(() => {
      lastSaved = state.updatedAt;
      db.collection('usuarios').doc(Sync.user.uid)
        .set({ json: JSON.stringify(state), updatedAt: state.updatedAt, device: navigator.userAgent.slice(0, 120) })
        .then(() => { Sync.pending = false; status(); })
        .catch((e) => { console.warn(e); Sync.pending = false; status(); });
    }, 800);
  };

  Sync.signIn = function () {
    const p = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(p).catch(() => auth.signInWithRedirect(p));
  };
  Sync.signOut = function () { if (auth) auth.signOut(); };
})();
