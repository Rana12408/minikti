// Sayfayı telefon yerine Chrome'da, sahte bir köprüyle uçtan uca dener. Kullanım: npm test [fotoğraf klasörü]
import { chromium } from 'playwright-core';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import page from '../../src/web-page.generated.js';

const dir = process.env.PHOTOS || new URL('../../web-astryx/demo/foto', import.meta.url).pathname;
const out = process.env.OUT || '/tmp/minikti-test';
await mkdir(out, { recursive: true });
const files = (await readdir(dir)).filter((f) => f.endsWith('.jpg')).sort();
const store = new Map();
let saved = null, video = [], shots = 0, failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'TAMAM' : 'HATA '} ${name}`); if (!ok) failures++; };

const addPhoto = async (i) => { const id = randomUUID(); store.set(id, (await readFile(`${dir}/${files[i % files.length]}`)).toString('base64')); return id; };
const ops = {
  load: () => ({ state: saved, price: '2,99 $' }),
  save: ({ state }) => { saved = structuredClone(state); return null; },
  thumbs: ({ ids }) => ids.map((id) => store.get(id) ?? null),
  photo: ({ id }) => store.get(id),
  remove: ({ ids }) => { ids.forEach((id) => store.delete(id)); return null; },
  addPhoto: ({ data }) => { const id = randomUUID(); store.set(id, data); return id; },
  pick: async () => ({ photos: await Promise.all(files.map(async (_, i) => ({ id: await addPhoto(i), date: `${2016 + Math.floor(i * 10 / files.length)}-0${1 + (i % 9)}-14` }))), failed: 0 }),
  camera: async () => (await readFile(`${dir}/${files.at(-2)}`)).toString('base64'),
  videoBegin: () => { video = []; return null; },
  videoChunk: ({ data }) => { video.push(Buffer.from(data, 'base64')); return null; },
  videoEnd: async () => { await writeFile(`${out}/film.mp4`, Buffer.concat(video)); return 'file:///film.mp4'; },
  saveVideo: () => true, shareVideo: () => null, awake: () => null, buyPlus: () => true, confirm: () => true, exit: () => null, ready: () => null,
};

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.exposeFunction('__op', async (op, args) => { if (!ops[op]) throw new Error(`Bilinmeyen istek: ${op}`); return (await ops[op](args)) ?? null; });
await context.addInitScript(() => {
  window.ReactNativeWebView = { postMessage: (raw) => { const { id, op, args } = JSON.parse(raw); window.__op(op, args).then((data) => window.__fromNative({ id, data }), (e) => window.__fromNative({ id, error: e.message })); } };
});
await context.route('https://minikti.localhost/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: page }));
const p = await context.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const open = async () => {
  await p.goto('https://minikti.localhost/'); await p.waitForSelector('#load', { state: 'detached' });
  await p.evaluate(() => window.__fromNative({ event: 'insets', data: { top: 47, bottom: 34 } }));
};
const shot = async (name) => { await p.waitForTimeout(350); await p.screenshot({ path: `${out}/${String(++shots).padStart(2, '0')}-${name}.png` }); };
const seek = (share) => p.getByLabel('Filmde konum').evaluate((e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v * 1000); e.dispatchEvent(new Event('input', { bubbles: true })); }, share);

const btn = (name, exact = false) => p.getByRole('button', { name, exact }).filter({ visible: true }).first();
const wait = (ms = 500) => p.waitForTimeout(ms);
const dateBox = (name) => p.getByRole('combobox', { name }).or(p.getByRole('textbox', { name })).first();
const enterDate = async (name, value) => { const box = dateBox(name); await box.fill(value); await box.press('Tab'); await wait(200); };
const title = () => p.locator('#under h2').textContent();
p.setDefaultTimeout(8000);

await open();
check('ilk açılışta karşılama ekranı', await p.getByRole('button', { name: 'İlk takvimini yap' }).isVisible()); await shot('karsilama');
await btn('İlk takvimini yap').click(); await p.getByLabel('Başlık').fill('Pati'); await enterDate(/Doğum tarihi/, '2016-01-02');
check('fotoğraf seçilmeden oluşturulamaz', (await btn('Takvimi oluştur').getAttribute('aria-disabled')) === 'true' || await btn('Takvimi oluştur').isDisabled());
await p.locator('.astryx-clickable-card').click(); await p.getByText(`${files.length} fotoğraf seçildi`).waitFor(); await shot('yeni');
await btn('Takvimi oluştur').click(); await wait(2800); await shot('takvim');
check('takvim telefona kaydedildi', saved?.calendars.length === 1 && saved.calendars[0].photos.length === files.length && saved.calendars[0].start === '2016-01-02');
check(`başlıkta yaş yazıyor (${await title()})`, /^Pati, \d+ yaşında$/.test(await title()));

await btn('Bütün fotoğraflar').click(); await wait(); await shot('fotograflar');
const cards = p.locator('.astryx-clickable-card');
const openCard = async () => { await cards.first().click({ position: { x: 20, y: 20 } }); await wait(700); };
const before = await cards.count();
await openCard(); await btn('Çıkar', true).click(); await wait(); await p.getByRole('alertdialog').getByRole('button', { name: 'Çıkar' }).click(); await wait(800);
check('fotoğraf çıkarma', (await cards.count()) === before - 1 && saved.calendars[0].photos.length === before - 1);
await openCard(); await enterDate('Çekim tarihi', '2026-12-01'); await wait();
check('tarih değişince sıra değişiyor', saved.calendars[0].photos.at(-1).date === '2026-12-01');
await btn('Takvimde aç').click(); await wait(1500);

await btn('Yeni fotoğraf çek').click(); await btn('Takvime ekle').waitFor(); await shot('hizala');
await btn('Takvime ekle').click(); await wait(1600);
check('çekilen fotoğraf eklendi', saved.calendars[0].photos.length === before);

await btn('Filmi izle').click(); await wait();
await btn('Duraklat').click();
for (const [name, at] of [['film-yavas', 0.27], ['film-hizli', 0.76], ['film-ip', 0.88], ['film-son', 0.92]]) { await seek(at); await shot(name); }
await btn('Hız ayarları').click(); await wait(700); await shot('hiz'); await btn('Bitti').click(); await wait(600);
await seek(1); await shot('film-bitti'); await btn('Kaydet, paylaş').click(); await wait(); await shot('paylas');
const began = Date.now();
await p.getByText('Videoyu kaydet').click(); await wait(1500); await shot('hazirlaniyor');
await p.getByText('Filmin hazırlanıyor').waitFor({ state: 'hidden', timeout: 280000 });
const size = Buffer.concat(video).length;
check(`film kaydedildi (${(size / 1e6).toFixed(1)} MB, ${((Date.now() - began) / 1000).toFixed(0)} sn)`, size > 1e6);
const chunks = video; await wait(); await p.getByText('Gönder', { exact: true }).click(); await wait();
check('aynı film ikinci kez hazırlanmıyor', chunks === video);

const back = () => p.evaluate(() => window.__fromNative({ event: 'back' }));
await back(); await wait(); await back(); await wait();
check('Android geri tuşu takvime döndürüyor', await btn('Takvimlerim').isVisible());
await btn('Takvimlerim').click(); await wait(700); await p.getByText('Yeni takvim').click(); await wait(700);
check('ikinci takvim Plus istiyor', await btn('ile aç').isVisible()); await shot('plus');
await btn('ile aç').click(); await wait(); check('Plus açıldı', saved.plus === true);
await open(); await wait(1800);
check('yeniden açılınca takvim yerinde', (await title()).startsWith('Pati'));
await btn('Bütün fotoğraflar').click(); await wait(); await btn('Takvimi düzenle').click(); await wait(); await shot('duzenle');
await btn('Takvimi sil').click(); await wait(600); await p.getByRole('alertdialog').getByRole('button', { name: 'Sil', exact: true }).click(); await wait(900);
check('takvim silindi, dosya kalmadı', (await btn('İlk takvimini yap').isVisible()) && store.size === 0);
check(`sayfa hatası yok ${errors.join(' | ')}`, !errors.length);
await browser.close();
process.exit(failures ? 1 : 0);
