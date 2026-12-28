import { PI, clamp, ease, longDate, makeCanvas, parts, seeded, today, yearOf } from './util.js';
import { grain, linen, peg } from './materials.js';

// Çizim birimi: genişlik hep 780. `scale` gerçek piksele çevirir (ekranda 1,25, 1080p kayıtta 1,38).
export const W = 780;
const CX = W / 2;
const PAGE_W = 596;
const PAPER = '#fcf4e6', INK = '#2a241d', TEAL = '#1f4a54', SHADE = '#2b1a08';
const MINI_W = 124, MINI_H = 150;
const PAGE_CACHE = 30;

const sans = (size, weight = 600) => `${weight} ${size}px "Instrument Sans", system-ui, sans-serif`;
const hand = (size) => `400 ${size}px Comforter, cursive`;
const RING_X = Array.from({ length: 11 }, (_, i) => CX - PAGE_W / 2 + 48 + i * 50);

export class Renderer {
  /** @param {HTMLCanvasElement} canvas  @param {{height:number, scale:number}} size */
  constructor(canvas, size) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.pages = new Map();
    this.minis = new Map();
    this.fulls = new Map();
    this.album = null;
    this.photos = [];
    this.safe = 0;
    this.resize(size.height, size.scale);
  }

  resize(height, scale = this.q) {
    if (this.H === height && this.q === scale) return;
    if (this.q !== scale) { this.pages.clear(); this.minis.clear(); }
    this.H = height;
    this.q = scale;
    this.canvas.width = Math.round(W * scale);
    this.canvas.height = Math.round(height * scale);
    this.layoutKey = '';
    this.wallCache = null;
    this.temp = null;
  }

  /** Ekranın altında sistem çubuğuna kalan pay (çizim birimi). Kayıtta 0. */
  setSafeArea(units) {
    if (this.safe === units) return;
    this.safe = units; this.layoutKey = ''; this.wallCache = null;
  }

  setAlbum(album) {
    this.album = album;
    this.photos = album.photos;
    this.pages.clear();
    this.wallCache = null;
    this.layoutKey = '';
  }

  forget(photo) { this.pages.delete(photo); this.minis.delete(photo); this.fulls.delete(photo); this.wallCache = null; }

  /** Büyük görüntü geldiğinde sayfa yeniden çizilir. */
  setFull(photo, bitmap, keep = 8) {
    this.fulls.set(photo, bitmap);
    this.pages.delete(photo);
    while (this.fulls.size > keep) {
      const [old, bmp] = this.fulls.entries().next().value;
      this.fulls.delete(old);
      bmp.close();
    }
  }

  hasSharpPage(photo) { return this.fulls.has(photo) || this.pages.get(photo)?.sharp; }

  dispose() {
    for (const b of this.fulls.values()) b.close();
    this.fulls.clear(); this.pages.clear(); this.minis.clear();
  }

  // ---- yardımcılar ----
  surface(w, h, q = this.q) {
    const c = makeCanvas(w * q, h * q), k = c.getContext('2d');
    k.scale(q, q);
    k.imageSmoothingQuality = 'high';
    return [c, k];
  }

  // Tuval gölgeleri ölçekten etkilenmez, bu yüzden piksele burada çevrilir.
  shadow(k, color, blur, y = 0, x = 0, q = this.q) {
    k.shadowColor = color; k.shadowBlur = blur * q; k.shadowOffsetY = y * q; k.shadowOffsetX = x * q;
  }

  softShape(k, blur, color, draw, q = this.q) {
    k.save();
    this.shadow(k, color, blur, 0, 4000, q);
    k.translate(-4000, 0);
    k.fillStyle = '#000';
    draw();
    k.restore();
  }

  cover(k, photo, x, y, w, h) {
    const src = this.fulls.get(photo) || photo.thumb;
    if (!src) { k.fillStyle = '#ead9c2'; k.fillRect(x, y, w, h); return; }
    const s = Math.max(w / src.width, h / src.height), a = w / s, b = h / s;
    k.drawImage(src, (src.width - a) / 2, (src.height - b) * 0.4, a, b, x, y, w, h);
  }

  photoBox() { return [34, 52, PAGE_W - 68, this.pageH - 130]; }

  // ---- sabit zemin ----
  /** room: takvim ekranında alttaki yazı ve düğmelere ayrılan yükseklik (sistem çubuğu hariç). */
  layout(mode, room = 400) {
    const { album } = this, H = this.H - this.safe;
    const below = mode === 'film' ? Math.min(490, H * 0.305) : mode === 'panel' ? H * 0.5 : room + 92;
    let top, page;
    if (mode === 'panel') { top = 60; page = H * 0.4; }
    else { page = clamp(H - H * 0.25 - below, mode === 'film' ? 480 : 420, 730); top = Math.max(mode === 'film' ? 300 : 230, H - below - page); }
    top = Math.round(top); page = Math.round(page);
    const key = [this.H, H, this.q, top, page, album.name, album.start, album.kind].join('|');
    if (key === this.layoutKey) return;
    if (page !== this.pageH) this.pages.clear();
    this.layoutKey = key;
    this.top = top;
    this.pageH = page;
    this.paper = this.drawPaper();
    this.emptyPage = this.drawEmptyPage();
    this.backdrop = this.drawBackdrop(mode !== 'panel');
    this.rings = this.drawRings();
    this.light = this.drawLight();
  }

  drawPaper() {
    const h = this.pageH, [c, k] = this.surface(PAGE_W, h);
    k.fillStyle = PAPER; k.fillRect(0, 0, PAGE_W, h);
    k.fillStyle = k.createPattern(grain, 'repeat'); k.fillRect(0, 0, PAGE_W, h);
    const fold = k.createLinearGradient(0, 0, 0, 90);
    fold.addColorStop(0, '#5b442533'); fold.addColorStop(1, '#5b442500');
    k.fillStyle = fold; k.fillRect(0, 0, PAGE_W, 90);
    this.holes(k, CX - PAGE_W / 2, 22);
    return c;
  }

  holes(k, left, y) {
    k.fillStyle = '#5a4a35';
    for (const x of RING_X) for (const d of [-9, 9]) { k.beginPath(); k.arc(x - left + d, y, 5.5, 0, 7); k.fill(); }
  }

  drawEmptyPage() {
    const [c, k] = this.surface(PAGE_W, this.pageH), [x, y, w, h] = this.photoBox(), now = today();
    k.drawImage(this.paper, 0, 0, PAGE_W, this.pageH);
    k.fillStyle = '#ead9c2'; k.fillRect(x, y, w, h);
    k.fillStyle = TEAL;
    for (const [right, bottom] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const X = right ? x + w + 6 : x - 6, Y = bottom ? y + h + 6 : y - 6, z = 66;
      k.save(); this.shadow(k, '#3b2a1466', 8, 3);
      k.beginPath(); k.moveTo(X, Y); k.lineTo(X + (right ? -z : z), Y); k.lineTo(X, Y + (bottom ? -z : z)); k.fill();
      k.restore();
    }
    k.fillStyle = INK; k.textAlign = 'center'; k.font = sans(52); k.fillText('Bugün', PAGE_W / 2, y + h / 2);
    k.font = sans(29, 400); k.fillStyle = '#6d6152';
    k.fillText(longDate(now).replace(/ \d+$/, ''), PAGE_W / 2, y + h / 2 + 42);
    k.textAlign = 'left'; k.font = sans(25); k.fillStyle = INK; k.fillText(longDate(now), x, this.pageH - 30);
    return c;
  }

  drawBackdrop(withTitle) {
    const { H, top, pageH, album } = this, [c, k] = this.surface(W, H), L = CX - PAGE_W / 2;
    k.fillStyle = k.createPattern(linen, 'repeat'); k.fillRect(0, 0, W, H);
    this.softShape(k, 70, `${SHADE}aa`, () => k.fillRect(L - 4, -60, PAGE_W + 44, top + pageH + 92));
    this.softShape(k, 18, `${SHADE}99`, () => k.fillRect(L - 6, -20, PAGE_W + 16, top + pageH + 34));
    k.fillStyle = '#173a43'; k.beginPath(); k.roundRect(L - 10, top - 20, PAGE_W + 20, pageH + 46, 5); k.fill();
    k.fillStyle = '#2f6470'; k.fillRect(L - 10, top + pageH + 20, PAGE_W + 20, 3);
    for (let i = 5; i > 0; i--) {
      k.fillStyle = i % 2 ? '#e3d3ba' : '#fbf2e3';
      k.fillRect(L - i * 0.6, top + 4, PAGE_W + i * 1.2, pageH + i * 2.6);
    }
    // isim yaprağı
    k.save();
    k.beginPath(); k.moveTo(L + 7, -10); k.lineTo(L + PAGE_W - 7, -10); k.lineTo(L + PAGE_W, top - 6); k.lineTo(L, top - 6); k.closePath();
    this.shadow(k, `${SHADE}77`, 26, 10); k.fillStyle = '#fbf1e0'; k.fill(); k.shadowColor = 'transparent';
    k.clip();
    k.fillStyle = k.createPattern(grain, 'repeat'); k.fillRect(0, 0, W, top);
    const curl = k.createLinearGradient(0, 0, 0, top);
    curl.addColorStop(0, '#b9925a4d'); curl.addColorStop(0.7, '#ffffff00'); curl.addColorStop(1, '#5b442540');
    k.fillStyle = curl; k.fillRect(0, 0, W, top);
    this.holes(k, 0, top - 26);
    if (withTitle) {
      const m = top - 60;
      k.fillStyle = TEAL; k.textAlign = 'center'; k.translate(CX, 0); k.rotate(-0.03);
      k.font = hand(Math.min(158, m * 0.5)); k.fillText(album.name || 'Bizim takvim', 0, m * 0.68, PAGE_W - 90);
      if (album.start) {
        const date = longDate(album.start);
        k.font = hand(Math.min(54, m * 0.18));
        k.fillText(album.kind === 'elapsed' ? `başlangıç ${date}` : `${date} doğumlu`, 0, m * 0.68 + Math.min(74, m * 0.23), PAGE_W - 90);
      }
    }
    k.restore();
    return c;
  }

  drawRings() {
    const [c, k] = this.surface(W, 90);
    for (const x of RING_X) for (const d of [-9, 9]) {
      this.softShape(k, 6, '#00000077', () => k.fillRect(x + d - 1, 20, 6, 54));
      const metal = k.createLinearGradient(x + d - 4, 0, x + d + 4, 0);
      metal.addColorStop(0, '#3b332a'); metal.addColorStop(0.4, '#d9c7a3'); metal.addColorStop(1, '#574a39');
      k.strokeStyle = metal; k.lineWidth = 5; k.lineCap = 'round';
      k.beginPath(); k.moveTo(x + d, 20); k.bezierCurveTo(x + d - 3, 32, x + d - 3, 56, x + d, 68); k.stroke();
    }
    return c;
  }

  // Pencereden vuran ışık ve dal gölgesi. Bulanık olduğu için küçük çizilip büyütülür.
  drawLight() {
    const w = W / 4, h = Math.round(this.H / 4), [c, k] = this.surface(w, h, 1);
    const sun = k.createLinearGradient(0, 0, w, h);
    sun.addColorStop(0, '#fffaf0'); sun.addColorStop(0.55, '#fbf3e6'); sun.addColorStop(1, '#dccbb0');
    k.fillStyle = sun; k.fillRect(0, 0, w, h);
    this.softShape(k, 12, '#8a735566', () => {
      for (const [y, t] of [[20, 13], [150, 11], [262, 14]]) { k.save(); k.translate(0, y); k.rotate(0.42); k.fillRect(-60, 0, 420, t); k.restore(); }
      k.save(); k.translate(150, -40); k.rotate(0.5); k.fillRect(0, 0, 10, 620); k.restore();
    }, 1);
    this.softShape(k, 8, '#8a735559', () => {
      for (let i = 0; i < 13; i++) {
        const t = i / 12, side = i % 2 ? 1 : -1;
        k.beginPath(); k.ellipse(200 - t * 96 + side * 7, 10 + t * t * 88, 14 - t * 4, 4.6, 0.9 * side + 2.3, 0, 7); k.fill();
      }
    }, 1);
    return c;
  }

  applyLight() {
    const { g } = this;
    g.globalCompositeOperation = 'multiply'; g.imageSmoothingQuality = 'high';
    g.drawImage(this.light, 0, 0, W, this.H);
    g.globalCompositeOperation = 'source-over';
  }

  // ---- takvim yaprakları ----
  page(i) {
    if (i >= this.photos.length) return this.emptyPage;
    const photo = this.photos[i], hit = this.pages.get(photo);
    if (hit) { this.pages.delete(photo); this.pages.set(photo, hit); return hit.canvas; }
    const h = this.pageH, [c, k] = this.surface(PAGE_W, h), [x, y, w, bh] = this.photoBox();
    k.drawImage(this.paper, 0, 0, PAGE_W, h);
    this.cover(k, photo, x, y, w, bh);
    k.strokeStyle = `${SHADE}33`; k.lineWidth = 2; k.strokeRect(x, y, w, bh);
    k.fillStyle = INK; k.font = sans(25); k.fillText(photo.date ? longDate(photo.date) : `${i + 1}. fotoğraf`, x, h - 28);
    if (photo.label.relative) { k.textAlign = 'right'; k.font = hand(52); k.fillStyle = TEAL; k.fillText(photo.label.main, x + w, h - 24); }
    this.pages.set(photo, { canvas: c, sharp: this.fulls.has(photo) });
    if (this.pages.size > PAGE_CACHE) this.pages.delete(this.pages.keys().next().value);
    return c;
  }

  /** Üst kenarından kalkan yaprak. angle 0: asılı, PI: arkaya geçmiş. */
  leaf(i, angle, slices) {
    const { g, q, top, pageH, paper } = this, front = this.page(i);
    const step = pageH / slices, depth = 2500, eye = top + 240, fade = 1 - ease((angle / PI - 0.8) / 0.2);
    let Y = 0, Z = 0;
    for (let j = 0; j < slices; j++) {
      const a = angle - Math.sin(angle) * 0.62 * (j / slices - 0.15);
      const y1 = Y + step * Math.cos(a), z1 = Z + step * Math.sin(a);
      const s = depth / (depth - (Z + z1) / 2);
      const A = eye + ((top + Y - eye) * depth) / (depth - Z), B = eye + ((top + y1 - eye) * depth) / (depth - z1);
      const facing = B > A, x = CX - (PAGE_W / 2) * s, y = facing ? A : B, w = PAGE_W * s, h = Math.abs(B - A) + 0.8;
      const sy = j * step * q, sh = step * q;
      g.globalAlpha = fade;
      g.drawImage(facing ? front : paper, 0, sy, PAGE_W * q, sh, x, y, w, h);
      if (!facing) { g.globalAlpha = fade * 0.09; g.drawImage(front, 0, sy, PAGE_W * q, sh, x, y, w, h); g.globalAlpha = fade; }
      const dim = facing ? Math.sin(a) * 0.2 : 0.05 + 0.16 * Math.sin(a);
      if (dim > 0.01) { g.fillStyle = `rgba(58,36,12,${dim})`; g.fillRect(x, y, w, h); }
      Y = y1; Z = z1;
    }
    g.globalAlpha = 1;
  }

  /** @param {number} base altta görünen sayfa  @param {[number, number][]} leaves dönen sayfalar [sıra, açı] */
  calendar(base, leaves = [], zoom = 1) {
    const { g, top, pageH, H } = this, L = CX - PAGE_W / 2, slices = leaves.length > 4 ? 26 : 52;
    g.save();
    if (zoom !== 1) { g.translate(CX, top + pageH / 2); g.scale(zoom, zoom); g.translate(-CX, -top - pageH / 2); }
    g.drawImage(this.backdrop, 0, 0, W, H);
    g.drawImage(this.page(base), L, top, PAGE_W, pageH);
    const last = leaves.at(-1);
    if (last) {
      const v = 1 - last[1] / PI, cast = g.createLinearGradient(0, top, 0, top + pageH);
      cast.addColorStop(0, `rgba(43,26,8,${0.42 * v})`); cast.addColorStop(1, `rgba(43,26,8,${0.1 * v})`);
      g.fillStyle = cast; g.fillRect(L, top, PAGE_W, pageH);
    }
    [...leaves].reverse().filter((l) => l[1] < PI / 2).forEach((l) => this.leaf(l[0], l[1], slices));
    leaves.filter((l) => l[1] >= PI / 2 && l[1] < PI).forEach((l) => this.leaf(l[0], l[1], slices));
    g.drawImage(this.rings, 0, top - 46, W, 90);
    this.applyLight();
    g.restore();
  }

  // ---- ip ve mandallar ----
  twine(k, yAt, width) {
    const path = new Path2D();
    for (let x = -20; x <= W + 20; x += 20) x < 0 ? path.moveTo(x, yAt(x)) : path.lineTo(x, yAt(x));
    k.save();
    this.shadow(k, `${SHADE}88`, 6, 7);
    k.strokeStyle = '#7d5a31'; k.lineWidth = width; k.stroke(path);
    k.shadowColor = 'transparent';
    k.strokeStyle = '#d9b981'; k.lineWidth = width * 0.55; k.setLineDash([width * 1.3, width * 0.7]); k.stroke(path);
    k.restore();
  }

  mini(photo) {
    let c = this.minis.get(photo);
    if (c) return c;
    let k;
    [c, k] = this.surface(MINI_W + 30, MINI_H + 30);
    this.shadow(k, `${SHADE}99`, 11, 6);
    k.fillStyle = '#fffaf0'; k.fillRect(15, 15, MINI_W, MINI_H); k.shadowColor = 'transparent';
    this.cover(k, photo, 22, 22, MINI_W - 14, MINI_W - 18);
    if (photo.date) { k.fillStyle = TEAL; k.textAlign = 'center'; k.font = hand(36); k.fillText(String(yearOf(photo.date)), 15 + MINI_W / 2, MINI_H + 7); }
    this.minis.set(photo, c);
    return c;
  }

  /** Takvimin altındaki anı ipi. pos: ortadaki baskı, hung: asılmış son baskı, lean: harekete göre eğilme. */
  strip(list, pos, hung, lean = 0) {
    const { g } = this, top = this.top + this.pageH + 24, s = clamp((this.H - this.safe - top - 172) / 232, 0.62, 1.3), gap = 158 * s;
    const yAt = (x) => top + 34 * s + 22 * s * (1 - ((x - CX) / CX) ** 2);
    this.twine(g, yAt, 5 * s);
    for (let j = Math.max(0, Math.floor(pos - 3.2)); j <= Math.min(list.length - 1, Math.ceil(pos + 3.2)); j++) {
      const x = CX + (j - pos) * gap, near = clamp(1 - Math.abs(j - pos)), f = clamp(hung - j + 1), z = s * (1 + 0.14 * near);
      g.save();
      g.translate(x, yAt(x)); g.rotate((((j * 7) % 5) - 2) * 0.014 + lean * (1 - 0.4 * near) - (x - CX) * 0.00006); g.scale(z, z);
      if (f > 0) {
        g.save(); g.globalAlpha = Math.min(1, f * 2); g.translate(0, (1 - ease(f)) * 46);
        g.drawImage(this.mini(list[j]), -MINI_W / 2 - 15, -7, MINI_W + 30, MINI_H + 30); g.restore();
      }
      g.globalAlpha = f > 0 ? 1 : 0.75;
      g.drawImage(peg, -13, -22, 26, 60);
      g.restore();
    }
  }

  // ---- bütün fotoğraflar iplerde ----
  wall() {
    if (this.wallCache) return this.wallCache;
    const { photos } = this, H = this.H - this.safe, n = photos.length, area = H * 0.8, R = seeded(91);
    let cols = 1, w = 0;
    for (let c = 1; c <= n; c++) {
      const fit = Math.min(((W - 36) / c) * 0.9, (area / Math.ceil(n / c)) * 0.77, 360);
      if (fit > w) { w = fit; cols = c; }
    }
    const rows = Math.ceil(n / cols), cw = Math.min((W - 36) / cols, w * 1.35), ch = Math.min(area / rows, w * 1.45);
    const y0 = (H - ch * rows) / 2 + ch * 0.1, unit = w / 150;
    const ropes = Array.from({ length: rows }, (_, i) => {
      const slope = (R() - 0.5) * 0.16 * w, sag = 0.15 * w;
      return (x) => y0 + i * ch + (slope * (x - CX)) / CX + sag * (0.5 - ((x - CX) / CX) ** 2);
    });
    const [base, k] = this.surface(W, this.H);
    k.fillStyle = k.createPattern(linen, 'repeat'); k.fillRect(0, 0, W, this.H);
    ropes.forEach((yAt) => this.twine(k, yAt, clamp(5 * unit, 2, 7)));
    const prints = photos.map((photo, i) => {
      const row = (i / cols) | 0, inRow = row === rows - 1 ? n - row * cols : cols, b = w * 0.055;
      const [c, x] = this.surface(w + 40, w + 40);
      this.shadow(x, `${SHADE}99`, 14, 7);
      x.fillStyle = '#fffdf8'; x.fillRect(20, 20, w, w); x.shadowColor = 'transparent';
      this.cover(x, photo, 20 + b, 20 + b, w - 2 * b, w - 2 * b);
      const px = CX + ((i % cols) - (inRow - 1) / 2) * cw, py = ropes[row](px), r = (R() - 0.5) * 0.1, drop = w / 2 - 3 * unit;
      return { canvas: c, px, py, r, x: px - Math.sin(r) * drop, y: py + Math.cos(r) * drop };
    });
    return (this.wallCache = { prints, w, unit, base });
  }

  /** a: sahnenin saniyesi, duration: sahnenin uzunluğu, settled: herkes asılmış, ilk ve son ayrılmış. */
  ropes(a, duration, settled = false) {
    const { g } = this, { prints, unit, w, base } = this.wall(), n = prints.length, z = clamp(unit, 0.25, 1.6);
    g.drawImage(base, 0, 0, W, this.H);
    prints.forEach((p, i) => {
      const s = a - 0.1 - (i / n) * (duration - 1.7), f = settled ? 1 : clamp(s / 0.3);
      if (!f) return;
      const gone = settled && (i === 0 || i === n - 1);
      g.save(); g.translate(p.px, p.py);
      if (!gone) {
        const swing = settled ? 0 : 0.24 * Math.exp(-s * 2.6) * Math.sin(s * 8 + (i % 2 ? PI : 0));
        g.save(); g.globalAlpha = Math.min(1, f * 2.5); g.translate(0, -(1 - ease(f)) * w * 0.35); g.rotate(p.r + swing);
        g.drawImage(p.canvas, -w / 2 - 20, -20 - 3 * unit, w + 40, w + 40); g.restore();
      }
      g.globalAlpha = f; g.rotate(gone ? 0 : p.r * 0.6);
      g.drawImage(peg, -11 * z, -18 * z, 22 * z, 51 * z);
      g.restore();
    });
    this.applyLight();
  }

  // ---- dün ve bugün ----
  finale(a, duration) {
    const { g, H, photos } = this, e = ease(a / 1.15), wall = this.wall();
    if (e < 1) this.ropes(0, duration, true);
    g.globalAlpha = e; g.fillStyle = '#14130f'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const w = (W - 100) / 2, h = Math.min(H * 0.56, 900), y = (H - h) * 0.42, foot = 130, ph = h - foot, grow = ease((a - 1) / 0.5);
    const mix = (p, q) => p + (q - p) * e;
    [[photos[0], wall.prints[0], 50], [photos.at(-1), wall.prints.at(-1), 50 + w]].forEach(([photo, from, X], i) => {
      const pw = mix(wall.w, w), hh = mix(wall.w, ph), b = mix(wall.w * 0.055, 0);
      g.save();
      g.translate(mix(from.x, X + w / 2), mix(from.y, y + ph / 2)); g.rotate(from.r * (1 - e));
      if (e < 1) this.shadow(g, '#000a', 40 * Math.sin(e * PI) + 8, 16);
      g.fillStyle = PAPER; g.fillRect(-pw / 2, -hh / 2, pw, hh + foot * grow); g.shadowColor = 'transparent';
      this.cover(g, photo, -pw / 2 + b, -hh / 2 + b, pw - 2 * b, hh - 2 * b);
      if (i && e > 0.98) { g.fillStyle = PAPER; g.fillRect(-pw / 2 - 4, -hh / 2, 8, hh + foot * grow); }
      if (grow > 0) { g.globalAlpha = grow; g.fillStyle = INK; g.textAlign = 'center'; g.font = sans(40); g.fillText(photo.label.main, 0, hh / 2 + 82, pw - 24); }
      g.restore();
    });
    g.globalAlpha = ease((a - 1.5) / 0.6); g.fillStyle = PAPER; g.textAlign = 'center'; g.font = hand(112);
    g.fillText(this.album.name || 'Dünden bugüne', CX, y - 52, W - 100); g.globalAlpha = 1;
  }

  /** İlk sahneden ikinciye yumuşak geçiş. */
  crossfade(first, second, v) {
    second();
    this.temp ??= makeCanvas(this.canvas.width, this.canvas.height);
    this.temp.getContext('2d').drawImage(this.canvas, 0, 0);
    first();
    this.g.globalAlpha = v; this.g.drawImage(this.temp, 0, 0, W, this.H); this.g.globalAlpha = 1;
  }

  watermark(dark) {
    const { g, H } = this;
    g.save(); g.globalAlpha = 0.85; g.fillStyle = dark ? PAPER : TEAL; g.textAlign = 'right'; g.font = hand(46);
    g.fillText('Minikti', W - 34, H - 32); g.restore();
  }

  begin() { this.g.setTransform(this.q, 0, 0, this.q, 0, 0); this.g.globalAlpha = 1; }
}
