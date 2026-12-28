const KAYNAK=[[1, "panli54", "Dog74", "https://www.flickr.com/photos/53911972@N03/4989528058"], [2, "snuzzy", "If I Didn't Have Dogs", "https://www.flickr.com/photos/snuzzy/2582459679"], [3, "eric.surfdude", "IMGP8138", "https://www.flickr.com/photos/ericsurfdude/10045765544"], [4, "jljohnstone", "Mid-blink", "https://www.flickr.com/photos/jljohnstone/6289467"], [5, "Bill Young", "cooper_day1-5", "https://www.flickr.com/photos/by_photo/8567991824"], [6, "Laura", "Ruby the puppy", "https://www.flickr.com/photos/tigergirl/180149073"], [8, "Todd Carpenter", "The puppy fur is almost gone", "https://www.flickr.com/photos/denmod/2848816090"], [11, "Davidlohr Bueso", "Untitled", "https://www.flickr.com/photos/daverugby83/14372938228"], [14, "Ron Bulovs", "&quot;You called?&quot;", "https://www.flickr.com/photos/ironink/4444593944"], [18, "hf lee", "IMG_3292", "https://www.flickr.com/photos/130958229@N08/15969200113"], [22, "Mihai Bojin", "Kiki", "https://www.flickr.com/photos/mihaibojin/5397618283"], [28, "卡酷咩kakumei", "amazing golden", "https://www.flickr.com/photos/pinyee/309973489"], [33, "Nacho", "Mascotas", "https://www.flickr.com/photos/gonmi/8602767389"], [38, "Erna-Louisa", "Standing shaved Pablo", "https://www.flickr.com/photos/erna-louisa/16442699456"], [44, "Alonso Romero", "Honey greñitas", "https://www.flickr.com/photos/blooey/6906373891"], [50, "Johann Garces", "Bromley", "https://www.flickr.com/photos/johannmg/7133781343"], [57, "Viaggio Routard", "In vacanza con il cane: da Campeggi.com una selezione dei campeggi Pet Friendly", "https://www.flickr.com/photos/viaggioroutard/18040999070"], [64, "localpups", "golden-retriever-164221_1280", "https://www.flickr.com/photos/133374862@N02/19885581324"], [71, "Robert &amp; Pat Rogers", "20120623-20120623-PLR_9627.jpg", "https://www.flickr.com/photos/kasilof/7606717422"], [79, "animal_freak2435", "Gideon the Golden Retriever", "https://www.flickr.com/photos/29211141@N00/341084946"], [86, "egrego2", "Smirk or Smile?", "https://www.flickr.com/photos/65389884@N06/6336462877"], [94, "Audrey", "Sammy", "https://www.flickr.com/photos/audreyjm529/283585660"], [101, "Steven Saus", "Because she looks like this is why we forgive SO much mischief....", "https://www.flickr.com/photos/uriel1998/15413648199"], [109, "Sonja Lovas", "Our sweet Golden Retriever", "https://www.flickr.com/photos/sonjalovas/4500679700"], [118, "James", "Happy Furry Friday!!!", "https://www.flickr.com/photos/71217725@N00/3063638"], [126, "Bob Haarmans", "Buffy", "https://www.flickr.com/photos/rhaarmans/5070007486"]];
// Telefonun yerine geçen deneme köprüsü: fotoğraflar sayfanın yanındaki örnekler, hiçbir şey kalıcı değil.
(() => {
  const store = new Map(), samples = KAYNAK.map((s, i) => ({ id: `s${i}`, age: s[0], file: `foto/${String(i + 1).padStart(2, '0')}.jpg` }));
  const b64 = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob); });
  const read = async (id) => {
    if (!store.has(id)) store.set(id, await b64(await (await fetch(samples.find((s) => s.id === id).file)).blob()));
    return store.get(id);
  };
  const date = (months, i) => { const d = new Date(2016, 2 + months, 14 + (i % 12)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const state = { calendars: [{ id: 'pati', name: 'Pati', start: '2016-03-10', kind: 'age', photos: samples.map((s, i) => ({ id: s.id, date: date(s.age, i) })) }], current: 'pati' };
  let n = 0;
  const shrink = async (file) => {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = bmp.width * s; c.height = bmp.height * s;
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const id = `u${++n}`; store.set(id, c.toDataURL('image/jpeg', 0.85).split(',')[1]);
    return id;
  };
  const NOT_HERE = 'Video kaydetme ve gönderme, telefona kurulan sürümde çalışır.';
  const ops = {
    load: () => ({ state, price: '2,99 $' }), save: () => null, ready: () => null, awake: () => null, exit: () => null,
    thumbs: ({ ids }) => Promise.all(ids.map(read)), photo: ({ id }) => read(id), remove: () => null,
    addPhoto: ({ data }) => { const id = `u${++n}`; store.set(id, data); return id; },
    camera: () => read(samples.at(-2).id),
    pick: () => new Promise((ok) => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true });
      input.oncancel = () => ok(null);
      input.onchange = async () => {
        const photos = []; let failed = 0;
        for (const f of input.files) {
          try { const d = new Date(f.lastModified); photos.push({ id: await shrink(f), date: d.toISOString().slice(0, 10) }); } catch { failed++; }
        }
        ok({ photos, failed });
      };
      input.click();
    }),
    buyPlus: () => true,
    videoBegin: () => null, videoChunk: () => null, videoEnd: () => 'demo', saveVideo: () => { throw new Error(NOT_HERE); }, shareVideo: () => { throw new Error(NOT_HERE); },
  };
  window.ReactNativeWebView = { postMessage: (raw) => { const { id, op, args } = JSON.parse(raw); new Promise((ok) => ok(ops[op](args))).then((data) => window.__fromNative({ id, data: data ?? null }), (e) => window.__fromNative({ id, error: e.message })); } };
  window.__demo = KAYNAK;
})();
