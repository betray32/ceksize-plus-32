// The devices that a person connects: which disks are in each one, what it is called, and how to let it go safely.
// Windows: each letter leads to its disk, and the disk to the USB device that holds it. A camera with two cards is one device.
// macOS: diskutil tells the same. Linux has its own way, in mounting.js.
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { CARD_FOLDERS, cameraName, isCamera } from './cameras.js';

const run = promisify(execFile), win = process.platform === 'win32', mac = process.platform === 'darwin';
let w = null;
function api() {
  if (w || !win) return w;
  const koffi = createRequire(import.meta.url)('koffi'), k = koffi.load('kernel32.dll'), c = koffi.load('cfgmgr32.dll');
  return w = {
    open: k.func('intptr_t __stdcall CreateFileW(str16 name, uint32_t access, uint32_t share, void *s, uint32_t how, uint32_t flags, void *t)'), close: k.func('int __stdcall CloseHandle(intptr_t h)'),
    ask: k.func('int __stdcall DeviceIoControl(intptr_t h, uint32_t code, void *in, uint32_t n, _Out_ uint8_t *out, uint32_t m, _Out_ uint32_t *got, void *o)'),
    size: c.func('uint32_t __stdcall CM_Get_Device_Interface_List_SizeW(_Out_ uint32_t *n, void *guid, void *id, uint32_t flags)'), list: c.func('uint32_t __stdcall CM_Get_Device_Interface_ListW(void *guid, void *id, _Out_ uint8_t *out, uint32_t n, uint32_t flags)'),
    face: c.func('uint32_t __stdcall CM_Get_Device_Interface_PropertyW(str16 face, void *key, _Out_ uint32_t *type, _Out_ uint8_t *out, _Inout_ uint32_t *n, uint32_t flags)'), prop: c.func('uint32_t __stdcall CM_Get_DevNode_PropertyW(uint32_t node, void *key, _Out_ uint32_t *type, _Out_ uint8_t *out, _Inout_ uint32_t *n, uint32_t flags)'),
    find: c.func('uint32_t __stdcall CM_Locate_DevNodeW(_Out_ uint32_t *node, str16 id, uint32_t flags)'), up: c.func('uint32_t __stdcall CM_Get_Parent(_Out_ uint32_t *parent, uint32_t node, uint32_t flags)'),
    eject: c.func('uint32_t __stdcall CM_Request_Device_EjectW(uint32_t node, _Out_ uint32_t *why, _Out_ uint8_t *who, uint32_t n, uint32_t flags)'),
  };
}
const guid = (s) => { const [a, b, c, d, e] = s.split('-'), o = Buffer.alloc(16); o.writeUInt32LE(parseInt(a, 16), 0); o.writeUInt16LE(parseInt(b, 16), 4); o.writeUInt16LE(parseInt(c, 16), 6); Buffer.from(d + e, 'hex').copy(o, 8); return o; };
const key = (s, n) => { const o = Buffer.alloc(20); guid(s).copy(o); o.writeUInt32LE(n, 16); return o; };
const DISKS = guid('53f56307-b6bf-11d0-94f2-00a0c91efb8b'), ID = key('78c34fc8-104a-4aca-9ea4-524d52996e57', 256), SAYS = key('540b947e-8b40-45bc-a8a2-6a0b894cbda2', 4), CAN = key('a45c254e-df1c-4efd-8020-67d146a850e0', 17), FRIENDLY = key('a45c254e-df1c-4efd-8020-67d146a850e0', 14);
const REMOVABLE = 4, NUMBER = 0x2d1080;
const text = (b, n) => b.toString('utf16le', 0, n).split('\0')[0];
const read = (f, of, k) => { const b = Buffer.alloc(1024), n = [1024]; return f(of, k, [0], b, n, 0) ? null : b.subarray(0, n[0]); };
const words = (node, k) => { const b = read(api().prop, node, k); return b ? text(b, b.length) : ''; };
// The number of the disk behind a name. Opened without rights to read: a sleeping disk is not woken.
function number(name) {
  const h = api().open(name, 0, 3, null, 3, 0, null); if (h === -1) return -1;
  const b = Buffer.alloc(12); try { return api().ask(h, NUMBER, null, 0, b, 12, [0], null) ? b.readUInt32LE(4) : -1; } finally { api().close(h); }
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
    const d = list[0][1], folders = win && isCamera(d.vid, '', true) && (await Promise.all(list.flatMap(([p]) => CARD_FOLDERS.map((f) => fs.promises.access(path.join(p, f)).then(() => true, () => false))))).some(Boolean);
    const camera = isCamera(d.vid, d.says, folders), name = camera ? cameraName(d.vid, d.says) : d.disk || d.says;
    for (const [p, x] of list) found.set(p, { id: x.id, name, product: d.says, camera, slot: x.slot, image: !!x.image });
  }));
  return found;
}
// Null when it can be unplugged, or why not: 'busy' (something on it is open), 'denied' or 'failed'.
// `before` gets the places of all the disks in that device, while they can still be reached.
export async function eject(id, places, before = () => {}) {
  const at = [...await devices(places)].filter(([, d]) => d.id === id).map(([p]) => p); if (!at.length) return 'failed';
  await before(at);
  if (mac) { try { await run('/usr/sbin/diskutil', ['eject', id], { timeout: 60_000 }); return null; } catch (e) { return /busy|in use|could not be unmounted|dissent|failed to (eject|unmount)/i.test(e.stderr + e.stdout) ? 'busy' : 'failed'; } }
  const d = [...connected().values()].find((x) => x.id === id); if (!d) return 'failed';
  const why = [0], who = Buffer.alloc(520), bad = await new Promise((ok, no) => api().eject.async(d.node, why, who, 260, 0, (e, r) => (e ? no(e) : ok(r))));
  if (!bad && !why[0]) return null;
  return why[0] === 11 ? 'denied' : why[0] || bad === 0x17 ? 'busy' : bad === 0x33 ? 'denied' : 'failed';   // 11: not enough rights; 0x17: vetoed
}
