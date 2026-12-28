import { PI, clamp, ease } from './util.js';

const FLIP = 0.75, WALL = 3.4, FINALE = 4, FADE = 0.4, REWIND = 0.5;

/** Filmin zaman çizelgesi. settings: { slow, fast, skipFast } */
export class Film {
  constructor(photos, settings) {
    const n = photos.length, m = Math.min(12, n);
    this.photos = photos;
    this.each = settings.slow;
    // Yıllara eşit dağılmış en fazla 12 fotoğraf
    this.picks = Array.from({ length: m }, (_, k) => (m < 2 ? 0 : Math.round((k * (n - 1)) / (m - 1))));
    this.slowList = this.picks.map((i) => photos[i]);
    // Çok fotoğrafta hızlı bölüm uzar, yoksa sayfalar seçilemez.
    const fast = settings.skipFast ? 0 : Math.max(settings.fast, Math.min(12, n / 20));
    this.parts = [m * settings.slow, fast, WALL, FINALE];
    this.duration = this.parts.reduce((a, b) => a + b, 0);
  }

  /** Verilen anda ekranda olacak ve az sonra gerekecek fotoğraflar. */
  upcoming(t) {
    const [slow] = this.parts, n = this.photos.length;
    if (t < slow) { const k = Math.floor(t / this.each); return this.picks.slice(k, k + 3); }
    return [n - 1, 0];
  }

  draw(r, t) {
    r.begin();
    r.layout('film');
    const [slow, fast, wall] = this.parts;
    if (t < slow) return this.slow(r, t);
    if ((t -= slow) < fast) return this.fast(r, t);
    if ((t -= fast) < wall) {
      if (t >= FADE) return r.ropes(t, wall);
      const before = () => (fast ? this.fast(r, fast) : this.slow(r, slow - 0.001));
      return r.crossfade(before, () => r.ropes(t, wall), ease(t / FADE));
    }
    r.finale(t - wall, wall);
  }

  slow(r, t) {
    const { each, picks, slowList } = this, k = Math.min(picks.length - 1, Math.floor(t / each)), at = t - k * each;
    const flip = k + 1 < picks.length ? ease((at - (each - FLIP)) / FLIP) : 0;
    const zoom = 1 + 0.035 * Math.sin(clamp(at / each) * PI);
    if (flip > 0) {
      r.calendar(picks[k + 1], [[picks[k], flip * PI]], zoom);
      r.strip(slowList, k + flip, k + clamp(flip * 1.6 - 0.6), 0.11 * Math.sin(flip * PI));
    } else {
      r.calendar(picks[k], [], zoom);
      r.strip(slowList, k, k);
    }
  }

  fast(r, t) {
    const { photos } = this, n = photos.length, turns = n - 1, total = this.parts[1];
    if (t < REWIND) { // takvim ve ip başa sarar
      const e = ease(t / REWIND);
      r.calendar(turns, [[0, PI * (1 - e)]]);
      return r.strip(photos, turns * (1 - e), n, -0.16 * Math.sin(e * PI));
    }
    t -= REWIND;
    // Aynı anda en fazla altı kadar yaprak havada olsun
    let flip = Math.min(0.55, total / 6);
    const room = total - REWIND - 0.35;
    flip = Math.min(flip, Math.max(0.16, (6 * room) / Math.max(turns, 1)));
    const spread = room - flip;
    const start = (j) => { const x = turns < 2 ? 0 : j / (turns - 1); return spread * (x + 0.07 * Math.sin(2 * PI * x)); };
    const angles = Array.from({ length: turns }, (_, j) => ease((t - start(j)) / flip) * PI);
    let base = angles.findIndex((v) => v <= 0);
    if (base < 0) base = turns;
    r.calendar(base, angles.map((v, j) => [j, v]).filter((l) => l[1] > 0 && l[1] < PI));
    const pos = angles.reduce((s, v) => s + v / PI, 0);
    r.strip(photos, pos, n, 0.13 * clamp(t / 0.3) * clamp((turns - pos) / 2));
  }

  isDark(t) { return t > this.duration - FINALE + 0.6; }
}
