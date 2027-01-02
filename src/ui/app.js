import { CATEGORIES } from '/shared/categories.js';
import { MINUTES, openFor } from '/shared/vault-time.js';
import { badName, looksPath } from '/shared/names.js';
import { health, advise, changes } from '/shared/advice.js';
import { t, num, bytes, percent, date, setup, languageOf, spanish } from './i18n.js';
import * as charts from './charts.js';
import { VList, ROW } from './vlist.js';
import { KEYS, KEY_GROUPS, KEY_ROWS, keyUses, keyCap, keyName } from './keys.js';
import { blueprint, loader, seeker, chest, kept, rising, tucking, farewell } from './loader.js';

const $ = (s) => document.querySelector(s);
const host = window.host;
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) { if (k in e && k !== 'role' && !k.startsWith('aria')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v); }
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
const PATHS = {
  less: 'M12 5v14M6 13l6 6 6-6', spark: 'M12 3l1.9 5.6L19.5 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 16v5M16.500 18.500h5', pulse: 'M3 12h4l3-8 4 16 3-8h4', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2', phone: 'M8 3h8v18H8zM11 18h2', twins: 'M8 8h12v12H8zM4 16V4h12',
  check: 'M5 12.5l4.5 4.5L19 7.5', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01', hidden: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM5 20L19 4', unlocked: 'M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 6.8-1.2M12 14.5v2', out: 'M12 15V4M8 8l4-4 4 4M4 13v6h16v-6', scan: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
  tiles: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M4 6h16M4 12h16M4 18h16', back: 'M19 12H5M11 6l-6 6 6 6', star: 'M12 4l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z', up: 'M12 19V5M6 11l6-6 6 6', vault: 'M4 11V8.5A3.5 3.5 0 0 1 7.5 5h9A3.5 3.5 0 0 1 20 8.5V11M3.5 11h17v8.5h-17zM10.5 11v3.500h3V11', padlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', more: 'M5 12h.01M12 12h.01M19 12h.01', chevron: 'M9 6l6 6-6 6',
  look: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16M12 8h5.5M12 12h8M12 16h5.5', keyboard: 'M3 7h18v10H3zM7 10.5h.01M11 10.5h.01M15 10.5h.01M8 14h8', disk: 'M4 6h16v12H4zM4 14h16M16.5 16h.01', down: 'M7 10l5 5 5-5', eject: 'M12 5l7 8H5zM5 18h14', play: 'M8 5.5v13l10.500-6.500z', close: 'M6 6l12 12M18 6L6 18', computer: 'M3 5h18v11H3zM9 20h6M12 16v4', camera: 'M3 8h4.5L9 5.5h6L16.500 8H21v11H3zM12 9.500a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400zM18 10.800h.01', reader: 'M6 3.5h8.500L19 8v12.500H6zM9.500 7v3M12.500 7v3M15.500 9v2', stick: 'M8 9h8v9.500a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM9.500 9V3.500h5V9M11.300 6h.01M12.700 6h.01', outer: 'M5 4h14v16H5zM5 15h14M15.500 17.500h.01M8.500 17.500h3', network: 'M9 3.500h6v5H9zM3.500 15.500h6v5h-6zM14.500 15.500h6v5h-6zM12 8.500V12M6.500 15.500V12h11v3.500', plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4', open: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5', folderPlus: 'M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM12 10.5v5M9.5 13h5', reveal: 'M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  erase: 'M6 6l12 12M18 6L6 18', info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11.5v4.500M12 8.200h.01', github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12z', pin: 'M9 3h6l-.8 6.5 3.3 3.5v2h-11v-2l3.3-3.5zM12 15v6', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', leave: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5', restore: 'M4 5v5h5M4.500 10a8 8 0 1 1-.4 4.500', copy: 'M9 9h10v11H9zM5 15V4h10', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', enter: 'M5 12h13M12 6l6 6-6 6', save: 'M12 4v11M7 11l5 5 5-5M5 20h14', window: 'M4 5h16v14H4zM4 9h16', file: 'M6 3h8l4 4v14H6zM14 3v4h4', link: 'M10 14l4-4M8 11l-2 2a3.5 3.5 0 0 0 5 5l2-2M16 13l2-2a3.5 3.5 0 0 0-5-5l-2 2',
};
function icon(name, cls = 'i') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls === 'i' ? 'i' : 'i ' + cls); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name]); s.append(p); return s;
}

// ---------- engine connection ----------
let port, seq = 0; const waiting = new Map();
const connected = new Promise((ok) => addEventListener('message', (e) => {
  if (e.data !== 'engine-port' || e.source !== window) return;
  port = e.ports[0];
  port.onmessage = ({ data: m }) => {
    if (m.event) return events[m.event]?.(m);
    const w = waiting.get(m.id); waiting.delete(m.id);
    if (w) m.error !== undefined ? w[1](new Error(m.error)) : w[0](m.result);
  };
  ok();
}));
const ask = async (method, args) => { await connected; return new Promise((a, b) => { const id = ++seq; waiting.set(id, [a, b]); port.postMessage({ id, method, args }); }); };

// ---------- state ----------
let cfg, info;
const S = { root: null, rootPath: '', focus: 0, scanning: false, sel: new Map(), cursor: -1, anchor: -1, tab: 'folders', sort: null, desc: true, only: -1, open: new Set(), rows: [], focusInfo: null, dupes: null, partial: false };
const TABS = ['folders', 'largest', 'kinds', 'ages', 'dupes', 'empties'];
const VIEWS = ['tree', 'pie', 'treemap', 'sunburst', 'bubbles', 'layers'];
const base = (n) => n.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || n;   // the root's name is its whole path
const value = (d) => (cfg.metric === 'count' ? (d.dir ? d.files : 1) : cfg.metric === 'size' ? d.size : d.alloc);
const show = (v) => (cfg.metric === 'count' ? num(v) : bytes(v));
const save = async (patch) => { Object.assign(cfg, patch); await host.call('settings', patch); };

// ---------- loading ----------
const waitBox = (text, size) => el('div', { class: 'wait', role: 'status' }, loader(size), el('span', { textContent: text }));
function busy(big, small = '') {
  const b = $('#busy'); b.hidden = big === null; if (big === null) return;
  if (!b.children.length) b.append(seeker(220), el('strong'), el('span'));
  b.children[1].textContent = big; b.children[2].textContent = small;
}
// A folder opened from the file manager starts with the magnifying glass going through it. The scan runs underneath
// and is never held back; any click or key skips the picture.
function lookInside(folder) {
  $('#seek')?.remove(); if (!cfg.splash || calm()) return;
  const box = el('div', { id: 'seek', role: 'status' }, seeker(300), el('strong', { textContent: t('looking', base(folder)) }), el('span'));
  const end = () => { if (box.classList.contains('out')) return; box.classList.add('out'); setTimeout(() => box.remove(), 420); removeEventListener('keydown', end); };
  document.body.append(box); box.onmousedown = end; addEventListener('keydown', end); setTimeout(end, 2000);
}
// Show the loader over the diagram only if the answer takes long enough to notice.
async function patiently(promise) { const timer = setTimeout(() => { if (!S.scanning) { $('#busy').className = 'wait'; busy(t('loading')); } }, 180); try { return await promise; } finally { clearTimeout(timer); if (!S.scanning) busy(null); } }

// ---------- scanning ----------
const events = {
  progress(m) {
    const seen = m.root.files + m.root.dirs; if (seen !== S.seen) { S.seen = seen; S.since = Date.now(); if (S.waits) { S.waits = false; $('#notice').hidden = true; } }
    else if (info.platform === 'darwin' && !S.waits && Date.now() - S.since > 3000) { S.waits = true; $('#notice').replaceChildren(el('span', { textContent: t('macWaits') })); $('#notice').hidden = false; }
    S.root = m.root; status(m.ms); busy(t('filesN', num(m.root.files)), bytes(m.root.alloc)); if (m.root.alloc > 0) $('#busy').classList.add('corner');
    reading(); if (!S.live) { S.live = true; refresh(false).finally(() => { S.live = false; if (S.scanning && S.next) openNext(); }); }
  },
  // A disk was connected, or is gone.
  disks(m) {
    vols = m.list; diskButton(); fillDisks(); if (!S.rootPath) { if (going.size) redraw = true; else drawDisks(m.list, true); } m.removed = m.removed.filter((v) => !going.has(v.device?.id)); const name = (v) => (v.device?.reader && !v.name ? t('memoryCard') + ' (' + v.path.replace(/\\$/, '') + ')' : v.name || v.device?.name ? (v.device?.name || v.name) + ' (' + v.path.replace(/\\$/, '') + ')' : v.path.replace(/\\$/, ''));
    if (m.added.length || m.removed.length) { const once = (l) => [...Map.groupBy(l, (v) => v.device?.id ?? v.path).values()].map((g) => (g[1] ? g[0].device.name || name(g[0]) : name(g[0]))); toast([...once(m.added).map((n) => t('diskIn', n)), ...once(m.removed).map((n) => t('diskOut', n))].join('. ')); }
  },
  dupes(m) { const n = $('#dupebar'); if (n) { n.firstChild.style.width = percentWidth(m.read / (m.total || 1)); $('#dupestage').textContent = t('dupes' + m.stage); } },
};
const percentWidth = (x) => Math.max(0, Math.min(100, x * 100)).toFixed(2) + '%';

// `view`: go straight to the analysis ('look') or to what could go ('clean').
async function start(root, view = null) {
  if (S.deleting) return toast(t('deleteFirst'));   // the ids being deleted belong to this scan
  closeGo();
  if (visit && visit.root !== root) visit = null;
  S.next = view ?? (S.rootPath === root ? S.check?.view : null) ?? null; closeCheck(); S.history = S.bin = null;
  const token = S.token = {}, keep = visit ? (visit.fresh ? 'put' : 'hold') : undefined; if (visit) visit.fresh = false;
  Object.assign(S, { rootPath: root, focus: 0, scanning: true, only: -1, root: null, focusInfo: null, dupes: null, partial: false, ms: 0, resultsOf: null, seen: -1, since: Date.now(), waits: false, closed: false });
  past = []; ahead = []; S.sel.clear(); S.anchor = -1; S.open.clear(); S.rows = []; counted = 0; S.cascaded = ''; $('#search').value = ''; if (S.tab === 'results') S.tab = 'folders';
  $('#start').hidden = true; $('#work').hidden = false; $('#notice').hidden = true;
  visitBar(); controls(); tabs(); status(0); chart = null; shown = {}; blank(); countTurn++; $('#total strong').textContent = ''; $('#total span').textContent = ''; for (const b of $('#corebar').children) b.style.flexGrow = 0; $('#corekey').replaceChildren(); $('#picked').replaceChildren();
  $('#busy').className = 'wait'; busy(t('scanning'), root); message(t('scanning'), true);
  try {
    const recent = await host.call('scanned', root); if (!recent) throw new Error(t('notFolder')); cfg.recent = recent;
    if (token !== S.token) return;
    const omit = await host.call('vault-omit'); if (token !== S.token) return;
    const r = await ask('scan', { root, threads: cfg.threads, exclude: cfg.exclude, omit, keep, asks: cfg.macAsk });
    if (token !== S.token) return;
    Object.assign(S, { scanning: false, root: r.root, ms: r.ms, partial: r.cancelled, closed: r.closed });
    busy(null); notice(); controls(); status(); remember(token); reading(); await refresh(true); if (token !== S.token) return; if (S.next) openNext();
  } catch (e) {
    if (token !== S.token) return;
    S.scanning = false; busy(null); await (visit ? leaveVisit() : goHome()); toast(t('scanError', reason(e)));
  }
}
// Why something failed. The system says it in English, so the usual reasons have their own words.
function reason(e) {
  const why = /EACCES|EPERM/.test(e.message) ? 'whyDenied' : /ENOENT/.test(e.message) ? 'whyGone' : /EBUSY/.test(e.message) ? 'whyBusy' : /ENOSPC/.test(e.message) ? 'whyFull' : e.message === 'not a folder' ? 'notFolder' : null;
  return why ? t(why) : e.message;
}
// Folders that came out of the vault, or went in, with a scan on screen: only they are read, and the rest stays where it is.
async function amend(shown, hidden = []) {
  visitBar(); if (!S.rootPath) return; const token = S.token;
  const r = await host.call('vault-omit').then((omit) => ask('amend', { shown, hidden, focus: S.focus, omit, exclude: cfg.exclude, threads: cfg.threads })).catch(() => null);
  if (token !== S.token || !r?.changed) return;
  S.root = r.root; S.dupes = null; S.cursor = -1; if (hidden.length) S.sel.clear(); if (r.focus !== S.focus) { S.focus = r.focus; past = []; ahead = []; }
  status(); refresh(false);
}
// Going to look at a folder of the vault: what was on screen waits, and one click brings it back as it was.
let visit = null;
async function visitKept(d) {
  if (S.deleting) return toast(t('deleteFirst'));
  closeDialog(); if (S.rootPath === d.at) return;
  let from = visit?.from; const fresh = !visit;
  if (fresh && S.rootPath) {
    const at = S.focus ? await ask('path', { ids: [S.focus] }).catch(() => []) : [];
    from = { root: S.rootPath, whole: !S.scanning && !!S.root, path: at[0], focus: S.focus, past, ahead, open: new S.open.constructor(S.open), info: S.root, ms: S.ms, partial: S.partial, tab: S.tab, found: S.tab === 'results' ? S.resultsOf : null };
  }
  visit = { name: d.name, root: d.at, from: from ?? null, fresh, out: d.plain };
  start(d.at);
}
const visitStale = (out) => { if (visit?.from) visit.from.whole = false; if (visit && out === visit.root) visit.out = true; };   // something changed on the disk: scan again on the way back
function visitBar() {
  const bar = $('#visit'); bar.hidden = !visit; if (!visit) return bar.replaceChildren();
  const { from, name } = visit, to = from && base(from.path ?? from.root.replace(/(.)[\\/]$/, '$1'));
  bar.replaceChildren(icon(visit.out ? 'reveal' : 'vault'), el('span', { title: visit.root }, el('b', { textContent: name }), !visit.out && el('em', { textContent: t('visiting') })), el('button', { title: from ? from.path ?? from.root : '', onclick: leaveVisit }, icon('back'), el('span', { textContent: from ? t('backTo', to || from.root) : t('backHome') })));
}
async function leaveVisit() {
  if (!visit) return; if (S.deleting) return toast(t('deleteFirst'));
  closeCheck(); S.next = null; const { from } = visit; visit = null; if (!from) return goHome();
  const token = S.token = {};
  if (from.whole) {
    const recent = await host.call('scanned', from.root), root = recent && await ask('back'); if (token !== S.token) return;
    if (root) {
      cfg.recent = recent; S.sel.clear(); past = from.past; ahead = from.ahead; counted = 0; chart = null; shown = {}; $('#search').value = from.found ?? '';
      Object.assign(S, { rootPath: from.root, focus: from.focus, open: from.open, tab: from.tab, rows: [], cursor: -1, scanning: false, only: -1, root, focusInfo: null, dupes: null, resultsOf: from.found, partial: from.partial, ms: from.ms, cascaded: '', bin: null });
      busy(null); visitBar(); notice(); controls(); tabs(); status(); remember(token); return refresh(true);
    }
  }
  await start(from.root); if (!(from.path || from.found) || S.scanning || S.rootPath !== from.root) return;
  const id = await ask('locate', { path: from.path ?? from.root }).catch(() => 0); if (S.rootPath !== from.root || S.focus) return;
  if (id) focusOn(id, true); if (from.found) query(from.found);
}
async function goHome() {
  closeCheck(); closeGo();
  diskAsk++; MENU.hidden = true; visit = null; S.token = null; S.scanning = false; ask('stop'); ask('forget'); await host.call('home');
  S.rootPath = ''; $('#work').hidden = true; $('#start').hidden = false; controls(); status();
  $('#volumes').replaceChildren(waitBox(t('loading'), 130));
  const list = vols = await ask('volumes'); if (!S.rootPath) drawDisks(list);
  drawRecent();
}
function drawRecent() {
  const rec = cfg.recent.filter((r) => !vols.some((v) => bare(v.path) === bare(r))).slice(0, 5);   // the disks are in the list above
  $('#recent').replaceChildren(...(rec.length ? [el('h2', { textContent: t('recent') }), ...rec.map((r) => el('button', { textContent: r, title: r, onclick: () => start(r) }))] : []));
}
let diskTurn = 0;
const TINY = 512 * 2 ** 20;   // what a camera shows next to its cards: its own programs
const named = (v) => v.name && !(v.device?.camera && v.total < TINY) ? v.name : v.device?.camera ? (v.total < TINY ? t('camTools') : t('cardN', v.device.slot + 1)) : v.device?.reader ? t('memoryCard') : info.platform === 'win32' ? t({ 2: 'removableDisk', 4: 'networkDisk', 5: 'discDrive' }[v.kind] ?? 'localDisk') : '';   // as the Explorer calls a disk without a name
// The devices being let go, by their id: 'leaving', 'free' or why not. The list waits for them, so that nothing jumps while they go.
const going = new Map(); let redraw = false;
// A reader can stay when its card goes, so the person says which. `choosing`: the reader being asked about; `entire`: those going with their card.
let choosing = null; const entire = new Set();
function choose(id, back) {
  choosing = id; for (const c of document.querySelectorAll('.device')) { const w = c.querySelector('.which'); if (!w) continue; const on = c.dataset.id === id; w.hidden = !on; c.querySelector('.eject').setAttribute('aria-expanded', String(on)); if (on) w.querySelector('button').focus(); }
  if (back) cardOf(back)?.querySelector('.eject').focus();
}
// The list may be drawn again meanwhile, so the card is looked for each time.
const cardOf = (id) => [...document.querySelectorAll('.device')].find((c) => c.dataset.id === id);
function sayState(card, id) {
  const s = going.get(id), off = s === 'leaving' || s === 'free'; if (!card || !s) return;
  card.dataset.state = s; card.querySelector('.say').textContent = t(off ? { leaving: 'ejecting', free: 'ejected' }[s] + (entire.has(id) ? '' : card.dataset.holds ?? '') : 'eject_' + s); card.querySelector('.rows').inert = off; card.querySelector('.eject').disabled = off;
}
async function letGo(id, verb, whole = false) {
  if (going.has(id)) return; choose(null); entire[whole ? 'add' : 'delete'](id); const turnTo = (s) => { going.set(id, s); sayState(cardOf(id), id); }; turnTo('leaving');
  const [bad] = await Promise.all([host.call(verb, whole ? { id, whole } : id).catch(() => 'failed'), new Promise((r) => setTimeout(r, 1100))]);   // long enough to be seen
  if (bad) { turnTo(bad === 'missing' ? 'failed' : bad); going.delete(id); if (bad === 'missing') toast(t('unmount_missing')); else if (document.activeElement === document.body) cardOf(id)?.querySelector('.eject').focus(); }
  else { turnTo('free'); await new Promise((r) => setTimeout(r, 2200)); cardOf(id)?.classList.add('gone'); await new Promise((r) => setTimeout(r, calm() ? 0 : 420)); going.delete(id); redraw = true; }
  if (redraw && !going.size) { redraw = false; const list = await ask('volumes').catch(() => vols); vols = list; if (!S.rootPath && !going.size) drawDisks(list); }
}
async function drawDisks(list, again) {
  const mine = ++diskTurn, { off, on } = info.platform === 'linux' ? await host.call('blocks') : { off: [], on: [] }; if (mine !== diskTurn || S.rootPath) return;
  // A disk just plugged in takes a moment to say what it holds.
  if (again) setTimeout(() => { if (mine === diskTurn && !S.rootPath) { if (going.size) redraw = true; else ask('volumes').then((l) => { if (mine === diskTurn && !S.rootPath) drawDisks(vols = l); }, () => {}); } }, 1500);
  const cur = document.activeElement, path = cur?.closest('#volumes') && cur.dataset.path;
  const mount = (d, name) => async (e) => {
    const b = e.currentTarget; b.disabled = true; b.classList.add('working');
    const bad = await host.call('mount', d.device).catch(() => 'failed'); b.disabled = false; b.classList.remove('working'); if (bad) toast(t('mount_' + bad, name));
  };
  const row = (v) => el('button', { class: 'vol' + (v.device?.camera && v.total < TINY ? ' small' : ''), 'data-path': v.path, onclick: () => start(v.path) },
    el('b', { textContent: bare(v.path) }), el('span', { class: 'name', textContent: v.name === bare(v.path) ? '' : named(v) }), el('span', { class: 'room', textContent: t('free', bytes(v.free), bytes(v.total)) }),
    el('span', { class: 'meter' }, Object.assign(el('i'), { className: v.free / v.total < 0.1 ? 'full' : '', style: `width:${percentWidth(1 - v.free / v.total)}` })));
  const card = (cls, sign, title, kind, rows, out) => {
    const c = el('section', { class: 'device ' + cls, 'aria-label': title }, el('header', {}, el('span', { class: 'sign' }, icon(sign), out && el('i', { class: 'orbit' }), out && icon('check', 'done')), el('div', { class: 'who' }, el('h2', { textContent: title }), el('span', { class: 'say', role: out && 'status', textContent: kind })),
      out && el('button', { class: 'plain eject', 'data-path': 'eject ' + out.id, 'aria-label': t(out.word) + ': ' + title, ...(out.apart && { 'aria-expanded': String(choosing === out.id) }), onclick: () => (!out.apart ? letGo(out.id, out.verb) : choosing === out.id ? choose(null, out.id) : choose(out.id)) }, icon('eject'), t(out.word))),
      out?.apart && el('div', { class: 'which', role: 'group', 'aria-label': t('whichOut'), hidden: choosing !== out.id, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); choose(null, out.id); } } }, el('p', { textContent: t('whichOut') }),
        ...[['wholeReader', 'plug', true], ['onlyCard', 'reader', false]].map(([k, i, whole]) => el('button', { class: 'plain', 'data-path': k + out.id, onclick: () => letGo(out.id, out.verb, whole) }, icon(i), t(k)))), el('div', { class: 'rows' }, ...rows));
    if (out) { c.dataset.id = out.id; if (out.reader) c.dataset.holds = 'Card'; sayState(c, out.id); } return c;
  };
  // What can be unplugged is apart from what cannot: one card for each thing that the person has in the hand.
  const held = new Map(), here = [], net = [];
  for (const v of list) {
    const d = on.find((x) => x.path === v.path), g = v.device ?? (d && { id: d.device, name: v.name || bare(v.path), linux: true });
    if (g) held.set(g.id, [...(held.get(g.id) ?? []), { ...v, device: g }]); else (v.kind === 4 ? net : here).push(v);
  }
  const mainOnes = [here.length && card('here', 'computer', t('hereGroup'), '', here.map(row)), net.length && card('net', 'network', t('netGroup'), '', net.map(row))].filter(Boolean);
  const outer = [...held.values()].sort((a, b) => !!b[0].device.camera - !!a[0].device.camera).map((l) => { const d = l[0].device, big = l.some((v) => v.kind === 3); l.sort((a, b) => d.camera ? (a.device.slot ?? 0) - (b.device.slot ?? 0) : 0);
    const kind = t(d.camera ? 'kindCamera' : d.reader ? 'kindReader' : d.image ? 'kindImage' : big ? 'kindOuter' : info.platform === 'win32' ? 'kindStick' : 'kindOuter'); return card(d.camera ? 'camera' : 'outer', d.camera ? 'camera' : d.reader ? 'reader' : big ? 'outer' : 'stick', d.name || kind, d.name ? kind : '', l.map(row), { id: d.id, reader: d.reader, apart: d.apart, verb: d.linux ? 'unmount' : 'eject', word: d.linux ? 'unmount' : 'eject' }); });
  if (off.length) outer.push(card('off', 'plug', t('notMounted'), '', off.map((d) => { const name = d.name || d.device; return el('div', { class: 'vol off' }, el('b', { textContent: name }), el('span', { class: 'name', textContent: d.name ? d.device : '' }), el('span', { class: 'room', textContent: bytes(d.size) + ', ' + d.type }), el('button', { class: 'plain', 'data-path': d.device, onclick: mount(d, name) }, icon('plug'), t('mount'))); })));
  $('#start').classList.toggle('both', outer.length > 0);
  $('#volumes').replaceChildren(el('div', { class: 'side' }, ...mainOnes), ...(outer.length ? [el('div', { class: 'side' }, ...outer)] : []));
  if (path) [...$('#volumes').querySelectorAll('[data-path]')].find((b) => b.dataset.path === path)?.focus();
}
function notice() {
  const n = $('#notice'), d = S.root.deniedCount;
  const parts = [];
  if (S.partial) parts.push(el('span', { textContent: t('stopped') }), el('button', { textContent: t('rescan'), onclick: () => start(S.rootPath) }));
  else if (d && S.closed && !cfg.macAsk) parts.push(el('span', { textContent: t('macClosed', num(d)) }), el('button', { textContent: t('macOpen'), onclick: () => host.call('mac-access') }), el('button', { textContent: t('macAskMe'), onclick: async () => { await save({ macAsk: true }); start(S.rootPath); } }));
  else if (d) { parts.push(el('span', { textContent: t('denied', num(d)) + (info.platform === 'darwin' ? '. ' + t('macDenied') : '') })); if (info.platform === 'win32') parts.push(el('button', { textContent: t('elevate'), onclick: () => host.call('elevate') })); }
  n.replaceChildren(...parts); n.hidden = !parts.length;
}

