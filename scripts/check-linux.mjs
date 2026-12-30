// Opens the installed Linux app on a folder, waits for the scan, and tries the parts that only exist on Linux.
//   xvfb-run node scripts/check-linux.mjs <executable> <folder> <picture.png>
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [exe, folder, picture] = process.argv.slice(2), PORT = 9777;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-profile-')), data = path.join(profile, 'share');
const env = { ...process.env, CEKSIZE_PROFILE: profile, XDG_DATA_HOME: data };
const app = spawn(exe, [`--remote-debugging-port=${PORT}`, folder], { stdio: 'inherit', env, detached: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false, atEnd = () => {};
try {
  let page;
  for (let i = 0; i < 120 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch { /* starting */ } if (!page) await wait(250); }
  assert.ok(page, 'the app did not open');
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise((yes, no) => { ws.onopen = yes; ws.onerror = no; });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); };
  const cdp = (method, params) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (code) => { const { result } = await cdp('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); assert.ok(!result.exceptionDetails, result.exceptionDetails?.exception?.description); return result.result.value; };

  let total = '';
  for (let i = 0; i < 160 && !total; i++) { await wait(250); total = await js(`return document.querySelector('.row') && document.querySelector('#busy').hidden ? document.querySelector('#total').textContent : ''`); }
  assert.ok(total, 'the scan did not finish'); console.log('scanned:', total);
  await wait(2500); fs.writeFileSync(picture, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));

  await js(`document.querySelector('#gear').click()`); await wait(700);
  const box = `[...document.querySelectorAll('dialog label.check, .dialog label.check, label.check')].find((l) => /Files|Dolphin/.test(l.textContent))?.querySelector('input')`;
  assert.equal(await js(`return ${box}?.checked`), false, 'the menu setting is missing');
  await js(`${box}.click()`); await wait(700);
  if (process.env.XDG_CURRENT_DESKTOP === 'KDE') {
    // Dolphin itself is opened, to see the entry in its menu.
    const menu = path.join(data, 'kio', 'servicemenus', 'ceksizeplus.desktop'), text = fs.readFileSync(menu, 'utf8'); assert.ok(fs.statSync(menu).mode & 0o100, 'not executable'); assert.ok(text.includes(`Exec="${process.env.EXPECT_EXE ?? exe}" %f`), text);
    const place = path.join(profile, 'dolphin'), target = path.join(place, 'Mi carpeta ñ'); fs.mkdirSync(target, { recursive: true });
    const dolphin = spawn('dolphin', ['--new-window', '--select', target], { stdio: 'ignore', env, detached: true }), x = (...a) => { const r = spawnSync('xdotool', a, { encoding: 'utf8', timeout: 5000 }); return r.stdout.trim(); };
    let id = ''; for (let i = 0; i < 60 && !id; i++) { await wait(250); id = x('search', '--onlyvisible', '--class', 'dolphin').split('\n').pop(); } assert.ok(id, 'Dolphin did not open'); await wait(4000);
    x('windowraise', id); x('windowfocus', id); await wait(500); x('key', 'Menu'); await wait(1500); spawnSync('import', ['-window', 'root', picture.replace('.png', '-dolphin.png')]);
    try { process.kill(-dolphin.pid); } catch { /* closed */ }
    await js(`${box}.click()`); await wait(700); assert.equal(fs.existsSync(menu), false, 'the menu stays behind'); console.log('Dolphin menu: added and removed');
  } else {
  const scripts = path.join(data, 'nautilus', 'scripts'), [name] = fs.readdirSync(scripts), text = fs.readFileSync(path.join(scripts, name), 'utf8');
  assert.ok(fs.statSync(path.join(scripts, name)).mode & 0o100, 'not executable'); assert.ok(text.includes(`'${process.env.EXPECT_EXE ?? exe}'`), text);
  assert.equal(spawnSync('sh', ['-n', path.join(scripts, name)]).status, 0); console.log('Files script:', name);
  await js(`${box}.click()`); await wait(700); assert.deepEqual(fs.readdirSync(scripts), [], 'the script stays behind');
  }

  // The vault: Files must stop listing the folder. gio lists as Files does.
  const holder = path.join(profile, 'holder'), secret = path.join(holder, 'Mi carpeta ñ'); fs.mkdirSync(secret, { recursive: true }); fs.mkdirSync(path.join(holder, 'other')); fs.writeFileSync(path.join(secret, 'a'), 'x');
  const listed = () => execFileSync('gio', ['list', holder], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C.UTF-8' } }).split('\n').filter(Boolean).sort(), call = (...a) => js(`return await host.call(${a.map((x) => JSON.stringify(x)).join()})`);
  assert.equal(await js(`return document.querySelector('#vault').hidden`), false, 'no vault button'); assert.equal(listed().length, 2);
  await call('scanned', holder); await call('vault-create', 'only-a-test'); assert.equal((await call('vault-add', [secret])).added.length, 1); assert.deepEqual(listed(), ['other']);
  await call('vault-show', [secret]); assert.equal(listed().length, 2); await call('vault-hide'); assert.deepEqual(listed(), ['other']);
  assert.equal(await call('vault-remove', secret), true); assert.equal(listed().length, 2); assert.ok(!fs.existsSync(path.join(holder, '.hidden')));
  await call('vault-add', [secret]); await call('vault-show', [secret]); assert.equal(listed().length, 2); atEnd = () => { assert.deepEqual(listed(), ['other'], 'still shown after closing'); console.log('vault: hidden from Files, and again after closing'); };

  // A disk that is connected with the app open, stops answering during a scan, and goes. Not a loop device: those are taken for snaps.
  if (process.env.TRY_DISK) {
    const sudo = (...a) => execFileSync('sudo', a, { encoding: 'utf8' }).trim(), image = path.join(profile, 'disk.img'), place = '/mnt/cekusb';
    fs.writeFileSync(image, ''); fs.truncateSync(image, 64 << 20); execFileSync('mkfs.ext4', ['-q', image]); const loop = sudo('losetup', '--find', '--show', image);
    sudo('dmsetup', 'create', 'cekusb', '--table', `0 ${(64 << 20) / 512} linear ${loop} 0`); sudo('mkdir', '-p', place);
    const until = async (code, what) => { for (let i = 0; i < 60; i++) { if (await js(`return !!(${code})`)) return; await wait(200); } assert.fail(what); }, disk = `document.querySelector('.vol[data-path="${place}"]')`;
    try {
      await js(`document.querySelector('#home').click()`); await until(`document.querySelector('.vol')`, 'no disks'); assert.equal(await js(`return !!${disk}`), false);
      sudo('mount', '/dev/mapper/cekusb', place); sudo('sh', '-c', `mkdir -p ${place}/a/b && echo x > ${place}/a/b/c && sync && umount ${place} && mount /dev/mapper/cekusb ${place}`);
      await until(disk, 'the new disk is not listed'); sudo('dmsetup', 'suspend', '--noflush', '--nolockfs', 'cekusb');
      await js(`${disk}.click()`); await wait(1500); const t0 = Date.now(); await js('return 1'); await js(`document.querySelector('#home').click()`); await until(`!document.querySelector('#start').hidden && document.querySelector('.vol')`, 'stuck on a disk that does not answer'); console.log('disk that does not answer: left in', Date.now() - t0, 'ms');
      sudo('dmsetup', 'resume', 'cekusb'); await wait(1000); await until(disk, 'the disk did not come back'); await js(`${disk}.click()`); await until(`[...document.querySelectorAll('.row b')].some((b) => b.textContent === 'a')`, 'the disk was not scanned');
      await js(`document.querySelector('#home').click()`); await wait(1500); sudo('umount', '-l', place); await until(`!${disk}`, 'the disk is still listed'); console.log('disk: seen, scanned and gone');
      const off = `document.querySelector('.vol.off [data-path="/dev/mapper/cekusb"]')`, mounted = `document.querySelector('.eject[data-path="/dev/mapper/cekusb"]')`;
      await until(off, 'the disk that is not mounted is not offered'); fs.writeFileSync(picture.replace('.png', '-disks.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
      await js(`${off}.click()`); await until(mounted, 'not mounted from the app'); await js(`${mounted}.click()`); await until(off, 'not unmounted from the app'); assert.ok(!fs.readFileSync('/proc/self/mounts', 'utf8').includes('cekusb')); console.log('disk: mounted and unmounted from the app');
    } finally { for (const a of [['dmsetup', 'resume', 'cekusb'], ['umount', '-l', place], ['dmsetup', 'remove', '--retry', 'cekusb'], ['losetup', '-d', loop]]) try { execFileSync('sudo', a, { stdio: 'ignore', timeout: 10000 }); } catch { /* done already */ } }
  }

  const lines = execFileSync('ps', ['-eo', 'args'], { encoding: 'utf8' }).split('\n').filter((l) => l.includes('--type=renderer') && l.includes('CekSize'));
  console.log('renderers:', lines.length, ' without sandbox:', lines.filter((l) => l.includes('--no-sandbox')).length);
  if (process.env.NEED_SANDBOX) assert.ok(lines.length && !lines.some((l) => l.includes('--no-sandbox')), 'running without the sandbox');
  ws.close();
} catch (e) { failed = true; console.error(e); }
try { process.kill(-app.pid, 'SIGTERM'); } catch { /* gone */ }
await wait(2500); try { if (!failed) atEnd(); } catch (e) { failed = true; console.error(e); }
fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
process.exit(failed ? 1 : 0);
