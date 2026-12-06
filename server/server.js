// Servidor de Tumbas Club: sirve la app y guarda los datos en un archivo JSON. Sin dependencias.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = Number(process.env.PORT) || 3000;
const DATA = process.env.DATA_DIR || '/data';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || '';
const EDIT_PASS = process.env.EDIT_PASSWORD || '';
// Sin contraseñas todos son admin (red local). Solo EDIT_PASSWORD: esa clave es de admin (compatibilidad).
const ADMIN_SECRET = ADMIN_PASS || (EDIT_PASS && !ADMIN_PASS ? EDIT_PASS : '');
const USER_SECRET = ADMIN_PASS && EDIT_PASS ? EDIT_PASS : '';
const PROTECTED = !!(ADMIN_SECRET || USER_SECRET);
const PUB = path.join(__dirname, '..', 'public');
const SEED = path.join(__dirname, '..', 'seed', 'db.json');
const COLS = ['players', 'matches', 'tournaments', 'settings'];
const FILE = path.join(DATA, 'db.json');
fs.mkdirSync(path.join(DATA, 'backups'), { recursive: true });

// --- datos ---
let db = Object.fromEntries(COLS.map(c => [c, {}]));
try { db = Object.assign(db, JSON.parse(fs.readFileSync(FILE, 'utf8'))); }
catch (e) {
  if (e.code === 'ENOENT') {
    try { db = Object.assign(db, JSON.parse(fs.readFileSync(SEED, 'utf8'))); console.log('Datos iniciales cargados desde seed/db.json'); } catch (_) {}
  } else { console.error('db.json ilegible, no arranco para no perder datos:', e.message); process.exit(1); }
}
let writing = false, dirty = false;
function persist() {
  dirty = true; if (writing) return; writing = true;
  setTimeout(() => {
    dirty = false;
    const tmp = FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(db), err => {
      if (!err) fs.rename(tmp, FILE, () => { writing = false; if (dirty) persist(); }); else { writing = false; console.error(err); }
    });
  }, 150);
}
persist();
// respaldo diario (se conservan 30)
function backup() {
  const day = new Date().toISOString().slice(0, 10), f = path.join(DATA, 'backups', `db-${day}.json`);
  fs.writeFile(f, JSON.stringify(db), () => {
    const all = fs.readdirSync(path.join(DATA, 'backups')).filter(x => /^db-.*\.json$/.test(x)).sort();
    all.slice(0, Math.max(0, all.length - 30)).forEach(x => fs.unlink(path.join(DATA, 'backups', x), () => {}));
  });
}
setTimeout(backup, 5000); setInterval(backup, 6 * 3600e3);

// --- acceso: admin (todo, incluido reiniciar datos), usuario (marca puntos y crea torneos) y visitante (solo ve) ---
let secret;
try { secret = fs.readFileSync(path.join(DATA, 'secret'), 'utf8'); } catch (e) { secret = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(path.join(DATA, 'secret'), secret); }
const sign = (role, pw) => crypto.createHmac('sha256', secret).update(role + ':' + pw).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
const roleOf = req => {
  if (!PROTECTED) return 'admin';
  const [r, h] = (cookie(req).tc || '').split('.');
  if (r === 'admin' && ADMIN_SECRET && h && same(h, sign('admin', ADMIN_SECRET))) return 'admin';
  if (r === 'user' && USER_SECRET && h && same(h, sign('user', USER_SECRET))) return 'user';
  return 'view';
};
const fails = new Map(); // ip -> { n, t }: máximo 8 intentos fallidos cada 10 minutos
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const blocked = req => { const f = fails.get(ipOf(req)); return !!f && Date.now() - f.t < 600e3 && f.n >= 8; };
const failed = req => { const k = ipOf(req), f = fails.get(k); fails.set(k, f && Date.now() - f.t < 600e3 ? { n: f.n + 1, t: f.t } : { n: 1, t: Date.now() }); };
const secureFlag = req => (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '');
const canEdit = req => roleOf(req) !== 'view';
const loginRole = pw => (ADMIN_SECRET && same(sign('x', pw), sign('x', ADMIN_SECRET))) ? 'admin' : (USER_SECRET && same(sign('x', pw), sign('x', USER_SECRET))) ? 'user' : null;

