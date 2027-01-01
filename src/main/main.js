import { app, BrowserWindow, clipboard, dialog, ipcMain, MessageChannelMain, nativeImage, nativeTheme, powerMonitor, protocol, safeStorage, shell, utilityProcess, Menu, screen } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Readable } from 'node:stream';
import { spawn } from 'node:child_process';
import { protectedReason, ambiguous, literal, realPlace } from './protect.js';
import { badName } from '../shared/names.js';
import { folderFromArgs as parseArgs } from './args.js';
import { Vault, within } from './vault.js';
import { History } from './history.js';
import * as hider from './hide.js';
import { sealing } from './sealing.js';
import { restOf } from './rest.js';
import { openFor, USUAL } from '../shared/vault-time.js';
import * as integration from './integration.js';
import { isKde } from './files-script.js';
import { macMenu } from './menu.js';
import { firstBounds, leastSize } from './place.js';
import * as mounting from './mounting.js';
import { readMounts, diskName } from '../engine/mounts.js';
import { volumes } from '../engine/volumes.js';
import { eject } from '../engine/drives.js';
import { picture, RAW } from './pictures.js';
import * as trash from '../engine/trash.js';

const here = import.meta.dirname;
const UI = path.join(here, '..', 'ui');
const SHARED = path.join(here, '..', 'shared');
const FONTS = path.join(here, '..', '..', 'node_modules', '@fontsource-variable', 'mona-sans', 'files');
const folderFromArgs = (argv, cwd) => parseArgs(argv, app.getAppPath(), cwd);
const windows = new Map(); // webContents.id -> { win, engine, root, folder }

if (process.env.CEKSIZE_PROFILE) app.setPath('userData', process.env.CEKSIZE_PROFILE);
protocol.registerSchemesAsPrivileged([{ scheme: 'ceksize', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

// ---------- settings ----------
const DEFAULTS = {
  lang: 'auto', theme: 'dark', metric: 'alloc', units: 'binary', view: 'tree', defaultView: 'tree', colorBy: 'kind',
  threads: 0, exclude: [], confirmTrash: true, dupMinMb: 1, splash: true, split: 0.46, vaultView: 'list', vaultMinutes: USUAL, recent: [], macAsk: false,
};
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { ...DEFAULTS };
const loadSettings = () => {
  try {
    const read = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));   // a value of another type keeps its default
    for (const [k, v] of Object.entries(DEFAULTS)) if (typeof read[k] === typeof v && Array.isArray(read[k]) === Array.isArray(v) && read[k] !== null) settings[k] = Array.isArray(v) ? read[k].filter((x) => typeof x === 'string') : read[k];
  } catch { /* first run */ }
  settings.theme = look();
};
function saveSettings(patch) {
  for (const k of Object.keys(DEFAULTS)) if (k in patch) settings[k] = patch[k];
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  applyTheme();
}
const look = () => (settings.theme === 'light' ? 'light' : 'dark');   // dark and electric blue, like the logo, unless light is chosen
const chrome = () => (nativeTheme.shouldUseDarkColors ? { color: '#04062a', symbolColor: '#e9efff', height: 48 } : { color: '#f1f4ff', symbolColor: '#0a1040', height: 48 });
function applyTheme() {
  nativeTheme.themeSource = look();
  for (const { win } of windows.values()) {
    win.setBackgroundColor(chrome().color);
    if (process.platform !== 'darwin') win.setTitleBarOverlay(chrome());
  }
}

// ---------- windows ----------
function createWindow(folder = null) {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const win = new BrowserWindow({
    ...firstBounds(area, [...windows.values()].map((w) => w.win.getBounds())), ...leastSize(area), show: false,
    backgroundColor: chrome().color, icon: path.join(UI, 'assets', 'icon.png'),
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    ...(process.platform !== 'darwin' && { titleBarOverlay: chrome() }),
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  const wc = win.webContents, key = wc.id;
  const state = { win, folder, root: null, engine: null };
  windows.set(key, state);
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e) => { if (e.url !== 'ceksize://app/index.html') e.preventDefault(); }); // only reloads
  wc.on('did-finish-load', () => {
    state.engine?.kill();
    const engine = state.engine = utilityProcess.fork(path.join(here, '..', 'engine', 'process.js'), [], { serviceName: 'CekSize engine' });
    const { port1, port2 } = new MessageChannelMain();
    engine.postMessage(null, [port1]);
    wc.postMessage('engine-port', null, [port2]);
    engine.on('exit', (code) => { if (state.engine === engine && !win.isDestroyed()) wc.send('engine-exit', code); });
  });
  for (const e of ['enter-full-screen', 'leave-full-screen']) win.on(e, () => { if (!win.isFullScreen()) win.setAlwaysOnTop(!!state.pinned); wc.send('full', win.isFullScreen()); });
  win.once('ready-to-show', () => win.show());
  for (const e of ['query-session-end', 'session-end']) win.on(e, coverAll);   // Windows is closing: the app gets no other notice
  win.on('closed', () => { state.engine?.kill(); state.finding?.stop(); windows.delete(key); });
  win.loadURL('ceksize://app/index.html');
  return win;
}
function openFolder(folder) {
  const blank = [...windows.values()].find((w) => !w.root && !w.folder);
  if (folder && blank) { blank.folder = folder; blank.win.webContents.send('open-folder', folder); blank.win.show(); blank.win.focus(); } else createWindow(folder).focus();
}

// ---------- files served to the page ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.bmp': 'image/bmp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.opus': 'audio/ogg' };
const inside = (dir, p) => { const r = path.relative(dir, p); return r === '' || (r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r)); };
const scanned = (p) => path.isAbsolute(p) && [...windows.values()].some((w) => w.root && inside(w.root, path.resolve(p)));

