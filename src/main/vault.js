// The vault: a list of folders hidden from the file manager, behind a password.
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
// The app may have ended while hiding a folder. Then a search rule may exist without a record of it.
const UNKNOWN = { before: 0, rule: 'rule' };

export class Vault {
  // seal and unseal protect the list on disk. hider does the actual hiding: hide(p) => state, show(p, state).
  constructor({ file, hider, seal = (s) => s, unseal = (s) => s, now = Date.now }) {
    Object.assign(this, { file, hider, seal, unseal, now, fails: 0, until: 0, items: [], keys: null, broken: false, leaving: new Set() });
    let raw = null;
    try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { this.broken = e.code !== 'ENOENT'; }
    if (raw !== null) try { const d = JSON.parse(raw); this.items = JSON.parse(unseal(d.items)); this.keys = d.keys; } catch { this.broken = true; }
  }
  get exists() { return !!this.keys; }
  save() {
    if (this.broken) throw new Error('vault unreadable');   // never write over a list we could not read
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.new', JSON.stringify({ version: 1, keys: this.keys, items: this.seal(JSON.stringify(this.items)) }), { mode: 0o600 });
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
  async unlock(secret) {
    if (!this.keys || typeof secret !== 'string') return { ok: false };
    const left = this.until - this.now();
    if (left > 0) return { ok: false, wait: Math.ceil(left / 1000) };
    const plain = secret.normalize(), known = await matches(plain, this.keys.password) || (plain !== secret && await matches(secret, this.keys.password)), recovery = !known && await matches(asCode(secret), this.keys.code);
    if (known || recovery) { this.fails = 0; return { ok: true, recovery }; }
    if (++this.fails >= TRIES) { this.fails = 0; this.until = this.now() + PAUSE; return { ok: false, wait: PAUSE / 1000 }; }
    return { ok: false };
  }
  has(p) { return this.items.some((i) => same(i.path, p)); }
  holds(dir) { return this.items.some((i) => within(dir, i.path) && !gone(i.path)); }
  list() { return this.items.map((i) => ({ path: i.path, name: path.basename(i.path), missing: gone(i.path), findable: !!i.state?.findable, shown: !!i.shown })); }
  // `found`: it was hidden by an earlier vault whose list was lost, so what it was like before is not known.
  async add(p, found = false) {
    if (!this.keys) throw new Error('no vault');
    if (this.has(p)) { this.cover([p]); return; }
    const item = { path: p, state: null };
    this.items.push(item); this.leaving.add(item);  // it cannot be taken out until it is all the way in
    try {
      this.save();                                  // written down first: a hidden folder is never forgotten
      item.state = await this.hider.hide(p); if (found) item.state = { ...item.state, before: 0, rule: item.state.rule === 'failed' ? 'failed' : 'rule' };
    } catch (e) { this.items = this.items.filter((i) => i !== item); try { this.save(); } catch { /* the first error says it */ } throw e; } finally { this.leaving.delete(item); }
    this.save();
  }
  // Shows a folder that an earlier vault hid, without putting it in this one.
  async reveal(p) { if (this.has(p)) throw new Error('in the vault'); await this.hider.show(p, UNKNOWN); }
  // Leaves aside a list that cannot be read, and starts an empty vault.
  restart() { if (!this.broken) throw new Error('not broken'); fs.renameSync(this.file, `${this.file}.unreadable-${this.now()}`); Object.assign(this, { broken: false, items: [], keys: null, fails: 0, until: 0 }); }
  get shown() { return this.items.filter((i) => i.shown).length; }
  // Lets folders be seen for a while. They stay in the vault, and cover() hides them again. Both return how many failed.
  uncover(paths) {
    const list = this.items.filter((i) => !this.leaving.has(i) && paths.some((p) => same(p, i.path)) && !gone(i.path)); if (!list.length) return 0;
    const was = new Set(list.filter((i) => i.shown)); for (const i of list) i.shown = true;
    try { this.save(); } catch (e) { for (const i of list) i.shown = was.has(i); throw e; }
    let failed = 0;                                 // written down first: whatever happens next, they get hidden again
    for (const i of list) try { this.hider.uncover(i.path); } catch { failed++; i.shown = false; }
    if (failed) this.save(); return failed;
  }
  cover(paths) {
    const list = this.items.filter((i) => !this.leaving.has(i) && (paths ? paths.some((p) => same(p, i.path)) : i.shown)); let failed = 0;
    for (const i of list) try { this.hider.cover(i.path); i.shown = false; } catch { if (!gone(i.path)) failed++; }   // one that is not there stays marked, for the next time
    if (list.length) this.save(); return failed;
  }
  // Returns false if the folder was not there: it leaves the list, but nothing could be shown.
  async remove(p) {
    const item = this.items.find((i) => same(i.path, p));
    if (!item) throw new Error('not in the vault');
    if (this.leaving.has(item)) throw new Error('leaving');
    const there = !gone(item.path), before = item.shown;
    this.leaving.add(item);                         // nothing may hide it from here on, or it would be hidden and forgotten
    try {
      if (there) { item.shown = true; this.save(); await this.hider.show(item.path, item.state ?? UNKNOWN); }   // if the app ends now, the next start hides it again
      else this.hider.tidy?.(item.path, item.state);
      this.items = this.items.filter((i) => i !== item); this.save();
    } catch (e) { item.shown = before; throw e; } finally { this.leaving.delete(item); }
    return there;
  }
}
