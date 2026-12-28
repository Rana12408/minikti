// Uygulamanın Astryx'ten bağımsız yarısı: veriler, takvim çizimi, film ve kayıt.
// Ekranlar (screens.jsx) buradaki hali okur, değişiklikleri buradaki işlevlerle yapar.
import { PI, clamp, ease, longDate, photoLabel, sortPhotos, today } from '../../web/src/util.js';
import { call, on } from '../../web/src/bridge.js';
import { decode, loadFull, loadThumbs, releasePhotos } from '../../web/src/photos.js';
import { Renderer, W } from '../../web/src/renderer.js';
import { Film } from '../../web/src/film.js';
import { Cancelled, exportFilm } from '../../web/src/exporter.js';

export const MIN_PHOTOS = 4;
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DRAWN = ['cal', 'film', 'plus', 'hello']; // arkasında çizim görünen ekranlar

/** Ekranların okuduğu hal. Yalnızca set() ile değişir. */
let view = {
  phase: 'loading', loaded: 0, screen: 'hello', sheet: null, editing: null, photo: null,
  page: 0, calendars: [], album: null, filmSettings: { slow: 2, fast: 4, skipFast: reduceMotion }, plus: false, price: '2,99 $',
  playing: false, ended: false, exporting: null, revision: 0,
};
const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getView = () => view;
function set(patch) { view = { ...view, ...patch }; listeners.forEach((fn) => fn()); }

let notify = () => {};
export const onNotice = (fn) => { notify = fn; };
export const nameOf = (c) => c?.name || 'Bizim takvim';

function save() {
  const { calendars, album, filmSettings, plus } = view;
  const plain = {
    calendars: calendars.map(({ id, name, start, kind, photos }) => ({ id, name, start, kind, photos: photos.map((p) => ({ id: p.id, date: p.date })) })),
    current: album?.id ?? null, film: filmSettings, plus,
  };
  call('save', { state: plain }).catch(() => notify('Değişiklik kaydedilemedi. Telefonda yer kalmamış olabilir.', 'error'));
}

// ---- çizim alanı ----
let renderer, canvas, film, under, safeBottom = 0;
let position = 0, anim = null, drag = null;
let time = 0, lastFrame = 0, warmAt = 0;
const filmListeners = new Set();
/** Film çubuğu her karede değişir; React'i her karede çizdirmemek için ayrı dinlenir. */
export const onFilmFrame = (fn) => { filmListeners.add(fn); return () => filmListeners.delete(fn); };
export const setUnder = (el) => { under = el; if (el && view.screen === 'cal') relayout(); };

const lastPage = () => view.album.photos.length;

function refresh() {
  const { album } = view;
  album.photos.forEach((p, i) => {
    const label = photoLabel(p.date, i, album.start, album.kind);
    if (p.label?.main !== label.main) renderer.pages.delete(p);
    p.label = label;
  });
  renderer.setAlbum(album);
  film = new Film(album.photos, view.filmSettings);
  position = clamp(position, 0, album.photos.length);
  set({ revision: view.revision + 1 });
}

async function open(next, onProgress) {
  if (view.album && view.album !== next) { releasePhotos(view.album.photos); renderer.dispose(); }
  await loadThumbs(next.photos, onProgress);
  set({ album: next });
  refresh();
}

const loading = new Set();
function sharpen(indexes) {
  const owner = view.album;
  for (const i of indexes) {
    const p = owner.photos[i];
    if (!p || loading.has(p) || renderer.hasSharpPage(p) || p.missing) continue;
    loading.add(p);
    loadFull(p).then((bmp) => {
      if (view.album !== owner) return bmp.close();
      renderer.setFull(p, bmp);
      if (view.screen === 'cal' && !anim && !drag) drawCalendar();
      else if (view.screen === 'film' && !view.playing) drawFilm();
    }).catch(() => { p.missing = true; }).finally(() => loading.delete(p));
  }
}

function drawCalendar() {
  if (!under) return;
  renderer.begin();
  renderer.layout('cal', (under.offsetHeight * W) / canvas.clientWidth - renderer.safe);
  const i = Math.floor(position + 1e-6), f = position - i;
  if (f > 0.001) renderer.calendar(Math.min(i + 1, lastPage()), [[i, f * PI]]);
  else renderer.calendar(Math.min(i, lastPage()));
  const page = clamp(Math.round(position), 0, lastPage());
  if (page !== view.page) set({ page });
  sharpen([page, page + 1, page - 1]);
}

