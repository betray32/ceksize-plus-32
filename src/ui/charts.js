// The six diagrams. Each builder returns { draw(ctx, state), hit(x, y) -> index, id(i), at(i) }.
// The geometry of all but the tree comes from the engine; this file only paints it.
import { bytes, num, percent, t } from './i18n.js';

const TAU = Math.PI * 2;
let css;
export function readTheme() {
  const s = getComputedStyle(document.documentElement), v = (n) => s.getPropertyValue(n).trim();
  css = {
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
    glass: parseFloat(v('--glass')) / 100, ground: v('--ground'), panel: v('--panel'), raised: v('--raised'), line: v('--line'), ink: v('--ink'), ink2: v('--ink2'), accent: v('--accent'),
    kind: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => v('--c' + i)), age: [0, 1, 2, 3, 4, 5].map((i) => v('--a' + i)),
  };
  mixes.clear();
  return css;
}
const mixes = new Map();
function mix(a, b, k) {
  const key = a + b + k;
  let r = mixes.get(key);
  if (!r) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
    mixes.set(key, r = `rgb(${x.map((c, i) => Math.round(c * (1 - k) + y[i] * k)).join()})`);
  }
  return r;
}
const MONTH = 30.44 * 86400, LIMITS = [1, 6, 12, 24, 60].map((m) => m * MONTH);
export const ageIndex = (mtime) => { const a = Date.now() / 1000 - mtime, i = LIMITS.findIndex((l) => a < l); return i < 0 ? 5 : i; };
const base = (st, cat, mtime) => (st.colorBy === 'age' ? css.age[ageIndex(mtime)] : css.kind[cat]);
const dimmed = (st, cat) => st.only >= 0 && cat !== st.only;
export const TYPE = 1.05;     // the same factor as --type in style.css
export const font = (px, weight = 550, stretch = '') => `${weight} ${stretch} ${(px * TYPE).toFixed(2)}px Mona, system-ui, sans-serif`;
// Letters are sharp only when they start on a whole screen pixel, across and down.
const drops = new Map();
function snapped(ctx, how, text, x, y) {
  const r = devicePixelRatio, align = ctx.textAlign, line = ctx.textBaseline, key = ctx.font + line;
  if (align === 'center') x -= ctx.measureText(text).width / 2;
  let drop = drops.get(key);
  if (drop === undefined) { ctx.textBaseline = 'alphabetic'; const below = ctx.measureText('x').fontBoundingBoxAscent; ctx.textBaseline = line; drops.set(key, drop = below - ctx.measureText('x').fontBoundingBoxAscent); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx[how](text, Math.round(x * r) / r, Math.round((y + drop) * r) / r);
  ctx.textAlign = align; ctx.textBaseline = line;
}
const write = (ctx, text, x, y) => snapped(ctx, 'fillText', text, x, y), outline = (ctx, text, x, y) => snapped(ctx, 'strokeText', text, x, y);

const clear = (color, a) => color + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
// Tinted glass with a lit edge: what is behind shows through, and the colour gathers towards the edge, away
// from the names. `light` is an empty gradient from the dark side to the lit one. Shapes too small for an edge
// are simply lit. Expects the path to be set.
function neon(ctx, color, strength, roomy, light) {
  if (light && roomy) { light.addColorStop(0, clear(color, strength * 0.55)); light.addColorStop(1, clear(color, strength * 1.35)); }
  ctx.fillStyle = !roomy ? clear(color, 0.8) : light ?? clear(color, strength); ctx.fill();
  if (roomy) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke(); }
}
// The light behind the glass, the same in the page and in the diagrams: [across, down, reach, colour].
const LIGHTS = { dark: [[0.06, 0, 1, '#0a5cff', 0.34], [0.97, 1, 0.92, '#8a2bff', 0.3], [0.5, 1.12, 0.6, '#ff2d8a', 0.13]], light: [[0.06, 0, 1, '#2b7bff', 0.16], [0.97, 1, 0.92, '#8a3dff', 0.13], [0.5, 1.12, 0.6, '#ff2d8a', 0.06]] };
const reach = (r) => r * Math.min(0.92 * innerHeight, 0.62 * innerWidth);      // never as far as the window buttons
export const backdrop = () => LIGHTS[css.dark ? 'dark' : 'light'].map(([x, y, r, c, a]) => `radial-gradient(circle calc(${r} * min(92vh, 62vw)) at ${x * 100}% ${y * 100}%, ${clear(c, a)}, ${c}00)`).join();
export function paintBackdrop(ctx, left, top, w, h) {
  ctx.fillStyle = css.ground; ctx.fillRect(0, 0, w, h);
  for (const [x, y, r, c, a] of LIGHTS[css.dark ? 'dark' : 'light']) { const X = x * innerWidth - left, Y = y * innerHeight - top, g = ctx.createRadialGradient(X, Y, 0, X, Y, reach(r)); g.addColorStop(0, clear(c, a)); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = clear(css.panel, css.glass); ctx.fillRect(0, 0, w, h);
}
const widths = new Map();
function fit(ctx, text, max, least = 5) {
  if (max < 14) return '';
  const w = (s) => { const k = ctx.font + s; let v = widths.get(k); if (v === undefined) { if (widths.size > 20000) widths.clear(); widths.set(k, v = ctx.measureText(s).width); } return v; };
  if (w(text) <= max) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (w(text.slice(0, m) + '…') <= max) lo = m; else hi = m - 1; }
  return lo >= least || (lo > 1 && lo >= text.length / 2) ? text.slice(0, lo) + '…' : '';
}

