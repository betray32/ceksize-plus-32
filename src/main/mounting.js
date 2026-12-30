// Mounting and unmounting disks on Linux, with what every desktop already has: lsblk to see them and udisks to
// act. udisks asks for the password itself when one is needed, so the app never sees it.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const KINDS = new Set(['part', 'disk', 'crypt', 'lvm', 'dm', 'rom', 'md']);
const NOT_FILES = /^(swap|crypto_LUKS|LVM2_member|linux_raid_member|zfs_member|squashfs|.*_raid_member)$/;
const SYSTEM = /^(EFI|BIOS boot|Microsoft reserved|Windows recovery|Linux swap)/i;
const OUTSIDE = /^\/(media|mnt|run\/media)\//;      // where disks a person connects are put

// off: disks with files that are not mounted. on: the ones that may be unmounted, by the folder where they are.
export function parseBlocks(text) {
  const off = [], on = [];
  const visit = (d) => {
    for (const k of d.children ?? []) visit(k);
    const at = (d.mountpoints ?? [d.mountpoint]).filter(Boolean);
    if (!KINDS.has(d.type) && !/^raid/.test(d.type ?? '')) return;
    if (at.length) { if (at.every((p) => OUTSIDE.test(p + '/'))) for (const p of at) on.push({ device: d.path, path: p }); return; }
    if (d.children?.length || !d.fstype || NOT_FILES.test(d.fstype) || SYSTEM.test(d.parttypename ?? '')) return;
    off.push({ device: d.path, name: d.label || d.model?.trim() || '', size: +d.size || 0, type: d.fstype });
  };
  for (const d of JSON.parse(text).blockdevices ?? []) visit(d);
  return { off, on };
}
export async function blocks() {
  if (process.platform !== 'linux') return { off: [], on: [] };
  try { return parseBlocks((await run('lsblk', ['-J', '-b', '-o', 'PATH,TYPE,FSTYPE,LABEL,MODEL,SIZE,MOUNTPOINTS,PARTTYPENAME'], { timeout: 5000 })).stdout); } catch { return { off: [], on: [] }; }
}
export const reason = (text) => (/NotAuthorized|not authorized|Authentication/i.test(text) ? 'denied' : /DeviceBusy|busy/i.test(text) ? 'busy' : /ENOENT/.test(text) ? 'missing' : 'failed');
// Null when it worked, or why not. The page names a device, and only one that lsblk shows for that purpose is accepted.
async function act(verb, device) {
  try { await run('udisksctl', [verb, '-b', device], { timeout: 120_000 }); return null; } catch (e) { return reason(e.code + ' ' + e.stderr); }
}
export async function mount(device) { return (await blocks()).off.some((d) => d.device === device) ? act('mount', device) : 'failed'; }
// `before` runs on the folders where the disk is, while they can still be reached.
export async function unmount(device, before) { const at = (await blocks()).on.filter((d) => d.device === device); if (!at.length) return 'failed'; before(at.map((d) => d.path)); return act('unmount', device); }