async function serve(request) {
  const url = new URL(request.url);
  let file;
  if (url.host === 'app') {
    const p = decodeURIComponent(url.pathname);
    const [base, rel] = p.startsWith('/shared/') ? [SHARED, p.slice(8)] : p.startsWith('/fonts/') ? [FONTS, p.slice(7)] : [UI, p.slice(1)];
    file = path.join(base, rel);
    if (!inside(base, file)) return new Response('', { status: 403 });
  } else if (url.host === 'preview') {
    file = url.searchParams.get('path') ?? '';
    if (!scanned(file)) return new Response('', { status: 403 });
  } else return new Response('', { status: 404 });
  try {
    const type = MIME[path.extname(file).toLowerCase()] ?? 'text/plain; charset=utf-8';
    if (url.host === 'app') return new Response(await fs.promises.readFile(file), { headers: { 'content-type': type } });
    const small = url.searchParams.has('small');
    if (small || RAW.test(file)) { const jpeg = await picture(file, small, nativeImage); return jpeg ? new Response(jpeg, { headers: { 'access-control-allow-origin': 'ceksize://app', 'content-type': 'image/jpeg' } }) : new Response('', { status: 404 }); }
    const { size } = await fs.promises.stat(file);
    const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
    let start = 0, end = size - 1;
    if (m) { if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); } else start = Math.max(0, size - +m[2]); }
    if (start > end) return new Response('', { status: size ? 416 : 200 });
    return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
      status: m ? 206 : 200,
      headers: { 'access-control-allow-origin': 'ceksize://app', 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1), ...(m && { 'content-range': `bytes ${start}-${end}/${size}` }) },
    });
  } catch { return new Response('', { status: 404 }); }
}

// ---------- requests from the page ----------
function on(name, fn) {
  ipcMain.handle(name, (e, arg) => {
    const w = windows.get(e.sender.id);
    if (!w || new URL(e.senderFrame.url).host !== 'app') throw new Error('unexpected sender');
    return fn(arg, w);
  });
}
const guard = (p) => { if (typeof p !== 'string' || !scanned(p)) throw new Error('outside the scanned folder'); return path.resolve(p); };