// ---------- transitions ----------
// Every chart but the tree is an array of numbers per item, so moving between two states is a blend
// of two arrays. Items present in both keep their identity and travel; the rest enter as if the
// folder being opened (or left) had been zoomed.
const SHAPES = {
  box: { stride: 7, id: 4, move: [0, 1, 2, 3], into: (o, f, W, H) => [f[0] + o[0] / W * f[2], f[1] + o[1] / H * f[3], o[2] / W * f[2], o[3] / H * f[3]], outOf: (o, f, W, H) => [(o[0] - f[0]) / f[2] * W, (o[1] - f[1]) / f[3] * H, o[2] / f[2] * W, o[3] / f[3] * H], birth: (o) => [o[0] + o[2] / 2, o[1] + o[3] / 2, 0, 0] },
  circle: { stride: 6, id: 3, move: [0, 1, 2], into: (o, f) => [f[0] + o[0] * f[2], f[1] + o[1] * f[2], o[2] * f[2]], outOf: (o, f) => [(o[0] - f[0]) / f[2], (o[1] - f[1]) / f[2], o[2] / f[2]], birth: (o) => [o[0], o[1], 0] },
  slice: { stride: 4, id: 2, move: [0, 1, 3], into: (o, f) => [f[0] + o[0] * (f[1] - f[0]), f[0] + o[1] * (f[1] - f[0]), o[2] + f[2]], outOf: (o, f) => { const w = f[1] - f[0], c = (v) => Math.max(0, Math.min(1, (v - f[0]) / w)); return [c(o[0]), c(o[1]), o[2] - f[2]]; }, birth: (o) => [(o[0] + o[1]) / 2, (o[0] + o[1]) / 2, o[2]] },
};
function motion(shape, end, W, H) {
  const { stride: S, id: ID, move, into, outOf, birth } = SHAPES[shape], cur = Float64Array.from(end), n = end.length / S;
  let from = null;
  const read = (a, i) => move.map((m) => a[i * S + m]);
  const seek = (a, id) => { for (let i = 0; i < a.length / S; i++) if (a[i * S + ID] === id) return read(a, i); return null; };
  return {
    shape, cur, end,
    // prev: the chart on screen. was, now: the folders shown before and after.
    follow(prev, was, now) {
      if (!prev || prev.shape !== shape) return false;
      const old = new Map(), a = prev.cur;
      for (let i = 0; i < a.length / S; i++) if (a[i * S + ID] >= 0) old.set(a[i * S + ID], i);
      const inward = was !== now && seek(a, now), outward = was !== now && !inward && seek(end, was);
      // A map is rearranged when it changes shape, so there the whole new map zooms as one piece.
      const whole = shape === 'box' && (inward || outward);
      from = new Float64Array(n * move.length);
      for (let i = 0; i < n; i++) {
        const id = end[i * S + ID], o = read(end, i);
        const v = !whole && id >= 0 && old.has(id) ? read(a, old.get(id)) : inward ? into(o, inward, W, H) : outward ? outOf(o, outward, W, H) : birth(o);
        from.set(v, i * move.length);
      }
      this.set(0);
      return true;
    },
    set(g) {
      if (!from) return;
      for (let i = 0; i < n; i++) for (let j = 0; j < move.length; j++) { const k = i * S + move[j], f = from[i * move.length + j]; cur[k] = f + (end[k] - f) * g; }
      if (g === 1) from = null;
    },
  };
}

