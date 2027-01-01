import test from 'node:test';
import assert from 'node:assert/strict';
import { firstBounds } from '../src/main/place.js';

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