let splashed = false;
on('init', (_, w) => { const splash = settings.splash && !splashed; splashed = true; return { splash, settings, full: w.win.isFullScreen(), pinned: !!w.pinned, canPin: !(process.platform === 'linux' && process.env.XDG_SESSION_TYPE === 'wayland'), folder: w.folder, platform: process.platform, kde: process.platform === 'linux' && isKde(), version: app.getVersion(), locale: app.getLocale(), home: app.getPath('home') }; });
// What the other windows must know of the vault. With a new password they have to ask for it.
function tellVault(w, locked = false) {
  for (const o of windows.values()) if (o !== w && !o.win.isDestroyed()) { if (locked) { o.vaultUntil = 0; o.finding?.stop(); } o.win.webContents.send('vault-changed', { minutes: settings.vaultMinutes, open: vault.open, locked }); }
}
on('settings', (patch, w) => {
  const was = language(), chosen = settings.lang; saveSettings(patch);
  if (settings.lang !== chosen) for (const o of windows.values()) if (o !== w) o.win.webContents.send('language', settings.lang);
  if ('vaultMinutes' in patch) tellVault(w);
  if (language() !== was) { applyMenu(); fileMenu(async () => { if ((await integration.status()).enabled) await integration.set(true, language()); }).catch((e) => console.error('could not rename the menu entry:', e.message)); }
  return settings;
});
// Asked without stopping the windows: a disk that went away without notice, or a network folder, may never answer.
const isFolder = (p) => Promise.race([fs.promises.stat(p).then((s) => s.isDirectory(), () => false), new Promise((r) => setTimeout(r, 6000, false))]);
on('scanned', async (root, w) => {
  const mine = w.asking = {}, ok = await isFolder(root); if (!ok || mine !== w.asking) return null;
  w.root = path.resolve(root); w.folder = root; w.win.setTitle(`${path.basename(root) || root} - CekSize+`);
  if (!vault.items.some((i) => within(vault.at(i), w.root))) saveSettings({ recent: [root, ...settings.recent.filter((r) => r !== root)].slice(0, 6) });
  return settings.recent;
});
on('is-folder', isFolder);
on('home', (_, w) => { w.asking = null; w.root = w.folder = null; w.win.setTitle('CekSize+'); });
on('pick', async (_, w) => (await dialog.showOpenDialog(w.win, { properties: ['openDirectory'] })).filePaths[0] ?? null);
on('blocks', () => mounting.blocks());
on('mount', (device) => mounting.mount(device));
// Folders of the vault that can be seen are hidden first: afterwards they could not be reached.
const coverOn = (at) => { const list = vault.items.filter((i) => i.shown && at.some((p) => within(p, i.path))).map((i) => i.path); if (list.length) return vault.cover(list); };
on('unmount', (device) => mounting.unmount(device, coverOn));
// Only something that is connected now, never a disk of the computer. Null when it can be unplugged.
on('eject', async (a) => eject(String(a?.id ?? a), (await volumes()).filter((v) => v.device).map((v) => v.path), coverOn, a?.whole === true));
// Only for the disk on screen. Resolves with every look at it, this one the last.
on('history', ({ root, ...look }, w) => { if (path.resolve(String(root)) !== w.root) throw new Error('not on screen'); return new History(path.join(app.getPath('userData'), 'history.json')).add(w.root, look); });
on('new-window', () => { createWindow(); });
on('full', (_, { win }) => win.setFullScreen(!win.isFullScreen()));
// Only this window, and only while it is open. Windows takes no notice of it in full screen, so it is asked again afterwards.
on('pin', (top, w) => { w.pinned = top === true; w.win.setAlwaysOnTop(w.pinned); return w.pinned; });
on('copy', (text) => clipboard.writeText(String(text)));
on('open-bin', () => { if (process.platform !== 'win32') return shell.openPath(path.join(app.getPath('home'), process.platform === 'darwin' ? '.Trash' : '.local/share/Trash/files')); spawn('explorer.exe', ['shell:RecycleBinFolder'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); });
on('open', (p) => (ambiguous(guard(p)) ? 'name' : shell.openPath(guard(p))));
on('repository', () => shell.openExternal('https://github.com/betray32/ceksize-plus-32'));
on('reveal', (p) => { if (ambiguous(guard(p))) return 'name'; shell.showItemInFolder(guard(p)); });
// Null when the folder was made, or why not.
on('make-folder', async ({ dir, name }) => {
  const where = guard(dir), bad = badName(String(name), process.platform); if (bad) return { bad };
  const full = path.join(where, name);
  try { await fs.promises.mkdir(full); return { path: full }; } catch (e) { return { bad: { EEXIST: 'exists', EACCES: 'denied', EPERM: 'denied', EROFS: 'denied', ENOENT: 'lost', ENAMETOOLONG: 'long' }[e.code] ?? 'failed' }; }
});
// Both the path as it is written and where it really is.
const forbidden = (p, known) => { const home = app.getPath('home'), real = realPlace(p, known); return protectedReason(p, { home }) ?? protectedReason(real, { home }) ?? (vault.holds(p) || vault.holds(real) ? 'vault' : null); };
on('protected', ({ paths, permanent }) => { const known = new Map(); return paths.map((p) => forbidden(p, known) ?? (!permanent && ambiguous(p) ? 'name' : null)); });
// The hidden folders that would go with each of these. A vault whose list was lost, as after installing the system again, does not
// know its folders, but they are still hidden on the disk. Throws if it could not look: then nothing is deleted.
function hiddenWith(paths, w) {
  const dirs = paths.filter((p) => { try { return fs.lstatSync(p).isDirectory(); } catch { return false; } }); if (!dirs.length) return Promise.resolve(new Map());
  const kid = utilityProcess.fork(path.join(here, '..', 'engine', 'find-hidden.js'), [], { serviceName: 'CekSize search' }); w.looking = kid;
  return new Promise((done, fail) => {
    kid.on('message', (m) => { if (m.found) done(new Map(dirs.map((p, i) => [p, m.found[i]]))); else fail(new Error(m.error)); kid.kill(); });
    kid.on('exit', () => fail(new Error('stopped')));
    kid.postMessage({ paths: dirs, skip: process.platform === 'linux' ? readMounts().map((m) => m.path) : [] });
  }).finally(() => { if (w.looking === kid) w.looking = null; });
}
on('hidden-with', async (paths, w) => [...(w.hiddenSeen = await hiddenWith(paths.map(guard), w)).values()].flat());
on('hidden-stop', (_, w) => { w.looking?.kill(); });
async function discard(p, permanent) {
  if (ambiguous(p)) { if (!permanent) throw new Error('name'); p = literal(p); }
  if (permanent) await fs.promises.rm(p, { recursive: true, maxRetries: 2 }); else await shell.trashItem(p);
  return !fs.existsSync(p);
}
// `aware`: the person was shown the hidden folders that go too, and wants it all the same. `spare`: all but those goes.
on('delete', async ({ paths, permanent, aware, spare }, w) => {
  const out = [], told = w.hiddenSeen, seen = spare ? null : told; w.hiddenSeen = null;   // to spare them, it looks again
  const more = paths.map(guard).filter((p) => !seen?.has(p)), held = new Map(seen); if (more.length) for (const [p, found] of await hiddenWith(more, w)) held.set(p, found);
  for (const raw of paths) {
    let part = false;
    try {
      const p = guard(raw);
      if (forbidden(p)) throw new Error('protected');
      // What the person was told stays, also if it was shown again in the meantime.
      const all = [...new Set([...held.get(p) ?? [], ...(spare && told?.get(p)) || []])], stay = all.filter((x) => !all.some((o) => o !== x && within(o, x)));
      if (stay.length && spare) {
        const rest = await restOf(p, stay), gone = []; for (const x of rest.gone) if (await discard(x, permanent).catch(() => false)) gone.push(x);
        out.push({ ok: false, kept: rest.kept.length, gone, left: rest.gone.length - gone.length });
      } else { if (stay.length && !aware) throw new Error('hidden'); part = !!permanent; out.push({ ok: await discard(p, permanent) }); }
    } catch (e) { out.push({ ok: false, part, error: e.message }); }
    if (!w.win.isDestroyed()) w.win.webContents.send('delete-progress', { done: out.length, total: paths.length });
  }
  return out;
});
// Only what is in the trash can be put back or erased from here. One at a time for all the windows, so none acts twice on the same thing.
let binBusy = false;
on('trash-act', async ({ verb, items }, w) => {
  const act = { restore: trash.restore, erase: trash.erase }[verb]; if (!act || !Array.isArray(items)) throw new Error('unknown');
  if (binBusy) throw new Error('busy'); binBusy = true; const out = []; let last = 0;
  try {
    const places = trash.bins((await volumes()).map((v) => v.path));
    for (const { path: p, from } of items) {
      try { out.push({ ok: true, to: await act(String(p), from, places) }); } catch (e) { out.push({ ok: false, error: e.message }); }
      if (Date.now() - last > 100 && !w.win.isDestroyed()) { last = Date.now(); w.win.webContents.send('trash-progress', { done: out.length, total: items.length }); }
    }
  } finally { binBusy = false; }
  if (process.platform === 'win32') binIcon();
  return out;
});
// Full or empty, as the desktop draws it.
function binIcon() { try { createRequire(import.meta.url)('koffi').load('shell32.dll').func('void __stdcall SHUpdateRecycleBinIcon()')(); } catch { /* only a drawing */ } }
// ---------- vault ----------
// Open only for the window that gave the password, and only for a few minutes without use.
let vault;
const coverAll = () => { try { if (vault?.shown) vault.cover(); } catch (e) { console.error('could not hide the vault again:', e.message); } };
const needOpen = (w) => { if (!vault.open && !(w.vaultUntil > Date.now())) throw new Error('locked'); w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); };
async function keep(paths) {
  const added = [], taken = [];
  for (const p of paths) {
    try {
      const s = fs.lstatSync(p);
      if (!s.isDirectory() || protectedReason(p, { home: app.getPath('home') })) throw new Error('protected');
      await vault.add(p); added.push(p);
    } catch (e) { if (e.message === 'taken') taken.push(p); console.error('could not hide a folder:', e.message); }   // the page sees that it is not in the answer
  }
  if (added.length) saveSettings({ recent: settings.recent.filter((r) => !added.some((p) => within(p, path.resolve(r)))) });
  return { added, taken, recent: settings.recent };
}
on('vault', () => ({ supported: hider.supported, exists: vault.exists, open: vault.open, broken: vault.broken, shown: vault.shown, modes: !!hider.bury, deep: vault.deep }));
// macOS: whether folders are also hidden from Spotlight. Resolves with how many could not be changed, and where each one was and is.
on('vault-mode', async (deep, w) => { needOpen(w); const was = vault.items.map((i) => [i, vault.at(i)]), failed = await vault.setDeep(deep === true, (m) => { if (!w.win.isDestroyed()) w.win.webContents.send('mode-progress', m); }); if (w.vaultUntil) w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); return { failed, moves: was.map(([i, at]) => [at, vault.at(i)]) }; });   // locked meanwhile, it stays locked
on('vault-create', async (password, w) => { if (vault.exists) throw new Error('exists'); const code = password === null ? vault.setOpen() : await vault.setPassword(password); w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); return code; });
on('vault-unlock', async (secret, w) => { const r = await vault.unlock(secret); if (r.ok) { w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); await vault.suit(); } return r; });   // a disk that was away may be back
on('vault-lock', (_, w) => { w.vaultUntil = 0; w.finding?.stop(); });
on('vault-awake', (_, w) => needOpen(w));   // someone is using it, though nothing was asked for
on('vault-restart', () => vault.restart());
// Folders hidden by an earlier vault. One program for each disk, so a slow one does not hold the rest. Resolves with what was found, also when stopped.
on('vault-find', async (_, w) => {
  needOpen(w); w.finding?.stop(); w.lost = new Set();
  const kids = new Map(), parts = new Map(), run = w.finding = {}; let end; const over = new Promise((r) => { end = r; });
  run.stop = () => { for (const k of kids.values()) k.kill(); kids.clear(); if (w.finding === run) w.finding = null; end(); };
  const skip = process.platform === 'linux' ? readMounts().map((m) => m.path) : [];
  const roots = (await volumes()).map((v) => v.path); if (w.finding !== run) return [];
  const ours = () => [...parts.values()].flatMap((m) => m.found).filter((p) => !protectedReason(p, { home: app.getPath('home') }) && !vault.items.some((i) => within(vault.at(i), p) || within(p, vault.at(i))));
  let last = 0;
  for (const root of roots) {
    const kid = utilityProcess.fork(path.join(here, '..', 'engine', 'find-hidden.js'), [], { serviceName: 'CekSize search' }); kids.set(root, kid);
    const gone = () => { if (kids.get(root) !== kid) return; kids.delete(root); kid.kill(); if (!kids.size) run.stop(); };
    kid.on('message', (m) => {
      if (w.finding !== run) return; if (m.done) return gone();
      parts.set(root, m); w.vaultUntil = Date.now() + openFor(settings.vaultMinutes);
      if (Date.now() - last > 120 && !w.win.isDestroyed()) { last = Date.now(); w.win.webContents.send('find-progress', { dirs: [...parts.values()].reduce((a, p) => a + p.dirs, 0), found: ours().length }); }
    });
    kid.on('exit', gone); kid.postMessage({ root, skip: skip.filter((p) => p !== root) });
  }
  if (!roots.length) run.stop();
  await over; const found = ours().sort((a, b) => a.localeCompare(b)); w.lost = new Set(found); return found;
});
on('vault-find-stop', (_, w) => { w.finding?.stop(); });
// Only for what the search found. Back into the vault, still hidden, or shown for good.
on('vault-recover', async ({ paths, show }, w) => {
  needOpen(w); const done = [];
  for (const p of paths) if (w.lost?.has(p)) try { await (show ? vault.reveal(p) : vault.add(p, true)); done.push(p); w.lost.delete(p); w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); } catch (e) { console.error('could not recover a folder:', e.message); }
  if (!show && done.length) saveSettings({ recent: settings.recent.filter((r) => !done.some((p) => within(p, path.resolve(r)))) });
  return { done, recent: settings.recent };
});
on('vault-password', async (password, w) => { needOpen(w); const code = await vault.setPassword(password); tellVault(w, true); return code; });
on('vault-unprotect', async (secret, w) => { needOpen(w); const r = await vault.dropPassword(secret); if (r.ok) tellVault(w); return r; });
on('vault-list', (_, w) => { needOpen(w); if (process.platform !== 'linux') return vault.list(); const mounts = readMounts(); return vault.list().map((d) => ({ ...d, disk: diskName(d.path, mounts) })); });
on('vault-add', (paths) => keep(paths.map(guard)));
on('vault-pick', async (_, w) => { needOpen(w); const { filePaths } = await dialog.showOpenDialog(w.win, { properties: ['openDirectory', 'multiSelections'] }); w.vaultUntil = Date.now() + openFor(settings.vaultMinutes); return { asked: filePaths.length, ...await keep(filePaths.map((p) => path.resolve(p))) }; });
on('vault-show', (paths, w) => { needOpen(w); return vault.uncover(paths); });
on('vault-hide', (paths) => vault.cover(paths ?? null));   // hiding never asks for the password
on('vault-remove', async (p, w) => { needOpen(w); return vault.remove(p); });
on('vault-open', (p, w) => { needOpen(w); const item = vault.find(p); if (!item) throw new Error('not in the vault'); return shell.openPath(vault.at(item)); });
on('vault-omit', () => vault.items.map((i) => vault.at(i)));

