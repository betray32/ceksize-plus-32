// What the analysis of a disk says about it: how it is doing, and what is worth looking at first.
const GB = 1024 ** 3;
export const ENOUGH = { share: 0.2, bytes: 150 * GB };   // free space that is plenty: a fifth of the disk, or this much on a big one
export const TOO_MUCH = 0.15;                            // of the disk, when it could go
const part = (x) => Math.max(0, Math.min(1, x || 0));

// From 0 to 100: 60 for the free space, and 40 for having little that is safe to remove. What needs a look first does not count:
// it may be what the person wants to keep, such as old videos.
export function health({ free, total, safe }) {
  const room = part(Math.max(free / total / ENOUGH.share, free / ENOUGH.bytes)), waste = safe / total;
  const score = Math.round(60 * room + 40 * (1 - part(waste / TOO_MUCH)));
  return { score, level: free / total < 0.05 && free < 50 * GB ? 'bad' : score >= 75 ? 'good' : score >= 45 ? 'fair' : 'bad' };
}

// The groups that give back the most space, in the order that Optimize has them: the safe ones first. Then, what only explains the weight: old files, and a kind that takes half of it.
export function advise({ groups, stale, cats, total }, n = 4) {
  const out = groups.map((g) => ({ key: g.key, bytes: g.total, safe: g.safe, go: 'group' })).sort((a, b) => b.bytes - a.bytes).slice(0, n).sort((a, b) => b.safe - a.safe || b.bytes - a.bytes);
  const top = cats.reduce((a, c, i) => (c.value > cats[a].value ? i : a), 0);
  if (!groups.some((g) => g.key === 'old') && stale >= GB && stale >= total * 0.25) out.push({ key: 'ages', bytes: stale, go: 'ages' });
  if (cats[top].value >= GB && cats[top].value >= total * 0.5) out.push({ key: 'kind', cat: top, bytes: cats[top].value, go: 'kind' });
  return out;
}

// How each kind changed between two looks at the disk, the biggest changes first.
export function changes(before, now, n = 3) {
  return now.cats.map((v, cat) => ({ cat, by: v - (before.cats[cat] ?? 0) })).filter((c) => Math.abs(c.by) >= 100 * 1024 ** 2).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, n);
}
