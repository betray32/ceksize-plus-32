// How full each disk was every time it was looked at. Only totals: no names of files or folders.
import fs from 'node:fs';

const MOST = 60, DISKS = 40;
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const number = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const valid = (e) => e && number(e.t) && number(e.free) && number(e.total) && e.free <= e.total && Array.isArray(e.cats) && e.cats.length <= 20 && e.cats.every(number);

export class History {
  constructor(file) { this.file = file; }
  read() {
    try {
      const all = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return new Map(Object.entries(all).filter(([, list]) => Array.isArray(list)).map(([k, list]) => [k, list.filter(valid)]));
    } catch { return new Map(); }
  }
  // Two disks may take the same letter, so the size tells them apart. Another look on the same day replaces the last one.
  add(root, { free, total, cats }, now = Date.now()) {
    const e = { t: now, free, total, cats }; if (!valid(e)) throw new Error('bad entry');
    const all = this.read(), key = `${root}|${total}`, list = (all.get(key) ?? []).filter((x) => x.t < now && !sameDay(x.t, now));   // one from later: the clock was wrong
    list.push(e); all.delete(key); all.set(key, list.slice(-MOST));
    for (const k of [...all.keys()].slice(0, -DISKS)) all.delete(k);
    fs.writeFileSync(this.file + '.tmp', JSON.stringify(Object.fromEntries(all))); fs.renameSync(this.file + '.tmp', this.file);
    return all.get(key);
  }
}
