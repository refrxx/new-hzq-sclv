# Catatan optimasi PageSpeed — `perf/action-plan`

Semua pengujian dilakukan **lokal** dengan static server di `http://localhost:4173/`
(URL memakai `.html` karena server tidak menangani clean URL). Tidak ada push/deploy.

## Ringkasan hasil (Lighthouse mobile, local)

| Metrik | Sebelum (`/` baseline) | Sesudah (`/` final) | Sesudah (`/product-detail.html?id=1`) |
| --- | ---: | ---: | ---: |
| Performance | 0.35 | 0.60 | 0.60 |
| Accessibility | 0.93 | 1.00 | 1.00 |
| Best Practices | 0.77 | 0.77 | 0.77 |
| SEO | 1.00 | 1.00 | 1.00 |
| FCP terobservasi | 1.576 s | 0.285 s | 0.264 s |
| LCP terobservasi | 1.576 s | 0.285 s | 0.810 s |
| LCP simulated (Lighthouse) | 12.0 s | 5.8 s | 10.7 s |
| TBT | 3.070 ms | 560 ms | 540 ms |
| CLS | 0.007 | 0 | 0 |
| Transfer | 16,81 MB | 1,07 MB | 1,35 MB |
| Console error | 0 | 0 | 0 |

Penurunan transfer: **~93,6%** (16,81 MB → 1,07 MB). TBT turun **~82%**.
LCP simulated turun dari 12,0 s ke 5,8 s, tetapi masih jauh di atas target <2,5 s;
nilai simulated sangat fluktuatif (detail berkisar 2,9–11 s antar-run) sementara LCP
terobservasi konsisten <1 s. Ini dicatat sebagai gap, bukan dianggap sudah lolos.

Laporan lengkap: `lh-before.json/html`, `lh-after.json/html`,
`lh-after-detail.json/html`. Audit aset: `asset-audit-before.md`, `asset-audit-after.md`.

## Ukuran aset

| Audit | Sebelum | Sesudah |
| --- | ---: | ---: |
| Total file aset | 320 | 576 |
| Total ukuran di disk | 67,75 MB | 80,87 MB |

Total di disk naik karena **250 file JPG/PNG asli sengaja dipertahankan** berdampingan
dengan WebP (266 WebP, ~14,25 MB). `api/og.js` membaca path katalog `.jpg` dan
`satori` tidak bisa membaca WebP, jadi menghapus original akan merusak share card.
Yang dipakai browser adalah WebP melalui `src` HTML statis dan helper
`HQ_CATALOG.assetSrc()`. Semua WebP hasil konversi <150 KB.

## Yang dikerjakan per fase

- **Fase 0** (`e47692a`): baseline Lighthouse + audit aset.
- **Fase 1** (`8d70aa3`): konversi semua raster ke WebP, `width`/`height`, lazy/async,
  preload LCP `img/kaligrafi.webp`, helper `assetSrc()` untuk gambar dinamis.
- **Fase 2** (sudah ada di `84852c1`): Tailwind CDN → CSS kompilasi. Critical CSS dilewati.
- **Fase 3** (`4a3bdf9`): DM Sans + Parkinsans di-self-host, preload font, Google Fonts dihapus.
- **Fase 4** (`4d106c1`): script di-`defer`, inline JS besar diekstrak & diminifikasi,
  `catalog.js` → `assets/catalog.min.js`.
- **Fase 5** (`6320530`): header `Cache-Control` untuk `/assets/*`, `/img/*`, ekstensi statis,
  dan HTML clean URLs.
- **Fase 6** (`818b5d3`): Parkinsans di-inline base64 di CSS untuk menghilangkan CLS 0,123
  pada halaman detail (`font-display: swap` tetap dipertahankan, hasil visual sama).
