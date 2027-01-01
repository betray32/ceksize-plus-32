// Where a new window opens and how large: on the given screen, with some air around it, and never larger than it.
export function firstBounds({ x, y, width, height }) {
  const tall = height > width, w = Math.round(Math.min(tall ? 1400 : 1320, width * (tall ? 0.96 : 0.94))), h = Math.round(Math.min(tall ? Math.max(860, height * 0.78) : 860, height * 0.94));
  return { x: Math.round(x + (width - w) / 2), y: Math.round(y + (height - h) / 2), width: w, height: h };
}
