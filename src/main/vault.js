// The vault: a list of folders hidden from the file manager, behind a password if the person wants one.
// It hides, it does not encrypt. Folders stay where they are and nothing inside them is touched, so
// losing this file, the password or the app never loses data.
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { literal } from './protect.js';
import { fold } from '../shared/names.js';
import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

const derive = promisify(scrypt);
const COST = { N: 1 << 15, r: 8, p: 1, maxmem: 64 << 20 };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TRIES = 5, PAUSE = 30_000;
export const MIN_PASSWORD = 4;

const digest = async (secret, salt = randomBytes(16)) => ({ salt: salt.toString('base64'), hash: (await derive(secret, salt, 32, COST)).toString('base64') });
const matches = async (secret, kept) => timingSafeEqual(Buffer.from((await digest(secret, Buffer.from(kept.salt, 'base64'))).hash, 'base64'), Buffer.from(kept.hash, 'base64'));
const asCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const same = (a, b) => fold(a, process.platform) === fold(b, process.platform);
export const within = (dir, p) => { const d = fold(dir, process.platform), q = fold(p, process.platform); return q === d || q.startsWith(d.endsWith(path.sep) ? d : d + path.sep); };

// True only when the folder is certainly not there. Without permission to look, it may be.
const gone = (p) => { try { fs.lstatSync(process.platform === 'win32' ? literal(p) : p); return false; } catch (e) { return e.code === 'ENOENT' || e.code === 'ENOTDIR'; } };
const there = (p) => { try { fs.lstatSync(p); return true; } catch { return false; } };
const parts = (p) => p.split(path.sep);
// The app may have ended while hiding a folder. Then a search rule may exist without a record of it.
const UNKNOWN = { before: 0, rule: 'rule' };

