export const PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Aynı tohumla hep aynı diziyi verir: film her izlemede ve kayıtta aynı görünür.
export function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// Tarihler 'YYYY-MM-DD' metni olarak saklanır, saat dilimi kayması olmaz.
export const parts = (iso) => iso.split('-').map(Number);
export const longDate = (iso) => { const [y, m, d] = parts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; };
export const monthYear = (iso) => { const [y, m] = parts(iso); return `${MONTHS[m - 1]} ${y}`; };
export const yearOf = (iso) => parts(iso)[0];
export function today() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/** Fotoğrafın altında yazan metin. kind 'age': "3 yaşında", 'elapsed': "3 yıl sonra". */
export function photoLabel(date, index, start, kind) {
  if (!date) return { main: `${index + 1}. fotoğraf`, relative: false };
  if (start) {
    const [y, m, d] = parts(date);
    const [sy, sm, sd] = parts(start);
    const months = (y - sy) * 12 + (m - sm) - (d < sd ? 1 : 0);
    if (months >= 0) {
      const years = Math.floor(months / 12);
      const main = kind === 'elapsed'
        ? months < 1 ? 'Başlangıç' : months < 24 ? `${months} ay sonra` : `${years} yıl sonra`
        : months < 1 ? 'Yeni doğan' : months < 24 ? `${months} aylık` : `${years} yaşında`;
      return { main, relative: true };
    }
  }
  return { main: monthYear(date), relative: false };
}

export const sortPhotos = (list) => [
  ...list.filter((p) => p.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
  ...list.filter((p) => !p.date),
];
