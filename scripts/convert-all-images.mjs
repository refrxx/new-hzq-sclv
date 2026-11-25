// Fase 1: konversi SEMUA gambar raster di img/ ke WebP sibling.
// File asli JPG/PNG sengaja dipertahankan: api/og.js membaca path dari
// catalog.js dan satori tidak mendukung WebP. Browser memakai .webp lewat
// helper HQ_CATALOG.assetSrc() / atribut src di HTML.
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Gambar yang sudah punya derivative WebP hasil optimize-images.mjs.
const SKIP = new Set(['hero.png', 'hero-mobile.png', 'banner_desktop.jpg']);
const MAX_LIMIT = 150 * 1024;
const HERO_LIMIT = 100 * 1024;

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (/\.(jpe?g|png)$/i.test(e.name) && !SKIP.has(e.name)) out.push(p);
  }
  return out;
}

async function convert(src) {
  const out = src.replace(/\.(jpe?g|png)$/i, '.webp');
  const input = await stat(src);
  let buf, meta;
  for (const cap of [1200, 900, 700]) {
    for (const quality of [82, 74, 66, 58, 50]) {
      const base = sharp(src, { failOn: 'none' }).rotate().resize({
        width: cap, height: cap, fit: 'inside', withoutEnlargement: true,
      });
      buf = await base.webp({ quality, effort: 5 }).toBuffer();
      meta = await sharp(buf).metadata();
      if (buf.length < MAX_LIMIT) break;
    }
    if (buf.length < MAX_LIMIT) break;
  }
  await writeFile(out, buf);
  return { src: src.replace(/\\/g, '/'), out: out.replace(/\\/g, '/'), before: input.size, after: buf.length, w: meta.width, h: meta.height };
}

const files = (await walk('img')).sort();
const rows = [];
for (const f of files) rows.push(await convert(f));
const over = rows.filter(r => r.after >= MAX_LIMIT);
const saved = rows.reduce((n, r) => n + r.before - r.after, 0);
console.log(`converted ${rows.length} files: ${(rows.reduce((n, r) => n + r.before, 0) / 1048576).toFixed(1)} MB -> ${(rows.reduce((n, r) => n + r.after, 0) / 1048576).toFixed(1)} MB (saved ${(saved / 1048576).toFixed(1)} MB)`);
console.log(`over ${MAX_LIMIT / 1024} KB: ${over.length}`);
for (const r of over) console.log('  OVER', r.out, Math.round(r.after / 1024) + 'KB', r.w + 'x' + r.h);
const hero = rows.filter(r => /hero|kaligrafi/i.test(r.out));
console.log('hero-related:');
for (const r of hero) console.log(' ', r.out, Math.round(r.after / 1024) + 'KB', r.w + 'x' + r.h, r.after < HERO_LIMIT ? 'OK' : 'ABOVE 100KB');