// ---------- refresh everything that depends on the current folder ----------
let turn = 0;
async function refresh(animate) {
  if (!S.rootPath) return;
  const mine = ++turn;
  try {
    const metric = cfg.metric;
    const [desc, kinds, trail] = await Promise.all([ask('describe', { id: S.focus }), ask('kinds', { id: S.focus, metric }), ask('trail', { id: S.focus })]);
    if (mine !== turn) return;
    S.focusInfo = desc; S.kinds = kinds; if (S.only >= 0 && !kinds.cats[S.only].value) S.only = -1;
    status();
    summary(); crumbs(trail); picked(); if (S.check) return await drawCheck();
    await Promise.all([lists(), diagram(animate)]);
  } catch (e) { if (mine !== turn) return; if (e.message === 'gone' && S.focus) { S.focus = 0; return refresh(animate); } if (e.message !== 'nothing scanned') console.error(e); }
}
// Back and forward, as in a browser, among the folders visited in this scan.
let past = [], ahead = [];
async function travel(back) {
  const [from, to] = back ? [past, ahead] : [ahead, past], token = S.token;
  while (from.length) {
    const id = from.pop(); if (id === S.focus) continue;
    try { await ask('trail', { id }); } catch { continue; }   // deleted since then
    if (token !== S.token) return;
    to.push(S.focus); return focusOn(id, true);
  }
  if (back && visit) leaveVisit();
}
function focusOn(id, travelling) {
  if (id === S.focus) return;
  closeCheck(); if (!travelling) { past.push(S.focus); ahead = []; }
  S.focus = id; S.sel.clear(); S.cursor = -1; S.dupes = null; S.resultsOf = null;
  if (S.tab === 'results') { S.tab = 'folders'; $('#search').value = ''; tabs(); }
  refresh(true);
}
// The folder's own name stays readable; the path before it gives way first.
function rootLabel(p) { const full = p.replace(/\\$/, ''), name = base(full), before = full.slice(0, full.length - name.length); return [before && el('span', { class: 'pre', textContent: before }), el('span', { class: 'own', textContent: name || full })]; }
function crumbs(trail) {
  const parts = trail.flatMap((p, i) => [i ? el('i', { textContent: '/' }) : null, el('button', { title: p.name, onclick: () => focusOn(p.id), oncontextmenu: (e) => { e.preventDefault(); placeMenu(e, p); } }, ...(i ? [p.name] : rootLabel(p.name)))]).filter(Boolean);
  $('#trail').replaceChildren(...parts); S.trail = trail; fold(); S.parent = trail.at(-2)?.id ?? -1; $('#up').disabled = S.parent < 0;
}
// With no room for every name, the folders in the middle go behind one button, the farthest first, so that the rest can be read.
// The start of the path goes there last, for the folder in view to keep its name.
function fold() {
  const box = $('#trail'), trail = S.trail ?? []; box.querySelector('.folded')?.remove(); for (const e of box.children) e.hidden = false; $('#goto').classList.remove('tight'); if (trail.length < 2) { const b = box.firstElementChild; if (b && [b, ...b.children].some((x) => x.scrollWidth > x.clientWidth + 1)) $('#goto').classList.add('tight'); return; }
  const names = [...box.querySelectorAll('button')], gaps = [...box.querySelectorAll('i')], cut = (b) => b.scrollWidth > b.clientWidth + 1; let n = 0;
  $('#goto').classList.remove('tight'); if (names.some(cut)) $('#goto').classList.add('tight');   // the path needs the room more than the words on the button
  const more = el('button', { class: 'folded', textContent: '…', title: t('foldedPath'), 'aria-label': t('foldedPath'), 'aria-haspopup': 'menu', onclick: () => { const r = more.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 6 }, trail.slice(names[0].hidden ? 0 : 1, n + 1).map((p) => ['reveal', base(p.name.replace(/\\$/, '')) || p.name, () => focusOn(p.id)])); } });
  while (n < trail.length - 2 && names.slice(n + 1).some(cut)) { n++; names[n].hidden = true; if (n === 1) gaps[0].after(more); else gaps[n - 1].hidden = true; }
  if (cut(names.at(-1))) { names[0].hidden = true; if (n) gaps[0].hidden = true; else gaps[0].before(more); }
}
new ResizeObserver(fold).observe($('#path'));   // its room also changes without the window
let counted = 0, countTurn = 0;
function countTo(v) {
  const out = $('#total strong'), from = counted, mine = ++countTurn, t0 = performance.now(); counted = v;
  if (calm() || from === v) { out.textContent = show(v); return; }
  const step = () => { if (mine !== countTurn) return; const k = Math.min(1, (performance.now() - t0) / 480); out.textContent = show(from + (v - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
  step();
}
function summary() {
  const d = S.focusInfo, total = value(d);
  countTo(total);
  $('#total span').textContent = t('filesN', num(d.files)) + ', ' + t('foldersN', num(d.dirs));
  const cats = S.kinds.cats.map((c, i) => ({ ...c, i })).filter((c) => c.value > 0);
  const pick = (i) => { if (S.check) { S.only = i; return leaveCheck('largest'); } S.only = S.only === i ? -1 : i; summary(); paint(); if (S.tab === 'largest') lists(); };
  $('#core').classList.toggle('filtering', S.only >= 0);
  const tip = (c) => ({ onmousemove: (e) => tooltip(e, t(c.name), `${show(c.value)}, ${percent(c.value / total)}`), onmouseleave: () => tooltip() });
  const bar = $('#corebar');
  if (!bar.children.length) bar.append(...CATEGORIES.map((_, i) => el('button', { style: `flex:0 1 0;--c:var(--c${i});background:var(--c${i})` })));
  S.kinds.cats.forEach((c, i) => { const b = bar.children[i]; b.style.flexGrow = c.value / (total || 1); b.hidden = !c.value; b.className = S.only === i ? 'on' : ''; b.ariaLabel = `${t(c.name)} ${percent(c.value / total)}`; b.onclick = () => pick(i); Object.assign(b, tip(c)); });
  // The heaviest first: where the names do not all fit, the ones left out weigh the least.
  $('#corekey').replaceChildren(...cats.toSorted((a, b) => b.value - a.value).map((c) => el('button', { class: S.only === c.i ? 'on' : '', 'aria-pressed': String(S.only === c.i), onclick: () => pick(c.i) }, el('i', { class: 'dot', style: `background:var(--c${c.i})` }), t(c.name), el('span', { textContent: show(c.value) }))));
}

// ---------- left pane ----------
function tabs() {
  const list = S.resultsOf !== null && S.tab === 'results' ? ['results', ...TABS] : TABS;
  setTabs('#tabs', list.map((k) => el('button', { role: 'tab', tabIndex: k === S.tab ? 0 : -1, textContent: t(k), 'aria-selected': String(k === S.tab), onclick: () => { if (k !== S.tab) unselect(); S.tab = k; S.cursor = -1; if (k !== 'results') $('#search').value = ''; tabs(); lists(); } })));
}
// Rebuilding the tabs must not take the focus away from someone moving through them with the keyboard.
function setTabs(id, kids) { const kept = $(id).contains(document.activeElement) && document.activeElement.matches(':focus-visible'); $(id).replaceChildren(...kids); if (kept) $(id).querySelector('[aria-selected=true]')?.focus(); }
for (const id of ['#tabs', '#viewtabs']) $(id).addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); const b = [...$(id).children], i = b.findIndex((x) => x.ariaSelected === 'true'); b[(i + d + b.length) % b.length].click(); });
const kindIcon = (d) => Object.assign(icon(d.link || d.twin ? 'link' : d.dir ? 'reveal' : 'file', 'k'), { style: `color:${d.dir ? 'var(--accent)' : `var(--c${d.cat})`}` });
let vlist = null, listTurn = 0;

function frame(kind, columns, extra = []) {
  const head = el('div', { class: 'head' }, ...columns.map(([key, label, sortable, cls]) => el('button', { textContent: label, class: cls, 'aria-sort': S.tab === 'folders' && key === sortKey() ? (S.desc ? 'descending' : 'ascending') : undefined, tabIndex: sortable ? 0 : -1, onclick: () => { if (!sortable) return; if (sortKey() === key) S.desc = !S.desc; else { S.sort = key; S.desc = key !== 'name'; } lists(); } })));
  const box = el('div', { tabIndex: 0, role: 'treegrid', 'aria-label': t(S.tab), 'aria-multiselectable': 'true' });
  const scroll = vlist?.box.isConnected && vlist.tab === S.tab && vlist.focus === S.focus ? vlist.box.scrollTop : 0;
  vlist?.watch.disconnect();
  $('#list').className = kind;
  $('#list').replaceChildren(...extra, head, box);
  vlist = new VList(box, kind === 'full' ? treeRow : flatRow);
  vlist.tab = S.tab; vlist.focus = S.focus; vlist.keep = scroll;
  wire(box);
}
const sortKey = () => S.sort ?? (cfg.metric === 'count' ? 'files' : cfg.metric);
const fill = (items) => {
  S.rows = items; vlist.set(items); vlist.box.scrollTop = vlist.keep; vlist.paint();
  const key = S.tab + S.focus + S.rootPath + (S.resultsOf ?? '');
  if (S.cascaded !== key) { S.cascaded = key; const box = vlist.box; box.classList.add('enter'); [...vlist.inner.children].forEach((r, i) => r.style.setProperty('--i', i)); setTimeout(() => box.classList.remove('enter'), 700); }
};
const message = (text, ...more) => { vlist?.watch.disconnect(); vlist = null; S.rows = []; $('#list').className = ''; if (more[0] === true) return $('#list').replaceChildren(waitBox(text, 120)); $('#list').replaceChildren(el('div', { class: 'note' }, el('p', { textContent: text }), ...more)); };
const flatCols = () => [['name', t('name')], ['alloc', t(cfg.metric === 'size' ? 'size' : 'alloc')], ['mtime', t('modified')]];

