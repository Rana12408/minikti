import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Her şey uygulamanın kendi klasöründe: minikti.json + fotoğraf kopyaları
const root = new Directory(Paths.document, 'minikti');
const photosDir = new Directory(root, 'photos');
const thumbsDir = new Directory(root, 'thumbs');
const stateFile = new File(root, 'minikti.json');
const backupFile = new File(root, 'minikti.yedek.json');

const PHOTO_EDGE = 1400;
const THUMB_EDGE = 360;

const photoFile = (id) => new File(photosDir, `${id}.jpg`);
const thumbFile = (id) => new File(thumbsDir, `${id}.jpg`);

export function prepareFolders() {
  for (const d of [root, photosDir, thumbsDir]) if (!d.exists) d.create({ intermediates: true, idempotent: true });
}

async function readJson(file) {
  if (!file.exists) return null;
  try { return JSON.parse(await file.text()); } catch { return null; }
}

export const readState = async () => (await readJson(stateFile)) ?? (await readJson(backupFile));

// Yazmalar sıraya girer. Önce yedek yazılır: yazma yarıda kesilirse ikisinden biri sağlam kalır.
let queue = Promise.resolve();
export function writeState(state) {
  const text = JSON.stringify(state);
  const job = queue.then(async () => {
    await backupFile.write(text);
    await stateFile.write(text);
  });
  queue = job.catch(() => {});
  return job;
}

let counter = 0;
const newId = () => `f${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function resized(uri, edge, quality) {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = image;
  const long = Math.max(width, height);
  const result = long <= edge ? image
    : await ImageManipulator.manipulate(image).resize(width >= height ? { width: edge } : { height: edge }).renderAsync();
  const saved = await result.saveAsync({ format: SaveFormat.JPEG, compress: quality });
  if (result !== image) result.release();
  image.release();
  return new File(saved.uri);
}

/** Fotoğrafın küçültülmüş kopyasını saklar. Galerideki asıl dosyaya dokunmaz. */
export async function importPhoto(uri) {
  const id = newId();
  const photo = await resized(uri, PHOTO_EDGE, 0.85);
  await photo.move(photoFile(id));
  const thumb = await resized(photoFile(id).uri, THUMB_EDGE, 0.8);
  await thumb.move(thumbFile(id));
  return id;
}

export async function importBase64(data) {
  const temp = new File(Paths.cache, `${newId()}.jpg`);
  await temp.write(data, { encoding: 'base64' });
  try { return await importPhoto(temp.uri); } finally { discard(temp.uri); }
}

export const photoUri = (id) => photoFile(id).uri;
export const readPhoto = (id) => photoFile(id).base64();
export const readThumbs = (ids) => Promise.all(ids.map((id) => thumbFile(id).base64().catch(() => null)));

/** Uygulama klasörü dışındaki hiçbir dosyayı silmez. */
export function discard(uri) {
  if (![Paths.cache.uri, root.uri].some((dir) => uri.startsWith(dir))) return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* geçici dosyayı sistem temizler */ }
}

export function removePhotos(ids) {
  for (const id of ids) { discard(photoFile(id).uri); discard(thumbFile(id).uri); }
}

/** Hiçbir takvimde geçmeyen kopyaları siler (yarım kalan seçimlerden kalanlar). */
export function sweep(state) {
  const used = new Set((state?.calendars ?? []).flatMap((c) => c.photos.map((p) => p.id)));
  for (const f of photosDir.list()) {
    const id = f.name.replace(/\.jpg$/, '');
    if (!used.has(id)) removePhotos([id]);
  }
}