export function treemapChart(d, W, H) {
  const m = motion('box', d.boxes, W, H);
  const { boxes: b, stride: S, cats, ages, dirs, names } = d, n = cats.length;
  return {
    ...m, n, id: (i) => b[i * S + 4], grouped: (i) => b[i * S + 6],
    hit(x, y) { for (let i = n - 1; i >= 0; i--) { const k = i * S; if (x >= b[k] && x < b[k] + b[k + 2] && y >= b[k + 1] && y < b[k + 1] + b[k + 3]) return i; } return -1; },
    draw(ctx, st) {
      const b = m.cur;
      ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const k = i * S, id = b[k + 4], x = b[k] + 1, y = b[k + 1] + 1, w = b[k + 2] - 2, h = b[k + 3] - 2;
        if (w <= 0 || h <= 0) continue;
        const color = base(st, cats[i], ages[i]);
        ctx.globalAlpha = dimmed(st, cats[i]) && !dirs[i] ? 0.16 : 1;
        const r = Math.min(3, w / 4, h / 4);
        ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
        if (id < 0) { ctx.fillStyle = clear(color, 0.24); ctx.fill(); ctx.globalAlpha = 1; continue; }
        if (dirs[i]) { ctx.fillStyle = clear(css.raised, 0.4); ctx.fill(); } else {
          neon(ctx, color, 0.42, w > 5 && h > 5, w > 16 && h > 16 ? ctx.createLinearGradient(x, y, x + w * 0.4, y + h) : null);
        }
        const sel = st.sel.has(id), hot = i === st.hover;
        if (sel || hot) { ctx.strokeStyle = sel ? css.accent : css.ink; ctx.lineWidth = sel ? 2 : 1.2; ctx.globalAlpha = 1; ctx.stroke(); }
        if (names[id] && w > 30 && h > 11) {
          const big = !dirs[i] && w > 120 && h > 60;
          ctx.font = font(big ? 13 : 11.5, dirs[i] ? 650 : 550);
          ctx.fillStyle = css.ink;
          const label = fit(ctx, names[id], w - 10);
          if (label) write(ctx, label, x + 5, y + (dirs[i] ? Math.min(10, h / 2) : big ? 14 : Math.min(11, h / 2)));
        }
        ctx.globalAlpha = 1;
      }
    },
  };
}

