/* Service worker Jadwal TV
   - Halaman: ambil dari jaringan dulu, pakai salinan tersimpan bila offline.
   - Font Google dan gambar wallpaper: pakai salinan tersimpan dulu.
   - Data jadwal (script.google.com) tidak disentuh; halaman menyimpannya sendiri di localStorage.
   Naikkan nomor versi CACHE bila ingin memaksa pembaruan. */
const CACHE = "jadwal-tv-v23";
const SHELL = ["./", "./index.html", "./spotfoto.js", "./spotfoto-transport.js", "./spotfoto-config.js", "./manifest.json", "./ikon-192.png", "./ikon-512.png",
  "./spotfoto-rute.js", "./spotfoto-galeri.js", "./logo-prodi.png", "./fonts/barlow.css", "./fonts/Barlow-Medium.woff2", "./fonts/Barlow-SemiBold.woff2", "./fonts/Barlow-Bold.woff2",
  "./fonts/BarlowSemiCondensed-SemiBold.woff2", "./fonts/BarlowSemiCondensed-Bold.woff2", "./fonts/BarlowSemiCondensed-ExtraBold.woff2",
  "./fonts/montserrat-500.woff2", "./fonts/montserrat-600.woff2", "./fonts/montserrat-700.woff2", "./fonts/montserrat-800.woff2"];

self.addEventListener("install", e => {
  // Simpan satu per satu: satu berkas yang belum diunggah tidak menggagalkan semuanya.
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);

  if (url.origin === self.location.origin) {
    e.respondWith(
      // no-cache: selalu tanyakan ke server apakah berkas berubah (balasan 304 kecil bila sama),
      // supaya berkas baru dari GitHub langsung terpakai saat halaman dimuat ulang.
      fetch(e.request, { cache: "no-cache" })
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // Font Google dan gambar wallpaper (Google Drive) disimpan agar tetap tampil saat offline.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || url.hostname === "lh3.googleusercontent.com") {
    e.respondWith(
      caches.match(e.request).then(r => r || fetch(e.request).then(res => {
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
      }))
    );
  }
});
