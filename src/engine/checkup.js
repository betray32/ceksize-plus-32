// The checkup of a folder: what weighs the most and the least in it, and what could go to win space.
// It only looks at names, sizes and dates that the scan already has. Every item is in one group at most.
import os from 'node:os';
import { F_DIR, F_LINK, F_TWIN } from './store.js';
import { describe } from './queries.js';

const MB = 1048576, DAY = 86400;
export const LIMITS = { least: MB, tempDays: 7, download: 10 * MB, downloadDays: 180, old: 200 * MB, oldDays: 365 };
// In the home folder. 'inside' offers what the folder holds, one by one; 'whole' offers the folder itself.
// 'idle' is as 'inside', without what was touched lately: a program may be using it.
const PLACES = {
  '/library/caches': ['caches', 'inside'], '/library/logs': ['caches', 'inside'], '/.cache': ['caches', 'idle'], '/appdata/local/temp': ['caches', 'idle'], '/appdata/local/crashdumps': ['caches', 'inside'],
  '/library/developer/xcode/deriveddata': ['dev', 'inside'], '/library/developer/coresimulator/caches': ['dev', 'inside'], '/.npm/_cacache': ['dev', 'whole'], '/.gradle/caches': ['dev', 'whole'], '/.cargo/registry/cache': ['dev', 'whole'],
  '/appdata/local/npm-cache/_cacache': ['dev', 'whole'], '/appdata/local/pip/cache': ['dev', 'whole'], '/appdata/local/yarn/cache': ['dev', 'whole'], '/.nuget/packages': ['dev', 'whole'],
  '/.trash': ['bin', 'whole'], '/.local/share/trash': ['bin', 'whole'],
  '/library/application support/mobilesync/backup': ['backups', 'inside'],
  '/downloads': ['downloads', 'look'], '/descargas': ['downloads', 'look'],
};
// Made again by the tools of a project. Only next to the file that proves there is a project.
const LEFTOVERS = { node_modules: 'package.json', '.next': 'package.json', '.nuxt': 'package.json', '.parcel-cache': 'package.json', '.turbo': 'package.json', target: 'cargo.toml', pods: 'podfile', __pycache__: null };
const RECYCLED = /^[a-z]:\/\$recycle\.bin$/;   // Windows keeps one on each drive
const MEMORY = /^[a-z]:\/(hiberfil|pagefile|swapfile)\.sys$/;   // where Windows keeps what is in memory
const INSTALLERS = new Set(['exe', 'dmg', 'pkg', 'iso', 'msi', 'msix', 'deb', 'rpm', 'appimage']);
// Folders that a program or the system looks after: their old files are not leftovers.
const BUNDLE = /\.(app|framework|bundle|plugin|component|vst3?|kext|photoslibrary|musiclibrary|tvlibrary|imovielibrary|fcpbundle|logicx|band|lrdata|lrlibrary|sparsebundle)$/;
const SYSTEM = /^(\/(system|library|applications|usr|bin|sbin|opt|private|cores|etc|var|lib|lib64|boot|snap|srv|root|proc|sys|dev|run|nix)|[a-z]:\/(windows|windows\.old|program files|program files \(x86\)|programdata|\$recycle\.bin|system volume information|recovery))$/;
const HOME = /^(\/users\/(?!shared(\/|$))[^/]+|\/home\/[^/]+|[a-z]:\/users\/[^/]+)/;
// Where games are installed, on any drive.
const GAMES = /^(steamapps|epic games|gog games|gog galaxy|xboxgames|riot games|ea games|ubisoft game launcher|windowsapps)$/;
export const SAFE = new Set(['caches', 'dev', 'bin']);

