// Fase 1: pakai WebP sibling di HTML statis, tambah width/height, lazy + decoding.
// Script klasik yang bisa dijalankan ulang; hanya menyentuh atribut <img>.
import { readFile, writeFile, stat } from 'node:fs/promises';
import sharp from 'sharp';

const pages = [
  'index.html', 'shop.html', 'product-detail.html', 'cart.html', 'cara-order.html',
  'bulk-order.html', 'cover.html', 'link.html', 'lp-8blok.html', 'lp-hafazan.html',
  'personalize.html', 'pesanan-saya.html', 'reseller.html', 'thank-you.html',
];
const eagerHints = ['hero', 'banner_desktop', 'kaligrafi', 'main-image', 'og-default'];

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

let changedTags = 0, webpSwaps = 0, dims = 0, lazy = 0;
for (const page of pages) {
  let html = await readFile(page, 'utf8');
  const out = await (async () => {
    let acc = html;
    for (const m of [...html.matchAll(/<img\b[^>]*>/gi)].reverse()) {
      let tag = m[0];
      const srcM = tag.match(/\bsrc\s*=\s*"([^"]+)"/i);
      if (!srcM || !srcM[1] || srcM[1].includes('${')) continue;
      const orig = srcM[1].replace(/^\//, '');
      let src = orig;
      if (/\.(jpe?g|png)$/i.test(src)) {
        const webp = src.replace(/\.(jpe?g|png)$/i, '.webp');
        if (await exists(webp)) { src = webp; webpSwaps++; }
      }
      if (src !== orig) tag = tag.replace(srcM[0], srcM[0].replace(orig, src));

      if (!/\balt\s*=/.test(tag)) tag = tag.replace(/<img\b/i, '<img alt=""');

      if (/\.(jpe?g|png|webp)$/i.test(src) && (await exists(src))) {
        if (!/\bwidth\s*=/.test(tag) || !/\bheight\s*=/.test(tag)) {
          const meta = await sharp(src, { failOn: 'none' }).metadata();
          if (meta.width && meta.height) {
            if (!/\bwidth\s*=/.test(tag)) tag = tag.replace(/<img\b/i, `<img width="${meta.width}"`);
            if (!/\bheight\s*=/.test(tag)) tag = tag.replace(/<img\b/i, `<img height="${meta.height}"`);
            dims++;
          }
        }
      }

      const isEager = eagerHints.some(x => tag.toLowerCase().includes(x));
      if (!isEager && !/\bloading\s*=/.test(tag)) {
        tag = tag.replace(/<img\b/i, '<img loading="lazy"');
        lazy++;
      }
      if (!/\bdecoding\s*=/.test(tag)) tag = tag.replace(/<img\b/i, '<img decoding="async"');
      if (tag !== m[0]) {
        acc = acc.slice(0, m.index) + tag + acc.slice(m.index + m[0].length);
        changedTags++;
      }
    }
    return acc;
  })();
  if (out !== html) await writeFile(page, out);
}
console.log({ pages: pages.length, changedTags, webpSwaps, dims, lazy });
