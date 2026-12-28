import { makeCanvas, seeded, PI } from './util.js';

const rnd = seeded(7);

export const linen = (() => {
  const n = 384, c = makeCanvas(n, n), k = c.getContext('2d'), d = k.createImageData(n, n);
  const slubs = () => Array.from({ length: n / 3 }, () => rnd());
  const a = slubs(), b = slubs();
  const fa = [0, 1, 2].map(() => rnd() * 6), fb = [0, 1, 2].map(() => rnd() * 6);
  const thread = [0.72, 1, 0.74];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x / 3) | 0, v = (y / 3) | 0, over = (u + v) & 1;
      const e = over ? thread[x % 3] : thread[y % 3];
      const slub = over
        ? a[u] + 0.35 * Math.sin((y / n) * 6 * PI + fa[u % 3] + u)
        : b[v] + 0.35 * Math.sin((x / n) * 6 * PI + fb[v % 3] + v);
      const l = 0.8 + 0.17 * e + 0.085 * slub + (rnd() - 0.5) * 0.05, i = (y * n + x) * 4;
      d.data[i] = 224 * l; d.data[i + 1] = 205 * l; d.data[i + 2] = 176 * l; d.data[i + 3] = 255;
    }
  }
  k.putImageData(d, 0, 0);
  return c;
})();

export const grain = (() => {
  const n = 200, c = makeCanvas(n, n), k = c.getContext('2d'), d = k.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = rnd();
    d.data.set([90, 60, 30, v > 0.5 ? (v - 0.5) * 22 : 0], i * 4);
  }
  k.putImageData(d, 0, 0);
  return c;
})();

export const peg = (() => {
  const c = makeCanvas(36, 84), k = c.getContext('2d');
  k.shadowColor = '#2b1a0899'; k.shadowBlur = 6; k.shadowOffsetX = 2; k.shadowOffsetY = 4;
  const wood = k.createLinearGradient(8, 0, 28, 0);
  wood.addColorStop(0, '#b98d56'); wood.addColorStop(0.45, '#ecca94'); wood.addColorStop(1, '#a97b45');
  k.fillStyle = wood; k.beginPath(); k.roundRect(9, 6, 18, 68, [5, 5, 3, 3]); k.fill();
  k.shadowColor = 'transparent';
  k.fillStyle = '#6b4a2680'; k.fillRect(17, 8, 2, 64);
  k.fillStyle = '#8b8579'; k.fillRect(7, 34, 22, 4);
  k.fillStyle = '#d8d3c8'; k.fillRect(7, 34, 22, 1.5);
  return c;
})();
