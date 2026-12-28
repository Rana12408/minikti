// web-astryx/src → src/web-page.generated.js (telefon uygulamasının sayfası). `node build.mjs demo` tarayıcıda denenebilen sürümü demo/ içine yazar.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('.', import.meta.url);
const font = async (p) => `url(data:font/woff2;base64,${(await readFile(new URL(`../node_modules/${p}`, root))).toString('base64')}) format('woff2')`;
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122';
const LATIN_EXT = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0';
const faces = [];
for (const [range, set] of [[LATIN, 'latin'], [LATIN_EXT, 'latin-ext']]) {
  faces.push(`@font-face{font-family:Comforter;font-weight:400;src:${await font(`@fontsource/comforter/files/comforter-${set}-400-normal.woff2`)};unicode-range:${range}}`);
  faces.push(`@font-face{font-family:"Instrument Sans";font-weight:400 700;src:${await font(`@fontsource-variable/instrument-sans/files/instrument-sans-${set}-wght-normal.woff2`)};unicode-range:${range}}`);
}
const common = { bundle: true, minify: true, write: false, target: ['safari16.4', 'chrome114'], legalComments: 'none' };
const js = await build({ ...common, entryPoints: [new URL('src/main.jsx', root).pathname], format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } });
const css = async (p) => (await readFile(new URL(p, root), 'utf8'));
const style = faces.join('') + await css('../node_modules/@astryxdesign/core/dist/reset.css').catch(() => css('../node_modules/@astryxdesign/core/src/reset.css'))
  + await css('../node_modules/@astryxdesign/core/dist/astryx.css') + await css('src/app.css');
const script = js.outputFiles[0].text.replaceAll('</script', '<\\/script');
const demo = process.argv[2] === 'demo';
const mock = demo ? `<script>${await css('demo/mock.js')}</script>` : '';
const html = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<title>${demo ? 'Minikti Astryx denemesi' : 'Minikti'}</title>${demo ? `
<meta name="claude:search" content="Minikti adlı mobil uygulamanın Astryx tasarım sistemiyle hazırlanmış tıklanabilir denemesi. Örnek köpek fotoğraflarıyla duvar takvimi, yeni takvim formu, fotoğraf listesi, film ve Plus ekranları gezilebilir. Keten zemin, krem kâğıt, petrol yeşili.">` : ''}
<style>${style}</style></head><body>${mock}<div id="root"></div><script>${script}</script></body></html>`;
if (demo) await writeFile(new URL('demo/app.html', root), html);
else await writeFile(new URL('../src/web-page.generated.js', root), `// npm run build:web ile üretilir, elle değiştirme.\nexport default ${JSON.stringify(html)};\n`);
console.log(`Sayfa hazır: ${(html.length / 1024).toFixed(0)} KB`);
