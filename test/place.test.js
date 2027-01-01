import test from 'node:test';
import assert from 'node:assert/strict';
import { firstBounds, leastSize } from '../src/main/place.js';

test('a new window fits in any screen, in its middle', () => {
  for (const [x, y, width, height] of [[0, 0, 2560, 1392], [2560, 547, 1920, 1032], [-1080, -302, 1080, 1872], [0, 25, 1440, 875], [0, 0, 1366, 728], [0, 0, 1024, 720]]) {
    const b = firstBounds({ x, y, width, height }), at = `${width}x${height}`;
    assert.ok(b.x >= x && b.y >= y && b.x + b.width <= x + width && b.y + b.height <= y + height, at);
    assert.ok(Math.abs((b.x - x) * 2 + b.width - width) <= 1 && Math.abs((b.y - y) * 2 + b.height - height) <= 1, at);
  }
});
test('a wide screen gets the usual size, a tall one a tall window', () => {
  const { width, height } = firstBounds({ x: 0, y: 0, width: 2560, height: 1392 }); assert.deepEqual([width, height], [1320, 860]);
  const tall = firstBounds({ x: 0, y: 0, width: 1080, height: 1872 }); assert.ok(tall.height > tall.width);
});
test('a new window does not cover the one before, and stays in the screen', () => {
  const area = { x: -1080, y: -302, width: 1080, height: 1872 }, wide = { x: 0, y: 0, width: 1920, height: 1032 };
  for (const a of [area, wide]) { const open = [firstBounds(a)], next = firstBounds(a, open); assert.ok(next.x >= a.x && next.y + next.height <= a.y + a.height && next.x + next.width <= a.x + a.width); }
  const open = []; for (let i = 0; i < 3; i++) open.push(firstBounds(wide, open)); assert.equal(new Set(open.map((b) => b.x)).size, 3);
});
test('the smallest window is never larger than the screen', () => {
  for (const [width, height] of [[720, 1248], [960, 516], [1920, 1032]]) { const a = { x: 0, y: 0, width, height }, b = firstBounds(a), { minWidth, minHeight } = leastSize(a); assert.ok(minWidth <= b.width && minHeight <= b.height, `${width}x${height}`); }
  assert.deepEqual(leastSize({ x: 0, y: 0, width: 1920, height: 1032 }), { minWidth: 820, minHeight: 560 });
});
