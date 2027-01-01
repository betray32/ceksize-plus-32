// The devices that a person connects: which disks are in each one, what it is called, and how to let it go safely.
// Windows: each letter leads to its disk, and the disk to the USB device that holds it. A camera with two cards is one device.
// macOS: diskutil tells the same. Linux has its own way, in mounting.js.
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { CARD_FOLDERS, cameraName, isCamera, isReader } from './cameras.js';

const run = promisify(execFile), win = process.platform === 'win32', mac = process.platform === 'darwin';
let w = null;
function api() {
  if (w || !win) return w;
  const koffi = createRequire(import.meta.url)('koffi'), k = koffi.load('kernel32.dll'), c = koffi.load('cfgmgr32.dll');
  return w = {
    open: k.func('intptr_t __stdcall CreateFileW(str16 name, uint32_t access, uint32_t share, void *s, uint32_t how, uint32_t flags, void *t)'), close: k.func('int __stdcall CloseHandle(intptr_t h)'),
    ask: k.func('int __stdcall DeviceIoControl(intptr_t h, uint32_t code, void *in, uint32_t n, _Out_ uint8_t *out, uint32_t m, _Out_ uint32_t *got, void *o)'),
    type: k.func('uint32_t __stdcall GetDriveTypeW(str16 root)'),
    size: c.func('uint32_t __stdcall CM_Get_Device_Interface_List_SizeW(_Out_ uint32_t *n, void *guid, void *id, uint32_t flags)'), list: c.func('uint32_t __stdcall CM_Get_Device_Interface_ListW(void *guid, void *id, _Out_ uint8_t *out, uint32_t n, uint32_t flags)'),
    face: c.func('uint32_t __stdcall CM_Get_Device_Interface_PropertyW(str16 face, void *key, _Out_ uint32_t *type, _Out_ uint8_t *out, _Inout_ uint32_t *n, uint32_t flags)'), prop: c.func('uint32_t __stdcall CM_Get_DevNode_PropertyW(uint32_t node, void *key, _Out_ uint32_t *type, _Out_ uint8_t *out, _Inout_ uint32_t *n, uint32_t flags)'),
    find: c.func('uint32_t __stdcall CM_Locate_DevNodeW(_Out_ uint32_t *node, str16 id, uint32_t flags)'), up: c.func('uint32_t __stdcall CM_Get_Parent(_Out_ uint32_t *parent, uint32_t node, uint32_t flags)'),
    eject: c.func('uint32_t __stdcall CM_Request_Device_EjectW(uint32_t node, _Out_ uint32_t *why, _Out_ uint8_t *who, uint32_t n, uint32_t flags)'),
  };
}
const guid = (s) => { const [a, b, c, d, e] = s.split('-'), o = Buffer.alloc(16); o.writeUInt32LE(parseInt(a, 16), 0); o.writeUInt16LE(parseInt(b, 16), 4); o.writeUInt16LE(parseInt(c, 16), 6); Buffer.from(d + e, 'hex').copy(o, 8); return o; };
const key = (s, n) => { const o = Buffer.alloc(20); guid(s).copy(o); o.writeUInt32LE(n, 16); return o; };
const DISKS = guid('53f56307-b6bf-11d0-94f2-00a0c91efb8b'), ID = key('78c34fc8-104a-4aca-9ea4-524d52996e57', 256), SAYS = key('540b947e-8b40-45bc-a8a2-6a0b894cbda2', 4), CAN = key('a45c254e-df1c-4efd-8020-67d146a850e0', 17), FRIENDLY = key('a45c254e-df1c-4efd-8020-67d146a850e0', 14);
const REMOVABLE = 4, NUMBER = 0x2d1080, PRESENT = 0x2d0800, LOCK = 0x90018, DISMOUNT = 0x90020, HOLD = 0x2d4804, OUT = 0x2d4808, WRITE = 0xc0000000;
const text = (b, n) => b.toString('utf16le', 0, n).split('\0')[0];
const read = (f, of, k) => { const b = Buffer.alloc(1024), n = [1024]; return f(of, k, [0], b, n, 0) ? null : b.subarray(0, n[0]); };
const words = (node, k) => { const b = read(api().prop, node, k); return b ? text(b, b.length) : ''; };
// The number of the disk behind a name. Opened without rights to read: a sleeping disk is not woken.
function number(name) {
  const h = api().open(name, 0, 3, null, 3, 0, null); if (h === -1) return -1;
  const b = Buffer.alloc(12); try { return api().ask(h, NUMBER, null, 0, b, 12, [0], null) ? b.readUInt32LE(4) : -1; } finally { api().close(h); }
}
const order = (h, code, input = null) => new Promise((ok) => api().ask.async(h, code, input, input?.length ?? 0, Buffer.alloc(16), 0, [0], null, (e, r) => ok(!e && !!r)));
const volume = (p, access) => api().open('\\\\.\\' + p.slice(0, 2), access, 3, null, 3, 0, null);
// An empty reader keeps its letter. Of the places that can be taken out, only those with something in them. One that does not answer stays as it was.
const inside = new Map();
export async function filled(places) {
  if (!win || !api()) return places;
  const has = await Promise.all(places.map(async (p) => {
    if (api().type(p) !== 2) return true;
    let q = inside.get(p); if (!q) inside.set(p, q = { was: true, asking: null });
    q.asking ??= (async () => { const h = volume(p, 0); if (h === -1) { q.was = false; return; } try { q.was = await order(h, PRESENT); } finally { api().close(h); } })().catch(() => {}).finally(() => { q.asking = null; });
    await Promise.race([q.asking, new Promise((r) => setTimeout(r, 1000))]); return q.was;
  }));
  return places.filter((_, i) => has[i]);
}
// Takes the cards out of a reader, and leaves the reader ready for the next. None goes unless all can: each is locked first, which fails while something on it is open.
async function cardsOut(at) {
  const open = [];
  try {
    for (const p of at) { const h = volume(p, WRITE); if (h === -1) return 'denied'; open.push(h); let held = false; for (let i = 0; i < 6 && !held; i++) { if (i) await new Promise((r) => setTimeout(r, 250)); held = await order(h, LOCK); } if (!held) return 'busy'; }
    for (const h of open) { await order(h, DISMOUNT); await order(h, HOLD, Buffer.from([0])); await order(h, OUT); }
  } finally { for (const h of open) api().close(h); }
  return (await filled(at)).length ? 'failed' : null;
}
// The disks that are in something that can be unplugged, by their number.
function connected() {
  const a = api(), n = [0], out = new Map(); if (a.size(n, DISKS, null, 0) || n[0] < 2) return out;
  const b = Buffer.alloc(n[0] * 2); if (a.list(DISKS, null, b, n[0], 0)) return out;
  for (const face of b.toString('utf16le').split('\0').filter(Boolean)) {
    const raw = read(a.face, face, ID); if (!raw) continue;
    const disk = text(raw, raw.length), node = [0]; if (a.find(node, disk, 0)) continue;
    for (let at = node[0], i = 0; i < 4; i++) {
      const id = words(at, ID), can = read(a.prop, at, CAN);
      if (can && can.readUInt32LE(0) & REMOVABLE && /^(USB|SD|SDA|MMC|1394)\\/i.test(id)) {
        const no = number(face); if (no < 0) break;
        out.set(no, { id, node: at, vid: /VID_([0-9a-f]{4})/i.exec(id)?.[1] ?? '', says: words(at, SAYS), disk: words(node[0], FRIENDLY).replace(/ (USB|SCSI( Disk)?) Device$/i, ''), slot: +(/&(\d+)$/.exec(disk)?.[1] ?? 0) }); break;
      }
      const up = [0]; if (a.up(up, at, 0)) break; at = up[0];
    }
  }
  return out;
}
const info = async (at) => { const { stdout } = await run('/bin/sh', ['-c', '/usr/sbin/diskutil info -plist "$1" | /usr/bin/plutil -convert json -o - -', 'sh', at], { timeout: 8000 }); return JSON.parse(stdout); };
const known = new Map();
// By the place of each disk: { id, name, product, camera, slot }. Only those in something that can be unplugged.
export async function devices(places) {
  const found = new Map();
  if (win) {
    try { const on = connected(); if (on.size) for (const p of places) { const d = on.get(number('\\\\.\\' + p.slice(0, 2))); if (d && p.slice(0, 2).toUpperCase() !== (process.env.SystemDrive ?? 'C:').toUpperCase()) found.set(p, { ...d }); } } catch (e) { console.error('could not look at the connected devices:', e.message); return found; }
  } else if (mac) {
    for (const p of known.keys()) if (!places.includes(p)) known.delete(p);
    await Promise.all(places.filter((p) => p !== '/').map(async (p) => { try { const i = known.get(p) ?? await info(p); known.set(p, i); const image = i.BusProtocol === 'Disk Image'; if (i.ParentWholeDisk && (i.Ejectable || i.RemovableMedia || i.Internal === false)) found.set(p, { id: i.ParentWholeDisk, vid: /\bILCE-|\bSony\b.*\bDSC\b/i.test(i.MediaName) ? '054c' : '', says: i.MediaName || '', disk: image ? path.basename(p) : i.MediaName || '', image, slot: 0 }); } catch { /* not a disk of this computer */ } }));
  }
  const groups = Map.groupBy(found.entries(), ([, d]) => d.id);
  await Promise.all([...groups.values()].map(async (list) => {
    const d = list[0][1], reader = !d.image && isReader(d.id, d.says, d.disk) && (!win || list.some(([p]) => api().type(p) === 2)), folders = win && !reader && isCamera(d.vid, '', true) && (await Promise.all(list.flatMap(([p]) => CARD_FOLDERS.map((f) => fs.promises.access(path.join(p, f)).then(() => true, () => false))))).some(Boolean);
    const camera = !reader && isCamera(d.vid, d.says, folders), name = reader ? '' : camera ? cameraName(d.vid, d.says) : d.disk || d.says;
    for (const [p, x] of list) found.set(p, { id: x.id, name, product: d.says, camera, reader, apart: reader && win && /^USB/i.test(x.id), slot: x.slot, image: !!x.image });
  }));
  return found;
}
// Null when it can be unplugged, or why not: 'busy' (something on it is open), 'denied' or 'failed'.
// `before` gets the places of all the disks in that device, while they can still be reached.
// From a reader only the cards go, unless the whole of it is asked for.
export async function eject(id, places, before = () => {}, whole = false) {
  const all = [...await devices(places)].filter(([, d]) => d.id === id), at = all.map(([p]) => p); if (!at.length) return 'failed';
  await before(at);
  if (mac) { try { await run('/usr/sbin/diskutil', ['eject', id], { timeout: 60_000 }); return null; } catch (e) { return /busy|in use|could not be unmounted|dissent|failed to (eject|unmount)/i.test(e.stderr + e.stdout) ? 'busy' : 'failed'; } }
  if (!whole && all[0][1].apart) return cardsOut(at);
  const d = [...connected().values()].find((x) => x.id === id); if (!d) return 'failed';
  const why = [0], who = Buffer.alloc(520), bad = await new Promise((ok, no) => api().eject.async(d.node, why, who, 260, 0, (e, r) => (e ? no(e) : ok(r))));
  if (!bad && !why[0]) return null;
  return why[0] === 11 ? 'denied' : why[0] || bad === 0x17 ? 'busy' : bad === 0x33 ? 'denied' : 'failed';   // 11: not enough rights; 0x17: vetoed
}
