// Reemplaza el entorno de claude.ai para que la app funcione sola: base de datos, usuario y descargas.
(function () {
  const subs = {}; let es = null, state = null;
  const api = (m, u, b) => fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) })
    .then(r => { if (!r.ok) { const e = new Error('http ' + r.status); e.code = r.status === 403 ? 'not_granted' : 'unavailable'; throw e; } return r.json(); });
  const snap = o => ({ docs: Object.entries(o || {}).map(([id, v]) => ({ id, data: () => JSON.parse(JSON.stringify(v)) })) });
  function connect() {
    if (es) return;
    es = new EventSource('/api/events');
    es.onmessage = ev => { const { c, docs } = JSON.parse(ev.data); if (state) state[c] = docs; (subs[c] || []).forEach(cb => cb(snap(docs))); };
    es.onopen = () => fetch('/api/state').then(r => r.json()).then(s => { state = s; Object.keys(subs).forEach(c => subs[c].forEach(cb => cb(snap(s[c])))); }).catch(() => {});
  }
  const db = {
    collection(c) {
      return {
        onSnapshot(cb, err) {
          (subs[c] = subs[c] || []).push(cb); connect();
          fetch('/api/state').then(r => r.json()).then(s => { state = s; cb(snap(s[c])); }).catch(e => err && err(e));
          return () => { subs[c] = subs[c].filter(x => x !== cb); };
        },
        doc(id) { return { set: o => api('PUT', `/api/db/${c}/${encodeURIComponent(id)}`, o), delete: () => api('DELETE', `/api/db/${c}/${encodeURIComponent(id)}`) }; },
      };
    },
  };
  let me = null;
  const getMe = () => me || (me = fetch('/api/me').then(r => r.json()).catch(() => ({ edit: true })));
  const user = { can: async () => (await getMe()).edit, isOwner: async () => (await getMe()).admin, canEdit: async () => (await getMe()).edit };
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return { status: 'saved' };
    },
  };
  window.claude = { use: async name => ({ db, user, downloads })[name] || null };
  // Si hay contraseña y la persona no ha entrado, ofrece el acceso de editor.
  getMe().then(m => {
    if (!m.protected) return;
    const a = document.createElement('a');
    a.href = m.edit ? '/logout' : '/login'; a.textContent = m.edit ? (m.admin ? 'Admin · salir' : 'Usuario · salir') : 'Iniciar sesión';
    a.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:70;background:#1e6b3c;color:#fff;padding:8px 12px;border-radius:99px;font:600 13px system-ui;text-decoration:none;opacity:.9';
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(a));
    if (document.readyState !== 'loading') document.body.appendChild(a);
  });
})();
