// Generate small, repeatable image derivatives for the site.
// Run: node scripts/optimize-images.mjs
// Originals are intentionally never overwritten: catalog/detail/OG images
// still reference the full-resolution sources.
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const out = [];

async function webp(src, dest, { width, height, quality = 82 }) {
  const input = path.join(root, src);
  const target = path.join(root, dest);
  await mkdir(path.dirname(target), { recursive: true });

  let pipeline = sharp(input).rotate();
  if (width || height) {
    pipeline = pipeline.resize({
      width,
      height,
      fit: 'inside',
      withoutEnlargement: true,
    });
  }
  await pipeline.webp({ quality, effort: 5 }).toFile(target);

  const before = (await stat(input)).size;
  const after = (await stat(target)).size;
  out.push(`${src} -> ${dest}: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB`);
}

// Category thumbnails on /shop (rendered at ~256px, 2x = 512px).
for (const name of ['8qpp-a5', '8matte-a5', '8qpp-a4', 'iqro-bw-3', 'juzamma']) {
  await webp(`img/katalog/${name}.jpg`, `img/katalog/thumb/${name}.webp`, {
    width: 512,
    height: 512,
    quality: 80,
  });
}

// Hero mockup: mobile source is the heaviest above-the-fold asset.
// Rendered at ~366px CSS wide (up to ~719px at 767px viewport). Lighthouse
// emulates DPR 1.75, so a ~660px variant avoids shipping the 720px file there.
await webp('img/hero.png', 'img/hero.webp', { width: 847, quality: 82 });
await webp('img/hero-mobile.png', 'img/hero-mobile-366.webp', { width: 366, quality: 75 });
await webp('img/hero-mobile.png', 'img/hero-mobile-540.webp', { width: 540, quality: 75 });
await webp('img/hero-mobile.png', 'img/hero-mobile-660.webp', { width: 660, quality: 75 });
await webp('img/hero-mobile.png', 'img/hero-mobile.webp', { width: 720, quality: 75 });

// Shop hero banner (LCP element on /shop). Original stays as fallback.
await webp('img/banner_desktop.jpg', 'img/banner_desktop.webp', { width: 1200, quality: 80 });

// Partner logos displayed at 32-40px tall.
await webp('img/sss.png', 'img/sss-sm.webp', { width: 320, quality: 85 });
await webp('img/kamilpustaka.png', 'img/kamilpustaka-sm.webp', { width: 256, quality: 85 });

console.log(out.join('\n'));