export class Vault {
  // seal and unseal protect the list on disk. hider does the actual hiding: hide(p) => state, show(p, state).
  constructor({ file, hider, seal = (s) => s, unseal = (s) => s, now = Date.now }) {
    Object.assign(this, { file, hider, seal, unseal, now, fails: 0, until: 0, items: [], keys: null, deep: false, broken: false, leaving: new Set() });
    let raw = null;
    try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { this.broken = e.code !== 'ENOENT'; }
    if (raw !== null) try { const d = JSON.parse(raw); this.items = JSON.parse(unseal(d.items)); this.keys = d.keys; this.deep = !!d.deep; this.fails = +d.fails || 0; this.until = +d.until || 0; } catch { this.broken = true; }
  }
  get exists() { return !!this.keys; }
  get open() { return !!this.keys && !this.keys.password; }   // made without a password
  save() {
    if (this.broken) throw new Error('vault unreadable');   // never write over a list we could not read
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.new', JSON.stringify({ version: 1, keys: this.keys, deep: this.deep, ...(this.fails && { fails: this.fails }), ...(this.until && { until: this.until }), items: this.seal(JSON.stringify(this.items)) }), { mode: 0o600 });
    fs.renameSync(this.file + '.new', this.file);
  }
  // Sets the password and returns a new recovery code. The code is shown once and only its digest is kept.
  async setPassword(password) {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD) throw new Error('short');
    const code = Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    const keys = { password: await digest(password.normalize()), code: await digest(code) }, before = this.keys;
    this.keys = keys; try { this.save(); } catch (e) { this.keys = before; throw e; }
    return code.match(/.{4}/g).join('-');
  }
  setOpen() { const before = this.keys; this.keys = {}; try { this.save(); } catch (e) { this.keys = before; throw e; } }
  // Takes the password off, for who knows it or has the code. The folders stay as they are.
  async dropPassword(secret) { const r = await this.unlock(secret); if (r.ok && !this.open) this.setOpen(); return r; }
  async unlock(secret) {
    if (this.open) return { ok: true, recovery: false };
    if (!this.keys || typeof secret !== 'string') return { ok: false };
    const left = Math.min(this.until - this.now(), PAUSE);   // never longer, also if the clock was set back
    if (left > 0) return { ok: false, wait: Math.ceil(left / 1000) };
    const plain = secret.normalize(), known = await matches(plain, this.keys.password) || (plain !== secret && await matches(secret, this.keys.password)), recovery = !known && await matches(asCode(secret), this.keys.code);
    if (known || recovery) { this.tried(0, 0); return { ok: true, recovery }; }
    if (this.fails + 1 >= TRIES) { this.tried(0, this.now() + PAUSE); return { ok: false, wait: PAUSE / 1000 }; }
    this.tried(this.fails + 1, 0); return { ok: false };
  }
  // Written down, so that starting the app again does not forget the wrong tries.
  tried(fails, until) { if (fails === this.fails && until === this.until) return; Object.assign(this, { fails, until }); try { this.save(); } catch { /* it still counts until the app ends */ } }
  // On a Mac the vault can also hide from Spotlight, and then a folder has another name on the disk (`bury` in hide.js).
  // `path` is always the name it had, which is how everything outside knows it. An item is `deep` from before it gets the
  // other name until after it loses it, so what is on the disk decides, and ending halfway loses nothing.
  at(item) { const p = this.where(item.path); return item.deep && there(p + this.hider.BURIED) ? p + this.hider.BURIED : p; }
  // Where something is now that was at `p`: a folder of the vault above it may have the other name. And the way back.
  where(p) { const up = this.above(p, (i) => i.path, (i) => !same(i.path, p)); return up ? path.join(this.at(up), ...parts(p).slice(parts(up.path).length)) : p; }
  plain(p) { const up = this.above(p, (i) => this.at(i)); return up ? path.join(up.path, ...parts(p).slice(parts(up.path).length)) : p; }
  above(p, of, but = () => true) { return this.items.some((i) => i.deep) ? this.items.filter((i) => but(i) && within(of(i), p)).sort((a, b) => b.path.length - a.path.length)[0] : undefined; }
  find(p) { return this.items.find((i) => same(i.path, p)) ?? this.items.find((i) => i.deep && same(this.at(i), p)); }
  async bury(item) {
    const from = this.at(item), to = from + this.hider.BURIED; if (item.deep && from !== this.where(item.path)) return;
    if (there(to)) throw new Error('taken');
    item.deep = true; try { this.save(); await this.hider.bury(from, to); } catch (e) { item.deep = false; try { this.save(); } catch { /* the first error says it */ } throw e; }
  }
  async unbury(item) {
    const from = this.at(item), to = this.where(item.path);
    if (from !== to) { if (there(to)) throw new Error('taken'); await this.hider.unbury(from, to); }
    if (item.deep) { item.deep = false; this.save(); }
  }
  // Gives every folder the way of hiding that was chosen, and tells how many could not have it. One whose disk is away gets it later.
  async suit(tell = () => {}) {
    if (!this.hider.bury || this.suiting) return 0; this.suiting = true; let failed = 0;
    try {
      const list = this.items.filter((i) => (this.deep ? this.at(i) === this.where(i.path) : i.deep) && !this.leaving.has(i) && !gone(this.at(i))); let done = 0;
      for (const i of list) {
        tell({ done: done++, total: list.length }); if (this.leaving.has(i) || !this.items.includes(i)) continue;
        this.leaving.add(i); try { await (this.deep ? this.bury(i) : this.unbury(i)); } catch { failed++; } finally { this.leaving.delete(i); }
      }
    } finally { this.suiting = false; }
    return failed;
  }
  async setDeep(deep, tell) {
    if (!this.hider.bury) throw new Error('not here'); if (this.suiting) throw new Error('busy');
    const was = this.deep; this.deep = !!deep; try { this.save(); } catch (e) { this.deep = was; throw e; }
    return this.suit(tell);
  }
  // By where it is on the disk: a new folder may have taken the name of one that is hidden under the other.
  has(p) { return this.items.some((i) => same(this.at(i), p)); }
  holds(dir) { return this.items.some((i) => { const p = this.at(i); return within(dir, p) && !gone(p); }); }
  list() { return this.items.map((i) => { const at = this.at(i), to = this.where(i.path); return { path: i.path, at, to, name: path.basename(i.path), missing: gone(at), findable: !!i.state?.findable && at === to, shown: !!i.shown }; }); }
  // `found`: it was hidden by an earlier vault whose list was lost, so what it was like before is not known.
  async add(p, found = false) {
    if (!this.keys) throw new Error('no vault');
    if (this.has(p)) { this.cover([p]); return; }
    const old = found ? await this.hider.origin?.(p) : null, item = { path: this.plain(old ?? p), state: null, ...(old && { deep: true }) };
    if (this.items.some((i) => same(i.path, item.path))) throw new Error('taken');
    this.items.push(item); this.leaving.add(item);  // it cannot be taken out until it is all the way in
    try {
      this.save();                                  // written down first: a hidden folder is never forgotten
      item.state = await this.hider.hide(this.at(item)); if (found) item.state = { ...item.state, before: 0, rule: item.state.rule === 'failed' ? 'failed' : 'rule' };
    } catch (e) { this.items = this.items.filter((i) => i !== item); try { this.save(); } catch { /* the first error says it */ } this.leaving.delete(item); throw e; }
    // One that cannot have the other name, such as Documents, is still hidden from the file manager.
    try { this.save(); if (this.hider.bury && !!item.deep !== this.deep) await (this.deep ? this.bury(item) : this.unbury(item)).catch(() => {}); } finally { this.leaving.delete(item); }
  }
  // Shows a folder that an earlier vault hid, without putting it in this one.
  async reveal(p) { if (this.has(p)) throw new Error('in the vault'); const old = await this.hider.origin?.(p); if (old && !there(old)) { await this.hider.unbury(p, old); p = old; } await this.hider.show(p, UNKNOWN); }
  // Leaves aside a list that cannot be read, and starts an empty vault.
  restart() { if (!this.broken) throw new Error('not broken'); fs.renameSync(this.file, `${this.file}.unreadable-${this.now()}`); Object.assign(this, { broken: false, items: [], keys: null, deep: false, fails: 0, until: 0 }); }
  get shown() { return this.items.filter((i) => i.shown).length; }
  // Lets folders be seen for a while. They stay in the vault, and cover() hides them again. Both return how many failed.
  uncover(paths) {
    const list = this.items.filter((i) => !this.leaving.has(i) && paths.some((p) => this.find(p) === i) && !gone(this.at(i))); if (!list.length) return 0;
    const was = new Set(list.filter((i) => i.shown)); for (const i of list) i.shown = true;
    try { this.save(); } catch (e) { for (const i of list) i.shown = was.has(i); throw e; }
    let failed = 0;                                 // written down first: whatever happens next, they get hidden again
    for (const i of list) try { this.hider.uncover(this.at(i)); } catch { failed++; i.shown = was.has(i); }   // it may have been in sight already
    if (failed) this.save(); return failed;
  }
  cover(paths) {
    const list = this.items.filter((i) => !this.leaving.has(i) && (paths ? paths.some((p) => this.find(p) === i) : i.shown)); let failed = 0;
    for (const i of list) try { this.hider.cover(this.at(i)); i.shown = false; } catch { if (!gone(this.at(i))) failed++; }   // one that is not there stays marked, for the next time
    if (list.length) this.save(); return failed;
  }
  // Returns false if the folder was not there: it leaves the list, but nothing could be shown.
  async remove(p) {
    const item = this.find(p);
    if (!item) throw new Error('not in the vault');
    if (this.leaving.has(item)) throw new Error('leaving');
    const here = !gone(this.at(item)), before = item.shown, deep = item.deep;
    this.leaving.add(item);                         // nothing may hide it from here on, or it would be hidden and forgotten
    try {
      if (here) { if (deep) await this.unbury(item); item.shown = true; this.save(); await this.hider.show(this.at(item), item.state ?? UNKNOWN); }   // if the app ends now, the next start hides it again
      else await this.hider.tidy?.(item.path, item.state ?? UNKNOWN);
      this.items = this.items.filter((i) => i !== item); this.save();
    } catch (e) { item.shown = before; if (deep && !item.deep) await this.bury(item).catch(() => {}); throw e; } finally { this.leaving.delete(item); }
    return here;
  }
}
