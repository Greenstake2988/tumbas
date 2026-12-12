# Tumbas Club

App web de marcador, torneos y ranking de tenis/pádel de un club. Se usa desde el celular, en español (México).
Corre en Docker en el servidor del dueño (Oscar), publicada con Tailscale Funnel. El artefacto original de claude.ai **ya no se usa**: este repo es la fuente de verdad.

## Estructura
- `public/index.html` — toda la app (HTML + CSS + JS en un solo archivo, sin build ni dependencias). Aquí se hacen casi todos los cambios.
- `public/claude-shim.js` — adaptador que imita el entorno de claude.ai (`window.claude.use('db' | 'user' | 'downloads')`) contra el servidor. La app llama a `db.collection(c).onSnapshot/doc().set/delete`.
- `server/server.js` — servidor Node sin dependencias: sirve la app, guarda en `data/db.json`, tiempo real por SSE, roles y respaldo diario (`data/backups`, 30 días).
- `server/entrypoint.sh` — da permisos de `/data` al usuario `node` y arranca sin privilegios.
- `seed/db.json` — foto inicial de los datos (solo se usa si `data/db.json` no existe). `scripts/import-export.py` regenera `index.html` y `seed` desde un export del artefacto viejo.

## Roles (login en `/login`, cookie firmada)
- **Visitante** (sin sesión): solo ve. **Colaborador** (`EDIT_PASSWORD`): marca puntos, crea torneos, agrega/borra jugadores, horarios y avisos. **Administrador** (`ADMIN_PASSWORD`): todo, más Reiniciar datos, tabla de "Puntos por resultado", respaldos/CSV y `/api/export`.
- Sin ninguna contraseña todos son admin (solo red local). Solo `EDIT_PASSWORD`: esa clave es de admin.
- El servidor aplica los permisos (visitante no escribe; `settings` y `/api/export` solo admin). La interfaz oculta lo que el rol no puede usar con `ui.readonly` e `isAdmin()`.
- Login con límite de 8 intentos fallidos por 10 min por IP; cookie `Secure` detrás de HTTPS.

## Correr y desplegar
```
cp .env.example .env   # poner ADMIN_PASSWORD y EDIT_PASSWORD
docker compose up -d --build        # http://localhost:3000
```
En el servidor: `git pull && docker compose up -d --build`, luego Ctrl+Shift+R. Publicado con `tailscale funnel --bg --https=8443 3000`.
Datos en `./data` (no se sube a git). No hay base de datos externa.

## Cómo probar
No hay suite de tests. Se prueba levantando el servidor con `DATA_DIR=/tmp/x PORT=… ADMIN_PASSWORD=a EDIT_PASSWORD=u node server/server.js` y manejando la página con Playwright (login por `/login`, `act('tab',{tab:'jugadores'})`). Probar siempre los tres roles tras tocar permisos.

## Trampas conocidas
- En `viewJugadores` hay una variable local `mode` (`pts|elo|eloD`) que tapa la global `mode` (`'db'|'local'`). Por eso existe `isAdmin()` fuera de esa función: no volver a preguntar `mode === 'db'` dentro.
- Los elementos con `hidden` dependen de la regla global `[hidden]{display:none!important}` al inicio del `<style>`. Si falta, `.panel`/`.row` (display:flex) los muestran igual.
- `index.html` contiene el texto `<title>Tumbas Club</title>` dos veces (la segunda dentro del exportador viejo `dockExport`); al reemplazar, usa solo el del `<head>`.
- Las fuentes (Google Fonts) y jsPDF (cdnjs) se cargan de internet. Pendiente: incluirlas localmente.
- Los datos viejos (torneos con `t.playoff`, `m.st` ausente) se siguen leyendo: no romper `tStages`/`stageOf` ni la forma de `t.stages`, `t.sched`, `t.notice`.

## Modelo de datos (colecciones: players, matches, tournaments, settings)
Elo individual y de dobles van por separado (K=32, promedio del equipo). Puntos de torneo por ronda alcanzada (`DEFAULT_PTS`; el admin puede cambiarlos). Partidos de torneo guardan `tId, st, round, slot`. Horarios en `t.sched["st|round|slot"] = {d,h,c,o}`; aviso en `t.notice`.

Torneos por equipos (`t.kind = 'teams'`): `t.teams[id] = {name, players}`, `t.players` son ids de equipo y `t.rubbers = [{k, cfg}]` son los partidos de cada enfrentamiento (`k` en `RUB_KINDS`). Cada partido real guarda además `rub, ta, tb`. `tMatches()` devuelve para estos torneos un partido **virtual** por enfrentamiento (`tieMatches`, id `tie:…`), así tablas, cuadros, fases y horarios funcionan igual; para borrar o leer partidos reales usa `tMatchesRaw()`. Cada partido vale `pts` (1 por defecto) y gana el enfrentamiento quien sume más puntos; si empatan, se juega un desempate (partido real con `rub` = número de partidos, definido en `t.tieExtra["st|round|slot"] = {k, cfg}`) o la persona elige a mano (`t.tieWin`). Cada fase puede cambiar los partidos (`S.rubbers`); usa siempre `rubsFor(t, st)` en vez de `t.rubbers`. Los cruces (quién juega cada partido antes de jugarlo) se guardan en `t.lineups["st|round|slot"][i] = {a0,a1,b0,b1}`; `tieLines()` arma el texto para compartir, la imagen y el PDF ("Cruces por jugar", vía `tiesToPrint`). Formato de cada partido: `rubCfgFor(t, st, i)` (el `rubCfg` "uno para todos" de la fase o de la anterior más cercana que lo tenga; si no, `t.rubbers[i].cfg`).

## Preferencias del dueño
- Respuestas y textos de la app en español; pensado para usar con el celular.
- "Atrasar/Adelantar" horarios mantiene confirmación de dos toques. **No** agregar la función "no antes de" (se probó y se descartó).
- No restaurar ni tocar datos reales sin que lo pida. Respaldos solo cuando los pida o desde el panel de admin.
- Nombres recortados estilo ATP ("W. Cortes") cuando el nombre completo no cabe.
- Ideas pendientes (solo si las pide): cuentas por persona, restaurar respaldo desde la pantalla, fuentes y jsPDF locales, generación automática de horarios.