function panel() {
  const stub = view.album || { name: '', start: '', kind: 'age', photos: [] };
  if (!view.album) renderer.setAlbum(stub);
  renderer.begin(); renderer.layout('panel');
  const n = stub.photos.length;
  renderer.calendar(n ? Math.min(18, n - 1) : 0, n > 1 ? [[1, 0.62]] : []);
}

function drawFilm() {
  film.draw(renderer, time);
  filmListeners.forEach((fn) => fn(time, film));
}

function fitCanvas() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  renderer.resize(Math.round(clamp((W * h) / w, 1240, 1780)));
  renderer.setSafeArea(Math.round((safeBottom * renderer.H) / h));
}
function relayout() {
  if (view.phase !== 'ready' || !DRAWN.includes(view.screen)) return;
  fitCanvas();
  if (view.screen === 'cal') drawCalendar(); else if (view.screen === 'film') drawFilm(); else panel();
}

export function flyTo(to, duration) {
  to = clamp(to, 0, lastPage());
  if (reduceMotion) { position = to; anim = null; drawCalendar(); return; }
  anim = { from: position, to, at: 0, duration: duration || clamp(0.42 + 0.09 * Math.abs(to - position), 0.45, 1.6) };
}

function loop(now) {
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
  if (view.playing && view.screen === 'film') {
    lastFrame = now; time = Math.min(film.duration, time + dt);
    drawFilm();
    if (time >= film.duration) set({ playing: false, ended: true });
    if (now - warmAt > 400) { warmAt = now; sharpen(film.upcoming(time)); }
  } else if (anim && view.screen === 'cal') {
    lastFrame = now; anim.at += dt;
    const v = clamp(anim.at / anim.duration), far = Math.abs(anim.to - anim.from) > 1.5;
    position = anim.from + (anim.to - anim.from) * (far ? ease(v) : 1 - (1 - v) ** 3);
    if (v >= 1) { position = anim.to; anim = null; lastFrame = 0; }
    drawCalendar();
  } else lastFrame = 0;
  requestAnimationFrame(loop);
}