export function checkup(store, dir, { now = Date.now() / 1000, home = os.homedir(), limit = 100 } = {}) {
  const plain = (p) => p.replaceAll('\\', '/').replace(/(.)\/$/, '$1').normalize().toLowerCase(), mine = plain(home);
  // Where a folder is inside the home folder of someone, or null.
  const inHome = (p) => { const h = p === mine || p.startsWith(mine + '/') ? mine : HOME.exec(p)?.[0]; return h && (p.length === h.length || p[h.length] === '/') ? p.slice(h.length) : null; };
  const isHome = (p) => inHome(p) === '';   // what is in it belongs to someone, wherever the system keeps it
  const cared = (p, name) => { const rel = inHome(p); return name.startsWith('.') || BUNDLE.test(name) || GAMES.test(name) || SYSTEM.test(p) || rel === '/library' || rel === '/appdata'; };
  const groups = new Map();
  const put = (key, i) => {
    if (store.alloc[i] < LIMITS.least) return;
    const g = groups.get(key) ?? { key, safe: SAFE.has(key), ids: [] }; groups.set(key, g); g.ids.push(i);
  };
  let stale = 0;   // what the person has not changed for a year: programs and the system do not count
  const kids = (i) => store.children(i).filter((c) => !(store.flags[c] & F_LINK));
  const days = (i) => (store.newest[i] ? (now - store.newest[i]) / DAY : 0);   // without a date nothing says it is old

  // The folder looked at may itself be inside one of those.
  const start = plain(store.path(dir)); let own = true, at = '';
  for (const part of start.split('/')) { at = at ? at + '/' + part : part; const p = /^[a-z]:/.test(at) || at.startsWith('/') ? at : '/' + at; if (part) own = isHome(p) || (own && !cared(p, part)); }
  // Nor are the parts of what the tools of a project made: without them the rest of it does not work.
  if (/\/(node_modules|\.next|\.nuxt|__pycache__)(\/|$)/.test(start)) own = false;
  for (let i = dir; own && i > 0; i = store.parent[i]) { const proof = LEFTOVERS[store.name(i).toLowerCase()]; if (proof && store.children(store.parent[i]).some((c) => !store.isDir(c) && store.name(c).toLowerCase() === proof)) own = false; }
  const placeOf = (p) => { const rel = inHome(p); return RECYCLED.test(p) ? ['bin', 'whole'] : rel === null ? undefined : PLACES[rel]; };
  const offer = ([key, how], i) => { for (const c of kids(i)) if (how === 'inside' || days(c) >= LIMITS.tempDays) put(key, c); };
  const spot = placeOf(start), stack = [];
  if (spot?.[1] === 'inside' || spot?.[1] === 'idle') offer(spot, dir);
  else if (spot?.[1] !== 'whole') stack.push([dir, start === '/' ? '' : start, own, spot?.[0] === 'downloads']);
  while (stack.length) {
    const [d, path, mine, inDownloads] = stack.pop(), list = kids(d); let names = null;
    // A program that was only copied here, with its libraries next to it: nothing in it is a leftover.
    const has = (e) => list.some((c) => !store.isDir(c) && store.exts[store.ext[c]] === e), free = mine && (inDownloads || !(has('exe') && has('dll')));
    const beside = (n) => (names ??= new Set(list.filter((c) => !store.isDir(c)).map((c) => store.name(c).toLowerCase()))).has(n);
    for (const c of list) {
      if (!(store.flags[c] & F_DIR)) {
        if (!free || MEMORY.test(path + '/' + store.name(c).toLowerCase())) continue;
        if (store.flags[c] & F_TWIN) continue;   // it goes by its other name
        const size = store.alloc[c], age = days(c); if (age >= LIMITS.oldDays) stale += size;
        if (inDownloads && INSTALLERS.has(store.exts[store.ext[c]])) put('installers', c);
        else if (inDownloads && size >= LIMITS.download && age >= LIMITS.downloadDays) put('downloads', c);
        else if (size >= LIMITS.old && age >= LIMITS.oldDays) put('old', c);
        continue;
      }
      if (store.alloc[c] < LIMITS.least) continue;   // nothing in it can count
      const name = store.name(c).normalize().toLowerCase(), p = path + '/' + name, rel = inHome(p), place = placeOf(p);
      if (place?.[1] === 'whole') { put(place[0], c); continue; }
      if (place?.[1] === 'inside' || place?.[1] === 'idle') { offer(place, c); continue; }
      if (free && Object.hasOwn(LEFTOVERS, name) && (LEFTOVERS[name] === null || beside(LEFTOVERS[name]))) { put('dev', c); continue; }
      const still = rel === '' || (free && !cared(p, name));
      if (inDownloads && still && store.alloc[c] >= LIMITS.download && days(c) >= LIMITS.downloadDays) { put('downloads', c); continue; }
      stack.push([c, p, still, place?.[0] === 'downloads']);
    }
  }
  const withPath = (i) => ({ ...describe(store, i), path: store.path(i) });
  // What is offered weighs what it gives back.
  const weigh = ({ ids, ...g }) => {
    const gives = store.frees(ids), list = ids.filter((i) => gives.get(i) >= LIMITS.least).sort((a, b) => gives.get(b) - gives.get(a) || a - b);
    return { ...g, total: list.reduce((a, i) => a + gives.get(i), 0), count: list.length, items: list.slice(0, limit).map((i) => ({ ...withPath(i), alloc: gives.get(i) })) };
  };
  const out = [...groups.values()].map(weigh).filter((g) => g.count).sort((a, b) => b.safe - a.safe || b.total - a.total);
  const sum = (safe) => out.reduce((a, g) => a + (g.safe === safe ? g.total : 0), 0);
  return { total: store.alloc[dir], stale, safe: sum(true), review: sum(false), groups: out, most: heaviestPlaces(store, dir).map(withPath), small: lightest(store, dir) };
}

const counted = (store, dir) => store.children(dir).filter((i) => store.alloc[i] > 0 && !(store.flags[i] & F_TWIN));
// The places that explain the weight. A folder that is only the way to a heavier one gives its place to what it holds,
// so the list says "Movies" and not "Users".
function heaviestPlaces(store, dir, n = 6) {
  const total = store.alloc[dir] || 1, by = (a, b) => store.alloc[b] - store.alloc[a] || a - b, open = (i) => { const n = store.name(i).toLowerCase(); return store.isDir(i) && !BUNDLE.test(n) && !Object.hasOwn(LEFTOVERS, n); };
  let list = counted(store, dir).sort(by).slice(0, 40); const kept = new Set();
  for (let turn = 0; turn < 60; turn++) {
    const i = list.slice(0, n).find((x) => !kept.has(x) && open(x)); if (i === undefined) break;
    const inside = counted(store, i).sort(by), top = inside[0];
    const passes = top !== undefined && store.isDir(top) && (store.alloc[top] >= store.alloc[i] * 0.75 || (store.alloc[i] > total * 0.2 && store.alloc[top] >= store.alloc[i] * 0.1));
    if (!passes) { kept.add(i); continue; }
    list = [...list.filter((x) => x !== i), ...inside.slice(0, 40)].sort(by).slice(0, 80);
  }
  return list.slice(0, n);
}
// Everything under one hundredth of the whole. Together it may still be a lot.
function lightest(store, dir) {
  const small = counted(store, dir).filter((i) => !(store.flags[i] & F_LINK) && store.alloc[i] < store.alloc[dir] / 100);
  return { count: small.length, total: small.reduce((a, i) => a + store.alloc[i], 0) };
}
