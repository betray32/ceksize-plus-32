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
let failed = false;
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
  const box = `[...document.querySelectorAll('dialog label.check, .dialog label.check, label.check')].find((l) => /Files|Archivos/.test(l.textContent))?.querySelector('input')`;
  assert.equal(await js(`return ${box}?.checked`), false, 'the menu setting is missing');
  await js(`${box}.click()`); await wait(700);
  const scripts = path.join(data, 'nautilus', 'scripts'), [name] = fs.readdirSync(scripts), text = fs.readFileSync(path.join(scripts, name), 'utf8');
  assert.ok(fs.statSync(path.join(scripts, name)).mode & 0o100, 'not executable'); assert.ok(text.includes(`'${process.env.EXPECT_EXE ?? exe}'`), text);
  assert.equal(spawnSync('sh', ['-n', path.join(scripts, name)]).status, 0); console.log('Files script:', name);
  await js(`${box}.click()`); await wait(700); assert.deepEqual(fs.readdirSync(scripts), [], 'the script stays behind');

  const lines = execFileSync('ps', ['-eo', 'args'], { encoding: 'utf8' }).split('\n').filter((l) => l.includes('--type=renderer') && l.includes('CekSize'));
  console.log('renderers:', lines.length, ' without sandbox:', lines.filter((l) => l.includes('--no-sandbox')).length);
  if (process.env.NEED_SANDBOX) assert.ok(lines.length && !lines.some((l) => l.includes('--no-sandbox')), 'running without the sandbox');
  ws.close();
} catch (e) { failed = true; console.error(e); }
try { process.kill(-app.pid, 'SIGTERM'); } catch { /* gone */ }
await wait(1500); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
process.exit(failed ? 1 : 0);