function bindGestures() {
  canvas.addEventListener('pointerdown', (e) => {
    if (view.screen !== 'cal') return;
    anim = null;
    drag = { y: e.clientY, from: position, t: e.timeStamp, speed: 0, last: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dt = Math.max(1, e.timeStamp - drag.t), base = Math.round(drag.from);
    drag.speed = 0.6 * drag.speed + (0.4 * (drag.last - e.clientY)) / dt;
    drag.last = e.clientY; drag.t = e.timeStamp;
    position = clamp(clamp(drag.from + (drag.y - e.clientY) / (canvas.clientHeight * 0.5), base - 1, base + 1), 0, lastPage());
    drawCalendar();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const tap = Math.abs(drag.y - e.clientY) < 6, { speed, from } = drag;
    drag = null;
    if (tap) flyTo(Math.round(from) + (e.clientY > (canvas.clientHeight * renderer.top) / renderer.H ? 1 : -1), 0.7);
    else if (Math.abs(speed) > 0.35) flyTo(speed > 0 ? Math.floor(position) + 1 : Math.ceil(position) - 1, 0.4);
    else flyTo(Math.round(position), 0.4);
  });
  canvas.addEventListener('pointercancel', () => { if (drag) { drag = null; flyTo(Math.round(position)); } });
  canvas.addEventListener('click', () => { if (view.screen === 'film') togglePlay(); });
}

// ---- ekranlar ----
export function show(screen, patch) {
  if (screen === 'cal' && !view.album) screen = 'hello';
  anim = null; drag = null;
  if (screen === 'cal') position = view.album ? clamp(Math.round(position), 0, lastPage()) : 0;
  set({ screen, sheet: null, playing: false, ...patch });
  canvas.style.visibility = DRAWN.includes(screen) ? 'visible' : 'hidden';
  if (screen === 'film') { fitCanvas(); seek(0); } else relayout();
}
export function openSheet(sheet, patch) {
  if (view.screen === 'film') seek(time, false);
  set({ sheet, ...patch });
}
export const closeSheet = () => set({ sheet: null });
export const startForm = (editing) => show('form', { editing });

/** Uygulamanın geri gitme kuralı: Android geri tuşu ve ekranlardaki geri düğmesi aynı yolu izler. */
export function back() {
  if (view.exporting) return view.exporting.controller.abort();
  if (view.sheet) return closeSheet();
  if (view.screen === 'cal' || view.screen === 'hello') return call('exit');
  if (view.screen === 'share') return show('film');
  if (view.screen === 'form' && view.editing) return show('photos');
  show('cal');
}

// ---- film ----
export function seek(to, play = true) {
  time = clamp(to, 0, film.duration); lastFrame = 0;
  set({ playing: play, ended: time >= film.duration });
  sharpen(film.upcoming(time)); drawFilm();
}
export const togglePlay = () => (view.playing ? seek(time, false) : seek(view.ended ? 0 : time));
export const seekShare = (share) => seek(share * film.duration, false);
export function setFilm(patch) {
  const filmSettings = { ...view.filmSettings, ...patch };
  film = new Film(view.album.photos, filmSettings);
  time = Math.min(time, film.duration);
  set({ filmSettings });
  if (view.screen === 'film') drawFilm();
  save();
}
export const filmLength = () => film?.duration ?? 0;

// ---- takvimler ----
export async function openCalendar(calendar) {
  closeSheet();
  if (calendar !== view.album) await open(calendar);
  position = 0; show('cal'); save();
  flyTo(calendar.photos.length - 1, 1.6);
}
export const newCalendar = () => (view.plus || !view.calendars.length ? startForm(null) : show('plus'));

export async function saveCalendar({ name, start, kind, photos }) {
  const { editing } = view;
  const list = editing ? editing.photos : photos;
  start ||= kind === 'elapsed' ? list.find((p) => p.date)?.date || '' : '';
  if (editing) {
    Object.assign(editing, { name: name.trim(), start, kind });
    refresh(); show('cal'); save();
    return;
  }
  const calendar = { id: `t${Date.now()}`, name: name.trim(), start, kind, photos };
  set({ calendars: [calendar, ...view.calendars] });
  await open(calendar);
  position = 0; show('cal'); save();
  flyTo(photos.length - 1, 2);
}

export async function deleteCalendar() {
  const gone = view.editing, calendars = view.calendars.filter((c) => c !== gone);
  releasePhotos(gone.photos); renderer.dispose();
  set({ calendars, album: null });
  if (calendars[0]) await open(calendars[0]);
  position = 0; show('cal', { editing: null }); save();
  call('remove', { ids: gone.photos.map((p) => p.id) });
}

// ---- fotoğraflar ----
let pickProgress = null;
on('pickProgress', ({ done, total }) => pickProgress?.(done, total));
export async function pickPhotos(progress) {
  pickProgress = progress;
  try {
    const result = await call('pick');
    if (!result) return null;
    const photos = result.photos.map(({ id, date }) => ({ id, date }));
    await loadThumbs(photos);
    if (result.failed) notify(`${result.failed} fotoğraf açılamadı.`, 'error');
    return sortPhotos(photos);
  } catch {
    notify('Fotoğraflar alınamadı. Tekrar dener misin?', 'error');
    return null;
  } finally { pickProgress = null; }
}
export function discard(photos) {
  if (!photos.length) return;
  releasePhotos(photos); call('remove', { ids: photos.map((p) => p.id) });
}
export async function addPhotos() {
  const added = await pickPhotos();
  if (!added?.length) return;
  view.album.photos = sortPhotos([...view.album.photos, ...added]);
  refresh(); save();
  notify(`${added.length} fotoğraf eklendi`);
}
export function setPhotoDate(photo, date) {
  if (!date) return;
  photo.date = date;
  view.album.photos = sortPhotos(view.album.photos);
  renderer.forget(photo); refresh(); save();
}
export const warnMinimum = () => notify(`Film için en az ${MIN_PHOTOS} fotoğraf kalmalı.`, 'error');
export function removePhoto(photo) {
  view.album.photos = view.album.photos.filter((p) => p !== photo);
  renderer.forget(photo); releasePhotos([photo]);
  closeSheet(); refresh(); save();
  call('remove', { ids: [photo.id] });
}
export function showInCalendar(photo) {
  const i = view.album.photos.indexOf(photo);
  position = Math.max(0, i - 1); show('cal'); flyTo(i, 0.8);
}

/** Takvimde açık sayfanın başlığı ve alt satırı. */
export function pageText({ album, page }) {
  const p = album.photos[page];
  const label = p ? p.label : photoLabel(today(), page, album.start, album.kind);
  return {
    photo: p,
    title: label.relative ? `${nameOf(album)}, ${label.main.toLocaleLowerCase('tr')}` : nameOf(album),
    detail: p ? (p.date ? longDate(p.date) : label.main) : 'Aynı köşe, bir fotoğraf daha',
  };
}

// ---- aynı yerden çekim ----
export async function takePhoto() {
  const last = view.album.photos.at(-1);
  let taken;
  try { taken = await call('camera', { id: last.id }); } catch { return notify('Kamera açılamadı. İzni telefon ayarlarından verebilirsin.', 'error'); }
  if (!taken) return;
  const shot = await decode(taken);
  const reference = await loadFull(last).catch(() => last.thumb);
  show('align', { shot, reference, revision: view.revision + 1 });
}
export async function keepShot(shotCanvas) {
  try {
    const id = await call('addPhoto', { data: shotCanvas.toDataURL('image/jpeg', 0.88).split(',')[1] });
    const photo = { id, date: today() };
    await loadThumbs([photo]);
    view.album.photos = sortPhotos([...view.album.photos, photo]);
    refresh(); save(); showInCalendar(photo);
    notify('Bugünün fotoğrafı takvimde');
  } catch { notify('Fotoğraf kaydedilemedi. Telefonda yer kalmamış olabilir.', 'error'); }
}

// ---- kaydet, paylaş, Plus ----
export function drawPoster(target) {
  const r = new Renderer(document.createElement('canvas'), { height: 1300, scale: 1 });
  r.setAlbum(view.album); r.begin(); r.layout('film'); r.finale(9, 3.4);
  const k = target.getContext('2d');
  k.imageSmoothingQuality = 'high'; k.drawImage(r.canvas, 0, 0, target.width, target.height);
}
let ready = null; // aynı film ikinci kez hazırlanmaz
async function makeVideo() {
  if (window.__demo) { notify('Video kaydetme ve gönderme, telefona kurulan sürümde çalışır.'); return null; }
  const { album, filmSettings, plus } = view;
  const key = JSON.stringify([album.name, album.start, album.kind, filmSettings, plus, album.photos.map((p) => [p.id, p.date])]);
  if (ready?.key === key) return ready.uri;
  const controller = new AbortController();
  set({ exporting: { controller, progress: 0 } });
  call('awake', { on: true });
  try {
    const uri = await exportFilm(album, film, { plus, signal: controller.signal, onProgress: (v) => set({ exporting: { controller, progress: Math.round(v * 100) } }) });
    ready = { key, uri };
    return uri;
  } catch (e) {
    if (e instanceof Cancelled) notify('Kayıt iptal edildi'); else notify(e.message || 'Film kaydedilemedi.', 'error');
    return null;
  } finally { set({ exporting: null }); call('awake', { on: false }); }
}
export const cancelExport = () => view.exporting?.controller.abort();
export async function saveVideo() {
  const uri = await makeVideo();
  if (!uri) return;
  try {
    if (await call('saveVideo', { uri })) notify('Film galerine kaydedildi');
    else notify('Kaydetmek için galeri iznini vermen gerekiyor.', 'error');
  } catch (e) { notify(e.message || 'Film galeriye kaydedilemedi.', 'error'); }
}
export async function shareVideo() {
  const uri = await makeVideo();
  if (uri) await call('shareVideo', { uri }).catch((e) => notify(e.message || 'Paylaşma ekranı açılamadı.', 'error'));
}
export async function buyPlus() {
  try {
    if (!(await call('buyPlus'))) return;
    set({ plus: true }); save(); notify('Minikti Plus açıldı');
  } catch (e) { notify(e.message || 'Satın alma tamamlanamadı.', 'error'); }
}

// ---- açılış ----
on('back', back);
on('pause', () => { if (view.screen === 'film' && view.playing) seek(time, false); });
on('insets', ({ top, bottom }) => {
  document.documentElement.style.setProperty('--safe-top', `${top}px`);
  document.documentElement.style.setProperty('--safe-bottom', `${bottom}px`);
  safeBottom = bottom; relayout();
});

export async function start(element) {
  canvas = element;
  renderer = new Renderer(canvas, { height: 1600, scale: 1.25 });
  bindGestures();
  new ResizeObserver(relayout).observe(canvas);
  try {
    const [stored] = await Promise.all([
      call('load'),
      document.fonts.load('400 60px Comforter', 'Ağış'),
      document.fonts.load('600 30px "Instrument Sans"', 'Ağış'),
      document.fonts.load('400 30px "Instrument Sans"', 'Ağış'),
    ]);
    const { calendars = [], current, film: speed, plus = false } = stored.state || {};
    set({ calendars, plus, price: stored.price || view.price, filmSettings: { ...view.filmSettings, ...speed } });
    const calendar = calendars.find((c) => c.id === current) || calendars[0];
    if (calendar) {
      await open(calendar, (v) => set({ loaded: Math.round(v * 100) }));
      position = Math.max(0, calendar.photos.length - 3);
    }
    set({ phase: 'ready' });
    show('cal');
    if (calendar) flyTo(calendar.photos.length - 1, 1.2);
    requestAnimationFrame(loop);
  } catch (e) { console.error(e); set({ phase: 'failed' }); }
  call('ready');
}
