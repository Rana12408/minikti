import { call } from './bridge.js';
import { makeCanvas } from './util.js';

// Küçük görüntüler açık takvim için bellekte durur. Büyükleri yalnızca gerektiğinde
// telefondan okunur, böylece yüzlerce fotoğrafta bellek taşmaz.
const THUMB_BATCH = 24;
const toBlob = async (b64) => (await fetch(`data:image/jpeg;base64,${b64}`)).blob();

export async function decode(b64) {
  const bmp = await createImageBitmap(await toBlob(b64));
  return bmp;
}

export async function loadThumbs(photos, onProgress) {
  const todo = photos.filter((p) => !p.thumb);
  for (let i = 0; i < todo.length; i += THUMB_BATCH) {
    const batch = todo.slice(i, i + THUMB_BATCH);
    const data = await call('thumbs', { ids: batch.map((p) => p.id) });
    await Promise.all(batch.map(async (p, k) => {
      try {
        const blob = await toBlob(data[k]);
        const bmp = await createImageBitmap(blob);
        const c = makeCanvas(bmp.width, bmp.height);
        c.getContext('2d').drawImage(bmp, 0, 0);
        bmp.close();
        p.thumb = c;
        p.url = URL.createObjectURL(blob);
      } catch {
        p.missing = true;
      }
    }));
    onProgress?.(Math.min(1, (i + batch.length) / todo.length));
  }
}

export function releasePhotos(photos) {
  for (const p of photos) {
    if (p.url) URL.revokeObjectURL(p.url);
    p.thumb = p.url = null;
  }
}

export const loadFull = async (p) => decode(await call('photo', { id: p.id }));