- **Fase 7** (`c258e1f`): perbaikan aksesibilitas & SEO: meta description di 11 halaman,
  H1/urutan heading, label–input associations, aria pada tombol/link, dan penyesuaian
  kontras minimum. Hasil: **14/14 halaman a11y = 1 dan SEO = 1**
  (`personalize` diuji dengan `?id=1`, `thank-you` dengan `?order=HQ-TEST`).
- **Fase 8**: laporan akhir, smoke test, dan catatan ini.

## Keputusan & risiko yang dicatat

1. **Critical CSS dilewati** sesuai keputusan: menyisipkan CSS kritis berisiko FOUC dan
   duplikasi aturan. Render-blocking CSS masih menjadi opportunity (~103 KiB unused CSS).
2. **Filename hash dilewati** sesuai keputusan. Karena itu header `immutable` (1 tahun)
   diterapkan pada aset yang **tidak** berubah nama saat konten berubah. Risiko: pengunjung
   lama bisa menerima CSS/JS/gambar stale sampai cache lokal kedaluwarsa atau di-hard refresh.
   Jika konten aset diperbarui, nama file harus ikut diganti atau header harus dilonggarkan.
3. **Font Parkinsans di-inline** menambah ~38 KB karakter base64 ke `style.min.css`.
   Ini disengaja untuk menghilangkan CLS pada halaman detail; trade-off-nya CSS sedikit lebih besar.
4. **Facebook Pixel dipertahankan persis** seperti baseline: `PageView`, `Lead`, `AddToCart`,
   `Purchase`. Tidak ada event baru (`InitiateCheckout`) yang ditambahkan. Pixel masih menjadi pihak
   ketiga terbesar di bootup-time dan menyumbang `third-party-cookies` pada skor BP 0,77.
5. Tidak ada perubahan pada logika `api/` (checkout Xenith, Biteship, Telegram, Google Sheets,
   OG/share card). Static server lokal tidak bisa mengeksekusi endpoint tersebut.

## Smoke test manual (UI only)

Dijalankan dengan Chrome headless melalui puppeteer-core terhadap static server lokal:

| Pengujian | Hasil |
| --- | --- |
| Detail produk: 8 thumbnail, ganti gambar utama → WebP, lightbox → WebP | Lulus |
| Shop: filter kategori IQRO mengubah daftar 15 → 2 produk | Lulus |
| Cart: item tersimpan & render, toggle pembayaran COD berfungsi, 2 tombol checkout hadir | Lulus |
| Pixel: `PageView`, `Lead`, `AddToCart` tercatat saat klik WA & tambah keranjang | Lulus |
| Tautan WhatsApp `https://wa.me/...` hadir | Lulus |
| Page error saat smoke test | 0 |

Alur checkout penuh (COD/online), pengiriman Biteship, webhook Xenith, notifikasi Telegram,
dan sinkronisasi Google Sheets **tidak diuji lokal** karena memerlukan endpoint API/deploy;
logikanya tidak disentuh.

## Gap terhadap target

| Target | Status |
| --- | --- |
| Performance 90+ | **Belum tercapai** (0,60 lokal) |
| LCP <2,5 s | Observed <1 s, tapi **simulated 5,8 s / 10,7 s** |
| CLS <0,1 | **Tercapai** (0) |
| TBT <200 ms | **Belum tercapai** (560 ms) |

Peluang berikutnya (tidak dikerjakan dalam plan ini): kurangi CSS unused (~103 KiB),
kurangi `assets/script.min.js` unused (~63 KiB) melalui code-splitting per halaman,
dan evaluasi penundaan muat Facebook Pixel tanpa mengubah event yang ada.

## Catatan kerja

Perubahan pengguna yang belum di-commit sengaja tidak disentuh/tidak di-stage:
`img/katalog/*.jpg`, `img/testi-hamzah1vid.mp4` (terhapus), `task.md`, dan
`"action-plan_23-11 (1).md"`. Commit hanya memasukkan path yang disebut eksplisit.