// --- tiempo real (SSE) ---
const clients = new Set();
const emit = c => { const msg = `data: ${JSON.stringify({ c, docs: db[c] })}\n\n`; clients.forEach(r => r.write(msg)); };

const send = (res, code, body, type = 'application/json', extra = {}) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', ...extra }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = req => new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', d => { n += d.length; if (n > 2e6) { no(new Error('grande')); req.destroy(); } else ch.push(d); }); req.on('end', () => ok(Buffer.concat(ch).toString())); req.on('error', no); });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const loginPage = (err, msg) => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Entrar</title><body style="font:16px system-ui;max-width:340px;margin:12vh auto;padding:16px"><h2>Tumbas Club</h2><p>Entra con tu contraseña de administrador o de usuario.</p>${msg ? `<p style="color:#b3261e">${msg}</p>` : err ? '<p style="color:#b3261e">Contraseña incorrecta.</p>' : ''}<form method=post action=/login><input type=password name=p placeholder="Contraseña" autofocus style="width:100%;padding:10px;margin-bottom:10px"><button style="padding:10px 16px">Entrar</button></form><p><a href="/">Solo ver</a></p>`;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  try {
    if (p === '/healthz') return send(res, 200, 'ok', 'text/plain');
    if (p === '/api/me') { const role = roleOf(req); return send(res, 200, { role, edit: role !== 'view', admin: role === 'admin', protected: PROTECTED }); }
    if (p === '/api/state') return send(res, 200, db);
    if (p === '/api/export') { if (roleOf(req) !== 'admin') return send(res, 403, { error: 'not_granted' }); return send(res, 200, db, 'application/json', { 'content-disposition': 'attachment; filename="tumbas-respaldo.json"' }); }
    if (p === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write('retry: 2000\n\n'); clients.add(res);
      const ka = setInterval(() => res.write(': ka\n\n'), 25000);
      req.on('close', () => { clearInterval(ka); clients.delete(res); });
      return;
    }
    if (p === '/login') {
      if (!PROTECTED) { res.writeHead(302, { location: '/' }); return res.end(); }
      if (req.method === 'POST') {
        if (blocked(req)) return send(res, 429, loginPage(false, 'Demasiados intentos. Espera 10 minutos.'), 'text/html; charset=utf-8');
        const pw = new URLSearchParams(await readBody(req)).get('p') || '', role = loginRole(pw);
        if (role) { res.writeHead(302, { location: '/', 'set-cookie': `tc=${role}.${sign(role, role === 'admin' ? ADMIN_SECRET : USER_SECRET)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secureFlag(req)}` }); return res.end(); }
        failed(req); return send(res, 401, loginPage(true), 'text/html; charset=utf-8');
      }
      return send(res, 200, loginPage(false), 'text/html; charset=utf-8');
    }
    if (p === '/logout') { res.writeHead(302, { location: '/', 'set-cookie': 'tc=; Path=/; Max-Age=0' }); return res.end(); }
    const m = /^\/api\/db\/(\w+)\/([\w-]{1,100})$/.exec(p);
    if (m) {
      const [, c, id] = m;
      if (!COLS.includes(c)) return send(res, 404, { error: 'colección' });
      if (req.method === 'PUT' || req.method === 'DELETE') {
        if (!canEdit(req)) return send(res, 403, { error: 'not_granted' });
        if (c === 'settings' && roleOf(req) !== 'admin') return send(res, 403, { error: 'not_granted' }); // tabla de puntos: solo admin
        if (req.method === 'PUT') { db[c][id] = JSON.parse(await readBody(req)); } else delete db[c][id];
        persist(); emit(c); return send(res, 200, { ok: true });
      }
      return send(res, 200, db[c][id] ?? null);
    }
    // estáticos
    let f = p === '/' ? '/index.html' : p;
    f = path.normalize(path.join(PUB, f));
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'No encontrado', 'text/plain');
    return send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream');
  } catch (e) { console.error(e); send(res, 500, { error: String(e.message) }); }
}).listen(PORT, () => console.log(`Tumbas Club en http://localhost:${PORT} (${PROTECTED ? (USER_SECRET ? 'admin + usuario con contraseña' : 'edición con contraseña') : 'sin contraseñas: todos son admin'})`));
