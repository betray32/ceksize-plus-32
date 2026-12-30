import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseMounts, disks, elsewhere, diskName } from '../src/engine/mounts.js';
import { parseBlocks, reason } from '../src/main/mounting.js';
import { filesScript, serviceMenu, isKde } from '../src/main/files-script.js';
import { protectedReason } from '../src/main/protect.js';

const ubuntu = parseMounts(`sysfs /sys sysfs rw 0 0
proc /proc proc rw 0 0
tmpfs /run tmpfs rw 0 0
/dev/nvme0n1p2 / ext4 rw,relatime 0 0
/dev/loop0 /snap/core22/1 squashfs ro 0 0
/dev/nvme0n1p1 /boot/efi vfat rw 0 0
/dev/nvme0n1p3 /home ext4 rw 0 0
/dev/nvme0n1p2 /var/snap/x ext4 rw 0 0
/dev/sdb1 /media/ana/My\\040USB exfat rw 0 0
/dev/sdb1 /mnt/again exfat rw 0 0
/dev/sdc1 /run/media/ana/Card vfat rw 0 0
nas:/films /mnt/films nfs4 rw 0 0
gvfsd-fuse /run/user/1000/gvfs fuse.gvfsd-fuse rw 0 0
`);

test('Linux disks: real ones, once each', () => {
  assert.deepEqual(disks(ubuntu), ['/', '/home', '/media/ana/My USB', '/run/media/ana/Card', '/mnt/films']);
  assert.deepEqual(disks([]), ['/']);
});
test('scanning / stays on its disk, but reads all of it', () => {
  const skip = elsewhere(ubuntu);
  for (const p of ['/proc', '/home', '/snap/core22/1', '/media/ana/My USB', '/mnt/films']) assert.ok(skip.includes(p), p);
  assert.ok(!skip.includes('/') && !skip.includes('/var/snap/x'));
  const btrfs = parseMounts('/dev/sda2 / btrfs rw,subvol=/@ 0 0\n/dev/sda2 /home btrfs rw,subvol=/@home 0 0\n');
  assert.deepEqual(elsewhere(btrfs), []); assert.deepEqual(disks(btrfs), ['/']);
});
test('a mounted disk cannot be deleted, what is on it can', () => {
  const linux = (p) => protectedReason(p, { platform: 'linux', home: '/home/ana', env: {}, mounts: ['/', '/media/ana/USB', '/media/Card', '/mnt/films', '/home/ana/nas'] }), mac = (p) => protectedReason(p, { platform: 'darwin', home: '/Users/ana', env: {} });
  for (const p of ['/media/ana', '/media/ana/USB', '/media/Card', '/mnt/films', '/home/ana/nas']) assert.equal(linux(p), 'drive', p);
  for (const p of ['/run', '/snap/core22']) assert.equal(linux(p), 'system', p);
  for (const p of ['/media/ana/USB/old', '/media/Card/old', '/mnt/films/old', '/home/ana/nas/old', '/home/ana/old']) assert.equal(linux(p), null, p);
  assert.equal(mac('/Volumes/USB'), 'drive'); assert.equal(mac('/Volumes/USB/old'), null);
});
test('the Files script hands over the right folder', { skip: process.platform === 'win32' && 'needs sh' }, () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "cek it's "))), file = path.join(dir, 'script'), sub = "a 'b' $HOME c";
  fs.mkdirSync(path.join(dir, sub)); fs.writeFileSync(path.join(dir, 'file.txt'), '');
  const printer = path.join(dir, "it's print"); fs.writeFileSync(printer, '#!/bin/sh\nprintf %s "$1"\n', { mode: 0o755 });
  fs.writeFileSync(file, filesScript([printer]), { mode: 0o755 });
  const run = (...args) => { const r = spawnSync(file, args, { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  assert.equal(run(), dir); assert.equal(run('file.txt'), dir);
  assert.equal(run(sub), path.join(dir, sub)); assert.equal(run(path.join(dir, sub)), path.join(dir, sub));
  fs.rmSync(dir, { recursive: true });
});
test('disks that can be mounted, and the ones that can be unmounted', () => {
  const part = (path, o) => ({ path, type: 'part', fstype: 'ext4', label: null, size: 1000, mountpoints: [null], ...o });
  const r = parseBlocks(JSON.stringify({ blockdevices: [
    { path: '/dev/loop3', type: 'loop', fstype: 'squashfs', mountpoints: ['/snap/x'] }, { path: '/dev/loop4', type: 'loop', fstype: 'ext4', mountpoints: [null] },
    { path: '/dev/nvme0n1', type: 'disk', fstype: null, mountpoints: [null], children: [part('/dev/nvme0n1p1', { fstype: 'vfat', parttypename: 'EFI System' }), part('/dev/nvme0n1p2', { mountpoints: ['/'] }), part('/dev/nvme0n1p3', { fstype: 'swap' }), part('/dev/nvme0n1p4', { fstype: 'ntfs', label: 'Windows' }), part('/dev/nvme0n1p5', { fstype: 'ntfs', parttypename: 'Windows recovery environment' })] },
    { path: '/dev/sdb', type: 'disk', fstype: null, mountpoints: [null], children: [part('/dev/sdb1', { fstype: 'exfat', label: 'USB', mountpoints: ['/media/ana/USB'] })] },
    { path: '/dev/sdc', type: 'disk', fstype: 'vfat', model: 'Pendrive ', size: 5, mountpoints: [null] }, { path: '/dev/sdd', type: 'disk', fstype: 'crypto_LUKS', mountpoints: [null], children: [{ path: '/dev/mapper/x', type: 'crypt', fstype: 'btrfs', mountpoints: ['/mnt/x', '/home'] }] },
  ] }));
  assert.deepEqual(r.off.map((d) => [d.device, d.name]), [['/dev/nvme0n1p4', 'Windows'], ['/dev/sdc', 'Pendrive']]); assert.deepEqual(r.on, [{ device: '/dev/sdb1', path: '/media/ana/USB' }]);
  assert.deepEqual(['GDBus.Error:org.freedesktop.UDisks2.Error.NotAuthorized: x', 'Error.DeviceBusy: target is busy', 'ENOENT undefined', '1 x'].map(reason), ['denied', 'busy', 'missing', 'failed']);
});
test('the Dolphin menu, and when it is used', () => {
  const text = serviceMenu(['/opt/CekSize+/CekSizePlus'], 'Scan', '/x.png'); assert.match(text, /^Exec="\/opt\/CekSize\+\/CekSizePlus" %f$/m); assert.match(text, /^MimeType=inode\/directory;$/m);
  assert.ok(serviceMenu(['/a b/50% $x"y', '/z'], 'Scan').includes('Exec="/a b/50%% \\\\$x\\\\"y" "/z" %f'));
  assert.deepEqual(['KDE', 'plasma:KDE', 'ubuntu:GNOME', '', undefined].map((d) => isKde(d ?? '')), [true, true, false, false, false]);
});
test('the vault tells disks apart by where they are mounted', () => {
  const mounts = parseMounts('/dev/a / ext4 rw 0 0\n/dev/b /home ext4 rw 0 0\n/dev/c /home/ana/datos ext4 rw 0 0\n/dev/d /media/ana/USB exfat rw 0 0\n/dev/a /home2 btrfs rw 0 0');
  assert.deepEqual(['/opt/x', '/home/ana/x', '/home/ana/datos/x', '/home/ana/datos2', '/media/ana/USB/x', '/run/media/ana/Lejos/x', '/mnt/nas/x', '/home2/x'].map((p) => diskName(p, mounts)), [null, '/home', '/home/ana/datos', '/home', 'USB', 'Lejos', 'nas', null]);
});
