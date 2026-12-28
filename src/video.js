import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

let file = null;

export function videoBegin() {
  file = new File(Paths.cache, 'minikti-film.mp4');
  if (file.exists) file.delete();
  file.create();
}

export const videoChunk = (data) => file.write(data, { encoding: 'base64', append: true });

export function videoEnd(name) {
  const safe = (name || 'film').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'film';
  const target = new File(Paths.cache, `Minikti-${safe}.mp4`);
  if (target.exists) target.delete();
  file.moveSync(target);
  file = target;
  return target.uri;
}

export async function saveVideo(uri) {
  const { granted } = await MediaLibrary.requestPermissionsAsync(true, []);
  if (!granted) return false;
  await MediaLibrary.Asset.create(uri);
  return true;
}

export const shareVideo = (uri) => Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: 'Filmi paylaş' });
