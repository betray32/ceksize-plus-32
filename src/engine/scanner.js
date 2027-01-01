// Runs a pool of scan workers over one root and fills a Store.
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import path from 'node:path';
import { Store } from './store.js';
import { readMounts, elsewhere } from './mounts.js';
import { fold } from '../shared/names.js';

// Places that would be counted twice or are not real files.
const SKIP = {
  darwin: { '/': ['/System/Volumes', '/Volumes', '/dev', '/private/var/vm'], '/System': ['/System/Volumes'] },
  linux: { '/': ['/proc', '/sys', '/dev', '/run'] },
};

export function scan(root, { threads, exclude = [], omit = [], guard = [], onProgress, progressMs = 350 } = {}) {
  const store = new Store(root, path.sep);
  const counter = new SharedArrayBuffer(4);
  new Int32Array(counter)[0] = 1;
  const want = Math.max(1, Math.min(64, threads || Math.min(16, os.availableParallelism())));
  const workerData = {
    counter, sep: path.sep,
    skip: [...(SKIP[process.platform]?.[root] ?? []), ...(process.platform === 'linux' && root === '/' ? elsewhere(readMounts()) : [])].map((s) => s.toLowerCase()),
    guard: guard.map((s) => s.toLowerCase()),   // counted as folders that could not be read, without trying
    omit: omit.map((s) => fold(s, process.platform)),
    exclude: exclude.map((s) => s.trim().normalize().toLowerCase()).filter(Boolean),
  };
  const started = performance.now();
  let queue = [0, root], idle = [], busy = 0, timer, finished = false, native = false;
  const workers = [];
  let settle, fail;
  const done = new Promise((a, b) => { settle = a; fail = b; });

  // A disk that is connected meanwhile stays out too.
  const mounts = process.platform === 'linux' && root === '/' && setInterval(() => { const now = elsewhere(readMounts()).map((s) => s.toLowerCase()); for (const w of workers) w.postMessage({ skip: now }); }, 1000);

  const finish = (cancelled) => {
    if (finished) return;
    finished = true;
    clearInterval(timer); clearInterval(mounts);
    // Ask, never terminate(): killing a thread while it loads its native library aborts the process.
    for (const w of workers) w.postMessage(null);
    store.settle(); store.aggregate();
    settle({ store, cancelled, native, ms: performance.now() - started });
  };

  const dispatch = () => {
    while (idle.length && queue.length) {
      const w = idle.pop();
      // Share what is pending between the threads that want work, a few directories at a time.
      const share = Math.max(1, Math.min(64, Math.ceil(queue.length / 2 / (idle.length + 1))));
      busy++;
      w.postMessage(queue.splice(-share * 2));
    }
    if (!busy && !queue.length) finish(false);
  };

  const spawn = () => {
    const w = new Worker(new URL('./scan-worker.js', import.meta.url), { workerData });
    const extMap = [0];
    w.on('message', (m) => {
      if (finished) return;
      if (m.ready) { native = m.native; idle.push(w); dispatch(); return; }
      store.add(m, extMap);
      for (const x of m.left) queue.push(x);
      busy--;
      idle.push(w);
      dispatch();
    });
    w.on('error', (e) => { if (!finished) { finished = true; clearInterval(timer); clearInterval(mounts); for (const x of workers) if (x !== w) x.postMessage(null); fail(e); } });
    workers.push(w);
  };

  for (let i = 0; i < want; i++) spawn();
  if (onProgress) {
    let lastCost = 0, skipTo = 0, seen = -1;
    timer = setInterval(() => {
      const now = performance.now();
      if (now < skipTo) return;
      if (store.n !== seen) { seen = store.n; store.aggregate(); }   // nothing new while it waits for something
      lastCost = performance.now() - now;
      skipTo = now + lastCost * 10;      // never spend more than a tenth of the time on live totals
      onProgress(store, performance.now() - started);
    }, progressMs);
  }
  return { store, done, cancel: () => finish(true) };
}