export function sunburstChart(d, W, H, center) {
  const m = motion('slice', d.slices, W, H);
  const { slices: s, cats, ages, dirs, names } = d, n = cats.length;
  let deep = 1;
  for (let i = 0; i < n; i++) deep = Math.max(deep, s[i * 4 + 3]);
  const R = Math.min(W, H) / 2 - 10, hole = R * 0.24, cx = W / 2, cy = H / 2;
  // Rings get thinner outwards so that the first levels, the ones that matter, have room.
  const ring = (l) => hole + (R - hole) * (1 - 0.72 ** Math.max(0, Math.min(deep, l))) / (1 - 0.72 ** deep);
  return {
    ...m, n, id: (i) => s[i * 4 + 2], deep,
    hit(x, y) {
      const r = Math.hypot(x - cx, y - cy);
      if (r < hole) return -2;
      const a = ((Math.atan2(y - cy, x - cx) / TAU) + 1.25) % 1;
      for (let i = 0; i < n; i++) { const k = i * 4, l = s[k + 3]; if (a >= s[k] && a < s[k + 1] && r >= ring(l - 1) && r < ring(l)) return i; }
      return -1;
    },
    draw(ctx, st) {
      const grow = st.anim, s = m.cur;
      ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const k = i * 4, l = s[k + 3], r0 = ring(l - 1) + 1, r1 = ring(l) - 1;
        if (r1 <= r0 || s[k + 1] <= s[k]) continue;
        const pad = Math.min(0.0012, (s[k + 1] - s[k]) / 5);
        const a0 = (s[k] + pad) * TAU * grow - TAU / 4, a1 = (s[k + 1] - pad) * TAU * grow - TAU / 4;
        const color = base(st, cats[i], ages[i]);
        ctx.globalAlpha = dimmed(st, cats[i]) ? 0.14 : 1;
        ctx.beginPath(); ctx.arc(cx, cy, r1, a0, a1); ctx.arc(cx, cy, r0, a1, a0, true); ctx.closePath();
        neon(ctx, color, dirs[i] ? 0.44 - 0.04 * (l - 1) : 0.5, (a1 - a0) * r0 > 4, ctx.createRadialGradient(cx, cy, r0, cx, cy, r1));
        const id = s[k + 2], sel = st.sel.has(id);
        if (sel || i === st.hover) { ctx.globalAlpha = 1; ctx.strokeStyle = sel ? css.accent : css.ink; ctx.lineWidth = 2; ctx.stroke(); }
        const mid = (r0 + r1) / 2, arc = (a1 - a0) * mid;
        if (names[id] && grow === 1 && r1 - r0 > 26 && arc > 15) {
          ctx.save(); ctx.translate(cx, cy);
          const am = (a0 + a1) / 2, flip = Math.cos(am) < 0;
          ctx.fillStyle = css.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.font = font(11.5, 600);
          if (arc > (r1 - r0) * 1.6 && a1 - a0 < 2.4) {
            const down = Math.sin(am) > 0; // tangential
            ctx.rotate(am + (down ? -Math.PI / 2 : Math.PI / 2));
            const label = fit(ctx, names[id], 2 * Math.sin(Math.min(Math.PI, a1 - a0) / 2) * mid - 14); if (label) ctx.fillText(label, 0, down ? mid : -mid);
          } else { ctx.rotate(am + (flip ? Math.PI : 0)); const label = fit(ctx, names[id], r1 - r0 - 8); if (label) ctx.fillText(label, flip ? -mid : mid, 0); }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css.ink;
      ctx.font = font(Math.max(14, hole * 0.32), 730, 'semi-expanded'); write(ctx, center.value, cx, cy - 6);
      ctx.font = font(12, 500); ctx.fillStyle = css.ink2; write(ctx, fit(ctx, center.name, hole * 1.7), cx, cy + hole * 0.28);
      ctx.textAlign = 'left';
    },
  };
}

// What is directly inside the folder. The engine leaves out the small ones; together they are the last slice.
export function pieChart(d, W, H, { total, show, rest }) {
  const known = Array.from(d.slices), sum = d.cats.length ? known.at(-3) : 0, more = total > 0 && sum < 0.9995;
  if (more) known.push(sum, 1, -1, 1);
  const m = motion('slice', known, W, H), n = known.length / 4;
  const cats = [...d.cats, 7], ages = d.ages, dirs = [...d.dirs, 0], { names } = d;
  const room = Math.max(76, Math.min(150, W * 0.2)), cx = W / 2, cy = H / 2, LINE = 36, top = 6 + LINE / 2, low = H - 6 - LINE / 2;
  // Names go beside the pie and slide away from its middle until none touch, so their lines stay outside it.
  // The pie shrinks to make room for them; if a side is still too full, its smallest stay unnamed.
  let R = Math.max(30, Math.min(H / 2 - 26, W / 2 - room - 26)), tags;
  const place = (limit) => {
    let fits = true; tags = [];
    for (const side of [-1, 1]) {
      let list = [];
      for (let i = 0; i < n; i++) { const a = (known[i * 4] + known[i * 4 + 1]) / 2 * TAU - TAU / 4; if ((Math.cos(a) < 0 ? -1 : 1) === side) list.push({ i, a, side, part: known[i * 4 + 1] - known[i * 4], y: cy + Math.sin(a) * (R + 16) }); }
      list = list.sort((a, b) => b.part - a.part).slice(0, limit).sort((a, b) => a.y - b.y);
      const first = list.findIndex((t) => t.y >= cy), half = first < 0 ? list.length : first;
      for (let j = half; j < list.length; j++) if (j) list[j].y = Math.max(list[j].y, list[j - 1].y + LINE);
      for (let j = half - 2; j >= 0; j--) list[j].y = Math.min(list[j].y, list[j + 1].y - LINE);
      if (list.length && (list[0].y < top || list.at(-1).y > low)) fits = false;
      tags.push(...list);
    }
    return fits;
  };
  const full = R;
  for (let limit = Math.max(1, Math.floor((H - 12) / LINE)); ; limit--) { R = full; let ok; while (!(ok = place(limit)) && R > full * 0.72) R -= 4; if (ok || limit <= 1) break; }
  return {
    ...m, n, id: (i) => known[i * 4 + 2],
    hit(x, y) { const r = Math.hypot(x - cx, y - cy), a = ((Math.atan2(y - cy, x - cx) / TAU) + 1.25) % 1; if (r > R + 6) return tags.find((t) => Math.abs(y - t.y) < LINE / 2 && (x - cx) * t.side > R + 22 && known[t.i * 4 + 2] >= 0)?.i ?? -1; for (let i = 0; i < d.cats.length; i++) if (a >= known[i * 4] && a < known[i * 4 + 1]) return i; return -1; },
    draw(ctx, st) {
      const s = m.cur, g = st.anim; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const a0 = s[i * 4] * TAU * g - TAU / 4, a1 = s[i * 4 + 1] * TAU * g - TAU / 4, id = known[i * 4 + 2], sel = id >= 0 && st.sel.has(id), lit = sel || i === st.hover, out = n < 2 ? 0 : lit ? 8 : 2;
        if (a1 <= a0) continue;
        const x = cx + Math.cos((a0 + a1) / 2) * out, y = cy + Math.sin((a0 + a1) / 2) * out;
        ctx.globalAlpha = dimmed(st, cats[i]) ? 0.14 : 1;
        ctx.beginPath(); if (n > 1) ctx.moveTo(x, y); ctx.arc(x, y, R, a0, a1); ctx.closePath();
        const color = i >= d.cats.length ? css.ink2 : base(st, cats[i], ages[i]);
        if (css.dark && R > 60) { ctx.shadowColor = clear(color, lit ? 0.9 : 0.4); ctx.shadowBlur = (lit ? 26 : 14) * devicePixelRatio; }
        neon(ctx, color, id < 0 ? 0.2 : 0.5 - 0.09 * (i % 3), true, ctx.createRadialGradient(x, y, R * 0.12, x, y, R)); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
        if (lit) { ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, R, a0, a1); ctx.strokeStyle = sel ? css.accent : css.ink; ctx.lineWidth = 3; ctx.stroke(); }
      }
      if (g === 1) for (const { i, a, side, part, y } of tags) {
        ctx.globalAlpha = dimmed(st, cats[i]) ? 0.3 : 1;
        const x = cx + side * (R + 26), wide = W / 2 - R - 34;
        ctx.strokeStyle = css.ink2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R + 3), cy + Math.sin(a) * (R + 3)); ctx.lineTo(cx + side * Math.max(Math.abs(Math.cos(a)) * (R + 12), R * 0.2), y); ctx.lineTo(x - side * 4, y); ctx.stroke();
        const put = (text, yy, f, c) => { ctx.font = f; const l = fit(ctx, text, wide); if (!l) return; ctx.fillStyle = c; write(ctx, l, side < 0 ? x - ctx.measureText(l).width : x, yy); };
        const id = known[i * 4 + 2];
        put(id < 0 ? rest : names[id] ?? '', y - 7, font(12.5, 620), css.ink); const both = `${percent(part)}, ${show(part * total)}`; ctx.font = font(11.5, 500); put(fit(ctx, both, wide) === both ? both : percent(part), y + 9, font(11.5, 500), css.ink2);
      }
      ctx.globalAlpha = 1;
    },
  };
}