let listing;   // the last drawing of the list asked for
function lists() { return listing = drawLists(); }
async function drawLists() {
  const mine = ++listTurn, id = S.focus, metric = cfg.metric, stale = () => mine !== listTurn;
  const flat = async (promise, none, extra) => { const timer = setTimeout(() => { if (!stale()) message(t('loading'), true); }, 180); let rows; try { rows = await promise; } finally { clearTimeout(timer); } if (stale()) return; if (!rows.length) return message(none); frame('flat', flatCols(), extra); fill(rows); };
  if (S.tab === 'folders') {
    const out = [];
    const add = async (dir, level, whole) => {
      const { rows, total } = await ask('rows', { id: dir, sort: sortKey(), desc: S.desc });
      for (const r of rows) { out.push({ ...r, level, whole }); if (r.dir && S.open.has(r.id)) await add(r.id, level + 1, value(r)); }
      if (total > rows.length) out.push({ note: t('truncated', num(total - rows.length)), level });
    };
    await add(id, 0, value(S.focusInfo));
    if (stale()) return;
    if (!out.length) return S.scanning ? message(t('scanning'), true) : message(t('emptyHere'), el('button', { class: 'plain', onclick: () => makeFolder(id) }, icon('folderPlus'), t('newFolder')));
    const m = metric === 'size' ? 'size' : 'alloc';
    frame('full', [['name', t('name'), 1], [m, t(m), 1], ['share', t('share')], ['files', t('files'), 1, 'c-files'], ['mtime', t('modified'), 1, 'c-date']]);
    fill(out);
  } else if (S.tab === 'largest') await flat(ask('largest', { id, metric, cat: S.only }), t('nothing'));
  else if (S.tab === 'results' && looksPath(S.resultsOf, info.platform)) await pathResults(mine);
  else if (S.tab === 'results') { const r = await ask('search', { id, text: S.resultsOf, metric, step: cfg.units === 'decimal' ? 1000 : 1024 }); const more = r.found - r.rows.length; await flat(Promise.resolve(more > 0 ? [...r.rows, { note: t('truncated', num(more)) }] : r.rows), t('nothing'), [el('div', { class: 'sub', textContent: t('found', num(r.found)) })]); } else if (S.tab === 'kinds') {
    const total = value(S.focusInfo) || 1, exts = S.kinds.exts;
    if (!exts.length) return message(t('emptyHere'));
    frame('flat', [['name', t('kinds')], ['alloc', t(cfg.metric === 'size' ? 'size' : 'alloc')], ['files', t('files')]]);
    fill(exts.map((e) => ({ ext: e, share: e.value / total, top: e.value / (exts[0].value || 1) })));
  } else if (S.tab === 'ages') {
    const r = await ask('ages', { id, metric }); if (stale()) return;
    const max = Math.max(...r.buckets.map((b) => b.value), 1);
    const bars = el('div', { class: 'bars' }, ...r.buckets.map((b, i) => el('div', { onmousemove: (e) => tooltip(e, t('age' + i), `${show(b.value)}, ${t('filesN', num(b.files))}`), onmouseleave: () => tooltip() }, el('span', { textContent: t('age' + i) }), el('span', {}, b.value > 0 && el('i', { style: `width:${percentWidth(b.value / max)};background:var(--a${i})` })), el('span', { textContent: show(b.value) }))));
    frame('flat', flatCols(), [bars, el('div', { class: 'sub', textContent: t('oldFiles') })]); fill(r.old);
  } else if (S.tab === 'empties') { if (S.scanning) return message(t('scanning'), true); await flat(ask('empties', { id }), t('noEmpties')); } else if (S.tab === 'dupes') {
    if (S.scanning) return message(t('scanning'), true);
    if (!S.dupes) return message(t('dupesText', bytes(cfg.dupMinMb * 1048576), base(S.focusInfo.name)), el('button', { class: 'primary', textContent: t('findDupes'), onclick: findDupes }));
    if (S.dupes === 'busy') return message('', loader(120), el('p', { id: 'dupestage', textContent: t('dupes1') }), el('p', { id: 'dupebar', class: 'meter' }, el('i', { style: 'width:0' })), el('button', { class: 'plain', textContent: t('stop'), onclick: () => ask('stopDuplicates') }));
    if (!S.dupes.length) return message(t('noDupes', bytes(cfg.dupMinMb * 1048576)));
    const items = S.dupes.flatMap((g) => [{ group: g }, ...g.files]);
    frame('flat', flatCols(), [el('div', { class: 'bar-row' }, el('span', { textContent: t('wasted', bytes(S.dupes.reduce((a, g) => a + g.wasted, 0))) }), el('button', { class: 'plain', textContent: t('selectCopies'), onclick: () => { S.sel.clear(); for (const g of S.dupes) for (const f of g.files.slice(1)) S.sel.set(f.id, f); selected(); } }))]);
    fill(items);
  }
}
// A path in the search box: where it leads goes first, and below it the folders that start that way.
async function pathResults(mine) {
  const text = S.resultsOf, o = await wayTo(text), [r, l] = await Promise.all([ask('reach', o).catch(() => null), ask('suggest', o).catch(() => null)]); if (mine !== listTurn) return;
  const go = el('button', { class: 'primary', onclick: () => goTo(text, false) }, icon(r?.other ? 'scan' : 'enter'), t(r?.other ? 'goScanIt' : r?.item !== undefined ? 'goFile' : 'goHere')), found = r && !r.missing, rows = (l?.rows ?? []).filter((d) => d.id !== undefined && (d.id !== r?.id || r.item !== undefined));
  const head = el('div', { class: 'gobar' }, icon(found || rows.length ? 'reveal' : 'warn'), el('span', {}, el('b', { textContent: found ? base(r.other ?? r.later ?? text.trim().replace(/^["']+|["']+$/g, '')) : t(rows.length ? 'goLike' : 'goMissing') }), el('small', { textContent: r?.later ? t('goLater') : r?.other ? t('goOut') : '' })), found && !r.later && go);
  if (!rows.length) return message('', head); frame('flat', flatCols(), [head]); fill(rows);
}
async function findDupes() {
  const mine = S.dupes = 'busy', at = S.focus, turn = S.dupeTurn = {}; lists();
  const r = await ask('duplicates', { id: at, min: cfg.dupMinMb * 1048576 });
  if (at !== S.focus || turn !== S.dupeTurn || S.dupes !== mine) return;
  S.dupes = r.cancelled ? null : r.groups; if (S.tab === 'dupes') lists();
}
function treeRow(d) {
  if (d.note) return el('div', { class: 'row' }, el('div', { class: 'nm', style: `padding-left:${24 + d.level * 16}px` }, el('em', { textContent: d.note })));
  const share = d.whole && !(d.twin && cfg.metric !== 'count') ? value(d) / d.whole : 0, pad = d.level * 16, opened = S.open.has(d.id);
  return el('div', { class: 'row' + (S.sel.has(d.id) ? ' sel' : '') + (S.rows[S.cursor]?.id === d.id ? ' cur' : ''), role: 'row', 'aria-level': d.level + 1, 'aria-selected': String(S.sel.has(d.id)), 'aria-expanded': d.dir && d.kids ? String(opened) : undefined },
    el('div', { class: 'nm', style: `padding-left:${pad}px;--at:${pad + 24}px` },
      el('i', { class: 'fill', style: `width:calc((100% - ${pad + 30}px) * ${share.toFixed(4)});color:${d.dir ? 'var(--accent)' : `var(--c${d.cat})`}` }),
      d.dir && d.kids ? el('button', { class: 'tw' + (opened ? ' open' : ''), tabIndex: -1, 'data-tw': 1, 'aria-label': d.name }, icon('chevron')) : el('i', { class: 'tw' }), kindIcon(d), el('b', { textContent: d.name })),
    el('span', { class: 'c-size' + (d.twin ? ' twin' : ''), title: d.twin ? t('twinTip') : '', textContent: bytes(cfg.metric === 'size' ? d.size : d.alloc) }), el('span', { title: d.twin ? t('twinTip') : '', textContent: d.twin && cfg.metric !== 'count' ? t('twin') : percent(share) }), el('span', { class: 'c-files', textContent: d.dir ? num(d.files) : '' }), el('span', { class: 'c-date', textContent: date(d.mtime) }));
}
function flatRow(d) {
  if (d.note) return el('div', { class: 'row' }, el('div', { class: 'nm', style: 'padding-left:24px' }, el('em', { textContent: d.note })));
  if (d.group) return el('div', { class: 'grp' }, el('b', { textContent: bytes(d.group.wasted) }), el('span', { textContent: t('copies', num(d.group.files.length), bytes(d.group.size)) }));
  if (d.ext) return el('div', { class: 'row', onclick: () => query('*.' + d.ext.ext) }, el('div', { class: 'nm', style: '--at:6px' }, el('i', { class: 'fill', style: `width:calc((100% - 12px) * ${d.top.toFixed(4)});color:var(--c${d.ext.cat})` }), el('i', { class: 'dot', style: `background:var(--c${d.ext.cat});margin-left:6px` }), el('b', { textContent: d.ext.ext ? '.' + d.ext.ext : t('noExt') }), el('em', { style: 'direction:ltr', textContent: t(CATEGORIES[d.ext.cat]) })), el('span', { class: 'c-size', textContent: show(d.ext.value) }), el('span', { textContent: num(d.ext.files) }));
  const folder = d.path.slice(0, -d.name.length - 1).slice(S.rootPath.replace(/[\\/]$/, '').length + 1);   // from the scanned folder; the tooltip has it all
  return el('div', { class: 'row' + (S.sel.has(d.id) ? ' sel' : '') + (S.rows[S.cursor]?.id === d.id ? ' cur' : ''), role: 'row', 'aria-selected': String(S.sel.has(d.id)), title: d.path }, el('div', { class: 'nm', style: 'padding-left:6px' }, kindIcon(d), el('b', { textContent: d.name }), el('em', {}, el('bdi', { textContent: folder }))), el('span', { class: 'c-size', textContent: bytes(cfg.metric === 'size' ? d.size : d.alloc) }), el('span', { textContent: date(d.mtime) }));
}
function pickRow(i, e) {
  const d = S.rows[i]; if (d?.id === undefined) return;
  const from = e.shiftKey ? S.rows.findIndex((r) => r.id === S.anchor && r.id !== undefined) : -1;   // the row may have moved, or be in another folder
  if (from >= 0) { S.sel.clear(); for (let k = Math.min(i, from); k <= Math.max(i, from); k++) if (S.rows[k]?.id !== undefined) S.sel.set(S.rows[k].id, S.rows[k]); } else if (e.ctrlKey || e.metaKey) { if (!S.sel.delete(d.id)) S.sel.set(d.id, d); S.anchor = d.id; } else { S.sel.clear(); S.sel.set(d.id, d); S.anchor = d.id; }
  S.cursor = i; selected();
}
const secondary = (e) => e.button === 2 || (info.platform === 'darwin' && e.button === 0 && e.ctrlKey);   // Ctrl+click is the right button of a Mac
const toggle = (d) => {
  // Closing a folder takes what was selected inside it out of sight, and out of the selection.
  if (!S.open.delete(d.id)) S.open.add(d.id); else { const n = S.sel.size; for (let i = S.rows.findIndex((r) => r.id === d.id) + 1; i > 0 && S.rows[i]?.level > d.level; i++) S.sel.delete(S.rows[i].id); if (S.sel.size < n) selected(); }
  vlist.keep = vlist.box.scrollTop; lists(); };
function wire(box) {
  const at = (e) => { const i = Math.floor((e.clientY - box.getBoundingClientRect().top + box.scrollTop) / ROW); return S.rows[i] && e.offsetX <= box.clientWidth ? i : -1; };
  box.addEventListener('mousedown', (e) => { const i = at(e); if (i < 0 || S.rows[i].id === undefined) return; if (e.target.closest('[data-tw]')) return; if (secondary(e)) { if (!S.sel.has(S.rows[i].id)) pickRow(i, {}); } else pickRow(i, e); });
  box.addEventListener('click', (e) => { const i = at(e); if (i >= 0 && e.target.closest('[data-tw]')) toggle(S.rows[i]); });
  box.addEventListener('dblclick', (e) => { const i = at(e); if (i >= 0 && S.rows[i].id !== undefined && !e.target.closest('[data-tw]')) activate(S.rows[i]); });
  box.addEventListener('contextmenu', (e) => { e.preventDefault(); if (S.sel.size && (at(e) >= 0 || !secondary(e))) contextMenu(e); else folderMenu(e); });
}
const activate = (d) => (d.dir ? focusOn(d.id) : openItem(d));

// ---------- diagram ----------
const canvas = $('#canvas'), ctx = canvas.getContext('2d', { alpha: false });   // opaque, so its letters are smoothed like the rest of the window
function blank() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; const r = devicePixelRatio, b = canvas.getBoundingClientRect(); ctx.scale(r, r); charts.paintBackdrop(ctx, b.left, b.top, canvas.width / r, canvas.height / r); }
let chart = null, hover = -1, anim = 1, drawTurn = 0, animTurn = 0, drawnFor = 0, shown = {};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const still = document.createElement('canvas');
const diagram = (animate) => patiently(drawDiagram(animate));
async function drawDiagram(animate) {
  // The panel can start and end between two screen pixels. The drawing may not: stretched to fit, it would blur.
  const box = $('#stage').getBoundingClientRect(), r = devicePixelRatio, left = Math.ceil(box.left * r) / r - box.left, top = Math.ceil(box.top * r) / r - box.top;
  const PW = Math.floor((box.width - left) * r), PH = Math.floor((box.height - top) * r), W = PW / r, H = PH / r, mine = ++drawTurn, id = S.focus, metric = cfg.metric;
  if (W < 40 || H < 40) return;
  let next;
  if (cfg.view === 'tree') next = charts.treeChart(await ask('branches', { id, metric, breadth: [W < 620 ? 6 : 9, 6] }), W, H, metric);
  else if (cfg.view === 'treemap') { const d = await ask('treemap', { id, metric, width: W - 8, height: H - 8 }); for (let i = 0; i < d.boxes.length; i += d.stride) { d.boxes[i] += 4; d.boxes[i + 1] += 4; } next = charts.treemapChart(d, W, H); } else if (cfg.view === 'bubbles') next = charts.bubblesChart(await ask('bubbles', { id, metric }), W, H);
  else if (cfg.view === 'pie') next = charts.pieChart(await ask('partition', { id, metric, depth: 1, min: 0.012 }), W, H, { total: value(S.focusInfo), show, rest: t('pieRest') });
  else { const d = await ask('partition', { id, metric, depth: cfg.view === 'layers' ? 9 : 6 }); next = cfg.view === 'layers' ? charts.layersChart(d, W, H) : charts.sunburstChart(d, W, H, { value: show(value(S.focusInfo)), name: base(S.focusInfo.name) }); }
  if (mine !== drawTurn) return;
  const swap = shown.view && shown.view !== cfg.view;
  if ((swap || (['tree', 'treemap'].includes(cfg.view) && shown.focus !== id)) && chart && !calm()) ghost();
  const moves = !calm() && !swap && next.follow?.(chart, shown.focus, id);
  drawnFor = r; canvas.width = PW; canvas.height = PH; Object.assign(canvas.style, { left: left + 'px', top: top + 'px', width: W + 'px', height: H + 'px' });
  chart = next; hover = -1; shown = { view: cfg.view, focus: id };
  if (animate) tooltip();
  canvas.setAttribute('aria-label', `${t(cfg.view)}: ${S.focusInfo.name}, ${show(value(S.focusInfo))}`);
  const token = ++animTurn, t0 = performance.now(), grows = animate && !moves && !calm() && cfg.view !== 'treemap';
  if (!moves && !grows) { anim = 1; return paint(); }
  const D = grows ? (cfg.view === 'tree' ? 1100 : 560) : S.scanning ? 300 : 520;
  const step = () => {
    if (token !== animTurn) return;
    const k = Math.min(1, (performance.now() - t0) / D), eased = k === 1 ? 1 : grows ? 1 - (1 - k) ** 3 : k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
    if (moves) { chart.set(eased); anim = 1; } else anim = eased;
    paint();
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}
// Leave a copy of the outgoing diagram on top and let CSS dissolve it.
function ghost() {
  const g = el('canvas', { class: 'ghost', width: canvas.width, height: canvas.height, style: canvas.style.cssText });
  g.getContext('2d').drawImage(canvas, 0, 0); $('#stage').append(g); setTimeout(() => g.remove(), 380);
}
function paint() {
  if (!chart) return;
  const r = devicePixelRatio;
  blank(); ctx.setTransform(r, 0, 0, r, 0, 0);
  chart.draw(ctx, { sel: S.sel, hover, colorBy: cfg.colorBy, only: S.only, anim });
  $('#agekey').hidden = cfg.colorBy !== 'age' || cfg.view === 'tree';
  if (chart.pulses && anim === 1) { still.width = canvas.width; still.height = canvas.height; still.getContext('2d').drawImage(canvas, 0, 0); flow(); }
}
// The tree keeps breathing while the window is in front. The drawing itself is reused, not redone.
let flowing = false, lastFlow = 0;
function flow() {
  if (flowing) return; flowing = true;
  const tick = (now) => {
    if (!chart?.pulses || calm() || !document.hasFocus() || $('#work').hidden) { flowing = false; return; }
    requestAnimationFrame(tick);
    if (anim < 1 || now - lastFlow < 30) return; lastFlow = now;
    const r = devicePixelRatio; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); ctx.setTransform(r, 0, 0, r, 0, 0); chart.pulses(ctx, now, S.only, S.scanning);
  };
  requestAnimationFrame(tick);
}
addEventListener('focus', () => chart?.pulses && flow());
const local = (e) => { const b = canvas.getBoundingClientRect(); return chart ? chart.hit(e.clientX - b.x, e.clientY - b.y) : -1; };
const descs = new Map(); let descTurn = 0;
async function describe(id) { const key = turn + ':' + id; if (!descs.has(key)) { if (descs.size > 400) descs.clear(); descs.set(key, await ask('describe', { id })); } return descs.get(key); }
canvas.addEventListener('mousemove', async (e) => {
  const i = local(e); if (i !== hover) { hover = i; if (anim === 1) paint(); }
  canvas.style.cursor = i >= 0 || (i === -2 && S.parent >= 0) ? 'pointer' : '';
  if (i < 0) return tooltip();
  const id = chart.id(i); if (id < 0) return tooltip(e, t('small', num(chart.grouped(i))), '');
  const mine = ++descTurn;
  try { const d = await describe(id); if (mine === descTurn) tooltip(e, d.name, [show(value(d)), percent(value(d) / (value(S.focusInfo) || 1)), d.dir ? t('filesN', num(d.files)) : t(CATEGORIES[d.cat]), date(d.mtime)].filter(Boolean).join('\n')); } catch { tooltip(); }
});
canvas.addEventListener('mouseleave', () => { hover = -1; descTurn++; tooltip(); paint(); });
async function pickCanvas(e) {
  const i = local(e); if (i === -2 && e.button === 0) { if (S.parent >= 0) focusOn(S.parent); return false; }
  const id = i >= 0 ? chart.id(i) : -1;
  if (id < 0) { if (!e.ctrlKey) S.sel.clear(); selected(); return false; }
  const d = await describe(id);
  if (e.button === 2 && S.sel.has(id)) return true;
  if (e.ctrlKey || e.metaKey) { if (!S.sel.delete(id)) S.sel.set(id, d); } else { S.sel.clear(); S.sel.set(id, d); }
  S.cursor = S.rows.findIndex((r) => r.id === id); if (S.cursor >= 0) vlist?.reveal(S.cursor);
  selected(); return true;
}
canvas.addEventListener('mousedown', (e) => { if (e.button === 0 && !secondary(e)) pickCanvas(e); });
canvas.addEventListener('dblclick', async (e) => { const i = local(e); if (i >= 0 && chart.id(i) >= 0) activate(await describe(chart.id(i))); });
canvas.addEventListener('contextmenu', async (e) => { e.preventDefault(); const at = { clientX: e.clientX, clientY: e.clientY }; if (await pickCanvas({ button: 2, ctrlKey: false, metaKey: false, clientX: e.clientX, clientY: e.clientY })) contextMenu(at); else folderMenu(at); });
new ResizeObserver(() => { clearTimeout(S.rz); S.rz = setTimeout(() => S.focusInfo && !S.check && diagram(false), 60); }).observe($('#stage'), { box: 'device-pixel-content-box' });   // in screen pixels, so moving to a screen with another scale counts too
for (const e of ['pointermove', 'focus', 'resize']) addEventListener(e, () => { if (drawnFor && drawnFor !== devicePixelRatio && S.focusInfo) { drawnFor = devicePixelRatio; diagram(false); } });   // in case that goes unnoticed

function tooltip(e, title, text) {
  const tip = $('#tip'); if (!e) { tip.hidden = true; return; }
  tip.replaceChildren(el('b', { textContent: title }), ...(text ? text.split('\n').flatMap((l, i) => [i ? el('br') : null, el('span', { textContent: l })]).filter(Boolean) : [])); tip.hidden = false;
  const r = tip.getBoundingClientRect(); tip.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, e.clientX + 14)) + 'px'; tip.style.top = (e.clientY + r.height + 22 > innerHeight ? e.clientY - r.height - 10 : e.clientY + 16) + 'px';
}

// ---------- analysis and checkup ----------
// The folder on screen, read in two ways: how it is doing ('look'), and what could go ('clean').
const GROUPS = { caches: 'bolt', dev: 'code', bin: 'trash', installers: 'box', downloads: 'save', backups: 'phone', old: 'clock' };
const amount = (d) => bytes(d.alloc);
function openCheck(view = 'clean', open = null) {
  if (!S.root || !S.focusInfo) return; const first = !S.check; if (first) unselect();
  S.check = { flips: new Map(), ...S.check, view, open }; S.next = null; modes(); reading();
  $('#split').hidden = true; $('#checkup').hidden = false; $('#checkup').scrollTop = 0; $('#checkup').replaceChildren(waitBox(t(view === 'look' ? 'studying' : 'checking'), 140)); drawCheck(true);
}
function openNext() {
  const view = S.next; if (view === 'photos' && !fromCamera()) { if (!S.scanning) { S.next = null; modes(); } return; }   // not seen yet, or a disk without any
  S.next = null; openCheck(view);
}
// The ways of looking at what is on screen. They also open during the scan, with what has been read so far.
const MODE_BUTTONS = [['explore', null, 'reveal', 'explore', 'exploreTip'], ['photos', 'photos', 'camera', 'photos', 'photosTip'], ['study', 'look', 'pulse', 'study', 'studyTip'], ['check', 'clean', 'spark', 'checkup', 'checkupTip']];
const fromCamera = () => !!S.root?.shots && (info.platform === 'linux' || !!diskNow()?.device);   // on a camera or its card: a folder with a copy is like any other
function modes() { $('#photos').hidden = !fromCamera() && (S.next ?? S.check?.view) !== 'photos'; const now = S.next ?? S.check?.view ?? null; for (const [id, view] of MODE_BUTTONS) $('#' + id).setAttribute('aria-pressed', String(view === now)); }
function showAs(view) {
  if (!S.root || !S.focusInfo) { S.next = view; return modes(); }   // nothing read yet: it opens in a moment
  S.next = null; if (view) { if (S.check?.view !== view) openCheck(view); } else if (S.check) leaveCheck(); else modes();
}
// The whole disk is on screen, and not a folder or a part of it.
const wholeDisk = () => (S.scanning ? null : allOfDisk());   // its score and history need all of it
const allOfDisk = () => (S.focus || S.partial ? null : diskRead());
const diskRead = () => { const v = S.rootPath && !visit ? diskNow() : null; return v && bare(v.path).length === bare(S.rootPath).length ? v : null; };
// Keeps how full the disk is now, to say later how it changed.
function remember(token) {
  S.history = null; if (S.partial) return; const root = S.rootPath;
  S.history = (async () => {
    const [list, kinds] = await Promise.all([ask('volumes'), ask('kinds', { id: 0, metric: 'alloc' })]); if (token !== S.token) return null;
    vols = list; const v = diskNow(); if (visit || !v || bare(v.path).length !== bare(root).length) return null;
    return host.call('history', { root, free: v.free, total: v.total, cats: kinds.cats.map((c) => c.value) });
  })().catch(() => null);
}
// What is sent to the trash still takes its space, and emptying it is done outside: both are read again.
let binTurn = 0;
async function binNow() {
  if (!S.check || S.scanning || S.deleting || !wholeDisk()) return; const mine = ++binTurn, token = S.token, free = diskNow().free;
  const [list, size] = await Promise.all([ask('volumes'), ask('bin', { root: S.rootPath })]).catch(() => []); if (!list || mine !== binTurn || token !== S.token) return;
  const was = S.bin; vols = list; S.bin = size;
  if (S.check && !S.deleting && (was !== size || Math.abs((diskNow()?.free ?? free) - free) > 1048576)) drawCheck();
}
addEventListener('focus', binNow);
function withBin(r) {
  if (S.bin === null || !wholeDisk()) return r;
  const g = r.groups.find((x) => x.key === 'bin'), by = S.bin - (g?.total ?? 0), rest = r.groups.filter((x) => x !== g);
  if (S.bin >= 1048576) rest.push({ key: 'bin', safe: true, count: 1, items: [], ...g, total: S.bin });
  return { ...r, safe: Math.max(0, r.safe + by), total: Math.max(0, r.total + by), groups: rest.sort((a, b) => b.safe - a.safe || b.total - a.total) };
}
function closeCheck() { if (!S.check) return; S.check = null; S.sel.clear(); modes(); reading(); $('#checkup').hidden = true; $('#checkup').replaceChildren(); $('#split').hidden = false; }
function leaveCheck(tab) { closeCheck(); if (tab) S.tab = tab; tabs(); refresh(!tab); $('#explore').focus(); }
const whereIs = (d) => { const root = bare(S.rootPath), up = d.path.slice(0, -d.name.length - 1); return up.length > root.length && root !== '/' ? up.slice(root.length).replace(/^[\\/]/, '') : root === '/' ? up : ''; };   // nothing if it is right there
// What the tools of a project make has the same name in all of them, so it goes by the name of its project.
const MADE = new Set(['node_modules', '.next', '.nuxt', '.parcel-cache', '.turbo', 'target', 'pods', '__pycache__']);
// And what they download is in folders with names that say nothing.
const STORES = [[/[\\/](\.npm|npm-cache)[\\/]_cacache$/i, 'npm'], [/[\\/]pip[\\/]cache$/i, 'pip'], [/[\\/]yarn[\\/]cache$/i, 'Yarn'], [/[\\/]\.gradle[\\/]caches$/i, 'Gradle'], [/[\\/]\.cargo[\\/]registry[\\/]cache$/i, 'Cargo'], [/[\\/]\.nuget[\\/]packages$/i, 'NuGet']];
const called = (d) => { const tool = d.dir && STORES.find(([re]) => re.test(d.path)); return tool ? t('storeOf', tool[1]) : ofProject(d); };
const ofProject = (d) => (d.dir && MADE.has(d.name.toLowerCase()) && base(d.path.slice(0, -d.name.length - 1)) || d.name);
// A ring of three parts: what can go without a thought, what to look at first, and the rest.
const whole = (n) => bytes(n).replaceAll(' ', '\u00a0');   // the number and its unit stay on one line
const sizeOf = (r) => wholeDisk()?.total || r.total || 1;   // shares are of the disk, when all of it is on screen
function ring(r) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), total = sizeOf(r); s.setAttribute('viewBox', '0 0 120 120'); s.setAttribute('aria-hidden', 'true'); let from = 0;
  const arc = (cls, share) => { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ cx: 60, cy: 60, r: 50, pathLength: 100, class: cls, 'stroke-dasharray': `${share} 100`, 'stroke-dashoffset': -from })) c.setAttribute(k, v); from += share; return c; };
  // A part too small to see still gets a mark.
  const part = (v) => (v > 0 ? Math.max(1.2, v / total * 100) : 0); s.append(arc('all', 100)); from = 0; if (r.safe) s.append(arc('sure', part(r.safe))); if (r.review) s.append(arc('review', part(r.review))); return s;
}
// Over the analysis, while the disk is still being read: how far it is, and that what is below is not all of it.
let readTimer = 0;
function reading() {
  const box = $('#reading'), hide = () => { box.hidden = true; box.className = ''; box.replaceChildren(); };
  if (!S.check || S.check.view === 'photos' || !S.root || (!S.scanning && (S.partial || box.hidden))) { clearTimeout(readTimer); return hide(); }
  const set = (n, text) => { if (n.textContent !== text) n.textContent = text; }, disk = diskRead(), name = disk?.name || base(S.rootPath) || S.rootPath;
  if (!S.scanning) {   // all of it: say so for a moment
    if (box.classList.contains('done')) return; box.classList.add('done'); box.querySelector('.track').classList.remove('open'); box.querySelector('.track i').style.width = '100%';
    set(box.querySelector('strong'), t('readingDone')); set(box.querySelector('p'), t('filesN', num(S.root.files)) + ', ' + bytes(S.root.alloc)); box.querySelector('.far').hidden = true;
    clearTimeout(readTimer); readTimer = setTimeout(() => { box.classList.add('out'); readTimer = setTimeout(hide, calm() ? 0 : 340); }, 1600); return;
  }
  if (box.hidden || box.classList.contains('done')) {
    clearTimeout(readTimer); box.className = ''; box.hidden = false;
    box.replaceChildren(seeker(64), el('div', { class: 'tell', role: 'status' }, el('strong'), el('p')), el('div', { class: 'far' }, el('b'), el('span')), el('div', { class: 'track' }, el('i')));
  }
  const used = disk ? disk.total - disk.free : 0, share = used > 0 ? Math.min(0.99, S.root.alloc / used) : null, track = box.querySelector('.track');
  set(box.querySelector('strong'), t('readingNow', name)); set(box.querySelector('p'), t(S.check.view === 'clean' ? 'readingClean' : allOfDisk() ? 'readingScore' : 'readingText'));
  set(box.querySelector('.far b'), bytes(S.root.alloc)); set(box.querySelector('.far span'), share === null ? t('filesN', num(S.root.files)) : t('readingOf', bytes(used)));
  track.classList.toggle('open', share === null); track.firstChild.style.width = share === null ? '' : percentWidth(share);
}
let checkTurn = 0, checkNext = 0, pressing = false;
// A button drawn again between pressing and releasing it would lose the click.
for (const [on, off, is] of [['pointerdown', ['pointerup', 'pointercancel'], () => true], ['keydown', ['keyup', 'blur'], (e) => e.key === ' ' || e.key === 'Enter']]) { $('#checkup').addEventListener(on, (e) => { if (is(e)) pressing = true; }); for (const x of off) addEventListener(x, () => setTimeout(() => { pressing = false; })); }
// The photos and videos of a camera, by day. Nothing here changes the card.
async function drawPhotos(first) {
  const mine = ++checkTurn, state = S.check, box = $('#checkup'); let got; try { got = await ask('shots', { id: S.focus }); } catch (e) { if (mine === checkTurn && state === S.check) { leaveCheck(); toast(reason(e)); } return; }
  if (mine !== checkTurn || state !== S.check) return;
  const mark = S.focus + ' ' + got.total + ' ' + got.list.reduce((a, d) => a + d.both, 0); if (!first && state.mark === mark && box.querySelector('.photos')) return; state.mark = mark;
  const films = got.list.filter((d) => d.video), stills = got.list.filter((d) => !d.video), only = films.length && stills.length ? state.only ?? null : null, list = only === 'photo' ? stills : only === 'video' ? films : got.list, disk = diskNow(), top = first ? 0 : box.scrollTop, sum = (l) => l.reduce((a, d) => a + d.both, 0);
  box.ariaLabel = t('photos'); box.classList.toggle('enter', !!first);
  const chip = (k, text, l) => el('button', { 'aria-pressed': String(only === k), 'data-key': 'only ' + k, onclick: () => { state.only = k; state.mark = ''; drawPhotos().then(() => box.querySelector(`[data-key="only ${k}"]`)?.focus()); } }, text + ' ', el('small', { textContent: num(l.length) }));
  const days = [...Map.groupBy(list, (d) => new Date(d.mtime * 1000).toDateString())], full = new Intl.DateTimeFormat(document.documentElement.lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), room = disk && stills.length ? Math.floor(disk.free / (sum(stills) / stills.length)) : 0;
  const shot = (d) => el('button', { class: 'shot' + (d.video ? ' film' : ''), title: d.name, 'aria-label': d.name, onclick: () => viewShot(list, list.indexOf(d)) },
    online(d) ? icon('camera') : el('img', { src: previewUrl(d.small) + '&small=1', alt: '', loading: 'lazy', decoding: 'async', onload: (e) => e.currentTarget.classList.add('in'), onerror: (e) => e.currentTarget.replaceWith(icon(d.video ? 'play' : 'camera')) }),
    d.video ? el('span', { class: 'go' }, icon('play')) : null, el('span', { class: 'tag', textContent: d.pair ? 'RAW + JPG' : d.name.split('.').pop().toUpperCase() }));
  box.replaceChildren(el('div', { class: 'in photos' },
    el('header', {}, el('div', {}, el('h2', { textContent: got.total ? [stills.length && t('shotsN', num(stills.length)), films.length && t('filmsN', num(films.length))].filter(Boolean).join(', ') : t('noShots') }),
      el('p', { textContent: [got.total ? bytes(sum(got.list)) : '', room > 0 ? t('roomFor', num(room)) : '', got.total > got.list.length ? t('shotsMore', num(got.list.length)) : ''].filter(Boolean).join(' · ') })),
      films.length && stills.length ? el('div', { class: 'sides', role: 'group', 'aria-label': t('photos') }, chip(null, t('shotsAll'), got.list), chip('photo', t('photos'), stills), chip('video', t('onlyFilms'), films)) : null),
    ...days.map(([, l]) => el('section', {}, el('h3', {}, full.format(l[0].mtime * 1000), el('small', { textContent: num(l.length) })), el('div', { class: 'wall' }, ...l.map(shot))))));
  box.scrollTop = top;
}
// One photo or video as large as the window lets it be, with the rest a key away.
function viewShot(list, i) {
  const body = el('div', { class: 'frame' }), name = el('h2'), facts = el('p'), side = (step, art, text) => el('button', { class: 'icon turn ' + art, 'aria-label': t(text), title: t(text), onclick: () => show(i + step) }, icon('chevron')), back = side(-1, 'back', 'before'), on = side(1, 'on', 'after');
  const show = (n) => {
    if (n < 0 || n >= list.length) return; i = n; const d = list[i], held = document.activeElement; quiet(body);
    name.textContent = d.name; facts.textContent = [full(d.mtime), bytes(d.both), d.pair ? 'RAW + JPG' : ''].filter(Boolean).join(' · '); back.disabled = i === 0; on.disabled = i === list.length - 1; if (held?.disabled || held === document.body) (back.disabled ? on : back).focus();
    const small = () => el('img', { src: previewUrl(d.small) + '&small=1', alt: d.name }), failed = (e) => e.currentTarget.replaceWith(d.video ? el('div', { class: 'cannot' }, small(), el('p', { textContent: t('noPlay') })) : small());
    body.replaceChildren(d.video ? el('video', { src: previewUrl(d.path), poster: previewUrl(d.small) + '&small=1', controls: true, autoplay: true, onerror: failed, onloadedmetadata: (e) => { if (!e.currentTarget.videoWidth) failed(e); } }) : el('img', { src: previewUrl(/\.jpe?g$/i.test(d.name) || !d.raw ? d.path : d.raw), alt: d.name, onerror: failed }));
  };
  const full = (s) => new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(s * 1000);
  dialog('view shots', el('header', {}, el('div', {}, name, facts), el('button', { class: 'icon', 'aria-label': t('close'), title: t('close'), onclick: closeDialog }, icon('close'))), el('div', { class: 'stage' }, back, body, on),
    el('div', { class: 'end' }, el('button', { class: 'plain', onclick: () => reveal(list[i]) }, icon('reveal'), t('reveal')), el('button', { class: 'plain', onclick: () => openItem(list[i]) }, icon('open'), t('open'))));
  $('#dialog').onkeydown = (e) => { if (!body.isConnected || e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'VIDEO') return; const step = { ArrowLeft: -1, ArrowRight: 1, Home: -i, End: list.length - 1 - i }[e.key]; if (step !== undefined) { e.preventDefault(); show(i + step); } };
  show(i); (on.disabled ? back.disabled ? body : back : on).focus();
}
// A video that is no longer on screen lets go of its file: the disk could not be ejected otherwise.
const quiet = (n) => { for (const v of n.querySelectorAll('video, audio')) { v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); } };
async function drawCheck(first) {
  if (S.check?.view === 'photos') return drawPhotos(first);
  if (!first && S.scanning && (pressing || performance.now() < checkNext)) return;
  const mine = ++checkTurn, state = S.check, box = $('#checkup'), live = S.scanning, began = performance.now(); if (!state) return; checkNext = Infinity;
  let got; try { got = await Promise.all([ask('checkup', { id: S.focus }), state.view === 'look' ? ask('study', { id: S.focus }) : null, state.view === 'look' ? Promise.race([S.history, new Promise((r) => setTimeout(r, 2500, null))]) : null, state.view === 'look' && fromCamera() ? ask('shots', { id: S.focus }) : null]); } catch (e) { if (mine === checkTurn) checkNext = 0; if (mine === checkTurn && state === S.check) { leaveCheck(); toast(reason(e)); } return; }
  if (mine !== checkTurn) return; checkNext = performance.now() + Math.max(1000, 4 * (performance.now() - began));   // the reading goes first
  if (state !== S.check || (live && pressing && !first)) return; const [found, more_, past_, taken] = got, r = withBin(found);
  const top = first ? 0 : box.scrollTop, held = !first && box.contains(document.activeElement) ? document.activeElement.dataset.key : null, disk = diskNow(), win = r.safe + r.review, after = disk && bytes(disk.free + (r.safe || win)), name = base(S.focusInfo.name) || S.rootPath;
  const chip = (safe) => el('span', { class: 'level ' + (safe ? 'sure' : 'review') }, icon(safe ? 'check' : 'eye'), t(safe ? 'levelSafe' : 'levelReview'));
  const hero = el('section', { class: 'hero' }, el('div', { class: 'ring' }, ring(r), el('div', {}, icon(win ? 'spark' : 'check'))),
    el('div', { class: 'say' }, el('h2', { textContent: live ? (win ? t('soFar', whole(win)) : t('soFarNone')) : r.safe ? t('canWinSafe', whole(r.safe)) : win ? t('canWin', whole(win)) : t(S.partial ? 'partClean' : 'allClean') }), el('p', { textContent: live && !win ? t('soFarText') : r.safe && r.review && !live ? t('canWinMore') : win ? t('canWinText', name) : S.partial ? t('partCleanText') : t('allCleanText', name) }),
      win ? el('ul', { class: 'legend' }, ...[['sure', r.safe], ['review', r.review]].filter(([, v]) => v).map(([k, v]) => el('li', { class: k }, el('b', { textContent: bytes(v) }), el('span', { textContent: t(k === 'sure' ? 'safeSum' : 'reviewSum') })))) : null,
      disk && el('p', { class: 'after' }, icon('disk'), el('span', { textContent: win && after !== bytes(disk.free) ? t('diskAfter', bytes(disk.free), after) : t('free', bytes(disk.free), bytes(disk.total)) }))));
  const places = (title, text, list) => { const max = r.most[0].alloc || 1; return el('section', { class: 'heap most' }, el('h3', {}, icon('up'), t(title)), el('ol', {}, ...list.map((d, i) => el('li', { style: `--i:${i}` }, el('button', { 'data-key': title + d.id, title: d.path, onclick: () => (d.dir ? focusOn(d.id) : reveal(d)) }, el('i', { class: 'fill', style: `width:${percentWidth(d.alloc / max)}` }), kindIcon(d), el('span', { class: 'nm' }, el('b', { textContent: d.name }), whereIs(d) && el('small', { textContent: whereIs(d) })), el('span', { class: 'v' }, el('b', { textContent: amount(d) }), el('small', { textContent: percent(d.alloc / (r.total || 1)) })))))), text && el('p', { textContent: text })); };
  const card = (g, i) => {
    // Only what the person changed is kept: what is safe starts chosen, and the rest does not, also what comes into the list later.
    const flips = state.flips.get(g.key) ?? new Set(), on = (d) => g.safe !== flips.has(d.path), turn = (d, yes) => { if (yes === g.safe) flips.delete(d.path); else flips.add(d.path); }; if (!live) state.flips.set(g.key, flips);
    const bin = g.key === 'bin', opened = state.open === g.key;
    const head = el('button', { class: 'head', 'data-key': g.key, 'aria-expanded': String(opened), onclick: () => { state.open = state.open === g.key ? null : g.key; for (const c of box.querySelectorAll('.card')) { const on = c.dataset.group === state.open; c.classList.toggle('open', on); c.querySelector('.head').setAttribute('aria-expanded', String(on)); c.querySelector('.body').inert = !on; } } },
      el('i', { class: 'tile' }, icon(GROUPS[g.key])), el('span', { class: 'what' }, el('b', { textContent: t('g_' + g.key) }), el('small', { textContent: t('g_' + g.key + 'Why') })), chip(g.safe), el('span', { class: 'v' }, el('b', { textContent: bytes(g.total) }), bin ? null : el('small', { textContent: t('items', num(g.count)) })), icon('chevron', 'turn'));
    const go = el('button', { class: 'primary', 'data-key': g.key + '-go', onclick: async () => {
      const list = g.items.filter(on); if (!list.length || S.deleting) return;
      S.sel.clear(); for (const d of list) S.sel.set(d.id, d); const token = S.token; await removeItems(false); if (token === S.token && S.check) S.sel.clear();
    } });
    const all = el('input', { type: 'checkbox', 'data-key': g.key + '-all' }), boxes = g.items.map((d) => el('input', { type: 'checkbox', checked: on(d), 'data-key': g.key + d.id, 'aria-label': called(d) === d.name ? d.name : called(d) + ', ' + d.name, onchange: (e) => { turn(d, e.currentTarget.checked); count(); } }));
    const count = () => { const list = g.items.filter(on); all.checked = list.length === g.items.length; all.indeterminate = list.length > 0 && !all.checked; go.disabled = !list.length; go.replaceChildren(icon('trash'), list.length ? t('sendN', num(list.length), bytes(list.reduce((a, d) => a + d.alloc, 0))) : t('sendNone')); };
    all.onchange = () => { g.items.forEach((d, k) => { boxes[k].checked = all.checked; turn(d, all.checked); }); count(); }; count();
    const rows = bin ? [] : g.items.map((d, k) => el('li', {}, el('label', { title: d.path }, live ? null : boxes[k], kindIcon(d), el('span', { class: 'nm' }, el('b', { textContent: called(d) }), (called(d) !== d.name || whereIs(d)) && el('small', { textContent: [whereIs(d), called(d) !== d.name && d.name].filter(Boolean).join(info.platform === 'win32' ? '\\' : '/') }))), el('span', { class: 'date', textContent: date(d.mtime) }), el('b', { class: 'size', textContent: amount(d) }), el('button', { class: 'icon', title: t('reveal'), 'aria-label': t('reveal') + ': ' + d.name, onclick: () => reveal(d) }, icon('reveal'))));
    return el('article', { class: 'card' + (opened ? ' open' : ''), 'data-group': g.key, style: `--i:${i}` }, head, el('div', { class: 'body', inert: !opened }, el('div', {}, el('p', { class: 'hint', textContent: t('g_' + g.key + 'Tip') }), el('ul', {}, ...rows), g.count > g.items.length ? el('p', { class: 'hint', textContent: t('truncated', num(g.count - g.items.length)) }) : null,
      live ? el('div', { class: 'foot later' }, el('p', { class: 'hint' }, icon('clock'), t('sendLater'))) : el('div', { class: 'foot' }, bin ? null : el('label', {}, all, t('checkAll')), bin ? el('button', { class: 'primary', 'data-key': 'bin-go', onclick: openTrash }, icon('scan'), t('binLook')) : go))));
  };
  if (state.view === 'look') return showCheck(first, held, top, ...studyPage(r, more_, past_, places, live, taken));
  const more = el('section', { class: 'more' }, el('h3', { textContent: t('alsoLook') }), el('div', {}, ...[['twins', 'dupes', 'alsoDupes'], ['reveal', 'empties', 'alsoEmpties'], ['clock', 'ages', 'alsoAges']].map(([art, tab, text]) => el('button', { 'data-key': 'more-' + tab, onclick: () => leaveCheck(tab) }, icon(art), el('span', {}, el('b', { textContent: t(tab) }), el('small', { textContent: t(text) })), icon('chevron')))));
  showCheck(first, held, top, hero,
    r.groups.length ? el('section', { class: 'cards' }, el('h3', { textContent: t('canImprove') }), ...r.groups.map(card), el('p', { class: 'hint', textContent: t('binNote') })) : null, more);
  if (first && state.open) box.querySelector('.card.open')?.scrollIntoView({ block: 'start' });
}
function showCheck(first, held, top, ...parts) {
  const box = $('#checkup'); box.ariaLabel = t(S.check.view === 'look' ? 'study' : 'checkup'); box.classList.toggle('enter', !!first);
  box.replaceChildren(el('div', { class: 'in' }, ...parts));
  box.scrollTop = top; if (first) box.focus({ preventScroll: true }); else if (held) box.querySelector(`[data-key="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
  const lost = () => { if (S.check && document.activeElement === document.body) box.focus({ preventScroll: true }); };   // what had it is gone
  if ($('#dialog').open) $('#dialog').addEventListener('close', () => setTimeout(lost), { once: true }); else lost();
}

const svgEl = (name, attrs, ...kids) => { const n = document.createElementNS('http://www.w3.org/2000/svg', name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };
// How the disk is doing, what to do about it, and what it is made of.
function studyPage(r, s, past, places, live, taken) {
  const disk = wholeDisk(), total = r.total || 1, d = S.focusInfo, name = base(d.name) || S.rootPath;
  const h = disk && health({ free: disk.free, total: disk.total, safe: r.safe }), was = past?.at(-2), now = past?.at(-1);
  const gauge = () => { const arc = (cls, n) => svgEl('circle', { class: cls, cx: 60, cy: 60, r: 50, pathLength: 100, 'stroke-dasharray': `${n} 100` }); return svgEl('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, arc('all', 75), arc('now', h.score * 0.75)); };
  const fact = (art, label, value, share, cls) => el('li', { class: cls }, icon(art), el('span', { textContent: label }), el('b', { textContent: value }), el('div', { class: 'meter' }, el('i', { style: `width:${percentWidth(share)}` })));
  const moved = was && (was.free - now.free), when = was && date(was.t / 1000);
  const trend = was && Math.abs(moved) >= 100 * 1024 ** 2 ? t(moved > 0 ? 'grew' : 'shrank', bytes(Math.abs(moved)), when) : was ? t('sameAs', when) : null;
  const hero = h ? el('section', { class: 'hero health ' + h.level }, el('div', { class: 'ring gauge' }, gauge(), el('div', {}, el('strong', { textContent: h.score }), el('span', { textContent: t('outOf') }))),
    el('div', { class: 'say' }, el('h2', { textContent: t('health_' + h.level) }), el('p', { textContent: [r.safe ? t('healthText_' + h.level) : r.review ? '' : t('healthNone'), r.review ? t('healthReview', bytes(r.review)) : ''].filter(Boolean).join(' ') }),
      el('ul', { class: 'facts' }, fact('disk', t('freeSpace'), bytes(disk.free) + ', ' + percent(disk.free / disk.total), disk.free / disk.total, 'room'), fact('spark', t('couldGo'), bytes(r.safe) + ', ' + percent(r.safe / disk.total), r.safe / disk.total, 'waste')), trend && el('p', { class: 'after' }, icon('pulse'), el('span', { textContent: trend }))))
    : el('section', { class: 'hero health plainly' }, el('div', { class: 'say' }, el('h2', { textContent: name }), el('p', { textContent: [r.safe ? t('canWinSafe', bytes(r.safe)) + '.' : r.review ? '' : t('healthNone'), r.review ? t('healthReview', bytes(r.review)) : ''].filter(Boolean).join(' ') }), el('p', { textContent: t(S.partial ? 'onlyWhole' : 'onlyDisks') })));
  const does = { group: (a) => openCheck('clean', a.key), ages: () => leaveCheck('ages'), kind: (a) => { S.only = a.cat; leaveCheck('largest'); } };
  const list = advise({ groups: r.groups, stale: r.stale, cats: s.cats, total: r.total });
  const row = (a) => { const group = a.go === 'group', title = group ? t('g_' + a.key) : a.go === 'ages' ? t('adviceAges') : t('adviceKind', t(CATEGORIES[a.cat]), percent(a.bytes / total)); return el('li', {}, el('button', { 'data-key': 'do-' + a.key, onclick: () => does[a.go](a) }, el('i', { class: 'tile' }, icon(group ? GROUPS[a.key] : a.go === 'ages' ? 'clock' : 'up')), el('span', { class: 'what' }, el('b', { textContent: title }), el('small', { textContent: t(group ? 'g_' + a.key + 'Why' : a.go === 'ages' ? 'adviceAgesWhy' : 'adviceKindWhy') })), group ? el('span', { class: 'level ' + (a.safe ? 'sure' : 'review') }, icon(a.safe ? 'check' : 'eye'), t(a.safe ? 'levelSafe' : 'levelReview')) : el('span'), el('b', { class: 'size', textContent: bytes(a.bytes) }), icon('chevron', 'turn'))); };
  const advice = el('section', { class: 'advice' }, el('h3', { textContent: t('advice') }), list.length ? el('ol', {}, ...list.map(row)) : el('p', { class: 'hint', textContent: t(h && h.level !== 'good' ? 'adviceFull' : 'adviceNone') }));
  const bars = (key, art, title, rows) => { const max = Math.max(1, ...rows.map((x) => x.value)); return el('section', { class: 'heap shares' }, el('h3', {}, icon(art), t(title)), el('ol', {}, ...rows.map((x, i) => el('li', {}, el('button', { 'data-key': key + i, onclick: x.go }, el('i', { class: 'dot', style: `background:${x.color}` }), el('span', { class: 'nm', textContent: x.name }), el('span', { class: 'bar' }, x.value > 0 && el('i', { style: `width:${percentWidth(x.value / max)};background:${x.color}` })), el('span', { class: 'v' }, el('b', { textContent: bytes(x.value) }), el('small', { textContent: percent(x.value / total) }))))))); };
  const stats = d.files ? el('div', { class: 'two even' }, bars('kind', 'box', 'studyKinds', s.cats.map((c, i) => ({ name: t(c.name), value: c.value, color: `var(--c${i})`, go: () => { S.only = i; leaveCheck('largest'); } })).filter((c) => c.value).sort((a, b) => b.value - a.value)),
    bars('age', 'clock', 'studyAges', s.buckets.map((b, i) => ({ name: t('age' + i), value: b.value, color: `var(--a${i})`, go: () => leaveCheck('ages') })))) : null;
  const weights = r.most.length ? places('weighsMost', r.small.count > 1 && r.small.total < total * 0.05 ? t('smallSum', num(r.small.count), bytes(r.small.total)) : '', r.most) : null;
  // What the camera took, and how long the card will last.
  const camera = () => {
    const stills = taken.list.filter((x) => !x.video), raws = stills.filter((x) => x.raw).length, free = disk?.free ?? 0, all = taken.sums.raw + taken.sums.photo, each = stills.length ? all / stills.length : 0, kinds = [['RAW', 'raw', 0], ['JPG', 'photo', 2], ['Video', 'video', 1]].filter(([, k]) => taken.sums[k]);
    const facts = [each && ['perShot', bytes(each)], each && free && ['moreShots', num(Math.floor(free / each))], raws && taken.sums.photo && free ? ['moreRaws', num(Math.floor(free / (taken.sums.raw / raws)))] : null, ['lastShot', date(taken.list[0].mtime)]].filter(Boolean);
    return el('div', { class: 'two even' }, bars('shot', 'camera', 'cameraHolds', kinds.map(([name, k, c]) => ({ name, value: taken.sums[k], color: `var(--c${c})`, go: () => showAs('photos') })).sort((a, b) => b.value - a.value)),
      el('section', { class: 'heap' }, el('h3', {}, icon('disk'), named(disk ?? { name })), el('dl', { class: 'tells' }, ...facts.map(([k, v]) => el('div', {}, el('dt', { textContent: t(k) }), el('dd', { textContent: v }))))));
  };
  return [live ? null : hero, live && !list.length ? null : advice, taken?.total && taken.total <= taken.list.length ? camera() : null, past && disk && past.length > 1 ? timeline(past) : null, stats, weights, past && disk && past.length < 2 ? timeline(past) : null].filter(Boolean);
}
// How full the disk was each time.
function timeline(past) {
  const used = past.map((e) => e.total - e.free), W = 1000, H = 150, t0 = past[0].t, span = past.at(-1).t - t0 || 1, low = Math.min(...used), high = Math.max(...used), pad = Math.max((high - low) * 0.2, past[0].total * 0.002);
  const at = past.map((e, i) => [(e.t - t0) / span * W, H - (used[i] - low + pad) / (high - low + pad * 2) * H]), head = el('h3', {}, icon('pulse'), t('historyTitle'));
  if (past.length < 2) return el('section', { class: 'heap history' }, head, el('p', { class: 'hint', textContent: t('historyFirst') }));
  const path = 'M' + at.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svgEl('defs', {}, svgEl('linearGradient', { id: 'fade', x1: 0, y1: 0, x2: 0, y2: 1 }, svgEl('stop', { offset: 0, class: 'top' }), svgEl('stop', { offset: 1, class: 'end' }))), svgEl('path', { class: 'area', fill: 'url(#fade)', d: `${path}L${W} ${H}L0 ${H}Z` }), svgEl('path', { class: 'line', d: path, 'vector-effect': 'non-scaling-stroke' }));
  const dots = past.map((e, i) => { const text = t('usedThen', bytes(used[i])), day = date(e.t / 1000); return el('button', { class: 'point', 'data-key': 'day' + i, 'aria-label': day + ': ' + text, style: `left:${at[i][0] / W * 100}%;top:${at[i][1] / H * 100}%`, onmousemove: (ev) => tooltip(ev, day, text), onmouseleave: () => tooltip(), onfocus: (ev) => { const b = ev.currentTarget.getBoundingClientRect(); tooltip({ clientX: b.right, clientY: b.top }, day, text); }, onblur: () => tooltip() }); });
  const diff = changes(past.at(-2), past.at(-1));
  return el('section', { class: 'heap history' }, head, el('div', { class: 'plot' }, svg, ...dots), el('div', { class: 'ends' }, el('span', {}, el('b', { textContent: bytes(used[0]) }), ' ' + date(t0 / 1000)), el('span', {}, el('b', { textContent: bytes(used.at(-1)) }), ' ' + date(past.at(-1).t / 1000))),
    diff.length ? el('ul', { class: 'diff' }, ...diff.map((c) => el('li', {}, el('i', { class: 'dot', style: `background:var(--c${c.cat})` }), t(CATEGORIES[c.cat]), el('b', { textContent: (c.by > 0 ? '+' : '−') + bytes(Math.abs(c.by)) })))) : null);
}

// ---------- selection and actions ----------
function selected() { const cur = S.rows[S.cursor]?.id; vlist?.mark((d) => (d?.id === undefined ? {} : { sel: S.sel.has(d.id), cur: d.id === cur })); paint(); picked(); }
const pathsOf = (list) => ask('path', { ids: list.map((d) => d.id) });
const IMG = /\.(png|jpe?g|gif|webp|bmp|svg|avif|ico|arw|sr2|srf|nef|nrw|dng|cr2|orf|pef|raf|rw2|srw)$/i, VID = /\.(mp4|m4v|webm|mov)$/i, AUD = /\.(mp3|wav|ogg|flac|m4a|opus)$/i, TXT = /\.(txt|md|json|js|mjs|cjs|ts|css|html?|xml|ya?ml|toml|ini|cfg|conf|csv|log|py|java|c|h|cpp|cs|go|rs|rb|php|sh|ps1|bat|sql|gitignore|nfo|srt)$/i;
const RAWS = /\.(arw|sr2|srf|nef|nrw|dng|cr2|orf|pef|raf|rw2|srw)$/i;
const previewUrl = (p) => 'ceksize://preview/?path=' + encodeURIComponent(p);
const online = (d) => d.size > 0 && d.alloc === 0; // stored in the cloud: opening it would download it
async function picked() {
  const box = $('#picked'), list = [...S.sel.values()], mine = S.pk = {};
  if (!list.length) { const d = S.focusInfo; if (!d) return box.replaceChildren(); box.replaceChildren(el('div', { class: 'what' }, el('b', { textContent: base(d.name) }), el('span', { textContent: `${t('size')} ${bytes(d.size)}, ${t('alloc').toLowerCase()} ${bytes(d.alloc)}` }))); return; }
  const btn = (i, label, fn) => el('button', { class: 'icon', title: label, 'aria-label': label, onclick: fn }, icon(i));
  const tools = [btn('trash', t('trash'), () => removeItems(false))];
  if (list.length > 1) return box.replaceChildren(el('div', { class: 'what' }, el('b', { textContent: t('selected', num(list.length), bytes(list.reduce((a, d) => a + (d.twin ? 0 : d.alloc), 0))) })), ...tools);
  const d = list[0]; let p; try { [p] = await pathsOf(list); } catch { return; }
  if (mine !== S.pk) return;
  tools.unshift(d.dir ? btn('enter', t('focus'), () => focusOn(d.id)) : btn('eye', t('preview'), () => preview(d)), btn('open', t('open'), () => openItem(d)), btn('reveal', t('reveal'), () => reveal(d)));
  box.replaceChildren(...(!d.dir && IMG.test(d.name) && !online(d) && d.size < 60e6 ? [el('img', { src: previewUrl(p) + (RAWS.test(d.name) ? '&small=1' : ''), alt: '', onclick: () => preview(d), onerror: (e) => e.currentTarget.remove() })] : []), el('div', { class: 'what', title: p }, el('b', { textContent: d.name }), el('span', { textContent: `${bytes(d.size)}, ${t('alloc').toLowerCase()} ${bytes(d.alloc)}${d.dir ? ', ' + t('filesN', num(d.files)) : ''}, ${date(d.mtime)}` })), ...tools);
}
const openItem = async (d) => { const [p] = await pathsOf([d]); const err = await host.call('open', p); if (err) toast(t(err === 'name' ? 'oddName' : 'openFailed', d.name)); };
const reveal = async (d) => { const [p] = await pathsOf([d]); if (await host.call('reveal', p) === 'name') toast(t('oddName', d.name)); };
async function preview(d) {
  if (d.dir) return; const [p] = await pathsOf([d]), url = previewUrl(p); let body;
  if (online(d)) body = el('p', { textContent: t('noPreview') });
  else if (IMG.test(d.name)) body = el('img', { src: url, alt: d.name, onerror: (e) => e.currentTarget.replaceWith(el('p', { textContent: t('noPreview') })) });
  else if (VID.test(d.name)) body = el('video', { src: url, controls: true, autoplay: true });
  else if (AUD.test(d.name)) body = el('audio', { src: url, controls: true, autoplay: true });
  else if (TXT.test(d.name)) body = el('pre', { textContent: await (await fetch(url, { headers: { range: 'bytes=0-200000' } })).text() });
  else body = el('p', { textContent: t('noPreview') });
  dialog('view', el('h2', { textContent: d.name }), body, el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('open'), onclick: () => openItem(d) }), el('button', { class: 'plain', textContent: t('close'), onclick: closeDialog })));
}
// The hidden folders that would go too, perhaps of a vault whose list was lost. Null when it was stopped, or could not look.
async function hiddenWith(paths) {
  let box, stopped = false; const stop = () => { if (stopped || !box) return; stopped = true; host.call('hidden-stop'); };
  const late = setTimeout(() => { if ($('#dialog').open) return; box = waitBox(t('hidesLooking'), 130); dialog('ask', box, el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog }))); $('#dialog').addEventListener('close', stop, { once: true }); }, 400);
  try { return await host.call('hidden-with', paths); } catch { if (!stopped) toast(t('hidesFailed')); return null; } finally { clearTimeout(late); if (box && !stopped) { $('#dialog').removeEventListener('close', stop); stopped = true; if (box.isConnected) await new Promise((r) => { $('#dialog').addEventListener('close', r, { once: true }); closeDialog(); }); } }   // the event comes late, and would close what opens next
}
// Hidden folders would go too. Resolves with true to spare them, false to delete it all, and null for nothing.
async function askHidden(list, paths, hidden, permanent, sum, what) {
  const held = await ask('weigh', { paths: hidden }), sep = info.platform === 'win32' ? '\\' : '/', only = paths.every((p) => hidden.includes(p));
  const short = (h) => { const top = paths.find((p) => h === p || h.startsWith(p + sep)); return !top || h === top || paths.length > 1 ? base(top ?? h) + (top ? h.slice(top.length) : '') : h.slice(top.length + 1); };
  return new Promise((done) => {
    const act = (spare) => () => { done(spare); for (const b of [no, every, rest]) if (b) b.disabled = true; art.classList.add('go'); setTimeout(() => art.isConnected && closeDialog(), calm() ? 0 : 680); };
    // Losing them takes a second click.
    const every = el('button', { class: 'danger quiet', textContent: t(permanent ? 'hidesAll' : 'hidesAllTrash'), onclick: () => { if (every.dataset.sure) return act(false)(); every.dataset.sure = 1; every.classList.remove('quiet'); every.textContent = t(only ? 'hidesSureIs' : 'hidesSure', num(hidden.length)); } });
    const rest = only ? null : el('button', { class: 'primary', textContent: t(permanent ? 'hidesRest' : 'hidesRestTrash'), onclick: act(true) }), no = el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog }), art = farewell(true, permanent);
    for (const b of [every, rest]) if (b) b.onkeydown = (e) => { if (e.repeat) e.preventDefault(); };
    dialog('bye holds' + (permanent ? ' forever' : ''), art, el('h2', { textContent: t(only ? 'hidesIs' : paths.length > 1 ? 'hidesAmong' : 'hidesInside', num(hidden.length)) }), el('p', { textContent: t('hidesText', num(hidden.length)) }),
      el('ul', { class: 'hides' }, ...hidden.slice(0, 50).map((h) => el('li', { title: h }, icon('hidden'), el('span', { textContent: short(h) }))), hidden.length > 50 && el('li', { textContent: t('truncated', num(hidden.length - 50)) })),
      el('p', { textContent: only ? t(permanent ? 'eraseText' : 'trashText') : t((permanent ? 'hidesEnd' : 'hidesEndTrash') + (hidden.length === 1 ? 'One' : ''), what, bytes(Math.max(0, sum - held))) }), el('div', { class: 'end' }, no, every, rest));
    no.focus(); $('#dialog').addEventListener('close', () => done(null), { once: true });
  });
}
// One at a time, popup included: a second press of the key must not ask, or delete, twice.
let removing = false;
async function removeItems(permanent) {
  if (S.scanning || S.deleting || removing) return;
  removing = true; try { await removeNow(permanent); } finally { removing = false; }
}
async function removeNow(permanent) {
  const token = S.token; let list = [...S.sel.values()].filter((d) => d.id > 0); if (!list.length) return;
  // Something inside a selected folder goes with the folder.
  let paths = await pathsOf(list); const sep = info.platform === 'win32' ? '\\' : '/', all = new Set(paths);
  const nested = (p) => { for (let i = p.lastIndexOf(sep); i > 0; i = p.lastIndexOf(sep, i - 1)) if (all.has(p.slice(0, i))) return true; return false; };
  const keep = paths.map((p) => !nested(p)); list = list.filter((_, i) => keep[i]); paths = paths.filter((_, i) => keep[i]);
  const why = await host.call('protected', { paths, permanent }), blocked = why.findIndex(Boolean);
  if (blocked >= 0) return toast(t({ name: 'oddName', vault: 'inVault', camera: 'cameraNeeds' }[why[blocked]] ?? 'protected', list[blocked].name));
  const hidden = list.some((d) => d.dir) ? await hiddenWith(paths) : []; if (!hidden || token !== S.token) return;
  const what = () => (list.length === 1 ? list[0].name : t('items', num(list.length))), sum = await ask('frees', { ids: list.map((d) => d.id) }), size = bytes(sum), shared = !sum && list.some((d) => d.alloc); let spare = false; if (token !== S.token) return;
  if (hidden.length) { spare = await askHidden(list, paths, hidden, permanent, sum, what()); if (spare === null || token !== S.token) return; }
  else if (permanent || cfg.confirmTrash) {
    const skip = el('input', { type: 'checkbox' });
    const ok = await new Promise((done) => {
      const go = el('button', { class: permanent ? 'danger' : 'primary', textContent: t(permanent ? 'erase' : 'trash'), onclick: () => {
        // The deletion starts now. The drawing plays meanwhile, so it costs no time.
        done(true); go.disabled = no.disabled = skip.disabled = true; art.classList.add('go'); setTimeout(() => art.isConnected && closeDialog(), calm() ? 0 : 680);
      } });
      go.onkeydown = (e) => { if (e.repeat) e.preventDefault(); };   // the Enter that opened the popup, still held
      const art = farewell(list.some((d) => d.dir), permanent), no = el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog });
      dialog('bye' + (permanent ? ' forever' : ''), art, el('h2', { textContent: t(permanent ? 'eraseQ' : 'trashQ', what()) }), el('strong', { class: 'freed', textContent: size }), el('p', { textContent: shared ? t('sharedText') + (permanent ? ' ' + t('noUndo') : '') : t(permanent ? 'eraseText' : 'trashText') }),
        el('div', { class: 'names' }, ...paths.slice(0, 50).flatMap((p) => [p, el('br')]), paths.length > 50 ? t('truncated', num(paths.length - 50)) : ''),
        permanent ? null : el('label', { class: 'check' }, skip, t('dontAsk')), el('div', { class: 'end' }, no, go));
      (permanent ? no : go).focus(); $('#dialog').addEventListener('close', () => done(false), { once: true });
    });
    if (!ok || token !== S.token) return; if (skip.checked) save({ confirmTrash: false });
  }
  if (token !== S.token) return;
  S.deleting = { what, done: 0, total: 0 }; let res; status();
  visitStale();
  try { res = await host.call('delete', { paths, permanent, aware: hidden.length > 0 && !spare, spare }); } finally { S.deleting = false; status(); }
  if (token !== S.token) return;
  const part = list.find((d, i) => d.dir && res[i].part && !res[i].ok), gone = list.filter((_, i) => res[i].ok), kept = res.reduce((a, r) => a + (r.kept ?? 0), 0), bad = res.reduce((a, r) => a + (r.kept ? r.left : r.ok ? 0 : 1), 0), pieces = res.flatMap((r) => r.gone ?? []);
  let r = await ask('remove', { ids: gone.map((d) => d.id) }); if (pieces.length) { r = await ask('removePaths', { paths: pieces }); S.dupes = null; S.sel.clear(); } S.root = r.root;
  for (const d of gone) S.sel.delete(d.id);
  if (Array.isArray(S.dupes)) { const ids = new Set(gone.map((d) => d.id)); S.dupes = S.dupes.map((g) => { const files = g.files.filter((f) => !ids.has(f.id)); return { ...g, files, wasted: g.size * (files.length - 1) }; }).filter((g) => g.files.length > 1); }
  toast(part ? t('failedPart', part.name) : bad ? t(permanent ? 'failed' : 'failedTrash', num(bad)) : kept ? t('hidesKept', num(kept)) : t(permanent ? 'erased' : 'trashed', what())); S.cursor = -1; status(); refresh(false).then(binNow);
}
function contextMenu(e) {
  const list = [...S.sel.values()], d = list[0], one = list.length === 1;
  openMenu(e, [
    ...(one ? [[d.dir ? 'enter' : 'eye', t(d.dir ? 'focus' : 'preview'), () => (d.dir ? focusOn(d.id) : preview(d))], ['open', d.dir ? openIn() : t('open'), () => openItem(d)], ['reveal', t('reveal'), () => reveal(d)], ...(d.dir && !d.link ? [['folderPlus', t('newInside'), () => makeFolder(d.id)]] : [])] : []),
    ['copy', t('copyPath'), async () => host.call('copy', (await pathsOf(list)).join('\n'))], ...(list.every((x) => x.dir && x.id > 0) ? keepEntry(list) : []), null, ['trash', t('trash'), () => removeItems(false)], ['erase', t('erase'), () => removeItems(true), 'red']]);
}
// While it scans, the folder has to wait: the entry stays, and says so.
const keepEntry = (list) => (!vaultOk ? [] : S.scanning ? [['vault', el('span', { class: 'two' }, t('keep'), el('small', { textContent: t('keepLater') })), null]] : [['vault', t('keep'), () => keepItems(list)]]);
// On an empty spot: the folder being looked at.
function folderMenu(e) {
  const d = S.focusInfo; if (!d || !S.rootPath) return;
  placeMenu(e, { ...d, id: S.focus });
}
const openIn = () => t({ win32: 'openWin', darwin: 'openMac' }[info.platform] ?? (info.kde ? 'openKde' : 'openLinux'));
// One folder that is not a row: the one being looked at, or one in the path at the top.
function placeMenu(e, d) {
  S.sel.clear(); S.cursor = -1; selected();   // nothing else may look like the target
  openMenu(e, [d.id !== S.focus && ['enter', t('focus'), () => focusOn(d.id)], ['open', openIn(), () => openItem({ ...d, dir: true })], ['reveal', t('reveal'), () => reveal(d)],
    ['copy', t('copyPath'), async () => host.call('copy', (await pathsOf([d]))[0])], null, ['folderPlus', t(d.id === S.focus ? 'newFolder' : 'newInside'), () => makeFolder(d.id)], ...(d.id > 0 ? keepEntry([d]) : [])].filter((x) => x !== false));
}
const MENU = $('#menu'); MENU.popover = 'manual';
// The disk being looked at, next to the path, and a menu to go to another one without passing by the start.
let vols = [], diskWasOpen = false, diskAsk = 0;
// The menu may take a moment to open. Whatever the user does meanwhile wins over it.
for (const type of ['mousedown', 'keydown']) addEventListener(type, () => { diskAsk++; }, true);
const bare = (p) => p.replace(/(.)[\\/]$/, '$1');
function diskNow() {
  const fold = (p) => (info.platform === 'linux' ? p : p.toLowerCase()), root = fold(bare(S.rootPath)), sep = info.platform === 'win32' ? '\\' : '/';
  return vols.filter((v) => { const d = fold(bare(v.path)); return root === d || root.startsWith(d === '/' ? d : d + sep); }).sort((a, b) => b.path.length - a.path.length)[0];
}
// Its name is shown only if it adds something to the path that follows.
function diskButton() { const b = $('#disk'), v = S.rootPath ? diskNow() : null; b.title = b.ariaLabel = t('keyDisk'); b.replaceChildren(icon('disk'), ...(v?.name ? [el('span', { textContent: v.name })] : []), icon('down', 'small')); }
async function diskMenu() {
  if (!S.rootPath) return; const mine = ++diskAsk, asked = ask('volumes').then((l) => { vols = l; }, () => {});
  await Promise.race([asked, new Promise((r) => setTimeout(r, vols.length ? 250 : 2000))]);   // a disk that is slow to answer does not hold the menu
  if (mine !== diskAsk || !S.rootPath || $('#dialog').open) return;
  const now = diskNow(), r = $('#disk').getBoundingClientRect();
  const row = (v) => el('span', { class: 'to-disk' }, el('b', { textContent: bare(v.path) }), el('span', { textContent: v.name === bare(v.path) ? '' : named(v) }), el('span', { class: 'meter' }, Object.assign(el('i'), { className: v.free / v.total < 0.1 ? 'full' : '', style: `width:${percentWidth(1 - v.free / v.total)}` })), el('small', { textContent: t('free', bytes(v.free), bytes(v.total)) }));
  openMenu({ clientX: r.left, clientY: r.bottom + 6 }, [...vols.map((v) => ['disk', row(v), () => (v === now && bare(S.rootPath) === bare(v.path) ? focusOn(0) : start(v.path, S.check?.view)), 'disk-item' + (v === now ? ' now' : '')]), vols.length ? null : undefined, ['reveal', t('pick'), $('#pick').onclick]].filter((x) => x !== undefined));
  $('#menu .now')?.focus();
}
function openMenu(e, items) {
  const m = MENU; diskAsk++; tooltip(); if (m.isConnected && m.matches(':popover-open')) m.hidePopover();
  ($('#dialog').open ? $('#dialog') : document.body).append(m); m.showPopover();   // above an open dialog, too
  m.replaceChildren(...items.map((i) => (i ? el('button', { role: 'menuitem', class: i[3] ?? '', 'aria-disabled': i[2] ? undefined : 'true', onclick: () => { if (i[2]) { m.hidden = true; i[2](); } } }, icon(i[0]), i[1]) : el('hr')))); m.style.left = m.style.top = 0; m.hidden = false;
  // One corner is always at the cursor. Without room on one side, the menu opens towards the other.
  const w = m.offsetWidth, h = m.offsetHeight, left = e.leftward || e.clientX + w > innerWidth, up = e.clientY + h > innerHeight;
  m.style.left = Math.max(0, left ? e.clientX - w : e.clientX) + 'px'; m.style.top = Math.max(0, up ? e.clientY - h : e.clientY) + 'px';
  m.style.transformOrigin = `${left ? 'right' : 'left'} ${up ? 'bottom' : 'top'}`; m.querySelector('button').focus();
}
addEventListener('mousedown', (e) => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });
// Keys pressed in the menu are not for the list behind it. Only the shortcuts that open something else go through, and close it.
$('#menu').addEventListener('keydown', (e) => { if (e.key === 'F1' || e.key === 'F11' || ((e.ctrlKey || e.metaKey) && /^[a-z,]$/i.test(e.key))) { $('#menu').hidden = true; return; } e.stopPropagation(); const b = [...$('#menu').querySelectorAll('button')], i = b.indexOf(document.activeElement); if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus(); else if (e.key === 'ArrowUp') b[(i - 1 + b.length) % b.length].focus(); else if (e.key === 'Escape') $('#menu').hidden = true; else return; e.preventDefault(); });

function dialog(cls, ...kids) { const d = $('#dialog'); MENU.hidden = true; if (d.contains(MENU)) document.body.append(MENU);
  const stay = d.open && d.classList.contains('inbox') && / inbox\b/.test(cls);   // the open vault drawn again: closing it and opening it would make the whole window blink
  if (d.open && !stay) d.close(); d.className = cls; d.replaceChildren(...kids.filter(Boolean)); if (!stay) d.showModal(); if ($('#toast').classList.contains('on')) raise(); }
// This window above the others, and the whole screen for it.
async function pin() { if (!info.canPin) return; info.pinned = await host.call('pin', !info.pinned); windowButtons(); toast(t(info.pinned ? 'pinOn' : 'pinOff')); }
function windowButtons() {
  const p = $('#pin'), f = $('#full'), text = t(info.full ? 'fullOff' : 'keyFull'); p.hidden = !info.canPin; p.replaceChildren(icon('pin')); p.setAttribute('aria-pressed', String(info.pinned)); p.title = p.ariaLabel = t('keyPin');
  f.replaceChildren(icon(info.full ? 'leave' : 'full')); f.title = f.ariaLabel = text; document.body.classList.toggle('filled', info.full);
}
host.on('full', (on) => { info.full = on; windowButtons(); });
const closeDialog = () => $('#dialog').close();
$('#dialog').addEventListener('close', () => { if ($('#dialog').open) return; if ($('#dialog').contains(MENU)) { MENU.hidden = true; document.body.append(MENU); } quiet($('#dialog')); $('#dialog').replaceChildren(); clearTimeout(vaultTimer); vaultFind = ''; vaultDisk = null; vaultLater = null; forgetSizes(); if (vaultOk) host.call('vault-lock'); bin = bin?.busy ? bin : null; if (binTurnOver) { binTurnOver = false; binNow(); } speak(); });   // the event comes late: another dialog may be up already
// A notice is over everything, also over a dialog that opens later.
function raise() { const n = $('#toast'); n.popover = 'manual'; if (n.matches(':popover-open')) n.hidePopover(); n.showPopover(); }
let toastTimer; function toast(text) { const n = $('#toast'); n.textContent = text; raise(); n.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => n.classList.remove('on'), 4200); }

// ---------- vault ----------
// Putting a folder in takes one click. Seeing or taking out what is inside takes the password, and closing the dialog locks it.
let vaultOk = false, vaultOpen = false, vaultTimer, vaultFind = '', vaultDisk = null, vaultLater = null;   // vaultDisk: the tab of one disk, or null for all of them
const MANY = 6;
// The open vault closes after a while without use. Typing, pressing and scrolling in it are use.
// One without a password has nothing to close.
function shutLater() { clearTimeout(vaultTimer); if (!vaultOpen) vaultTimer = setTimeout(closeDialog, openFor(cfg.vaultMinutes)); }
let awake = 0; for (const type of ['keydown', 'pointerdown', 'wheel']) $('#dialog').addEventListener(type, () => { if (!$('#dialog').matches('.vault:has(.safe, .lostlist)') || Date.now() - awake < 2000) return; awake = Date.now(); shutLater(); host.call('vault-awake').catch(() => {}); }, { passive: true });
// Another window changed the password or the time.
host.on('vault-changed', (m) => { cfg.vaultMinutes = m.minutes; vaultOpen = m.open; if (!$('#dialog').matches('.vault[open]:has(.safe, .lostlist)')) return; if (m.locked) closeDialog(); else if ($('#dialog .safe')) vaultList(); else shutLater(); });
// The chest in the bar has a dot while something from the vault can be seen.
// ---------- the trash ----------
// What is in the trash of every disk. `bin.on` has the paths that are chosen; what is chosen and not on screen counts too.
let bin = null, binTurnOver = false, binTold = () => {}; host.on('trash-progress', (m) => binTold(m));
const BIN_ROWS = 300, MONTH_AGO = 30 * 86400, HEAVY = 100 * 1048576;
async function openTrash() {
  if (S.deleting) return toast(t('deleteFirst'));
  const mine = bin = { on: new Set(), disk: null, sort: 'alloc', down: true };
  const box = waitBox(t('binReading'), 130); dialog('trashbin', box);
  try { Object.assign(mine, await ask('trash')); } catch (e) { if (mine === bin && box.isConnected) { closeDialog(); toast(reason(e)); } return; }
  if (mine === bin && box.isConnected) drawTrash();
}
const inBin = () => bin.items.filter((d) => !bin.disk || d.disk === bin.disk), weigh = (l) => l.reduce((a, d) => a + d.alloc, 0);
function drawTrash(first = true) {
  const list = inBin(), now = Date.now() / 1000, disks = [...new Set(bin.items.map((d) => d.disk))].sort(), can = info.platform !== 'darwin';
  const outside = () => el('button', { class: 'plain first', onclick: () => host.call('open-bin') }, icon('open'), t(info.platform === 'darwin' ? 'binFinder' : 'binOutside'));
  const shut = () => el('button', { class: 'plain', textContent: t('close'), onclick: closeDialog });
  if (!bin.items.length) {
    const no = bin.denied.length > 0, end = shut(); dialog('trashbin none', farewell(false, false), el('h2', { textContent: t(no ? 'binDenied' : 'binEmpty') }), el('p', { textContent: t(no ? (info.platform === 'darwin' ? 'binDeniedMac' : 'binDeniedText') : 'binEmptyText') }), el('div', { class: 'end' }, outside(), end)); return end.focus();
  }
  const dated = bin.items.some((d) => d.when), plain = dated ? '' : ' undated';   // macOS does not say when
  const total = weigh(list) || 1, cats = CATEGORIES.map((name, i) => ({ name, i, value: list.reduce((a, d) => a + d.cats[i], 0) })).filter((c) => c.value).sort((a, b) => b.value - a.value);
  const key = { alloc: (d) => d.alloc, when: (d) => d.when }[bin.sort], order = (a, b) => ((key ? key(a) - key(b) : a.name.localeCompare(b.name, undefined, { numeric: true })) || a.path.localeCompare(b.path)) * (bin.down ? -1 : 1);
  const shown = list.toSorted(order).slice(0, BIN_ROWS), most = Math.max(1, ...list.map((d) => d.alloc));
  const picks = [['checkAll', list], ['binOld', list.filter((d) => d.when && now - d.when > MONTH_AGO)], ['binHeavy', list.filter((d) => d.alloc >= HEAVY)]].filter(([, l], i) => l.length && (!i || l.length < list.length));
  const boxes = shown.map((d) => el('input', { type: 'checkbox', checked: bin.on.has(d.path), 'aria-label': d.name, onchange: (e) => { if (e.currentTarget.checked) bin.on.add(d.path); else bin.on.delete(d.path); fresh(); } }));
  const chosen = () => bin.items.filter((d) => bin.on.has(d.path)), quick = picks.map(([name, l]) => el('button', { onclick: () => { const all = l.every((d) => bin.on.has(d.path)); for (const d of l) if (all) bin.on.delete(d.path); else bin.on.add(d.path); fresh(); } }, t(name), el('span', { textContent: bytes(weigh(l)) })));
  const back = can && el('button', { class: 'plain', onclick: () => actTrash('restore', chosen().filter((d) => d.from)) }), gone = el('button', { class: 'danger', onclick: () => askErase(chosen()) });
  const fresh = () => {
    const l = chosen(), home = l.filter((d) => d.from); shown.forEach((d, i) => { boxes[i].checked = bin.on.has(d.path); });
    picks.forEach(([, p], i) => quick[i].setAttribute('aria-pressed', String(p.every((d) => bin.on.has(d.path)))));
    gone.disabled = !l.length; gone.replaceChildren(icon('trash'), l.length ? t('binErase', num(l.length), bytes(weigh(l))) : t('erase'));
    if (back) { back.disabled = !home.length; back.replaceChildren(icon('restore'), home.length ? t('binRestoreN', num(home.length)) : t('binRestore')); }
  };
  const head = (id, text) => el('button', { class: id, 'aria-label': t(text) + (bin.sort === id ? ', ' + t(bin.down ? 'sortedDown' : 'sortedUp') : ''), onclick: () => { bin.down = bin.sort === id ? !bin.down : id !== 'name'; bin.sort = id; redraw('.heads .' + id); } }, t(text), bin.sort === id && icon('down', bin.down ? 'i' : 'flip'));
  const redraw = (at) => { const y = $('#dialog ul')?.scrollTop ?? 0; drawTrash(false); $('#dialog ul').scrollTop = at ? 0 : y; $('#dialog ' + (at ?? 'ul input'))?.focus({ preventScroll: true }); };
  const kids = [
    el('header', {}, el('div', {}, el('h2', { textContent: t('binTitle') }), el('p', { textContent: t('items', num(list.length)) + '. ' + t('binText') })), el('strong', { textContent: bytes(weigh(list)) })),
    disks.length > 1 && el('div', { class: 'sides', role: 'group', 'aria-label': t('binDisks') }, ...[null, ...disks].map((d, i) => el('button', { class: 'd' + i, 'aria-pressed': String(bin.disk === d), onclick: () => { bin.disk = d; bin.on.clear(); redraw('.sides .d' + i); } }, d === null ? t('binAll') : d === '/' ? t('binMain') : base(d), el('span', { textContent: bytes(weigh(bin.items.filter((x) => !d || x.disk === d))) })))),
    cats.length > 0 && el('div', { class: 'mix' }, el('div', { class: 'bar', 'aria-hidden': 'true' }, ...cats.map((c) => el('i', { style: `flex:${c.value / total};background:var(--c${c.i})` }))), el('ul', { class: 'key' }, ...cats.slice(0, 5).map((c) => el('li', {}, el('i', { class: 'dot', style: `background:var(--c${c.i})` }), t(c.name), el('span', { textContent: bytes(c.value) }))))),
    el('div', { class: 'quick', role: 'group', 'aria-label': t('binQuick') }, ...quick),
    el('div', { class: 'heads' + plain }, head('name', 'binWhat'), dated && head('when', 'binWhen'), head('alloc', 'binWeight')),
    el('ul', { class: 'things' + plain }, ...shown.map((d, i) => el('li', { style: `--part:${percentWidth(d.alloc / most)}` }, el('label', { title: d.from ?? d.path }, boxes[i], kindIcon(d), el('span', { class: 'nm' }, el('b', { textContent: d.name }), (d.from || can || d.dir) && el('small', { textContent: d.from ? d.from.slice(0, -d.name.length).replace(/(.)[\\/]$/, '$1') : can ? t(d.stray ? 'binStray' : 'binNowhere') : t('filesN', num(d.files)) })), dated && el('span', { class: 'when', textContent: d.when ? date(d.when) : '–' }), el('b', { class: 'size', textContent: bytes(d.alloc) }))))),
    list.length > shown.length && el('p', { class: 'hint', textContent: t('truncated', num(list.length - shown.length)) }),
    bin.denied.length > 0 && el('p', { class: 'hint', textContent: t(info.platform === 'darwin' ? 'binPartMac' : 'binDeniedText') }),
    el('div', { class: 'end' }, outside(), shut(), back, gone)];
  if (first) dialog('trashbin', ...kids); else $('#dialog').replaceChildren(...kids.filter(Boolean));
  fresh(); if (first) (quick[0] ?? gone).focus();
}
function askErase(list) {
  if (!list.length) return; const art = farewell(list.some((d) => d.dir), true), no = el('button', { class: 'plain', textContent: t('cancel'), onclick: () => { drawTrash(); freshBin(); } });
  dialog('bye forever', art, el('h2', { textContent: t('eraseQ', list.length === 1 ? list[0].name : t('items', num(list.length))) }), el('strong', { class: 'freed', textContent: bytes(weigh(list)) }), el('p', { textContent: t('eraseText') }),
    el('div', { class: 'names' }, ...list.slice(0, 50).flatMap((d) => [d.from ?? d.name, el('br')]), list.length > 50 ? t('truncated', num(list.length - 50)) : ''), el('div', { class: 'end' }, no, el('button', { class: 'danger', textContent: t('erase'), onclick: () => actTrash('erase', list) }))); no.focus();
}
async function actTrash(verb, list) {
  if (!list.length || bin.busy) return; const mine = bin; mine.busy = true; binTurnOver = true;
  const note = el('p', { role: 'status', textContent: t(verb === 'erase' ? 'binErasing' : 'binRestoring', num(0), num(list.length)) }), box = el('div', { class: 'wait' }, loader(130), note);
  binTold = (m) => { note.textContent = t(verb === 'erase' ? 'binErasing' : 'binRestoring', num(m.done), num(m.total)); }; dialog('trashbin', box);
  let res; try { res = await host.call('trash-act', { verb, items: list.map((d) => ({ path: d.path, from: d.from })) }); } catch { res = list.map(() => ({ ok: false })); } finally { binTold = () => {}; mine.busy = false; }
  const done = list.filter((_, i) => res[i].ok), gone = list.filter((_, i) => res[i].error === 'gone'), paths = new Set([...done, ...gone].map((d) => d.path)), bad = list.length - done.length - gone.length;
  mine.items = mine.items.filter((d) => !paths.has(d.path)); for (const p of paths) mine.on.delete(p); if (mine.disk && !mine.items.some((d) => d.disk === mine.disk)) mine.disk = null;
  if (verb === 'restore' && done.length) visitStale();
  const inside = verb === 'restore' && S.rootPath && res.some((r) => r.ok && r.to.startsWith(S.rootPath.replace(/[\\/]$/, '') + (info.platform === 'win32' ? '\\' : '/')));
  toast(bad ? t(verb === 'erase' ? 'binEraseFailed' : 'binRestoreFailed', num(bad)) : !done.length ? t('binGone') : t(verb === 'erase' ? 'binErased' : 'binRestored', num(done.length), bytes(weigh(done))) + (inside ? ' ' + t('binRescan') : ''));
  if (mine === bin && box.isConnected) drawTrash(); else if (!$('#dialog').open) { binTurnOver = false; binNow(); }
  if (bad || mine !== bin) freshBin();   // it may have been closed and opened again meanwhile
}
// The system may have emptied it, or put something back, while this window was behind.
async function freshBin() {
  const mine = bin, up = () => mine === bin && !mine.busy && $('#dialog').open && $('#dialog').classList.contains('trashbin') && !$('#dialog .wait'); if (!mine?.items || mine.reading || !up()) return;
  mine.reading = true; let got; try { got = await ask('trash'); } catch { return; } finally { mine.reading = false; }
  const sum = (b) => b.denied.length + '|' + b.items.map((d) => d.path + d.alloc + d.from).sort().join('|'); if (!up() || sum(got) === sum(mine)) return;
  const had = mine.items.length, y = $('#dialog ul.things')?.scrollTop ?? 0, now = new Map(got.items.map((d) => [d.path, d.from])), was = new Map(mine.items.map((d) => [d.path, d.from]));
  for (const p of mine.on) if (!now.has(p) || now.get(p) !== was.get(p)) mine.on.delete(p);
  Object.assign(mine, got); binTurnOver = true; if (mine.disk && !got.items.some((d) => d.disk === mine.disk)) mine.disk = null;
  drawTrash(!had || !got.items.length); const ul = $('#dialog ul.things'); if (ul) { ul.scrollTop = y; if (!$('#dialog').contains(document.activeElement)) $('#dialog .quick button')?.focus({ preventScroll: true }); }
}
addEventListener('focus', freshBin);
function visible(n) { const b = $('#vault'); b.classList.toggle('peek', n > 0); b.title = b.ariaLabel = n ? t('vault') + '. ' + t('shownN', num(n)) : t('vault'); }
async function hideAll() { const failed = await host.call('vault-hide'); visible((await host.call('vault')).shown); toast(failed ? t('keepFailed', num(failed)) : t('allHidden')); }
function diskOf(p) { if (info.platform === 'win32') return p.startsWith('\\\\') ? p.split('\\').slice(0, 4).join('\\') : p.slice(0, 2).toUpperCase(); const v = p.match(/^\/Volumes\/([^/]+)/); return v ? v[1] : 'Mac'; }
const field = (label) => el('input', { type: 'password', class: 'field', placeholder: label, 'aria-label': label, autocomplete: 'off' });
const honest = () => el('p', { class: 'honest' }, icon('hidden'), el('span', { textContent: t('vaultHonest') }));
function vaultForm(title, text, inputs, action, submit, ...more) {
  const off = action === t('protectOff');   // the one that takes protection away does not look like the way to go
  const art = chest(false), bad = el('p', { class: 'bad', role: 'alert' }), go = el('button', { class: off ? 'danger quiet' : 'primary', textContent: action });
  const say = (m) => { bad.textContent = m; art.classList.remove('no'); art.getBoundingClientRect(); art.classList.add('no'); };
  const form = el('form', { onsubmit: async (e) => { e.preventDefault(); if (go.disabled) return; go.disabled = true; try { await submit(say); } catch (x) { say(x.message); } finally { go.disabled = false; } } }, ...inputs, bad, el('div', { class: 'end' }, ...more, el('button', { type: 'button', class: 'plain', textContent: t('cancel'), onclick: closeDialog }), go));
  dialog('vault', art, el('h2', { textContent: title }), text && el('p', { textContent: text }), action === t('create') && honest(), form); inputs[0].focus();
}
// Asks for a new password twice, shows the recovery code, then goes on.
function askPassword(title, text, action, method, next, ...more) {
  const a = field(t('password')), b = field(t('passwordAgain'));
  vaultForm(title, text, [a, b], action, async (say) => {
    if (a.value.length < 4) return say(t('short')); if (a.value !== b.value) return say(t('differ'));
    const code = await host.call(method, a.value); clearTimeout(vaultTimer);   // the code is shown only once: it stays until it is saved
    dialog('vault', chest(true), el('h2', { textContent: t('codeTitle') }), el('p', { textContent: t('codeText') }), el('div', { class: 'code', textContent: code }),
      el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('copyCode'), onclick: async (e) => { const b = e.target; await host.call('copy', code); b.textContent = t('copied'); } }), el('button', { class: 'primary', textContent: t('codeSaved'), onclick: next })));
  }, ...more);
}
// The first time: with a password or without one. Without it there is a small reminder in the vault and in the settings.
function askProtect(intro, next, pending) {
  const yes = el('button', { class: 'primary', textContent: t('protectYes'), onclick: () => askPassword(t('vaultNew'), t('protectAsks'), t('create'), 'vault-create', next) });
  const no = el('button', { class: 'plain', textContent: t('protectNo'), onclick: async () => { yes.disabled = no.disabled = true; try { await host.call('vault-create', null); } catch (e) { closeDialog(); return toast(reason(e)); } vaultOpen = true; next(); } });
  dialog('vault', chest(false), el('h2', { textContent: t('vaultNew') }), el('p', { textContent: intro }), pending && el('p', { class: 'pending' }, t('tuckFirst'), ' ', el('b', { title: pending.paths.join('\n'), textContent: someOf(pending.list.map((d) => d.name)).join(', ') })), el('div', { class: 'protect' }, el('b', { textContent: t('protectAsk') }), el('p', { textContent: t('protectText') })), el('p', { class: 'fine', textContent: t('vaultHonest') }), el('div', { class: 'end' }, el('button', { class: 'plain first', textContent: t('cancel'), onclick: closeDialog }), no, yes)); yes.focus();
}
const addPassword = () => askPassword(t('protectAdd'), t('protectAsks'), t('savePassword'), 'vault-password', () => vaultList());
function dropPassword() {
  const p = field(t('passwordOrCode'));
  vaultForm(t('protectOff'), t('protectOffText'), [p], t('protectOff'), async (say) => {
    const r = await host.call('vault-unprotect', p.value); if (!r.ok) { p.select(); return say(r.wait ? t('waitTry', r.wait) : t('wrong')); }
    vaultOpen = true; vaultList(t('protectGone'));
  });
}
const manage = () => changePassword();
// `then`: what to open once the password is right, in place of the vault.
async function openVault(pending, then = vaultList) {
  const v = await host.call('vault'); vaultOpen = v.open; if (v.broken) return vaultLost();
  const go = async () => { if (pending) await hideItems(pending); await then(); if (then === vaultList) askBefore(); };
  if (v.open) { await host.call('vault-unlock', ''); return then(); }
  if (!v.exists) return askProtect(t({ darwin: 'vaultIntroMac', linux: info.kde ? 'vaultIntroKde' : 'vaultIntroLinux' }[info.platform] ?? 'vaultIntro'), go, pending);
  const p = field(t('passwordOrCode'));
  vaultForm(t('vault'), '', [p], t('unlock'), async (say) => {
    const r = await host.call('vault-unlock', p.value);
    if (!r.ok) { p.select(); return say(r.wait ? t('waitTry', r.wait) : t('wrong')); }
    if (r.recovery) return changePassword(t('recovered'), then === manage ? vaultList : then);
    then();
  });
}
// A new vault knows nothing of an earlier one, as after formatting the computer, whose folders may still be hidden on another disk.
function askBefore() {
  if (!$('#dialog .safe')) return;
  vaultAsks({ art: seeker(120), title: t('beforeAsk'), text: [el('p', { textContent: t('beforeText') }), el('p', { textContent: t('beforeLater') })], no: t('beforeNo'), yes: t('beforeYes'), act: findLost });
}
// The list is there but cannot be read, as after installing Windows again.
function vaultLost() {
  const go = el('button', { class: 'primary', textContent: t('startOver'), onclick: async () => { try { await host.call('vault-restart'); openVault(null, findLost); } catch { closeDialog(); toast(t('vaultBroken')); } } });
  dialog('vault', chest(false), el('h2', { textContent: t('vault') }), el('p', { textContent: t('vaultBroken') + ' ' + t('startOverText') }), el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog }), go)); go.focus();
}
// Looks for folders that an earlier vault hid, on every disk, and offers to put them back or to show them.
let findTold = () => {}; host.on('find-progress', (m) => findTold(m));
async function findLost() {
  clearTimeout(vaultTimer);
  const count = el('p', { role: 'status', textContent: t('finding') }), end = el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('findStop'), onclick: (e) => { e.currentTarget.disabled = true; host.call('vault-find-stop'); } }));
  dialog('vault finder', seeker(120), el('h2', { textContent: t('findLost') }), count, end); end.firstChild.focus();
  findTold = (m) => { count.textContent = (m.dirs ? t('foldersN', num(m.dirs)) + '. ' : '') + t('foundN', num(m.found)); };
  let list; try { list = await host.call('vault-find'); } catch { return count.isConnected ? openVault() : undefined; } finally { findTold = () => {}; }
  if (!count.isConnected) return;   // closed meanwhile
  shutLater();
  const back = el('button', { class: 'plain first', textContent: t('backToVault'), onclick: () => vaultList() });
  if (!list.length) { dialog('vault finder', chest(false), el('h2', { textContent: t('findLost') }), el('p', { textContent: t('foundNone') }), el('div', { class: 'end' }, back)); return back.focus(); }
  const boxes = list.map((p) => el('input', { type: 'checkbox', checked: true, value: p })), all = el('input', { type: 'checkbox', checked: true }), note = el('p', { id: 'vaultnote', role: 'status', textContent: t('foundText') });
  const chosen = () => boxes.filter((b) => b.checked).map((b) => b.value), acts = [];
  const fresh = () => { const n = chosen().length; all.checked = n === list.length; all.indeterminate = n > 0 && n < list.length; for (const b of acts) b.disabled = !n; };
  all.onchange = () => { for (const b of boxes) b.checked = all.checked; fresh(); }; for (const b of boxes) b.onchange = fresh;
  const recover = (show) => async () => {
    const paths = chosen(); for (const b of [back, all, ...boxes, ...acts]) b.disabled = true; note.textContent = t(show ? 'showing' : 'hiding');
    const r = await host.call('vault-recover', { paths, show }).catch(() => ({ done: [] })); if (r.recent) cfg.recent = r.recent;
    if (r.done.length) { visitStale(); amend(show ? r.done.flatMap((p) => [p, p.replace(/(.)\.noindex$/, '$1')]) : [], show && info.platform !== 'darwin' ? [] : r.done); }   // on a Mac one that is shown gets its name back
    if (note.isConnected) vaultList(r.done.length < paths.length ? t('recoverFailed', num(paths.length - r.done.length)) : t(show ? 'recoverShown' : 'recovered2', num(r.done.length)));
  };
  acts.push(el('button', { class: 'plain', textContent: t('recoverShow'), onclick: recover(true) }), el('button', { class: 'primary', textContent: t('recoverKeep'), onclick: recover(false) }));
  dialog('vault finder', el('h2', { textContent: t('foundN', num(list.length)) }), note, el('label', { class: 'pickall' }, all, t('pickAll')),
    el('ul', { class: 'lostlist' }, ...boxes.map((b) => el('li', {}, el('label', { title: b.value }, b, el('span', {}, el('b', { textContent: info.platform === 'darwin' ? base(b.value).replace(/(.)\.noindex$/, '$1') : base(b.value) }), el('small', { textContent: b.value })))))), el('div', { class: 'end' }, back, ...acts)); acts[1].focus();
}
const changePassword = (why, then = vaultList) => askPassword(t('newPassword'), why ?? t('newCode'), t('savePassword'), 'vault-password', () => then(), el('button', { type: 'button', class: 'plain first', textContent: t('protectOff'), onclick: dropPassword }));
// What each folder of the vault holds, for the list. Counted one by one while the vault is open, and forgotten when it closes.
const held = new Map(); let toCount = [], counting = false, countRun = 0, vaultSort = 'name', vaultDown = false;
function forgetSizes() { countRun++; held.clear(); toCount = []; if (counting) ask('stopMeasure'); counting = false; }
async function countKept(items) {
  toCount = items.filter((d) => !d.missing && !held.has(d.path)); if (counting) return;
  counting = true; const run = countRun;
  while (toCount.length) {
    const { path, at } = toCount.shift(); if (held.has(path)) continue;
    const r = await ask('measure', { path: at, exclude: cfg.exclude }).catch(() => null); if (run !== countRun) return;
    held.set(path, r ?? { failed: true }); fillKept();
  }
  counting = false; fillKept();
}
// The disk that a group of the vault is on, if it is connected.
const volumeOf = (name) => vols.find(({ path: p }) => (info.platform === 'win32' ? bare(p).toUpperCase() === name : info.platform === 'darwin' ? p === (name === 'Mac' ? '/' : '/Volumes/' + name) : name === 'Linux' ? p === '/' : p === name || (p !== '/' && base(p) === name)));
// Its name. One that is not connected, or has not answered yet, has only its letter.
const diskTitle = (name) => { const v = info.platform === 'win32' && volumeOf(name); return v ? named(v) : name; };
// A folder of the vault inside another one of it is counted with that one.
const outermost = (list) => { const sep = info.platform === 'win32' ? '\\' : '/'; return list.filter((d) => !list.some((o) => o !== d && !o.missing && d.path.startsWith(o.path + sep))); };
// The cards of the disks: what the vault keeps on each one, next to all that is used on it.
let vaultDisks = [];
function fillDisks() {
  const cards = [...document.querySelectorAll('#dialog .disktabs button')]; if (!cards.length) return;
  const facts = vaultDisks.map(([name, list]) => {
    const here = list.filter((d) => !d.missing), v = volumeOf(name), got = outermost(here).map((d) => held.get(d.path));
    return { name, count: list.length, here: here.length, v, counted: got.every(Boolean), failed: got.length > 0 && got.every((h) => h?.failed), kept: got.reduce((a, h) => a + (h && !h.failed ? h.alloc : 0), 0), total: v?.total ?? 0, free: v?.free ?? 0 };
  }), sum = (k) => facts.reduce((a, f) => a + f[k], 0), on = facts.filter((f) => f.v);
  const all = { count: sum('count'), here: sum('here'), v: on.length, counted: facts.every((f) => f.counted), failed: facts.every((f) => f.failed || !f.here), kept: sum('kept'), held: on.reduce((a, f) => a + f.kept, 0), total: sum('total'), free: sum('free') };
  for (const [i, f] of [all, ...facts].entries()) {
    const b = cards[i], name = i ? diskTitle(f.name) : t('allDisks'), size = f.here ? (!f.counted ? '…' : f.failed ? '–' : bytes(f.kept)) : t(f.v ? 'nothingThere' : 'diskAway'), kept = f.held ?? f.kept, [mine, rest] = b.querySelectorAll('.share i');
    b.querySelector('b').textContent = name; b.querySelector('small').textContent = i && name !== f.name ? f.name : ''; b.querySelector('.held').textContent = size; b.classList.toggle('away', !f.here); b.querySelector('.share').classList.toggle('none', !f.v);
    if (f.v) { mine.style.width = percentWidth(Math.min(1, kept / f.total)); mine.hidden = !kept; rest.style.width = percentWidth(Math.max(0, f.total - f.free - kept) / f.total); }
    const words = [name + (i && name !== f.name ? ` (${f.name})` : ''), t('foldersN', num(f.count)) + (f.here && f.counted && !f.failed ? ', ' + bytes(f.kept) : ''), !f.here && size, f.v && t('free', bytes(f.free), bytes(f.total)), b.dataset.seen && t('shownN', b.dataset.seen)].filter(Boolean);
    b.title = words.join('\n'); b.ariaLabel = words.join('. ');
  }
  for (const s of document.querySelectorAll('#dialog .disk .label')) { const name = diskTitle(s.dataset.disk); s.textContent = name; s.hidden = name === s.dataset.disk; }
  $('#dialog .sharekey').hidden = !on.length;
}
// Writes the numbers into the rows on screen. The order changes only when there is nothing left to count, so no row moves away from the pointer meanwhile.
function fillKept() {
  fillDisks();
  const rows = [...document.querySelectorAll('#dialog .list .tile')]; if (!rows.length) return;
  const known = rows.filter((li) => !li.classList.contains('missing')).map((li) => held.get(li.dataset.path)).filter((h) => h && !h.failed), most = Math.max(1, ...known.map((h) => h.alloc)), num0 = (h) => (h?.failed ? '–' : null);
  for (const li of rows) {
    const h = held.get(li.dataset.path); if (!h || li.classList.contains('missing')) continue;
    const [files, size, when] = li.querySelectorAll('.cell'); li.classList.remove('counting');
    files.textContent = num0(h) ?? num(h.files); size.textContent = num0(h) ?? bytes(h.alloc); when.textContent = num0(h) ?? (h.files && date(h.mtime) || '–');
    if (!h.failed) { li.style.setProperty('--part', percentWidth(h.alloc / most)); files.title = t('filesN', num(h.files)) + ', ' + t('foldersN', num(h.dirs)) + (h.deniedCount ? '. ' + t('denied', num(h.deniedCount)) : ''); size.title = `${t('size')} ${bytes(h.size)}, ${t('alloc').toLowerCase()} ${bytes(h.alloc)}`; }
  }
  const once = outermost(rows.map((li) => ({ path: li.dataset.path, missing: li.classList.contains('missing') }))).filter((d) => !d.missing).map((d) => held.get(d.path)).filter((h) => h && !h.failed);
  const sum = $('#dialog .sum'); if (sum) sum.textContent = !counting && once.length ? ', ' + t('filesN', num(once.reduce((a, h) => a + h.files, 0))) + ', ' + bytes(once.reduce((a, h) => a + h.alloc, 0)) : '';
  if (!counting) sortKept();
}
function sortKept() {
  const v = (li) => { const h = held.get(li.dataset.path); return h && !h.failed ? h[vaultSort] : -1; }, name = (li) => li.querySelector('b').textContent;
  for (const ul of document.querySelectorAll('#dialog .list ul')) {
    const was = [...ul.children], now = was.toSorted((a, b) => a.classList.contains('missing') - b.classList.contains('missing') || ((vaultSort === 'name' ? 0 : v(a) - v(b)) || name(a).localeCompare(name(b))) * (vaultDown ? -1 : 1));
    if (now.some((li, i) => li !== was[i])) { const at = document.activeElement; ul.append(...now); if (ul.contains(at)) at.focus({ preventScroll: true }); }
  }
  for (const b of document.querySelectorAll('#dialog .heads [data-by]')) { const on = b.dataset.by === vaultSort; b.classList.toggle('on', on); b.classList.toggle('down', on && vaultDown); b.setAttribute('aria-pressed', String(on)); }
}
// On a Mac there are two ways of hiding. Each button says what it does, step by step, while the pointer or the keyboard is on it.
// [hides from Spotlight, name, drawing on the button, good, bad]. The words are in i18n.js: finderGood1, deepBad2...
const MODES = [[false, 'finder', 'reveal', 3, 1], [true, 'deep', 'scan', 2, 2]];
const lines = (mode, kind, n) => Array.from({ length: n }, (_, k) => t(mode + kind + (k + 1)));
function lesson(b, deep, mode, good, bad) {
  $('#lesson')?.remove(); if (!b) return;
  const list = (kind, n) => el('div', { class: kind.toLowerCase() }, el('h4', { textContent: t('mode' + kind) }), el('ul', {}, ...lines(mode, kind, n).map((x) => el('li', {}, icon(kind === 'Good' ? 'check' : 'warn'), el('span', { textContent: x })))));
  const place = (name, art, out) => el('span', { class: 'seen' + (out ? ' out' : '') }, icon(art), el('b', { textContent: name }), el('small', { textContent: t(out ? 'modeGone' : 'modeSeen') }));
  const box = el('div', { id: 'lesson', class: mode, role: 'tooltip', popover: 'manual' }, el('div', { class: 'scene' }, kept(), el('span', { class: 'called' }, el('b', { textContent: t('modeSample') }), deep && el('i', { textContent: '.noindex' })), el('span', { class: 'places' }, place('Finder', 'reveal', true), place('Spotlight', 'scan', deep))),
    el('div', { class: 'sides' }, list('Good', good), list('Bad', bad)), el('div', { class: 'case' }, icon('save'), el('div', {}, el('b', { textContent: t('modeCase') }), el('p', { textContent: t(mode + 'Case') }))), el('p', { class: 'for', textContent: t(mode + 'For') }));
  $('#dialog').append(box); box.showPopover();   // above the open dialog
  const r = b.getBoundingClientRect(), w = box.offsetWidth; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; box.style.top = Math.max(8, Math.min(innerHeight - box.offsetHeight - 8, r.bottom + 10)) + 'px';
}
let modeTold = () => {}; host.on('mode-progress', (m) => modeTold(m));
function modePicker(deep, items) {
  const go = async (to) => {
    const safe = $('#dialog .safe'); if (!safe) return; lesson();
    const say = el('span', { textContent: t('modeChanging') }), cover = el('div', { class: 'changing', role: 'status' }, loader(120), say), since = performance.now();
    for (const b of $('#dialog').querySelectorAll('button, input')) b.disabled = true; safe.append(cover); modeTold = (m) => { say.textContent = t('modeProgress', num(m.done + 1), num(m.total)); };
    let failed = null, moves = []; try { ({ failed, moves } = await host.call('vault-mode', to)); } catch { /* told below */ } finally { modeTold = () => {}; }
    if (items.length) await new Promise((r) => setTimeout(r, Math.max(0, (calm() ? 0 : 900) - (performance.now() - since))));   // long enough to be seen
    follow(moves);   // also with the vault locked in the meantime
    if (cover.isConnected) { await vaultList(failed === null ? t('modeFailed') : failed ? t('modeSome', num(failed)) : t(to ? 'modeDeepDone' : 'modeFinderDone')); $('#dialog .modes [aria-checked=true]')?.focus(); lesson(); }
  };
  const ask = (to, b) => {
    if (to === deep) return; if (!to || !items.some((d) => !d.missing)) return go(to); lesson();
    const one = items.find((d) => !d.missing).name; vaultAsks({ art: chest(false), title: t('modeAsk'), text: [el('p', { textContent: t('modeAskText') }), el('p', { textContent: t('modeAskCase') }), el('p', { class: 'where', textContent: one + ' → ' + one + '.noindex' })], no: t('cancel'), yes: t('modeAskYes'), back: b, act: () => go(to) });
  };
  const buttons = MODES.map(([to, mode, art, good, bad]) => el('button', { role: 'radio', 'aria-checked': String(to === deep), tabIndex: to === deep ? 0 : -1, 'aria-description': [...lines(mode, 'Good', good), ...lines(mode, 'Bad', bad), t(mode + 'Case')].join(' '), onclick: (e) => ask(to, e.currentTarget), onmouseenter: (e) => lesson(e.currentTarget, to, mode, good, bad), onmouseleave: () => lesson(), onfocus: (e) => { if (e.currentTarget.matches(':focus-visible')) lesson(e.currentTarget, to, mode, good, bad); }, onblur: () => lesson() }, icon(art), el('span', { textContent: t(mode + 'Mode') })));
  return el('div', { class: 'modes' }, el('span', { textContent: t('modeLabel') }), el('div', { class: 'chips', role: 'radiogroup', 'aria-label': t('modeLabel'), onkeydown: (e) => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); buttons.find((b) => b !== document.activeElement)?.focus(); } }, ...buttons));
}
// Folders of the vault got another name on the disk: what is on screen, or waiting behind it, goes with them.
function follow(moves) {
  const to = (p) => { const m = p && moves.find(([a, b]) => a !== b && (p === a || p.startsWith(a + '/'))); return m ? m[1] + p.slice(m[0].length) : p; };
  if (moves.every(([a, b]) => a === b)) return; visitStale();
  if (visit) { visit.root = to(visit.root); if (visit.from) Object.assign(visit.from, { root: to(visit.from.root), path: to(visit.from.path) }); }
  const root = to(S.rootPath); if (root && root !== S.rootPath) start(root);
}
// Where a folder is, short: its disk and the folder that holds it.
function around(p) { const sep = p.includes('\\') ? '\\' : '/', parts = p.split(sep).slice(0, -1); return parts.length > 3 ? [parts[0], '…', parts.at(-1)].join(sep) : parts.join(sep) || sep; }
// The folders that stay, and the window around them, slide to their new place.
function gliding() {
  const d = $('#dialog'), tiles = () => [...d.querySelectorAll('.tile')], tall = d.offsetHeight, was = new Map(tiles().map((li) => [li.dataset.path, [li.offsetLeft, li.offsetTop]])), how = { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' };
  return () => {
    const now = d.offsetHeight; if (now !== tall) d.animate([{ height: tall + 'px', overflow: 'hidden' }, { height: now + 'px', overflow: 'hidden' }], how);
    for (const li of tiles()) { const at = was.get(li.dataset.path), x = at && at[0] - li.offsetLeft, y = at && at[1] - li.offsetTop; if (x || y) li.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], how); }
  };
}
async function vaultList(note, reopened, glide) {
  if ($('#dialog .ask')) { vaultLater = [note]; return; }   // a question is up: draw once it is answered
  let items, how; try { [items, how] = await Promise.all([host.call('vault-list'), host.call('vault')]); } catch (e) { if (/locked/.test(e.message)) return openVault(); closeDialog(); return toast(reason(e)); }
  vaultOpen = how.open;
  shutLater();
  const act = (name, d, text) => async (e) => {
    const b = e.currentTarget, tile = b.closest('.tile'); b.disabled = true; vaultNote(text);
    try {
      const err = await host.call(name, d.path);
      if (name !== 'vault-remove') vaultNote(err ? t('openFailed', d.name) : t('vaultHonest'));
      else { if (err) { tile.classList.add('leaving'); await new Promise((r) => setTimeout(r, 420)); } if ($('#dialog .safe')) vaultList(t(err ? 'takenOut' : 'offList', d.name), false, true); if (err) { visitStale(d.at); follow([[d.at, d.to]]); amend([d.to]); } }
    } catch (x) { if ($('#dialog .safe')) vaultList(t(/taken/.test(x.message) ? 'nameTaken' : 'showFailed', d.name)); }
    b.disabled = false;
  };
  // The app would lose track of a folder that is still hidden somewhere, so this takes a second click.
  const forget = (d) => (e) => { const b = e.currentTarget; if (b.dataset.sure) return act('vault-remove', d, '')(e); b.dataset.sure = 1; b.lastChild.textContent = t('offListSure'); vaultNote(t(info.platform === 'linux' ? 'offListWarnLinux' : 'offListWarn')); };
  const small = (name, label, onclick, props = {}) => el('button', { class: 'icon', title: label, 'aria-label': label, onclick, ...props }, icon(name));
  const confirmOut = (d) => (e) => {
    const b = e.currentTarget; vaultAsks({ art: rising(), title: t('outAsk', d.name), text: [el('p', { class: 'where', textContent: d.path }), el('p', { textContent: t('outText') })], no: t('outNo'), yes: t('takeOut'), back: b, act: () => act('vault-remove', d, t('showing'))({ currentTarget: b }) });
  };
  const press = (li, q) => () => li.querySelector(q).click();
  // Shows or hides again, without taking anything out. Hiding everything also shuts the lid for a moment.
  const cover = (list, hide) => async () => {
    const paths = list.filter((d) => !d.missing).map((d) => d.path), all = hide && list === items;
    if (all) { $('#dialog .safe').classList.add('shut'); await new Promise((r) => setTimeout(r, 380)); }
    try { const failed = await host.call(hide ? 'vault-hide' : 'vault-show', paths); if ($('#dialog .safe')) vaultList(failed ? t('keepFailed', num(failed)) : all ? t('allHidden') : undefined, all); } catch { openVault(); }
  };
  const eye = (d) => small(d.shown ? 'eye' : 'hidden', t(d.shown ? 'hideOne' : 'showOne'), cover([d], d.shown), { class: 'icon eye' });
  const tileMenu = (d) => (e) => { e.preventDefault(); const li = e.currentTarget; openMenu(e, [...(d.missing ? [] : [['open', openIn(), press(li, '.go')], ['scan', t('scanIt'), press(li, '.look')], [d.shown ? 'hidden' : 'eye', t(d.shown ? 'hideOne' : 'showOne'), press(li, '.eye')]]), ['copy', t('copyPath'), () => host.call('copy', d.at)], ...(d.missing ? [] : [null, ['out', t('takeOut'), press(li, '.out')]])]); };
  const asList = cfg.vaultView === 'list';
  const scanIt = (d) => el('button', { class: 'look', title: t('scanIt'), 'aria-label': `${t('scanIt')}: ${d.name}`, onclick: () => visitKept(d) }, icon('scan'), el('span', { textContent: t('scanIt') })), openIt = (d) => small('open', openIn(), act('vault-open', d, ''), { class: 'icon go' });
  // Under the title of its disk, the letter would say it twice.
  const short = (d, p) => (tabbed && info.platform === 'win32' ? p.replace(/^[a-z]:\\?/i, '') : p);
  const tile = (d) => el('li', { class: 'tile' + (d.missing ? ' missing' : (d.shown ? ' shown' : '') + (asList ? ' counting' : '')), 'data-path': d.path, title: d.path + (info.platform === 'win32' && d.findable ? '\n' + t('findable') : d.at !== d.to ? '\n' + t('nameNow', base(d.at)) : how.deep && d.findable && !d.missing ? '\n' + t('findableMac') : ''), oncontextmenu: tileMenu(d) }, kept(), el('div', { class: 'what' }, el('b', { textContent: d.name }), el('span', { textContent: d.missing ? t('missing') : (info.platform === 'win32' || how.deep) && d.findable && !asList ? t(how.deep ? 'findableMacShort' : 'findableShort') : asList ? '' : short(d, around(d.path)) }, asList && !d.missing && short(d, d.path.slice(0, -d.name.length - 1)) && el('bdi', { textContent: short(d, d.path.slice(0, -d.name.length - 1)) }))),
    ...(asList && !d.missing ? [el('span', { class: 'cell c-files', textContent: '…' }), el('span', { class: 'cell', textContent: '…' }), el('span', { class: 'cell c-date', textContent: '…' }), el('span', { class: 'state', textContent: t(d.shown ? 'stateShown' : 'stateHidden') })] : []),
    !d.missing && eye(d),
    el('div', { class: 'acts' }, ...(asList && !d.missing ? [scanIt(d), openIt(d)] : []), el('button', { class: 'out', title: t(d.missing ? 'offListDo' : 'takeOut'), 'aria-label': `${t(d.missing ? 'offListDo' : 'takeOut')}: ${d.name}`, onclick: d.missing ? forget(d) : confirmOut(d) }, !d.missing && icon('out'), el('span', { textContent: t(d.missing ? 'offListDo' : 'takeOutShort') })),
      ...(asList || d.missing ? [] : [scanIt(d), openIt(d)])));
  const add = async () => { vaultNote(t('hiding')); const r = await host.call('vault-pick'); cfg.recent = r.recent; if (r.added.length) vaultDisk = null; vaultList(r.asked > r.added.length ? (r.taken.length === r.asked - r.added.length ? t('keepTaken', base(r.taken[0])) : t('keepFailed', num(r.asked - r.added.length))) : undefined); if (r.added.length) { visitStale(); amend([], r.added); } };
  const again = $('#dialog .safe'), at = $('#dialog .inside')?.scrollTop ?? 0, typing = document.activeElement?.id === 'vaultfind';
  // The same button keeps the focus after drawing again.
  const flips = () => [...document.querySelectorAll('#dialog .flip')], was = document.activeElement, li = was?.closest('#dialog .tile'), nth = flips().indexOf(was), part = ['eye', 'out', 'go', 'look'].find((c) => was?.classList.contains(c));
  const refocus = () => (nth >= 0 ? flips()[nth] : li && part && [...document.querySelectorAll('#dialog .tile')].find((x) => x.title === li.title)?.querySelector('.' + part));
  const seen = items.filter((d) => d.shown).length; visible(seen);
  const flip = (list, cls) => { const on = list.some((d) => d.shown); return el('button', { class: cls + (on ? ' on' : ''), disabled: !list.some((d) => !d.missing), onclick: cover(list, on) }, icon(on ? 'hidden' : 'eye'), t(on ? (list === items ? 'hideAll' : 'hideThese') : list === items ? 'showAll' : 'showThese')); };
  const disks = [...Map.groupBy(items.toSorted((a, b) => a.name.localeCompare(b.name)), (d) => (info.platform === 'linux' ? d.disk ?? 'Linux' : diskOf(d.path)))].sort((a, b) => a[0].localeCompare(b[0]));
  vaultDisks = disks;
  // With more than one disk there is a card for each. What is below, and the button at the front, are about the card that is on.
  const tabbed = disks.length > 1; if (!tabbed || !disks.some(([name]) => name === vaultDisk)) vaultDisk = null;
  const now = vaultDisk === null ? items : disks.find(([name]) => name === vaultDisk)[1], groups = vaultDisk === null ? disks : [[vaultDisk, now]], many = now.length > MANY, here = now.some((d) => !d.missing);
  const tab = (name, list) => { const on = list.filter((d) => d.shown).length; return el('button', { class: on ? 'peek' : '', ...(on && { 'data-seen': num(on) }), 'aria-pressed': String(name === vaultDisk), onclick: async () => { if (name === vaultDisk) return; vaultDisk = name; await vaultList(); const i = $('#dialog .inside'), b = $('#dialog .disktabs [aria-pressed=true]'); if (i) i.scrollTop = 0; b?.focus(); b?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }, el('span', { class: 'top' }, el('b'), el('small')), el('span', { class: 'share' }, el('i', { class: 'mine' }), el('i')), el('span', { class: 'foot' }, el('span', { class: 'held' }), el('span', { class: 'count' }, icon('reveal'), num(list.length)))); };
  const find = many && el('input', { id: 'vaultfind', type: 'search', placeholder: t('findKept'), 'aria-label': t('findKept'), value: vaultFind, spellcheck: false, oninput: (e) => { vaultFind = e.target.value; sift(); } });
  const sift = () => {
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), q = plain(vaultFind.trim()); let left = 0;
    for (const g of document.querySelectorAll('#dialog .disk')) { let n = 0; for (const li of g.querySelectorAll('.tile')) { li.hidden = !!q && !plain(li.title.split('\n')[0]).includes(q); if (!li.hidden) n++; } g.hidden = !n; left += n; }
    const none = $('#dialog .none'); if (none) none.hidden = left > 0;
  };
  const viewAs = (v, name) => el('button', { title: t(name), 'aria-label': t(name), 'aria-pressed': String((v === 'list') === asList), onclick: async () => { if (cfg.vaultView === v) return; await save({ vaultView: v }); await vaultList(note, true); $(`#dialog .views [aria-pressed=true]`)?.focus(); } }, icon(v));
  const head = (by, label, cls) => el('button', { class: cls, 'data-by': by, textContent: t(label), onclick: () => { if (vaultSort === by) vaultDown = !vaultDown; else { vaultSort = by; vaultDown = by !== 'name'; } sortKept(); } });
  const heads = asList && here && el('div', { class: 'heads' }, head('name', 'name', 'wide'), head('files', 'files', 'c-files'), head('alloc', 'alloc', ''), head('mtime', 'modified', 'c-date'), el('span', { textContent: t('state') }));
  const slide = glide && again && !calm() && gliding();
  dialog('vault inbox' + (asList ? ' aslist' : ''), el('div', { class: 'titled' }, el('h2', { textContent: t('vault') }), items.length > 0 && el('div', { class: 'views', role: 'group', 'aria-label': t('viewsLabel') }, viewAs('list', 'listView'), viewAs('tiles', 'tilesView'))),
    tabbed && el('div', { class: 'disktabs', role: 'group', 'aria-label': t('disksLabel'), onwheel: (e) => { if (!e.deltaX && !e.ctrlKey) e.currentTarget.scrollLeft += e.deltaY; } }, tab(null, items), ...disks.map(([name, list]) => tab(name, list))),
    tabbed && el('p', { class: 'sharekey', 'aria-hidden': 'true' }, ...['keyKept', 'keyRest', 'keyFree'].map((k) => el('span', { class: k }, el('i'), t(k)))),
    how.modes && modePicker(how.deep, items),
    el('div', { class: 'safe' + (again && !reopened ? ' still' : '') + (many || asList ? ' many' : '') + (asList ? ' list' : '') }, el('div', { class: 'top' }),
      items.length ? el('div', { class: 'inside' }, find, heads, ...groups.map(([name, list]) => el('section', { class: 'disk' }, groups.length > 1 && el('h3', {}, el('b', { textContent: name }), el('strong', { class: 'label', 'data-disk': name }), el('span', { textContent: t('foldersN', num(list.length)) }), flip(list, 'flip')), el('ul', {}, ...list.map(tile)))), find && el('p', { class: 'none', hidden: true, textContent: t('noneKept') }))
        : el('p', { class: 'inside', textContent: t('vaultEmpty') }),
      el('div', { class: 'front' }, el('span', {}, t('foldersN', num(now.length)), el('span', { class: 'sum' })), el('i', {}, icon('unlocked')), here && flip(now, 'flip main'))),
    el('p', { id: 'vaultnote', role: 'status', textContent: note ?? (seen ? t('shownN', num(seen)) + ' ' + t('shownUntil') : how.deep && items.some((d) => d.findable && !d.missing) ? t('modeSome', num(items.filter((d) => d.findable && !d.missing).length)) : t('vaultHonest')) }),
    el('div', { class: 'end' }, how.open ? el('button', { class: 'plain first remind', title: t('protectWhy'), 'aria-description': t('protectWhy'), onclick: addPassword }, icon('padlock'), t('protectAdd')) : el('button', { class: 'plain first', textContent: t('protectEdit'), onclick: () => changePassword() }), el('button', { class: 'plain', textContent: t(how.open ? 'close' : 'lock'), onclick: closeDialog }), el('button', { class: 'primary', textContent: t('addFolder'), onclick: add })));
  if (find) sift(); if (asList || tabbed) { countKept(items); fillKept(); if (asList && counting) sortKept(); } if (tabbed && !again) ask('volumes').then((l) => { vols = l; fillDisks(); }, () => {}); $('#dialog .inside').scrollTop = at; if (slide) slide();
  const goal = typing && find ? find : refocus(); (goal && !goal.disabled ? goal : $('#dialog .end .primary')).focus({ preventScroll: true });
}
// Asks for the name of a new folder and makes it inside `id`. The drawing is only an outline until the name can be used.
async function makeFolder(id) {
  if (S.deleting) return toast(t('deleteFirst'));
  let dir; try { [dir] = await ask('path', { ids: [id] }); } catch { return; }
  if ($('#dialog').open) return;
  const token = S.token, art = blueprint(), why = el('p', { class: 'bad', id: 'makebad', role: 'alert' }), go = el('button', { class: 'primary', textContent: t('make'), disabled: true });
  const field = el('input', { class: 'field', maxLength: 255, spellcheck: false, autocomplete: 'off', placeholder: t('folderName'), ariaLabel: t('folderName') }); field.setAttribute('aria-describedby', 'makebad');
  const complain = (bad) => { why.textContent = bad && bad !== 'empty' ? t('name_' + bad, info.platform === 'win32' ? '< > : " / \\ | ? *' : info.platform === 'darwin' ? '/ :' : '/') : ''; field.setAttribute('aria-invalid', String(!!why.textContent)); art.classList.toggle('named', !bad); go.disabled = !!bad; };
  let busy = false;
  const make = async () => {
    const name = field.value.trim(); if (busy || go.disabled) return; busy = go.disabled = true;
    const r = await host.call('make-folder', { dir, name }).catch(() => ({ bad: 'failed' })); busy = false;
    if (r.bad) { if (field.isConnected) { complain(r.bad); field.select(); } else toast(t('name_' + r.bad, '')); return; }
    if (field.isConnected) closeDialog(); if (token !== S.token) return;
    visitStale(); const { id: made, root } = await ask('made', { path: r.path }); if (token !== S.token) return;
    if (made === null) return toast(t(S.scanning ? 'madeLater' : 'made', name));
    S.root = root; toast(t('made', name)); showMade(id, made);
  };
  field.oninput = () => complain(badName(field.value.trim(), info.platform)); field.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); make(); } }; go.onclick = make;
  dialog('ask make', art, el('h2', { textContent: t('newFolder') }), el('p', { class: 'into' }, t('makeIn'), el('span', { class: 'where', title: dir }, ...rootLabel(dir).filter(Boolean))), field, why, el('div', { class: 'end' }, el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog }), go));
  field.focus();
}
// Takes the list to a folder just made, and selects it.
async function showMade(parent, made) {
  if (S.tab !== 'folders') { S.tab = 'folders'; $('#search').value = ''; tabs(); }
  if (parent !== S.focus) { if (S.rows.some((d) => d.id === parent && d.level !== undefined)) S.open.add(parent); else { past.push(S.focus); ahead = []; S.focus = parent; S.dupes = null; } }
  S.sel.clear(); S.cursor = -1; await refresh(false);
  const i = S.rows.findIndex((d) => d.id === made); if (i >= 0) { pickRow(i, {}); vlist.reveal(i); vlist.box.focus(); }
}
// Clicking outside gives up only while there is no name to lose.
$('#dialog').addEventListener('mousedown', (e) => { if (e.button === 0 && e.target === $('#dialog') && e.target.classList.contains('make') && !$('#dialog .field').value) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(); } });
// The settings are saved as they change, so a click outside closes them. Pressed and released outside: selecting text past the edge is not a click.
const offSettings = (on, x, y) => { const d = $('#dialog'), r = d.getBoundingClientRect(); return on === d && d.matches('.settings[open]') && (x < r.left || x > r.right || y < r.top || y > r.bottom); };
{ const d = $('#dialog'), outside = (e) => e.button === 0 && offSettings(e.target, e.clientX, e.clientY); let began = false;
  addEventListener('mousedown', (e) => { began = outside(e); }, true); d.addEventListener('click', (e) => { if (began && outside(e)) closeDialog(); began = false; }); }
