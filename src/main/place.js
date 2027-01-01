// Where a new window opens and how large: on the given screen, with some air around it, and never larger than it.
// A window already at that corner is not covered: the new one steps down and to the right, as long as it fits.
export function firstBounds({ x, y, width, height }, taken = []) {
  const tall = height > width, w = Math.round(Math.min(tall ? 1400 : 1320, width * (tall ? 0.96 : 0.94))), h = Math.round(Math.min(tall ? Math.max(860, height * 0.78) : 860, height * 0.94));
  const at = { x: Math.round(x + (width - w) / 2), y: Math.round(y + (height - h) / 2), width: w, height: h }, most = Math.floor(Math.min(x + width - w - at.x, y + height - h - at.y) / STEP);
  for (let i = 0; i <= most; i++) { const b = { ...at, x: at.x + i * STEP, y: at.y + i * STEP }; if (!taken.some((t) => Math.abs(t.x - b.x) < STEP / 2 && Math.abs(t.y - b.y) < STEP / 2)) return b; }
  return at;
}
const STEP = 30;
// The smallest window. A screen with large text can be smaller than that, and the close button has to stay in sight.
export const leastSize = (area) => { const { width, height } = firstBounds(area); return { minWidth: Math.min(820, width), minHeight: Math.min(560, height) }; };