export function layersChart(d, W, H) {
  const m = motion('slice', d.slices, W, H);
  const { slices: s, cats, ages, dirs, names } = d, n = cats.length;
  let deep = 1;
  for (let i = 0; i < n; i++) deep = Math.max(deep, s[i * 4 + 3]);
  const h = Math.min(260, (H - 16) / deep), X = 8, Y = 8, w = W - 16;
  return {
    ...m, n, id: (i) => s[i * 4 + 2],
    hit(x, y) { const l = Math.floor((y - Y) / h) + 1, a = (x - X) / w; for (let i = 0; i < n; i++) { const k = i * 4; if (s[k + 3] === l && a >= s[k] && a < s[k + 1]) return i; } return -1; },
    draw(ctx, st) {
      const s = m.cur;
      ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const k = i * 4, l = s[k + 3], x = X + s[k] * w, bw = (s[k + 1] - s[k]) * w, y = Y + (l - 1) * h * st.anim;
        if (l < 0.05 || bw <= 0) continue;
        const gap = Math.min(1, bw / 4), color = base(st, cats[i], ages[i]);
        ctx.globalAlpha = dimmed(st, cats[i]) ? 0.14 : 1;
        ctx.beginPath(); ctx.roundRect(x + gap, y + 1, Math.max(0.5, bw - gap * 2), h - 2, Math.min(4, bw / 4));
        neon(ctx, color, dirs[i] ? 0.36 : 0.5, bw > 5, ctx.createLinearGradient(0, y, 0, y + h));
        const id = s[k + 2], sel = st.sel.has(id);
        if (sel || i === st.hover) { ctx.globalAlpha = 1; ctx.strokeStyle = sel ? css.accent : css.ink; ctx.lineWidth = 2; ctx.stroke(); }
        if (names[id] && bw > 32) { ctx.fillStyle = css.ink; ctx.font = font(12, 600); const label = fit(ctx, names[id], bw - 14); if (label) write(ctx, label, x + 7, y + (h > 46 ? 15 : h / 2)); }
      }
      ctx.globalAlpha = 1;
    },
  };
}

export function bubblesChart(d, W, H) {
  const m = motion('circle', d.circles, W, H);
  const { circles: c, cats, ages, names } = d, S = 6, n = cats.length, R = Math.min(W, H) / 2 - 8, cx = W / 2, cy = H / 2;
  return {
    ...m, n, id: (i) => c[i * S + 3],
    hit(x, y) { for (let i = n - 1; i >= 0; i--) { const k = i * S; if (Math.hypot(x - cx - c[k] * R, y - cy - c[k + 1] * R) < c[k + 2] * R) return i; } return -1; },
    draw(ctx, st) {
      const g = st.anim, c = m.cur;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const late = [];
      for (let i = 0; i < n; i++) {
        const k = i * S, x = cx + c[k] * R * g, y = cy + c[k + 1] * R * g, r = c[k + 2] * R * g, open = c[k + 5], id = c[k + 3];
        const color = base(st, cats[i], ages[i]);
        ctx.globalAlpha = dimmed(st, cats[i]) ? 0.14 : 1;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.4, r), 0, TAU);
        neon(ctx, color, open ? 0.13 : 0.46, r > 3, r > 7 ? ctx.createRadialGradient(x, y, r * 0.35, x, y, r) : null);
        const sel = st.sel.has(id);
        if (sel || i === st.hover) { ctx.globalAlpha = 1; ctx.strokeStyle = sel ? css.accent : css.ink; ctx.lineWidth = 2; ctx.stroke(); }
        if (g === 1 && !open && r > 17) { ctx.fillStyle = css.ink; ctx.font = font(Math.min(13, 8 + r / 9), 600); const l = fit(ctx, names[id], r * 1.7); if (l) write(ctx, l, x, y); }
        if (g === 1 && open && c[k + 4] === 1 && r > 34) late.push([names[id], x, y - r + 13, r]);
      }
      ctx.globalAlpha = 1; ctx.font = font(12, 680); ctx.lineWidth = 4; ctx.lineJoin = 'round';
      for (const [name, x, y, r] of late) { const l = fit(ctx, name, r * 1.4); if (!l) continue; ctx.strokeStyle = css.panel; outline(ctx, l, x, y); ctx.fillStyle = css.ink; write(ctx, l, x, y); }
      ctx.textAlign = 'left';
    },
  };
}

