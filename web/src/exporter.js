import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { call } from './bridge.js';
import { loadFull } from './photos.js';
import { Renderer, W } from './renderer.js';
import { makeCanvas } from './util.js';

const FPS = 30;
const CHUNK = 768 * 1024; // 3'ün katı: parçalar ayrı ayrı base64'e çevrilebilir

export class Cancelled extends Error {}

const pause = () => new Promise((r) => setTimeout(r));

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Filmi kare kare çizip MP4 olarak telefona yazar, dosya adresini döndürür. */
export async function exportFilm(album, film, { plus, onProgress, signal }) {
  const width = plus ? 1080 : 720, height = (width * 16) / 9, bitrate = plus ? 12e6 : 6e6;
  if (typeof VideoEncoder === 'undefined' || !(await canEncodeVideo('avc', { width, height, bitrate }))) {
    throw new Error('Bu telefon video kaydını desteklemiyor. Sistem güncellemesi gerekebilir.');
  }
  const canvas = makeCanvas(width, height), r = new Renderer(canvas, { height: (W * 16) / 9, scale: width / W });
  r.setAlbum(album);
  const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();
  const frames = Math.round(film.duration * FPS), [slow] = film.parts;
  try {
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) throw new Cancelled();
      const t = i / FPS;
      // Yavaş bölüm ve kapanış net fotoğraf ister, hızlı bölümde küçük görüntü yeter.
      if (i % 5 === 0) {
        for (const k of film.upcoming(t)) {
          const p = album.photos[k];
          if (!r.hasSharpPage(p) || (t >= slow && !r.fulls.has(p))) {
            try { r.setFull(p, await loadFull(p), 6); } catch { /* dosya okunamadıysa küçük görüntü kalır */ }
          }
        }
      }
      film.draw(r, t);
      if (!plus) r.watermark(film.isDark(t));
      await source.add(t, 1 / FPS);
      if (i % 6 === 0) { onProgress((i / frames) * 0.94); await pause(); }
    }
    await output.finalize();
  } catch (e) {
    if (output.state !== 'finalized') await output.cancel().catch(() => {});
    throw e;
  } finally {
    r.dispose();
  }
  const bytes = new Uint8Array(target.buffer);
  await call('videoBegin');
  for (let i = 0; i < bytes.length; i += CHUNK) {
    if (signal.aborted) throw new Cancelled();
    await call('videoChunk', { data: toBase64(bytes.subarray(i, i + CHUNK)) });
    onProgress(0.94 + 0.06 * Math.min(1, (i + CHUNK) / bytes.length));
  }
  return call('videoEnd', { name: album.name });
}