// The second half of a double click that closed a dialog is not for what was behind it.
{ let rest = false; $('#dialog').addEventListener('close', () => { rest = true; });
  for (const type of ['mousedown', 'mouseup', 'click', 'dblclick']) addEventListener(type, (e) => { if (type === 'mousedown' && e.detail < 2) rest = false; if (rest && e.detail > 1) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); }

// A question in its own small dialog on top, so the vault stays open under it. A click outside means no, unless `outside` says what else.
function vaultAsks({ art, title, text, no, yes, act, back, outside }) {
  const ask = el('dialog', { class: 'ask', 'aria-labelledby': 'asktitle' }), since = performance.now();
  const done = (kept) => { ask.close(); ask.remove(); const later = vaultLater; vaultLater = null; if (kept) { if (later) vaultList(...later); else back?.focus(); } }, go = () => { done(); act(); };
  ask.append(art, el('h2', { id: 'asktitle', textContent: title }), ...text, el('div', { class: 'end' }, el('button', { class: 'plain', textContent: no, onclick: () => done(true) }), el('button', { class: 'primary', textContent: yes, onclick: go })));
  ask.oncancel = (e) => { e.preventDefault(); done(true); };
  ask.onmousedown = (e) => {
    const r = ask.getBoundingClientRect(); if (e.button !== 0 || (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) return;
    e.preventDefault(); if (!outside) done(true); else if (performance.now() - since > 350) go();   // the second half of a double click is not an answer
  };
  $('#dialog').append(ask); ask.showModal(); ask.querySelector('.primary').focus();
}
// A click outside the open vault asks before closing it; a second one closes it. With nothing inside there is nothing to ask.
function askLock() {
  if (!$('#dialog .tile')) return closeDialog();
  const art = chest(true), seen = document.querySelectorAll('#dialog .tile.shown').length, was = document.activeElement; setTimeout(() => art.classList.remove('open'), 260);
  vaultAsks({ art, title: t('lockAsk'), text: [el('p', { textContent: t('lockText') }), seen > 0 && el('p', { class: 'where', textContent: t('shownN', num(seen)) + ' ' + t('shownUntil') })].filter(Boolean), no: t('keepOpen'), yes: t('lock'), act: closeDialog, back: was?.closest('#dialog') ? was : null, outside: true });
}
$('#dialog').addEventListener('mousedown', (e) => { if (e.button === 0 && e.target === $('#dialog') && e.target.classList.contains('inbox')) { e.preventDefault(); askLock(); } });
const vaultNote = (text) => { const n = $('#vaultnote'); if (n) n.textContent = text; };
const someOf = (names) => [...names.slice(0, names.length > 5 ? 4 : 5), ...(names.length > 5 ? [t('tuckMore', num(names.length - 4))] : [])];
const breaking = (p) => p.replace(/[\\/]/g, '$&\u200b');   // a long path changes line after a folder, not in the middle of a name
// Asks first: a folder that disappears by a slip of the mouse looks like a lost one.
async function keepItems(list) {
  const token = S.token, [paths, v] = await Promise.all([pathsOf(list), host.call('vault')]).catch(() => []); if (!v || token !== S.token || $('#dialog').open) return;
  if (!v.exists || v.broken) return openVault({ list, paths, token });
  const art = tucking(), no = el('button', { class: 'plain', textContent: t('cancel'), onclick: closeDialog });
  const go = el('button', { class: 'primary', textContent: t('tuckDo'), onclick: () => { go.disabled = no.disabled = true; art.classList.add('go'); setTimeout(() => art.isConnected && closeDialog(), calm() ? 0 : 360); hideItems({ list, paths, token }); } });
  go.onkeydown = (e) => { if (e.repeat) e.preventDefault(); };   // the Enter that chose it in the menu, still held
  dialog('ask tuck', art, el('h2', { textContent: t('tuckAsk', list.length === 1 ? list[0].name : t('foldersN', num(list.length))) }), list.length === 1 ? el('p', { class: 'where', title: paths[0], textContent: breaking(paths[0]) }) : el('ul', { class: 'where' }, ...someOf(list.map((d) => d.name)).map((n) => el('li', { textContent: n }))), el('p', { textContent: t(({ win32: 'tuckWin', darwin: 'tuckMac' }[info.platform] ?? 'tuckLinux') + (list.length > 1 ? 'N' : '')) }), v.deep && el('p', { textContent: t('modeAskCase') }), el('div', { class: 'end' }, no, go)); go.focus();
}
async function hideItems({ list, paths, token }) {
  toast(t('hiding')); const r = await host.call('vault-add', paths); cfg.recent = r.recent; if (r.added.length) visitStale();
  const gone = list.filter((_, i) => r.added.includes(paths[i])), bad = list.length - gone.length;
  toast(bad ? (r.taken.length === bad ? t('keepTaken', base(r.taken[0])) : t('keepFailed', num(bad))) : t('kept', list.length === 1 ? list[0].name : t('items', num(list.length))));
  if (token !== S.token || !gone.length) return;
  await amend([], paths.filter((p) => r.added.includes(p)));
}

// ---------- settings, export, controls ----------
// A keyboard with the keys that do something lit. Pointing at one, or pressing it, tells what it does; a key such as Ctrl shows the ones that go with it.
let keyLight = () => false;
function keyMap() {
  const mac = info.platform === 'darwin', es = spanish(), one = (keys) => keys.map((k) => el('kbd', { textContent: k === 'Control' ? '⌃' : keyName(k, mac, es) })), has = (id) => id !== 'keyPin' || info.canPin;
  const groups = KEY_GROUPS.filter(([name]) => name !== 'keysVault' || vaultOk), groupOf = (id) => groups.find(([, ids]) => ids.includes(id))?.[0], caps = new Map(), uses = new Map();
  for (const [c, list] of keyUses(mac)) { const mine = list.filter((u) => groupOf(u.id) && has(u.id)); if (mine.length) uses.set(c, mine); }
  const say = el('p', { class: 'keysay', role: 'status' }), isMod = (c) => c === 'Ctrl' || c === 'Alt' || c === 'Shift', name = (u) => t(u.id) + (u.n ? ': ' + t(u.id === 'keyViews' ? VIEWS[u.n - 1] : TABS[u.n - 1]) : '');
  const tell = (c, held = []) => {
    const mods = isMod(c) ? [...new Set([...held, c])] : held, fits = (u) => mods.every((m) => u.mods.includes(m)), mine = isMod(c) ? [] : (uses.get(c) ?? []).filter(fits), on = new Set(c && !isMod(c) ? [c, ...mine.flatMap((u) => u.mods)] : mods);
    for (const [k, b] of caps) { b.classList.toggle('lit', on.has(k) && (isMod(k) || mine.length > 0)); b.classList.toggle('with', isMod(c) && !!uses.get(k)?.some(fits)); } board.classList.toggle('held', isMod(c));
    say.replaceChildren(...(mine.length ? mine.map((u) => el('span', {}, ...one(u.keys), name(u))) : [el('span', { class: 'hint', textContent: isMod(c) ? t('keysHeld', mods.map((m) => keyName(m, mac, es)).join(' ')) : t('keysHint') })]));
    return mine.length > 0 || isMod(c);
  };
  const board = el('div', { class: 'keyboard', 'aria-hidden': 'true', onpointerleave: () => tell(null) }, ...KEY_ROWS.map((r) => el('div', {}, ...r.map((c) => {
    const b = el('span', { class: 'keycap' + (/^.[a-z]/.test(c) ? ' word' : '') + (c === 'Space' ? ' space' : ''), 'data-group': uses.get(c) && groupOf(uses.get(c)[0].id), textContent: c === 'Del' && mac ? '⌦' : /^F\d/.test(c) ? c : keyName(c, mac, es), onpointerenter: () => tell(c), onclick: () => tell(c) }); caps.set(c, b); return b; }))));
  keyLight = (e) => { const c = keyCap(e), held = [e.ctrlKey || e.metaKey ? 'Ctrl' : 0, e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean); if (!caps.has(c) || c === 'Esc') return false; return tell(c, held); };
  const row = (id) => { const [k, a, b] = KEYS.find(([x]) => x === id); return el('div', {}, el('dt', { textContent: t(k) }), el('dd', {}, ...one(a), ...(b ? [el('i', { textContent: t(k === 'up' ? 'keyOr' : 'keyTo') }), ...one(b)] : []))); };
  tell(null); return [board, say, el('div', { class: 'keylists' }, ...groups.map(([name, ids]) => el('section', { 'data-group': name }, el('h4', {}, el('i'), t(name)), el('dl', { class: 'keys' }, ...ids.filter(has).map(row)))))];
}
// What each diagram looks like, for choosing the one to open with.
const VIEW_ART = {
  tree: 'M24 30V20M24 20H10V12M24 20V12M24 20H38V12M7 5h6v6H7zM21 5h6v6h-6zM35 5h6v6h-6zM18 30h12',
  pie: 'M24 4a13 13 0 1 0 13 13H24zM28 3a11 11 0 0 1 10 10H28z', treemap: 'M6 4h20v26H6zM28 4h14v14H28zM28 20h6v10h-6zM36 20h6v10h-6z',
  sunburst: 'M24 12a5 5 0 1 0 .01 0zM24 8a9 9 0 0 1 9 9M24 26a9 9 0 0 1-9-9M24 4a13 13 0 0 1 12 8M12 22a13 13 0 0 1-1-7M29 29a13 13 0 0 0 7-7', bubbles: 'M17 5a9 9 0 1 0 .01 0zM34 7a5 5 0 1 0 .01 0zM32 20a5.5 5.5 0 1 0 .01 0z', layers: 'M5 4h38v6H5zM5 13h24v6H5zM32 13h11v6H32zM5 22h13v6H5zM21 22h8v6h-8z',
};
const viewArt = (v) => { const s = icon('scan', 'art'); s.setAttribute('viewBox', '0 0 48 34'); s.firstChild.setAttribute('d', VIEW_ART[v]); return s; };
const REPOSITORY = 'github.com/betray32/ceksize-plus-32';
let settingsAt = 'look';
async function settingsDialog(at) {
  const [ig, v] = await Promise.all([host.call('integration'), host.call('vault')]), d = $('#dialog');
  if (at === 'again' ? !d.matches('.settings[open]') : d.open) return;   // closed, or something else opened, while waiting
  if (at === true) settingsAt = 'keys'; else if (at !== 'again') settingsAt = 'look';
  // A choice among a few, all in sight. The arrows move through it, as in any group of radio buttons.
  const pick = (key, cls, options) => el('div', { class: 'pick ' + cls, role: 'radiogroup', 'aria-label': t(key) }, ...options.map(([v, label, art]) => {
    const r = el('input', { type: 'radio', name: 'set-' + key, value: String(v), checked: cfg[key] === v });
    r.onchange = async () => { await save({ [key]: v }); if (key === 'lang') speak(); else applyConfig(); };
    return el('label', {}, r, art, el('span', { textContent: label }));
  }));
  const field = (label, help, control, cls = '') => el('div', { class: 'field-row ' + cls }, el('div', {}, el('b', { textContent: label }), help && el('small', { textContent: help })), control);
  const check = (label, help, on, fn) => { const c = el('input', { type: 'checkbox', role: 'switch', checked: on }); c.onchange = () => fn(c); return el('label', { class: 'check field-row' }, el('div', {}, el('b', { textContent: label }), help && el('small', { textContent: help })), c); };
  const skip = el('input', { value: cfg.exclude.join(', '), placeholder: 'node_modules, .git', spellcheck: false, 'aria-label': t('exclude'), onchange: () => save({ exclude: skip.value.split(',').map((s) => s.trim()).filter(Boolean) }) });
  const dup = el('input', { type: 'number', min: 0.1, step: 'any', value: cfg.dupMinMb, 'aria-label': t('dupMin'), onchange: () => { dup.value = +dup.value > 0 ? Math.min(1e6, Math.max(0.1, +dup.value)) : cfg.dupMinMb; save({ dupMinMb: +dup.value }); if (S.tab === 'dupes') lists(); } });
  const look = (v) => el('span', { class: 'mini ' + v, 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i'));
  const sections = [
    ['look', 'look', t('setLook'), [field(t('theme'), '', pick('theme', 'themes', [['dark', t('dark'), look('dark')], ['light', t('light'), look('light')]]), 'tall'), field(t('defaultView'), '', pick('defaultView', 'arts', VIEWS.map((v) => [v, t(v), viewArt(v)])), 'tall'),
      field(t('language'), '', pick('lang', 'chips', [['auto', t('auto', { es: 'Español', en: 'English' }[languageOf({}, info.locale)])], ['es', 'Español'], ['en', 'English']])), check(t('splash'), '', cfg.splash, (c) => save({ splash: c.checked }))]],
    ['scan', 'scan', t('setScan'), [field(t('units'), t('unitsHelp'), pick('units', 'chips', [['binary', t('binary')], ['decimal', t('decimal')]])), field(t('threads'), t('threadsHelp'), pick('threads', 'chips', [[0, t('automatic')], ...[1, 2, 4, 8, 16, 32].map((n) => [n, String(n)])])),
      field(t('exclude'), t('excludeHelp'), skip), field(t('dupMin'), t('dupMinHelp'), el('span', { class: 'unit' }, dup, 'MB'))]],
    ['files', 'reveal', t(vaultOk ? 'setFiles' : 'setFilesOnly'), [check(t('confirmTrash'), t('confirmHelp'), cfg.confirmTrash, (c) => save({ confirmTrash: c.checked })),
      ig.supported && check(t(info.kde ? 'integrationKde' : info.platform === 'linux' ? 'integrationLinux' : 'integration'), t('integrationHelp'), ig.enabled, async (c) => { try { c.checked = (await host.call('integration', c.checked)).enabled; } catch { c.checked = !c.checked; toast(t('integrationFail')); } }),
      vaultOk && field(t('vaultView'), t('vaultViewHelp'), pick('vaultView', 'chips', [['list', t('listView'), icon('list')], ['tiles', t('tilesView'), icon('tiles')]])),
      vaultOk && v.exists && !v.broken && field(t('protectName'), t(v.open ? 'protectWhy' : 'protectHas'), el('button', { class: 'outlined', onclick: () => (v.open ? addPassword() : openVault(null, manage)) }, icon('padlock'), t(v.open ? 'protectPut' : 'protectManage'))),
      vaultOk && !v.open && field(t('vaultMinutes'), t('vaultMinutesHelp'), pick('vaultMinutes', 'chips', MINUTES.map((n) => [n, t('minutes', num(n))]))),
      vaultOk && field(t('findLost'), t('findLostHelp'), el('button', { class: 'outlined', 'aria-label': t('findLost'), onclick: () => openVault(null, findLost) }, icon('scan'), t('findGo')), 'quiet')]],
    ['keys', 'keyboard', t('keys'), keyMap()],
    ['about', 'info', t('about'), [el('div', { class: 'about' }, el('img', { src: 'assets/icon.png', alt: '', width: 112, height: 112 }), el('b', { textContent: 'CekSize+' }), el('p', { textContent: t('version', info.version) }), el('p', { class: 'what', textContent: t('aboutText') }),
      el('button', { class: 'repo', onclick: () => host.call('repository').catch(() => toast('https://' + REPOSITORY)) }, icon('github', 'mark'), el('span', {}, el('b', { textContent: t('onGithub') }), el('small', { textContent: REPOSITORY })), icon('open', 'go')), el('p', { textContent: t('aboutFree') }))]],
  ];
  const show = (id, focus) => { settingsAt = id; for (const b of document.querySelectorAll('#dialog .rail [role=tab]')) { const on = b.dataset.id === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); } for (const p of document.querySelectorAll('#dialog .panel')) { p.hidden = p.id !== 'set-' + id; if (!p.hidden) p.scrollTop = 0; } };
  const step = (e) => { const i = sections.findIndex(([id]) => id === settingsAt), n = sections.length, to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); show(sections[(to + n) % n][0], true); };
  dialog('settings', el('nav', { class: 'rail' }, el('h2', { textContent: t('settings') }),
    el('div', { role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': t('settings'), onkeydown: step }, ...sections.map(([id, art, name]) => el('button', { role: 'tab', id: 'tab-' + id, 'data-id': id, 'aria-controls': 'set-' + id, onclick: () => show(id) }, el('i', {}, icon(art)), el('span', { textContent: name })))),
    el('div', { class: 'root' }, el('img', { src: 'assets/icon.png', alt: '', width: 44, height: 44 }), el('div', {}, el('b', { textContent: 'CekSize+' }), el('small', { textContent: info.version })))),
  ...sections.map(([id, , name, rows]) => el('section', { class: 'panel', id: 'set-' + id, role: 'tabpanel', 'aria-labelledby': 'tab-' + id }, el('h3', { textContent: name }), ...rows)),
  el('button', { class: 'icon shut', title: t('close'), 'aria-label': t('close'), onclick: closeDialog }, icon('erase')));
  show(settingsAt, true);
}
async function exportCsv(filesToo) { const file = await host.call('save-as', { name: 'ceksize', ext: 'csv' }); if (!file) return; try { toast(t('exported', num(await ask('exportCsv', { id: S.focus, file, filesToo })))); } catch (e) { toast(t('exportFailed', reason(e))); } }
async function exportPng() {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d'); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--panel'); x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r)); if (await host.call('save-png', { name: 'ceksize-' + cfg.view, bytes: new Uint8Array(await blob.arrayBuffer()) })) toast(t('saved'));
}
function status(ms) {
  const s = $('#status'), parts = [], found = $('#seek span');
  if (found && S.root) found.textContent = `${t('filesN', num(S.root.files))}, ${bytes(S.root.alloc)}`;
  if (S.deleting) { const { what, done, total } = S.deleting; return s.replaceChildren(el('span', { class: 'spin' }, el('i')), el('span', { textContent: total ? t('deleting', num(done), num(total)) : t('deletingOne', what()) })); }
  if (S.rootPath && S.scanning) parts.push(el('span', { class: 'spin' }, el('i')), el('span', { textContent: t('scanning') }));
  if (S.rootPath && S.root && (S.scanning || S.focus)) parts.push(S.scanning ? '' : el('span', { textContent: base(S.rootPath) + ':' }), el('span', { textContent: t('filesN', num(S.root.files)) }), el('span', { textContent: t('foldersN', num(S.root.dirs)) }), el('span', { textContent: bytes(S.root.alloc) + (S.scanning ? ' ' + t('live') : '') }));
  if (S.rootPath && !S.scanning && S.ms) parts.push(el('span', { textContent: t('doneIn', (S.ms / 1000).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 })) }));
  s.replaceChildren(...parts);
}
function controls() {
  const on = !!S.rootPath; for (const id of ['up', 'disk', 'search', 'scan', 'goto']) $('#' + id).hidden = !on; if (!on) $('#trail').replaceChildren();
  $('#modes').hidden = !on; for (const [id, , art, name, tip] of MODE_BUTTONS) { $('#' + id).replaceChildren(icon(art), el('span', { textContent: t(name) })); $('#' + id).title = t(tip); } modes();
  $('#scan').textContent = t(S.scanning ? 'stop' : 'rescan'); diskButton();
  if (on && !vols.length) ask('volumes').then((l) => { vols = l; diskButton(); modes(); }, () => {});
}
// ---------- going to a place by writing it ----------
// The path at the top turns into a box. What is found goes below: folders of the scan, and folders of the disk outside it.
// `offer`: what came of Enter when it did not lead to a folder of the scan, with something to do instead.
let places = [], spot = -1, goTurn = 0, goTimer, suggesting = Promise.resolve(), offer = false;
const asking = () => $('#path').classList.contains('typing'), SEP = () => (info.platform === 'win32' ? '\\' : '/'), ended = (p) => (p.endsWith(SEP()) ? p : p + SEP());
const wayTo = async (text) => ({ text, focus: S.focus, omit: await host.call('vault-omit') });
function openGo() {
  if (!S.rootPath || $('#dialog').open) return; const box = $('#typed'); MENU.hidden = true; if (asking()) return box.select();
  $('#bar').classList.add('asking'); $('#path').classList.add('typing'); box.hidden = false; box.value = ended((S.trail ?? [{ name: S.rootPath }]).map((p, i) => (i ? p.name : bare(p.name))).join(SEP()).replace(/\/{2,}/g, '/')); box.focus(); box.select(); suggestNow();
}
function closeGo(back) {
  if (!asking()) return; goTurn++; clearTimeout(goTimer); places = []; spot = -1; offer = false; $('#path').classList.remove('typing'); $('#bar').classList.remove('asking'); $('#typed').hidden = true; $('#places').hidden = true; fold(); if (back) vlist?.box.isConnected && !S.check ? vlist.box.focus() : $('#goto').focus();
}
const suggestNow = () => (suggesting = findPlaces());
async function findPlaces() {
  const mine = ++goTurn, text = $('#typed').value; offer = false;
  const r = text.trim() ? await wayTo(text).then((o) => ask('suggest', o)).catch(() => null) : null; if (mine !== goTurn || !asking()) return;
  places = r?.rows ?? []; const any = looksPath(text, info.platform); spot = !any && places.length ? 0 : -1;   // with only a name, Enter takes the first
  drawPlaces(places.map((d) => [d.id === undefined ? 'disk' : 'reveal', d.name, any ? '' : parentOf(d.path), d.id === undefined ? t('goOutside') : d.files ? show(value(d)) : d.dirs ? t('goNoFiles') : t('goEmpty')]), r?.more ? t('truncated', num(r.more)) : places.length ? null : text.trim() && !any ? t('goNone') : '');
}
const parentOf = (p) => p.slice(0, Math.max(p.lastIndexOf(SEP()), p.indexOf(SEP()) + 1));
// rows: [drawing, name, where it is, what it weighs]. Without rows nor a note there is nothing to show.
function drawPlaces(rows, note, head) {
  const box = $('#places'), r = $('#path').getBoundingClientRect(), wide = Math.min(innerWidth - 20, Math.max(r.width, 360));
  box.hidden = !rows.length && !note && !head; $('#typed').setAttribute('aria-expanded', String(!box.hidden)); box.style.width = wide + 'px'; box.style.left = Math.max(10, Math.min(r.left, innerWidth - wide - 10)) + 'px'; box.style.top = r.bottom + 7 + 'px';
  box.replaceChildren(...[head && el('p', { class: 'said', role: 'status' }, icon(head[0]), el('span', {}, el('b', { textContent: head[1] }), head[2] && el('bdi', { textContent: head[2] }))),
    ...rows.map(([art, name, where, what], i) => el('button', { id: 'place' + i, role: 'option', tabIndex: -1, 'aria-selected': 'false', onclick: () => takePlace(i), onmousemove: () => { if (spot !== i) lightPlace(i); } }, icon(art), el('span', { class: 'nm' }, el('b', { textContent: name }), where && el('bdi', { textContent: where })), what && el('small', { textContent: what }))),
    note && el('p', { class: 'more', textContent: note }), !head && rows.length > 0 && el('p', { class: 'keys', 'aria-hidden': 'true' }, el('kbd', { textContent: 'Tab' }), t('goTab'), el('kbd', { textContent: '↵' }), t('goEnter'))].filter(Boolean));
  lightPlace(spot);
}
function lightPlace(i) { spot = i; const list = [...$('#places').querySelectorAll('button')]; list.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); list[i]?.scrollIntoView({ block: 'nearest' }); if (list[i]) $('#typed').setAttribute('aria-activedescendant', list[i].id); else $('#typed').removeAttribute('aria-activedescendant'); }
function takePlace(i) { const d = places[i]; if (!d) return; if (d.act) return d.act(); if (d.id === undefined) return goTo(d.path); closeGo(true); enterPlace({ id: d.id }); }
function enterPlace({ id, item }) { closeCheck(); if (item !== undefined) return showMade(id, item); if (id !== S.focus) return focusOn(id); if (S.tab === 'results') { S.tab = 'folders'; $('#search').value = ''; tabs(); } refresh(false); }
// Takes the window to what was written, or says why not. `box`: it was written in the path, and the answer goes below it.
async function goTo(text, box = true) {
  if (!text.trim()) return closeGo(true); if (S.deleting) return toast(t('deleteFirst'));
  const token = S.token, mine = ++goTurn, slow = setTimeout(() => { if (box && mine === goTurn) { places = []; drawPlaces([], null, ['scan', t('goLooking')]); } }, 350);
  const r = await wayTo(text).then((o) => ask('reach', { ...o, go: true, exclude: cfg.exclude, threads: cfg.threads })).catch(() => null).finally(() => clearTimeout(slow));
  if (token !== S.token || mine !== goTurn) return; if (!r) return box ? closeGo(true) : undefined;
  if (r.root) { S.root = r.root; S.dupes = null; status(); }
  if (r.id !== undefined) { if (box) closeGo(true); return enterPlace(r); }
  // Written from a visit, it may be in the scan that waits behind it.
  if (r.other && visit?.from && inRoot(visit.from.root, r.other)) { closeGo(); await leaveVisit(); return S.rootPath ? goTo(r.other, box) : undefined; }
  if (!box) openGo(); if (!asking()) return; if (!box) { $('#typed').value = text; goTurn++; } offer = true;
  const near = r.near && { name: base(r.near.path), path: r.near.path, act: () => (r.near.id === undefined ? goTo(r.near.path) : (closeGo(true), enterPlace({ id: r.near.id }))) };
  places = r.other ? [{ act: () => { closeGo(); scanOther(r.other); } }] : near ? [near] : []; spot = places.length - 1;
  if (r.later) return drawPlaces([], null, ['clock', t('goLater'), r.later]);
  if (r.other) return drawPlaces([['scan', t('goScan', base(r.other)), '', '']], null, ['info', t('goOut'), r.other]);
  drawPlaces(near ? [['reveal', t('goNear', near.name), near.path, '']] : [], null, ['warn', t('goMissing'), r.missing]);
}
const inRoot = (root, p) => { const f = (x) => (info.platform === 'linux' ? x : x.toLowerCase()), a = f(ended(root)), b = f(ended(p)); return b.startsWith(a); };
// A whole disk takes the place of this scan, as from the menu of disks. A folder is a visit: one click comes back.
function scanOther(p) { if (vols.some((v) => bare(v.path) === bare(p))) return start(p); visitKept({ name: base(p), at: p, plain: true }); }
{ const box = $('#typed');
  $('#goto').onclick = openGo; box.oninput = () => { goTurn++; places = []; offer = false; lightPlace(-1);   // what is below was for other words: Enter must not take it
    clearTimeout(goTimer); goTimer = setTimeout(suggestNow, 70); };
  box.onblur = () => { if (document.hasFocus()) closeGo(); };   // going to another window to copy a path leaves it open
  $('#places').onmousedown = (e) => e.preventDefault();   // the box keeps the focus
  addEventListener('resize', () => closeGo());
  box.onkeydown = async (e) => {
    if (e.isComposing) return; const k = e.key, n = places.length;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); return closeGo(true); }
    if ((k === 'ArrowDown' || k === 'ArrowUp') && !e.altKey) { e.preventDefault(); e.stopPropagation(); if (n) lightPlace(k === 'ArrowDown' ? (spot + 1) % n : (spot <= 0 ? n : spot) - 1); return; }
    if (k === 'Tab' && !e.shiftKey) { e.preventDefault(); if (offer) return; const text = box.value; clearTimeout(goTimer); if (goTimer) { goTimer = 0; await suggestNow(); } else await suggesting; const d = places[Math.max(spot, 0)]; if (!d || box.value !== text || !asking()) return; box.value = ended(d.path); box.scrollLeft = box.scrollWidth; return suggestNow(); }
    if (k !== 'Enter' || e.repeat) return; e.preventDefault(); e.stopPropagation();
    if (spot >= 0) return takePlace(spot); const text = box.value; clearTimeout(goTimer);
    if (!looksPath(text, info.platform)) { await suggestNow(); if (box.value !== text || !asking()) return; if (places.length) return takePlace(0); }   // only a name: the likeliest
    goTo(text);
  };
}
// What was selected in another list is out of sight: it must not go with what is deleted next.
function unselect() { if (S.sel.size) { S.sel.clear(); S.anchor = -1; selected(); } }
function query(text) { if (S.check) { closeCheck(); refresh(false); } unselect(); $('#search').value = text; S.resultsOf = text; S.tab = 'results'; tabs(); lists(); }
// The star keeps the diagram on screen as the one every folder opens with.
function starView() {
  const on = cfg.view === cfg.defaultView, b = $('#star'); b.replaceChildren(icon('star')); b.setAttribute('aria-pressed', String(on)); b.title = b.ariaLabel = t(on ? 'isDefault' : 'makeDefault', t(cfg.view));
  b.onclick = () => { if (cfg.view === cfg.defaultView) return toast(t('isDefault', t(cfg.view))); save({ defaultView: cfg.view }); starView(); toast(t('isDefault', t(cfg.view))); };
}
// Another language: a beam of light crosses the window and leaves everything behind it in the new one.
async function speak() {
  if (languageOf(cfg, info.locale) === document.documentElement.lang) return;
  if ($('#dialog').open && !$('#dialog').matches('.settings')) return;   // chosen in another window: closing the dialog calls again
  MENU.hidden = true;
  const beam = el('div', { id: 'beam', 'aria-hidden': 'true' }), plain = calm() || document.hidden;
  const change = async () => {
    const d = $('#dialog'), panel = () => d.querySelector('.panel:not([hidden])'), open = d.matches('.settings[open]'), top = open && panel().scrollTop, chosen = document.activeElement?.name === 'set-lang';
    const drawn = applyConfig(false);
    if (open) {
      await settingsDialog('again'); if (panel()) panel().scrollTop = top; if (chosen) $('#dialog [name=set-lang]:checked')?.focus({ preventScroll: true });
      for (const a of d.getAnimations({ subtree: true })) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish();   // it was open already
    }
    await Promise.race([drawn, new Promise((r) => setTimeout(r, 900))]);   // the screen stands still until then
    if (!plain) { $('#beam')?.remove(); document.body.append(beam); }
  };
  if (plain) return change();
  const turned = document.startViewTransition(change); turned.ready.catch(() => {});   // skipped when another one starts
  // Meanwhile the page gets no clicks. One ends the animation and then lands where it was aimed.
  let aim = null; const press = (e) => { if (e.button) return; aim = [e.clientX, e.clientY]; turned.skipTransition(); }; addEventListener('mousedown', press, true);
  await turned.finished.catch((e) => console.error(e)); beam.remove(); removeEventListener('mousedown', press, true);
  if (aim) { const on = document.elementFromPoint(...aim); if (offSettings(on, ...aim)) closeDialog(); else on?.closest('button, label, input')?.click(); }
}
function applyConfig(animate = true) {
  setup(cfg, info.locale); charts.readTheme(); document.documentElement.style.setProperty('--lights', charts.backdrop());
  document.body.classList.toggle('mac', info.platform === 'darwin'); document.documentElement.style.setProperty('--split', cfg.split * 100 + '%');
  $('#bin').title = $('#bin').ariaLabel = t('binTitle'); $('#newfolder').title = $('#newfolder').ariaLabel = t('newFolder'); $('#goto').title = t('goTip'); $('#goto').ariaLabel = t('goTo'); $('#goto span').textContent = t('goTo'); $('#typed').ariaLabel = t('goTip'); $('#typed').placeholder = t('goHint'); $('#places').ariaLabel = t('goTo'); $('#start h1').textContent = t('startTitle'); $('#start p').textContent = t('startText'); $('#pick').textContent = t('pick'); $('#dropzone').textContent = t('drop'); $('#search').placeholder = t('search'); $('#search').ariaLabel = t('search');
  for (const [id, i, k] of [['up', 'up', 'up'], ['vault', 'vault', 'vault'], ['more', 'more', 'more'], ['gear', 'gear', 'settings']]) { $('#' + id).replaceChildren(icon(i), ...(id === 'vault' ? [el('span', { textContent: t('vaultShort') })] : [])); $('#' + id).title = $('#' + id).ariaLabel = t(k); }
  windowButtons(); $('#home').title = $('#home').ariaLabel = t('home'); if (vaultOk) host.call('vault').then((v) => visible(v.shown));
  $('#viewtabs').ariaLabel = t('viewsLabel'); $('#grip').ariaLabel = t('grip');
  setTabs('#viewtabs', VIEWS.map((v) => el('button', { role: 'tab', tabIndex: v === cfg.view ? 0 : -1, textContent: t(v), 'aria-selected': String(v === cfg.view), onclick: () => { save({ view: v }); applyConfig(); } })));
  starView();
  const drop = (id, key, opts, label) => { const s = $(id); s.ariaLabel = label; s.replaceChildren(...opts.map(([v, l]) => el('option', { value: v, textContent: l }))); s.value = cfg[key]; s.onchange = () => { S.sort = null; save({ [key]: s.value }); applyConfig(); }; };
  drop('#colorby', 'colorBy', [['kind', t('byKind')], ['age', t('byAge')]], t('byKind')); drop('#metric', 'metric', [['alloc', t('alloc')], ['size', t('size')], ['count', t('count')]], t('measure'));
  $('#agekey').replaceChildren(...[0, 1, 2, 3, 4, 5].map((i) => el('span', {}, el('i', { class: 'dot', style: `background:var(--a${i})` }), t('age' + i))));
  controls(); tabs(); status();
  if (S.rootPath) { visitBar(); if (S.root && !S.scanning) notice(); return refresh(animate); }
  if (animate || !vols.length) return goHome();
  drawRecent(); return drawDisks(vols);
}
$('#newfolder').append(icon('folderPlus')); $('#goto').append(icon('enter'), el('span')); $('#newfolder').onclick = () => makeFolder(S.focus); $('#home').onclick = goHome; $('#disk').onmousedown = () => { diskWasOpen = !$('#menu').hidden; }; $('#disk').onclick = (e) => { if (!e.detail || !diskWasOpen) diskMenu(); diskWasOpen = false; }; $('#bin').append(icon('trash')); $('#bin').onclick = openTrash; $('#vault').onclick = () => openVault(); $('#vault').oncontextmenu = (e) => { e.preventDefault(); openMenu(e, [['unlocked', t('openIt'), () => openVault()], ['hidden', t('hideAll'), hideAll]]); }; $('#up').onclick = () => S.parent >= 0 && focusOn(S.parent); $('#gear').onclick = () => settingsDialog(); $('#pin').onclick = pin; $('#full').onclick = () => host.call('full'); $('#pick').onclick = async () => { const p = await host.call('pick'); if (p) start(p); };
for (const [id, view] of MODE_BUTTONS) $('#' + id).onclick = () => showAs(view);
$('#scan').onclick = () => (S.scanning ? ask('stop') : start(S.rootPath));
$('#more').onclick = () => { const r = $('#more').getBoundingClientRect(); openMenu({ clientX: r.right, clientY: r.bottom + 6, leftward: true }, [['window', t('newWindow'), () => host.call('new-window')], ['reveal', t('pick'), $('#pick').onclick], ...(S.rootPath ? [['enter', t('goTo'), openGo]] : []), ...($('#full').offsetParent ? [] : [info.canPin && ['pin', t(info.pinned ? 'unpin' : 'keyPin'), pin], [info.full ? 'leave' : 'full', t(info.full ? 'fullOff' : 'keyFull'), () => host.call('full')]].filter(Boolean)), ...(S.rootPath && !S.scanning ? [null, ['save', t('exportCsv'), () => exportCsv(false)], ['save', t('exportAll'), () => exportCsv(true)], ['save', t('exportPng'), exportPng]] : [])]); };
// From the search box to the first thing found, for the keyboard.
async function toResults(enter) {
  const box = $('#search'), text = box.value; if (!text.trim()) return;
  if (enter && looksPath(text, info.platform)) { clearTimeout(typing); return goTo(text, false); }
  clearTimeout(typing); if (S.tab !== 'results' || S.resultsOf !== text || S.check) query(text);
  for (let last; last !== listing;) await (last = listing).catch(() => {});   // it may be drawn again meanwhile, and these rows be old
  if (document.activeElement !== box || box.value !== text || S.resultsOf !== text || S.tab !== 'results') return;
  const i = S.rows.findIndex((r) => r.id !== undefined); if (i < 0) return;
  box.blur(); pickRow(i, {}); vlist.reveal(i);
}
let typing; $('#search').oninput = (e) => { clearTimeout(typing); typing = setTimeout(() => { const v = e.target.value.trim(); if (v) query(e.target.value); else if (S.tab === 'results') { unselect(); S.tab = 'folders'; tabs(); lists(); } }, 220); };
{ const g = $('#grip'), stacked = matchMedia('(orientation: portrait) and (min-height: 900px)'), turn = () => g.setAttribute('aria-orientation', stacked.matches ? 'horizontal' : 'vertical'); stacked.onchange = turn; turn(); const set = (x) => { cfg.split = Math.max(0.25, Math.min(0.72, x)); document.documentElement.style.setProperty('--split', cfg.split * 100 + '%'); }; g.onpointerdown = (e) => { g.setPointerCapture(e.pointerId); const box = $('#split').getBoundingClientRect(); g.onpointermove = (m) => set(stacked.matches ? (m.clientY - box.top) / box.height : m.clientX / innerWidth); g.onpointerup = () => { g.onpointermove = null; save({ split: cfg.split }); }; }; g.onkeydown = (e) => { const [less, more] = stacked.matches ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']; if (e.key === less || e.key === more) { e.preventDefault(); set(cfg.split + (e.key === less ? -0.03 : 0.03)); save({ split: cfg.split }); e.stopPropagation(); } }; }

addEventListener('keydown', async (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b' && vaultOk) {   // works everywhere, also in the open vault
    e.preventDefault(); const all = $('#dialog .ask') ? null : $('#dialog .flip.main.on'); if (all) return all.click();
    await hideAll(); if ($('#dialog .safe')) vaultList(); return;
  }
  if (e.key === 'F11' && info.platform !== 'darwin') { e.preventDefault(); return e.repeat ? undefined : host.call('full'); }   // on a Mac the menu bar has it
  if ($('#dialog .keyboard')?.closest('.panel:not([hidden])') && !e.defaultPrevented && !/^(Tab|Escape|Enter| )$/.test(e.key)) { if (keyLight(e)) e.preventDefault(); return; }
  if ($('#dialog').open) return; const ctrl = e.ctrlKey || e.metaKey, k = e.key;
  if (ctrl && e.shiftKey && k.toLowerCase() === 't') { e.preventDefault(); return e.repeat ? undefined : pin(); }
  if (k === 'F1') { e.preventDefault(); return settingsDialog(true); }
  if (ctrl && !e.shiftKey && !e.altKey && k.toLowerCase() === 'l') { e.preventDefault(); return diskMenu(); }
  if (ctrl && !e.shiftKey && !e.altKey && k.toLowerCase() === 'g') { e.preventDefault(); return e.repeat ? undefined : openGo(); }
  if (ctrl && k === ',') { e.preventDefault(); return settingsDialog(); }
  if (k === 'Escape' && info.full && !S.scanning && !S.sel.size && !S.check && !/INPUT|SELECT/.test(e.target.tagName) && $('#menu').hidden) return host.call('full');
  if (ctrl && k.toLowerCase() === 'f' && !(e.ctrlKey && e.metaKey)) { if (S.rootPath) $('#search').focus(); return e.preventDefault(); }
  if (ctrl && !e.shiftKey && !e.altKey && k.toLowerCase() === 't') { e.preventDefault(); return e.repeat ? undefined : openTrash(); }
  if (ctrl && k.toLowerCase() === 'b' && vaultOk) { e.preventDefault(); return openVault(); }
  if (ctrl && e.shiftKey && k.toLowerCase() === 'n') { e.preventDefault(); if (S.rootPath && !e.repeat) makeFolder(S.focus); return; }
  if (ctrl && k.toLowerCase() === 'n') return host.call('new-window'); if (ctrl && k.toLowerCase() === 'o') return $('#pick').onclick();
  if (/INPUT|SELECT/.test(e.target.tagName)) { if (k === 'Escape' && e.target.id === 'search') { e.target.value = ''; e.target.oninput({ target: e.target }); e.target.blur(); } else if ((k === 'Enter' || k === 'ArrowDown') && e.target.id === 'search' && !e.isComposing) { e.preventDefault(); if (!e.repeat) toResults(k === 'Enter'); } return; }
  if (!S.rootPath) return;
  if (e.altKey && !ctrl && k === 'Home') { e.preventDefault(); return goHome(); }
  if (e.altKey && !ctrl && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); return travel(k === 'ArrowLeft'); }
  if (e.altKey && !ctrl && k === 'ArrowUp') { e.preventDefault(); return S.parent >= 0 && focusOn(S.parent); }
  if (ctrl && !e.shiftKey && !e.altKey && k.toLowerCase() === 'e') { e.preventDefault(); return e.repeat || !S.rootPath ? undefined : showAs((S.next ?? S.check?.view) === 'clean' ? null : 'clean'); }
  if (ctrl && !e.shiftKey && !e.altKey && k.toLowerCase() === 'i') { e.preventDefault(); return e.repeat || !S.rootPath ? undefined : showAs((S.next ?? S.check?.view) === 'look' ? null : 'look'); }
  if (S.check && !(k === 'F5' || (ctrl && k.toLowerCase() === 'r'))) { if (k === 'Escape') leaveCheck(); return; }   // the lists behind it get no keys
  if (!e.altKey && !e.shiftKey && /^[1-6]$/.test(k)) {
    e.preventDefault(); if (e.repeat) return;
    if (ctrl) { if (S.tab !== TABS[k - 1]) unselect(); S.tab = TABS[k - 1]; tabs(); return lists(); }
    if (cfg.view !== VIEWS[k - 1]) { save({ view: VIEWS[k - 1] }); applyConfig(); } return;
  }
  if (ctrl && k.toLowerCase() === 'd') { e.preventDefault(); return $('#star').click(); }
  if (ctrl && k === 'Enter') { e.preventDefault(); return S.sel.size === 1 ? reveal([...S.sel.values()][0]) : undefined; }
  if (k === 'F5' || (ctrl && k.toLowerCase() === 'r')) { e.preventDefault(); if (!S.scanning) start(S.rootPath); return; }
  if (k === 'Delete' || (info.platform === 'darwin' && ctrl && k === 'Backspace')) return e.repeat ? undefined : removeItems(e.shiftKey);
  if (k === 'Backspace') return S.parent >= 0 && focusOn(S.parent);
  if (k === 'Escape' && S.scanning) return ask('stop');
  if (k === 'Escape') { S.sel.clear(); return selected(); }
  if (e.target.closest('button') && (k === ' ' || k === 'Enter')) return;
  const d = S.rows[S.cursor];
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); let i = S.cursor; do i += k === 'ArrowDown' ? 1 : -1; while (S.rows[i] && S.rows[i].id === undefined); if (S.rows[i]) { pickRow(i, { shiftKey: e.shiftKey }); vlist.reveal(i); } } else if (S.tab === 'folders' && d?.dir && ((k === 'ArrowRight' && !S.open.has(d.id)) || (k === 'ArrowLeft' && S.open.has(d.id)))) toggle(d);
  else if (k === 'Enter' && d?.id !== undefined) { if (!e.repeat) activate(d); } else if (k === ' ' && S.sel.size === 1) { e.preventDefault(); preview([...S.sel.values()][0]); } else if (ctrl && k.toLowerCase() === 'a') { e.preventDefault(); S.sel.clear(); for (const r of S.rows) if (r.id !== undefined) S.sel.set(r.id, r); selected(); } else if (ctrl && k.toLowerCase() === 'c' && S.sel.size) pathsOf([...S.sel.values()]).then((p) => host.call('copy', p.join('\n')));
});
// The side buttons of the mouse.
for (const type of ['mousedown', 'mouseup']) addEventListener(type, (e) => { if (e.button !== 3 && e.button !== 4) return; e.preventDefault(); if (type === 'mouseup' && S.rootPath && !$('#dialog').open) travel(e.button === 3); });
let drags = 0; const files = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', (e) => { if (files(e)) { drags++; $('#dropzone').hidden = false; } }); addEventListener('dragleave', (e) => { if (files(e) && --drags <= 0) { drags = 0; $('#dropzone').hidden = true; } }); addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); drags = 0; $('#dropzone').hidden = true; const f = e.dataTransfer.files[0]; if (!f) return; const p = host.pathOf(f); if (await host.call('is-folder', p)) start(p); else toast(t('scanError', t('notFolder'))); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { charts.readTheme(); document.documentElement.style.setProperty('--lights', charts.backdrop()); if (S.rootPath) diagram(false); });
host.on('open-folder', (p) => { if (!S.deleting) lookInside(p); start(p); }); host.on('language', (lang) => { cfg.lang = lang; speak(); }); host.on('engine-exit', () => { S.scanning = false; toast(t('engineGone')); setTimeout(() => location.reload(), 2500); }); host.on('delete-progress', (p) => { if (p.total > 1 && S.deleting) { Object.assign(S.deleting, p); status(); } });

info = await host.call('init'); cfg = info.settings; if (!VIEWS.includes(cfg.defaultView)) cfg.defaultView = 'tree'; cfg.view = cfg.defaultView; setup(cfg, info.locale); { const v = await host.call('vault'); vaultOk = v.supported; $('#vault').hidden = !vaultOk; }
{ // Splash: the circuit lights up from its roots. It covers start-up work and never delays it; any click or key skips it.
  const sp = $('#splash'), end = () => { if (sp.classList.contains('out')) return; sp.classList.add('out'); setTimeout(() => sp.remove(), 520); };
  if (!info.splash || info.folder || calm()) sp.remove(); else { sp.querySelector('img').src = 'assets/splash.svg'; sp.classList.add('go'); setTimeout(end, 2100);   // the drawing plays once, from the moment it loads
    sp.onmousedown = end; addEventListener('keydown', end, { once: true }); }
}
if (info.folder) lookInside(info.folder);
await document.fonts.load(charts.font(13)).catch(() => {});
if (info.folder) { S.rootPath = info.folder; S.token = {}; applyConfig(); start(info.folder); } else applyConfig();