// The circuit tree: the current folder is the trunk, its heaviest folders are branches whose
// thickness and icon area follow their weight, and the roots are the kinds of file that feed it.
export function treeChart({ tree, kinds }, W, H, metric) {
  const show = metric === 'count' ? num : bytes;
  const kids = tree.kids, total = tree.value || 1, items = [], traces = [];
  const cx = W / 2, rootsY = H - 46, base0 = H - 112, topY = 26;
  // Heaviest in the middle, then alternating outwards.
  const order = [];
  kids.forEach((k, i) => (i % 2 ? order.push(k) : order.unshift(k)));
  if (order.length > 1 && order.length % 2 === 0) order.reverse();
  const n = order.length;
  const share = order.map((k) => 0.55 + Math.sqrt(k.value / total)), sum = share.reduce((a, b) => a + b, 0) || 1;
  const margin = 14, usable = W - margin * 2;
  let x = margin;
  const cols = order.map((k, i) => { const w = usable * share[i] / sum, c = { k, x: x + w / 2, w }; x += w; return c; });
  const thick = (v) => 1.6 + 8 * Math.sqrt(v / total);
  const gap = 5, tw = cols.reduce((a, c) => a + thick(c.k.value) + gap, -gap);
  let tx = cx - tw / 2;
  const maxIcon = Math.min(132, H * 0.24);
  const span = Math.max(40, base0 - topY);
  cols.forEach((c, i) => {
    const w = thick(c.k.value); c.t = tx + w / 2; c.lw = w; tx += w + gap;
    const off = Math.abs(c.x - cx) / (W / 2);
    c.s = Math.max(20, Math.min(maxIcon * Math.sqrt(c.k.value / total) * 1.25 + 14, c.w * 0.62, maxIcon));
    c.y = topY + span * (0.24 + 0.30 * off ** 1.7) + c.s * 0.35;
  });
  const left = cols.filter((c) => c.x < c.t), right = cols.filter((c) => c.x >= c.t).reverse();
  for (const side of [left, right]) side.forEach((c, j) => {
    const dx = c.x - c.t, a = Math.abs(dx), sgn = Math.sign(dx);
    const lo = base0 - 8 - j * Math.min(22, span * 0.4 / Math.max(1, side.length));   // outermost branch leaves first
    const under = c.y + c.s / 2 + 26, bend = Math.min(a / 2, 26, Math.max(0, (lo - under) / 2));
    traces.push({ w: c.lw, k: c.k, main: true, p: a < 1 ? [[c.t, base0 + 26], [c.x, c.y]] : [[c.t, base0 + 26], [c.t, lo], [c.t + sgn * bend, lo - bend], [c.x - sgn * bend, lo - bend], [c.x, lo - bend * 2], [c.x, c.y]] });
  });
  for (const c of cols) {
    const subs = c.k.kids, m = subs.length, half = c.s / 2, top = c.y - half * 0.8;
    const room = Math.max(10, top - topY);
    subs.forEach((s, j) => {
      const f = m === 1 ? 0 : (j / (m - 1)) * 2 - 1;                // -1 .. 1 across the column
      const sx = c.x + f * (c.w / 2 - 12), size = Math.max(6, Math.min(24, 5 + 34 * Math.sqrt(s.value / total)));
      const lift = room * (j % 2 ? 0.42 : 0.82) * (1 - 0.25 * Math.abs(f)), sy = Math.max(topY, top - lift);
      const from = c.x + f * half * 0.62, dx = sx - from, b = Math.min(Math.abs(dx), Math.max(0, top - sy - 4));
      traces.push({ w: Math.max(1.4, Math.min(3, thick(s.value) * 0.5)), k: s, p: [[from, top + half * 0.3], [from, top - (top - sy - b) * 0.45], [from + Math.sign(dx) * b, top - (top - sy - b) * 0.45 - b], [sx, top - (top - sy - b) * 0.45 - b], [sx, sy]] });
      items.push({ k: s, x: sx, y: sy, s: size, leaf: true });
    });
    items.push({ k: c.k, x: c.x, y: c.y, s: c.s, w: c.w });
  }
  const roots = kinds.map((k, i) => ({ ...k, cat: i })).filter((k) => k.value > 0).sort((a, b) => b.value - a.value).slice(0, W < 560 ? 5 : 8);
  const rootOrder = []; roots.forEach((r, i) => (i % 2 ? rootOrder.push(r) : rootOrder.unshift(r)));
  const rw = Math.min(118, (W - 20) / Math.max(1, roots.length));
  rootOrder.forEach((r, i) => {
    r.x = cx + (i - (rootOrder.length - 1) / 2) * rw; r.y = rootsY; r.s = Math.max(9, Math.min(24, 26 * Math.sqrt(r.value / total)));
    const t0 = cx + ((i + 0.5) / rootOrder.length - 0.5) * tw, dx = r.x - t0, b = Math.min(Math.abs(dx), 14);
    r.p = [[t0, base0 + 20], [t0, base0 + 26 + 4], [t0 + Math.sign(dx) * b, base0 + 30 + b * 0.8], [r.x, base0 + 30 + b * 0.8], [r.x, r.y]];
    r.lw = Math.max(1.4, thick(r.value) * 0.7);
  });

  const line = (ctx, p, k) => {
    // Draw only the first k of the path, so branches grow out of the trunk.
    let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    let left = len * k; ctx.beginPath(); ctx.moveTo(...p[0]);
    for (let i = 1; i < p.length && left > 0; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const f = d ? Math.min(1, left / d) : 1; ctx.lineTo(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f); left -= d; }
    ctx.stroke();
  };
  const folder = (ctx, x, y, s) => {
    const w = s, h = s * 0.8, l = x - w / 2, t0 = y - h / 2, r = s * 0.09, tab = w * 0.4;
    ctx.beginPath(); ctx.moveTo(l + r, t0); ctx.lineTo(l + tab - r, t0); ctx.lineTo(l + tab + s * 0.1, t0 + s * 0.13); ctx.lineTo(l + w - r, t0 + s * 0.13);
    ctx.arcTo(l + w, t0 + s * 0.13, l + w, t0 + s * 0.13 + r, r); ctx.arcTo(l + w, t0 + h, l + w - r, t0 + h, r); ctx.arcTo(l, t0 + h, l, t0 + h - r, r); ctx.arcTo(l, t0, l + r, t0, r); ctx.closePath();
  };
  // Light that runs from the roots to the folders; heavier branches carry more of it.
  const pathLength = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
  const pointAt = (p, d) => { for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d <= l && l) return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * d / l, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * d / l]; d -= l; } return p.at(-1); };
  const flows = [...rootOrder.map((r) => ({ p: [...r.p].reverse(), w: r.lw, cat: r.cat })), ...traces.filter((x) => x.main).map((x) => ({ p: x.p, w: x.w, cat: x.k.cat }))].map((f, i) => ({ ...f, len: pathLength(f.p), at: (i * 0.377) % 1 }));
  return {
    // While files are being read the light runs faster, in longer streaks.
    pulses(ctx, now, only, reading) {
      const speed = reading ? 380 : 120, tail = reading ? 36 : 16;
      ctx.lineCap = 'round'; ctx.globalCompositeOperation = css.dark ? 'lighter' : 'source-over';
      for (const f of flows) {
        if (only >= 0 && f.cat !== only) continue;
        const cycle = f.len + 160, head = ((now / 1000 * speed + f.at * cycle) % cycle);
        for (let i = 0; i < tail; i++) {
          const d = head - i * 2.4; if (d < 0 || d > f.len) continue;
          const [x, y] = pointAt(f.p, d); ctx.globalAlpha = (1 - i / tail) * 0.4; ctx.fillStyle = css.dark ? '#bdf8ff' : '#ffffff';
          ctx.beginPath(); ctx.arc(x, y, Math.max(1.1, f.w * 0.36) * (1 - i / (tail * 1.5)), 0, TAU); ctx.fill();
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    },
    n: items.length, id: (i) => items[i].k.id, item: (i) => items[i].k,
    hit(x, y) { for (let i = 0; i < items.length; i++) { const o = items[i], r = Math.max(9, o.s / 2 + 3); if (Math.abs(x - o.x) < r && Math.abs(y - o.y) < r) return i; } return -1; },
    draw(ctx, st) {
      const a = st.anim, hot = st.hover >= 0 ? items[st.hover].k : null;
      const blue = css.dark ? '#0a5cff' : '#0a55e6', cyan = css.dark ? '#14dcff' : '#19a8f0';
      const paint = ctx.createLinearGradient(0, base0 + 30, 0, topY); paint.addColorStop(0, cyan); paint.addColorStop(0.6, css.dark ? '#0aa0ff' : '#0a7cf0'); paint.addColorStop(1, cyan);
      ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const glow = (on) => { ctx.shadowColor = css.dark && on ? '#0ac8ffb0' : 'transparent'; ctx.shadowBlur = on ? 12 * devicePixelRatio : 0; };
      glow(true);
      for (const r of rootOrder) { ctx.globalAlpha = dimmed(st, r.cat) ? 0.2 : 0.9; ctx.strokeStyle = paint; ctx.lineWidth = r.lw; line(ctx, r.p, Math.min(1, a * 2)); }
      for (const tr of traces) {
        const dim = dimmed(st, tr.k.cat);
        ctx.globalAlpha = dim ? 0.15 : tr.main ? 1 : 0.75; ctx.strokeStyle = tr.k === hot ? css.ink : paint; ctx.lineWidth = tr.w;
        line(ctx, tr.p, tr.main ? Math.min(1, a * 1.5) : Math.max(0, a * 3 - 2));
      }
      ctx.globalAlpha = 1; ctx.fillStyle = cyan; ctx.beginPath(); ctx.roundRect(cx - tw / 2 - 9, base0 + 17, tw + 18, 11, 3); ctx.fill();
      const pop = (o) => (o.leaf ? Math.max(0, a * 4 - 3) : Math.max(0, Math.min(1, a * 3 - 1.6)));
      for (const o of items) {
        const g = pop(o); if (!g) continue;
        const sel = st.sel.has(o.k.id), color = base(st, o.k.cat, o.k.mtime), s = o.s * g;
        ctx.globalAlpha = dimmed(st, o.k.cat) ? 0.15 : 1; glow(true);
        if (o.k.dir) {
          folder(ctx, o.x, o.y, s);
          const f = ctx.createLinearGradient(0, o.y - s / 2, 0, o.y + s / 2); f.addColorStop(0, cyan); f.addColorStop(0.75, blue); f.addColorStop(1, blue);
          ctx.fillStyle = f; ctx.fill(); glow(false);
          ctx.strokeStyle = sel || o.k === hot ? css.ink : css.dark ? '#8ff6ff' : '#0a3fb8'; ctx.lineWidth = Math.max(1, s * 0.035) + (sel ? 1.5 : 0); ctx.stroke();
        } else { ctx.beginPath(); ctx.roundRect(o.x - s / 2, o.y - s / 2, s, s, 2); ctx.fillStyle = color; ctx.fill(); glow(false); ctx.strokeStyle = sel || o.k === hot ? css.ink : mix(color, '#ffffff', 0.45); ctx.lineWidth = sel ? 2.4 : 1.2; ctx.stroke(); }
      }
      glow(false); ctx.globalAlpha = 1;
      if (a === 1) {
        for (const o of items) if (!o.leaf) {
          const y = o.y + o.s * (o.k.dir ? 0.4 : 0.5) + 13, max = o.w - 10; if (max < 34) continue;
          // A long name gets narrower letters before it gets cut.
          const text = (s, yy, px, weight, c, whole) => { ctx.font = font(px, weight); let l = fit(ctx, s, max); if (l !== s) { ctx.font = font(px, weight, 'semi-condensed'); l = fit(ctx, s, max, 2); } if (!l || (whole && l !== s)) return; ctx.lineWidth = 5; ctx.strokeStyle = css.panel; outline(ctx, l, o.x, yy); ctx.fillStyle = c; write(ctx, l, o.x, yy); };
          text(o.k.name, y, 12.5, 620, css.ink); text(show(o.k.value), y + 15, 11.5, 500, css.ink2, true);   // a size without its unit says nothing
        }
        if (tree.hidden) { ctx.font = font(11.5, 500); ctx.fillStyle = css.ink2; ctx.textAlign = 'left'; write(ctx, t('hiddenKids', num(tree.hidden)), 10, base0 + 20); ctx.textAlign = 'center'; }
      }
      for (const r of rootOrder) {
        ctx.globalAlpha = dimmed(st, r.cat) ? 0.2 : 1;
        ctx.beginPath(); ctx.roundRect(r.x - r.s / 2, r.y - r.s / 2, r.s, r.s, 2); ctx.fillStyle = css.kind[r.cat]; ctx.fill(); ctx.strokeStyle = mix(css.kind[r.cat], '#ffffff', 0.45); ctx.lineWidth = 1.2; ctx.stroke();
        ctx.font = font(11.5, 600); ctx.fillStyle = css.ink; write(ctx, fit(ctx, t(r.name), rw - 6), r.x, r.y + 22);
        ctx.font = font(11, 500); ctx.fillStyle = css.ink2; write(ctx, percent(r.value / total), r.x, r.y + 37);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    },
  };
}
