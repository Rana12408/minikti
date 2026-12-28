import * as ImagePicker from 'expo-image-picker';
import { discard, importPhoto } from './storage';

/** EXIF'teki "2019:05:14 10:22:01" değerini "2019-05-14" yapar. */
export function takenOn(exif) {
  const raw = exif?.DateTimeOriginal ?? exif?.DateTimeDigitized ?? exif?.['{Exif}']?.DateTimeOriginal ?? exif?.DateTime;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})/.exec(String(raw ?? ''));
  if (!m || +m[1] < 1900 || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export async function pickPhotos(onProgress) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 300, exif: true, quality: 1,
  });
  if (result.canceled) return null;
  const photos = [];
  let failed = 0;
  for (const [i, asset] of result.assets.entries()) {
    onProgress(i + 1, result.assets.length);
    try { photos.push({ id: await importPhoto(asset.uri), date: takenOn(asset.exif) }); } catch { failed++; }
    discard(asset.uri);
  }
  return { photos, failed };
}
