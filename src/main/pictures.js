// The pictures of a camera, for the page. A RAW file holds JPEGs made by the camera: they are found by reading only its
// headers, and nothing is ever written next to the photos.
import fs from 'node:fs';
import path from 'node:path';

export const RAW = /\.(arw|sr2|srf|nef|nrw|dng|cr2|orf|pef|raf|rw2|srw)$/i;
const HEAD = 1 << 18, MOST = 64 << 20;

// The JPEGs inside a RAW: [{ at, size }], smallest first, and how the camera was held.
export async function inner(f) {
  const { size: end } = await f.stat(), take = async (at, n) => { const b = Buffer.alloc(Math.max(0, Math.min(n, end - at))); const { bytesRead } = b.length ? await f.read(b, 0, b.length, at) : { bytesRead: 0 }; return b.subarray(0, bytesRead); };
  const head = await take(0, HEAD), found = new Map(); let turned = 1;
  const add = (at, size) => { if (at > 0 && size > 1000 && size < MOST && at + size <= end) found.set(at, size); };
  if (head.toString('latin1', 0, 8) === 'FUJIFILM' && head.length > 92) add(head.readUInt32BE(84), head.readUInt32BE(88));
  if (head.length < 8) return { jpegs: [], turned };
  const little = head.toString('latin1', 0, 2) === 'II';
  if (little || head.toString('latin1', 0, 2) === 'MM') {
    const u16 = (b, o) => (little ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (b, o) => (little ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const part = async (at, n) => (at + n <= head.length ? head.subarray(at, at + n) : take(at, n));
    const todo = [u32(head, 4)], seen = new Set();
    while (todo.length && seen.size < 24) {
      const at = todo.shift(); if (!at || at + 6 > end || seen.has(at)) continue; seen.add(at);
      const count = u16(await part(at, 2), 0), b = await part(at + 2, count * 12 + 4), tags = new Map(); if (b.length < count * 12) continue;
      for (let i = 0; i < count; i++) { const o = i * 12, type = u16(b, o + 2); tags.set(u16(b, o), { n: u32(b, o + 4), v: type === 3 ? u16(b, o + 8) : u32(b, o + 8) }); }
      const v = (k) => tags.get(k)?.v ?? 0; if (seen.size === 1 && v(274) >= 1 && v(274) <= 8) turned = v(274);
      if (v(513)) add(v(513), v(514));
      if ((v(259) === 6 || v(259) === 7) && tags.get(273)?.n === 1) add(v(273), v(279));
      if (tags.get(46)?.n > 4) add(v(46), tags.get(46).n);   // Panasonic
      const subs = tags.get(330); if (subs?.n === 1) todo.push(subs.v); else if (subs && subs.n < 12) { const l = await part(subs.v, subs.n * 4); for (let i = 0; i + 4 <= l.length; i += 4) todo.push(u32(l, i)); }
      if (b.length >= count * 12 + 4) todo.push(u32(b, count * 12));
    }
  }
  const jpegs = []; for (const [at, size] of found) { const s = await take(at, 2); if (s[0] === 0xff && s[1] === 0xd8 && !await lossless(take, at, size)) jpegs.push({ at, size }); }
  return { jpegs: jpegs.sort((a, b) => a.size - b.size), turned };
}
// The photo itself may be kept as a kind of JPEG that no browser shows.
async function lossless(take, at, size) {
  const b = await take(at, Math.min(size, 1 << 16)); let o = 2;
  while (o + 4 <= b.length && b[o] === 0xff) { const k = b[o + 1]; if (k === 0xc3 || k === 0xc7) return true; if (k >= 0xc0 && k <= 0xc2 || k === 0xda) return false; o += 2 + b.readUInt16BE(o + 2); }
  return false;
}
// A JPEG that says which way is up, as the RAW around it does.
export function upright(jpeg, turned) {
  if (turned === 1) return jpeg;
  const tag = Buffer.from('ffe100224578696600004d4d002a000000080001011200030000000100000000000000000000', 'hex').subarray(0, 36); tag.writeUInt16BE(turned, 28);
  return Buffer.concat([jpeg.subarray(0, 2), tag, jpeg.subarray(2)]);
}
async function fromRaw(file, small) {
  const f = await fs.promises.open(file, 'r');
  try {
    const { jpegs, turned } = await inner(f), pick = small ? jpegs.find((j) => j.size > 60_000) ?? jpegs.at(-1) : jpegs.at(-1); if (!pick) return null;
    const b = Buffer.alloc(pick.size); await f.read(b, 0, pick.size, pick.at); return { jpeg: b, turned };
  } finally { await f.close(); }
}

const SIDE = 560, kept = new Map(), coming = new Map(); let working = 0; const line = [];
const go = () => { while (working < 3 && line.length) { working++; line.pop()().finally(() => { working--; go(); }); } };   // the last one asked for is on screen
// A JPEG of the file, or null. Small ones are kept for a while, so that scrolling back does not read the card again.
export async function picture(file, small, nativeImage) {
  if (!small) { const r = await fromRaw(file, false); return r && upright(r.jpeg, r.turned); }
  const s = await fs.promises.stat(file), key = file + '|' + s.mtimeMs + '|' + s.size, had = kept.get(key); if (had) { kept.delete(key); kept.set(key, had); return had; }
  if (!coming.has(key)) coming.set(key, new Promise((ok, no) => { line.push(() => make(file, nativeImage).then(ok, no)); go(); }).then((b) => { if (b) { kept.set(key, b); if (kept.size > 400) kept.delete(kept.keys().next().value); } return b; }).finally(() => coming.delete(key)));
  return coming.get(key);
}
async function make(file, nativeImage) {
  const raw = RAW.test(file) ? await fromRaw(file, true).catch(() => null) : null;
  let img = raw && nativeImage.createFromBuffer(raw.jpeg); const shrink = (i) => { const { width: w, height: h } = i.getSize(); return Math.max(w, h) > SIDE ? i.resize({ [w > h ? 'width' : 'height']: SIDE, quality: 'best' }) : i; };
  if (img && !img.isEmpty()) return upright(shrink(img).toJPEG(86), raw.turned);
  if (process.platform !== 'linux') img = await nativeImage.createThumbnailFromPath(path.normalize(file), { width: SIDE, height: SIDE }).catch(() => null);   // as the Explorer or the Finder shows it
  if ((!img || img.isEmpty()) && /\.(jpe?g|png)$/i.test(file)) img = nativeImage.createFromPath(file);
  return img && !img.isEmpty() ? shrink(img).toJPEG(86) : null;
}