on('save-as', async ({ name, ext }, w) => (await dialog.showSaveDialog(w.win, { defaultPath: path.join(app.getPath('documents'), `${name}.${ext}`), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] })).filePath || null);
on('save-png', async ({ name, bytes }, w) => {
  const { filePath } = await dialog.showSaveDialog(w.win, { defaultPath: path.join(app.getPath('pictures'), `${name}.png`), filters: [{ name: 'PNG', extensions: ['png'] }] });
  if (filePath) await fs.promises.writeFile(filePath, Buffer.from(bytes));
  return !!filePath;
});
on('integration', async (enable) => {
  if (typeof enable === 'boolean') await fileMenu(() => integration.set(enable, language()));
  return integration.status();
});
// Where the person gives Full Disk Access. The app cannot give it to itself.
on('mac-access', () => process.platform === 'darwin' && shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles'));
on('elevate', async (_, w) => {
  if (process.platform !== 'win32') return false;
  // Values travel in the environment so that no folder name is ever parsed as PowerShell.
  const args = [...(app.isPackaged ? [] : [app.getAppPath()]), ...(w.root ? [w.root] : [])].map((a) => `"${a.replace(/\\$/, '\\\\')}"`).join(' ');
  app.releaseSingleInstanceLock();
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', args ? 'Start-Process -FilePath $env:CEK_EXE -ArgumentList $env:CEK_ARGS -Verb RunAs' : 'Start-Process -FilePath $env:CEK_EXE -Verb RunAs'],
    { env: { ...process.env, CEK_EXE: process.execPath, CEK_ARGS: args }, windowsHide: true, stdio: 'ignore' });
  const code = await new Promise((r) => { child.on('close', r); child.on('error', () => r(1)); });
  if (code === 0) app.quit(); else app.requestSingleInstanceLock();
  return code === 0;
});
// Changes to the entry in the file manager, one after the other.
let menuJob = Promise.resolve();
const fileMenu = (change) => { const job = menuJob.then(change); menuJob = job.catch(() => {}); return job; };
const applyMenu = () => Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate(macMenu(language())) : null);
const language = () => (['en', 'es'].includes(settings.lang) ? settings.lang : app.getLocale().startsWith('es') ? 'es' : 'en');

// ---------- start ----------
if (!app.requestSingleInstanceLock()) app.quit();
else {
  const early = [];   // folders asked for before the start: the Finder may hand over several, one by one
  app.on('open-file', (e, p) => { e.preventDefault(); if (app.isReady()) openFolder(p); else early.push(p); });
  app.on('second-instance', (_, argv, cwd) => openFolder(folderFromArgs(argv, cwd)));
  app.on('will-quit', coverAll);
  app.on('window-all-closed', () => { coverAll(); if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (!windows.size) createWindow(); });
  app.whenReady().then(() => {
    loadSettings();
    // On Windows the list is also encrypted for this user account, so opening the file does not reveal it.
    const sealed = process.platform === 'win32' && safeStorage.isEncryptionAvailable() && sealing({ encrypt: (s) => safeStorage.encryptString(s), decrypt: (b) => safeStorage.decryptString(b), state: path.join(app.getPath('userData'), 'Local State') });
    vault = new Vault({ file: path.join(app.getPath('userData'), 'vault.json'), hider,
      ...(sealed && { seal: sealed.seal, unseal: sealed.unseal }) });
    if (sealed) setInterval(() => { if (sealed.due()) try { vault.save(); } catch (e) { console.error('could not encrypt the list of the vault yet:', e.message); } }, 2000).unref();
    powerMonitor.on('shutdown', coverAll);   // macOS and Linux
    coverAll();   // in case the app ended without closing
    nativeTheme.themeSource = look();
    protocol.handle('ceksize', serve);
    applyMenu();
    app.setAppUserModelId('com.betray32.ceksize');
    createWindow(early.shift() ?? folderFromArgs(process.argv)); for (const p of early.splice(0)) createWindow(p);
    setTimeout(() => fileMenu(() => integration.rename(language())).catch((e) => console.error('could not rename the menu entry:', e.message)), 4000);   // after the start
  });
}
