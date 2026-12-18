/* =====================================================================
   SPOT FOTO TI — Galeri "Lorong hari ini" (dipakai TV)
   ---------------------------------------------------------------------
   - Foto bingkai Polaroid yang pemiliknya setuju dipajang (sakelar di HP,
     menyala secara bawaan) disimpan di perangkat TV ini saja (IndexedDB),
     tidak diunggah ke mana pun, dan terhapus otomatis saat ganti hari.
   - Tampil layar penuh menggantikan halaman linimasa di rotasi jadwal,
     selama durasi linimasa yang sudah ada (CONFIG.DURASI_TAMPILAN.timeline).
   - Penempatan: setiap foto baru mengisi bagian yang masih kosong dulu
     (posisi acak, tidak rapi). Bila sudah penuh, foto baru masuk lapis
     berikutnya dan boleh menutupi foto lama.
   - Animasi: waktu tampil dibagi per lapis. Tumpukan apa adanya tampil dulu,
     lalu lapis paling bawah naik BERSAMAAN ke atas tumpukan, dst.
   - Statistik ringan (bingkai favorit, tema terbanyak, jam tersibuk) dari
     semua foto hari itu, tanpa menyimpan gambarnya.
   - Sambutan "Baru saja di lorong" setelah sesi yang menghasilkan foto pajang.
   - Admin (lewat Sheet): GALERI_AKTIF = FALSE mematikan; GALERI_RESET = teks
     baru apa saja (mis. jam sekarang) mengosongkan galeri hari itu.

   API (window.SpotGaleri):
     tambah(canvas, info)   simpan foto pajang (canvas hasil bingkai Polaroid)
     catat(info)            catat statistik foto (semua bingkai)
     sambut()               tampilkan sambutan foto pajang terakhir sesi ini
     atur(p)                pengaturan dari Sheet { aktif, reset }
     aktif()                galeri sedang aktif?
   Admin: setiap foto bernomor (#nomor di pojok kartu, juga tercatat di lembar Log);
   GALERI_HAPUS = "7" atau "7, 12" menurunkan foto bernomor itu saja.
   Kaitan ke jadwal: JadwalTV.saatTampil(kind, detik) dipanggil index.html.
   ===================================================================== */
(function () {
  "use strict";

  const W = 1920, H = 1080;                 // koordinat acuan (ukuran panggung jadwal)
  const KARTU = 250, TINGGI = KARTU * 1.25;  // ukuran Polaroid di dinding
  const AREA0 = { x0: 50, y0: 215, x1: W - 50, y1: H - 80 };   // lapis pertama: di bawah judul
  const AREA = { x0: 30, y0: 30, x1: W - 30, y1: H - 70 };     // lapis berikutnya: boleh menutupi judul
  const BATAS_TUMPANG = 0.12;               // maks. bagian kartu yang boleh bertumpuk di lapis yang sama (bersinggungan tipis)
  const MIN_DETIK_BABAK = 5;
  const NAMA_BINGKAI = { pita: "Pita lorong", rute: "Rute MK", polaroid: "Polaroid", cctv: "CCTV", strip: "Strip" };

  const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  let aktif = true, foto = [], tgl = hariIni(), sesiTerakhir = null;

  /* ---------------- penyimpanan (IndexedDB) ---------------- */
  let db = null;
  const bukaDb = () => new Promise(ok => {
    try {
      const r = indexedDB.open("spotfoto-galeri", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("foto", { keyPath: "id", autoIncrement: true });
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = () => ok(null);
    } catch (e) { ok(null); }
  });
  // Nomor foto unik di perangkat ini, terus bertambah dan tidak pernah diulang (juga antarhari),
  // supaya nomor yang ditulis di GALERI_HAPUS tidak pernah mengenai foto lain di kemudian hari.
  function nomorBaru() {
    let n = 0; try { n = parseInt(localStorage.getItem("spotfoto-galeri-nomor") || "0", 10) || 0; } catch (e) {}
    n++; try { localStorage.setItem("spotfoto-galeri-nomor", String(n)); } catch (e) {}
    return n;
  }
  let nomorDihapus = new Set();              // dari Sheet GALERI_HAPUS
  const perbaruiDb = rec => { if (db) try { toko("readwrite").put(rec); } catch (e) {} };
  const toko = mode => db.transaction("foto", mode).objectStore("foto");
  const semuaDb = () => new Promise(ok => { if (!db) return ok([]); const r = toko("readonly").getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); });
  const simpanDb = rec => new Promise(ok => { if (!db) return ok(rec); const r = toko("readwrite").add(rec); r.onsuccess = () => { rec.id = r.result; ok(rec); }; r.onerror = () => ok(rec); });
  const hapusDb = id => { if (db) try { toko("readwrite").delete(id); } catch (e) {} };

  async function muatHariIni() {
    const isi = await semuaDb();
    isi.filter(r => r.tgl !== tgl).forEach(r => hapusDb(r.id));     // foto hari lain dihapus
    foto.forEach(f => f.url && URL.revokeObjectURL(f.url));
    foto = isi.filter(r => r.tgl === tgl).sort((a, b) => a.t - b.t);
    // Data versi lama: beri nomor dan susun ulang dengan cara penempatan terbaru, lalu simpan.
    if (foto.some(r => !r.no || r.tata !== TATA)) {
      foto.forEach(r => { if (!r.no) r.no = nomorBaru(); });
      tataUlang(foto);
      foto.forEach(r => { const { url, ...simpan } = r; perbaruiDb(simpan); });
    }
    foto.filter(r => nomorDihapus.has(r.no)).forEach(r => hapusDb(r.id));
    foto = foto.filter(r => !nomorDihapus.has(r.no)).map(r => Object.assign(r, { url: URL.createObjectURL(r.gambar) }));
    bangun();
  }
  function kosongkan() {
    foto.forEach(f => { hapusDb(f.id); f.url && URL.revokeObjectURL(f.url); });
    foto = []; statistik = statistikBaru(); simpanStatistik(); bangun();
  }

  /* ---------------- statistik ---------------- */
  const kunciStat = () => "spotfoto-statistik-" + tgl;
  const statistikBaru = () => ({ bingkai: {}, tema: {}, jam: {} });
  let statistik = statistikBaru();
  try { statistik = JSON.parse(localStorage.getItem(kunciStat())) || statistik; } catch (e) {}
  function simpanStatistik() {
    try {
      Object.keys(localStorage).filter(k => k.startsWith("spotfoto-statistik-") && k !== kunciStat()).forEach(k => localStorage.removeItem(k));
      localStorage.setItem(kunciStat(), JSON.stringify(statistik));
    } catch (e) {}
  }
  const terbanyak = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];

  /* ---------------- penempatan acak ---------------- */
  // Kotak luar kartu yang diputar (cukup untuk menghitung tumpang tindih).
  const kotak = f => ({ x0: f.x, y0: f.y, x1: f.x + KARTU, y1: f.y + TINGGI });
  const irisan = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  // Cari posisi di lapis L seperti orang menempel foto di papan: pilih tempat yang paling LONGGAR
  // (paling jauh dari foto lain), dengan sedikit unsur acak agar tidak tampak seperti grid.
  // Tepi papan dihitung setengah, jadi foto tidak menempel ke tepi tapi juga tidak takut mendekat.
  function cariPosisi(L, sama, bawah) {
    const ar = L === 0 ? AREA0 : AREA, luas = KARTU * TINGGI;
    sama = sama || foto.filter(f => f.lapis === L);
    bawah = bawah || foto.filter(f => f.lapis < L);   // foto di lapis bawah: sebisa mungkin jangan ditutup penuh
    let terbaik = null;
    for (let i = 0; i < 700; i++) {
      const c = { x: ar.x0 + Math.random() * (ar.x1 - ar.x0 - KARTU), y: ar.y0 + Math.random() * (ar.y1 - ar.y0 - TINGGI) };
      const tumpang = sama.reduce((s, f) => s + irisan(kotak(c), kotak(f)), 0) / luas;
      // jarak bebas: celah ke foto terdekat, atau ke tepi papan (dihitung lebih ringan)
      let longgar = Math.min(c.x - ar.x0, ar.x1 - KARTU - c.x, c.y - ar.y0, ar.y1 - TINGGI - c.y) * 2 + 60;
      sama.forEach(f => {
        const dx = Math.abs(c.x - f.x) - KARTU, dy = Math.abs(c.y - f.y) - TINGGI;
        longgar = Math.min(longgar, dx > 0 || dy > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dy)) : -Math.sqrt(Math.max(0, -dx) * Math.max(0, -dy)));
      });
      // Di lapis atas: utamakan celah di antara foto lama (menutup sebagian), bukan tepat di atas satu foto.
      let tutup = 0;
      bawah.forEach(f => { const r = irisan(kotak(c), kotak(f)) / luas; tutup += r * r; });
      const skor = (tumpang > BATAS_TUMPANG ? 1e6 * tumpang : 0) - longgar * (0.92 + Math.random() * 0.16) + tutup * 900;
      if (!terbaik || skor < terbaik.skor) terbaik = Object.assign(c, { tumpang, skor });
    }
    return terbaik;
  }
  // Susun ulang semua foto hari ini dengan cara penempatan terbaru (data versi lama).
  const TATA = 2;
  function tataUlang(daftar) {
    const sudah = [];
    daftar.forEach(f => {
      const lapisMaks = sudah.reduce((m, g) => Math.max(m, g.lapis), -1);
      for (let L = 0; L <= lapisMaks + 1; L++) {
        const p = cariPosisi(L, sudah.filter(g => g.lapis === L), sudah.filter(g => g.lapis < L));
        if (p.tumpang <= BATAS_TUMPANG || L === lapisMaks + 1) { Object.assign(f, { x: Math.round(p.x), y: Math.round(p.y), lapis: L, tata: TATA }); break; }
      }
      sudah.push(f);
    });
  }
  function tempatkan() {
    const lapisMaks = foto.reduce((m, f) => Math.max(m, f.lapis), -1);
    for (let L = 0; L <= lapisMaks + 1; L++) {
      const p = cariPosisi(L);
      if (p.tumpang <= BATAS_TUMPANG || L === lapisMaks + 1)
        return { x: Math.round(p.x), y: Math.round(p.y), lapis: L, tata: TATA, rot: +((Math.random() - .5) * 14).toFixed(1) };
    }
  }

  /* ---------------- tampilan ---------------- */
  const css = document.createElement("style");
  css.textContent = `
  .gl{position:absolute;inset:0;z-index:35;display:none;overflow:hidden;color:#0f1b2d;
    background:radial-gradient(1200px 700px at 20% 10%,#f3f7fc 0,transparent 60%),linear-gradient(160deg,#dfe8f3,#c9d8ea 55%,#b7cbe3)}
  .gl.on{display:block}
  .gl-kepala{position:absolute;left:80px;right:80px;top:56px;display:flex;align-items:flex-end;justify-content:space-between;gap:24px;z-index:1}
  .gl-judul{font-size:64px;font-weight:800;letter-spacing:-.02em;line-height:1}
  .gl-judul small{display:block;font-size:26px;font-weight:600;color:#4a5a70;letter-spacing:0;margin-top:10px}
  .gl-stat{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
  .gl-stat span{font-size:21px;font-weight:600;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.85);border:1px solid rgba(15,27,45,.08)}
  .gl-stat b{font-weight:800}
  .gl-dinding{position:absolute;inset:0;z-index:2}
  .gl-dinding figure{position:absolute;margin:0;width:${KARTU}px;background:#fbfaf6;
    box-shadow:0 14px 30px rgba(10,20,40,.28),0 2px 6px rgba(10,20,40,.18);transition:transform .7s cubic-bezier(.2,.8,.2,1),box-shadow .7s}
  .gl-dinding figure img{display:block;width:100%}
  /* selotip di tengah atas, sekaligus label nomor foto */
  .gl-no{position:absolute;left:50%;top:-14px;z-index:1;min-width:80px;height:28px;transform:translateX(-50%) rotate(-3deg);
    background:rgba(255,240,190,.92);box-shadow:0 1px 3px rgba(0,0,0,.14);
    color:#5a4a1e;font:800 17px/28px system-ui,sans-serif;text-align:center;letter-spacing:.03em;padding:0 8px}
  .gl-dinding figure.baru{box-shadow:0 22px 46px rgba(10,20,40,.42),0 2px 6px rgba(10,20,40,.2)}
  .gl-kosong{position:absolute;left:0;right:0;top:44%;text-align:center;font-size:34px;font-weight:700;color:#4a5a70;z-index:1}
  .gl-ajak{position:absolute;left:0;right:0;bottom:22px;text-align:center;font-size:24px;font-weight:600;color:#4a5a70;z-index:3;text-shadow:0 1px 0 rgba(255,255,255,.7)}
  .gl-ajak b{color:#0f1b2d}
  .gl-sambut{position:absolute;inset:0;z-index:38;display:flex;align-items:center;justify-content:center;gap:64px;
    background:rgba(8,14,26,.62);backdrop-filter:blur(10px);opacity:0;transition:opacity .5s;pointer-events:none}
  .gl-sambut.on{opacity:1}
  .gl-sambut figure{margin:0;width:470px;transform:rotate(-2.5deg);box-shadow:0 30px 70px rgba(0,0,0,.5)}
  .gl-sambut figure img{display:block;width:100%}
  .gl-sambut div{color:#fff;max-width:540px}
  .gl-sambut h2{font-size:64px;line-height:1.05;margin:0 0 18px;font-weight:800;letter-spacing:-.02em}
  .gl-sambut p{font-size:26px;margin:0;opacity:.88;line-height:1.4}`;
  document.head.appendChild(css);

  const induk = document.getElementById("stage") || document.body;
  const el = document.createElement("div"); el.className = "gl"; el.setAttribute("aria-label", "Lorong hari ini");
  induk.appendChild(el);
  const sambutEl = document.createElement("div"); sambutEl.className = "gl-sambut"; induk.appendChild(sambutEl);

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tanggalPanjang = () => new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  function bangun() {
    const chip = [];
    const b = terbanyak(statistik.bingkai), t = terbanyak(statistik.tema), j = terbanyak(statistik.jam);
    if (b) chip.push(`Bingkai favorit: <b>${esc(NAMA_BINGKAI[b[0]] || b[0])}</b>`);
    if (t) chip.push(`Tema terbanyak: <b>${esc(t[0])}</b>`);
    if (j) { const h = +j[0]; chip.push(`Jam tersibuk: <b>${String(h).padStart(2, "0")}.00–${String(h + 1).padStart(2, "0")}.00</b>`); }
    const terakhir = foto.length - 1;
    el.innerHTML = `
      <div class="gl-kepala">
        <div class="gl-judul">📸 Lorong hari ini<small>${foto.length ? foto.length + " foto Polaroid hari ini · " : ""}${tanggalPanjang()}</small></div>
        <div class="gl-stat">${chip.map(c => `<span>${c}</span>`).join("")}</div>
      </div>
      ${foto.length ? "" : `<div class="gl-kosong">Belum ada foto hari ini. Jadilah yang pertama!</div>`}
      <div class="gl-dinding">${foto.map((f, i) => `<figure data-lapis="${f.lapis}" data-rot="${f.rot}" class="${i === terakhir ? "baru" : ""}"
        style="left:${f.x}px;top:${f.y}px;transform:rotate(${f.rot}deg);z-index:${f.lapis * 1000 + i + 1}"><img src="${f.url}" alt=""><span class="gl-no">#${f.no}</span></figure>`).join("")}</div>
      <div class="gl-ajak">Mau ikut terpajang? Pindai QR di samping layar, pilih bingkai <b>Polaroid</b>, tulis pesanmu.</div>`;
  }

  /* ---------------- animasi babak ---------------- */
  let pewaktu = [];
  function hentikan() { pewaktu.forEach(clearTimeout); pewaktu = []; }
  function mulaiBabak(detik) {
    hentikan();
    bangun();                                           // urutan tumpukan kembali normal (lapis teratas di atas)
    // Babak 1: tumpukan apa adanya (lapis atas terlihat). Babak berikutnya: lapis paling bawah
    // (paling tertutup) naik bersamaan, lalu lapis di atasnya, dan seterusnya.
    const lapis = [...new Set(foto.map(f => f.lapis))].sort((a, b) => a - b);
    if (lapis.length < 2) return;
    const tiap = Math.max(MIN_DETIK_BABAK, detik / lapis.length);
    let z = 100000;
    lapis.slice(0, -1).forEach((L, k) => {
      pewaktu.push(setTimeout(() => {
        el.querySelectorAll(`.gl-dinding figure[data-lapis="${L}"]`).forEach((f, i) => {
          const rot = +f.dataset.rot;
          f.style.zIndex = z + i;
          f.style.boxShadow = "0 34px 70px rgba(10,20,40,.5)";
          f.style.transform = `rotate(${(rot * .4).toFixed(1)}deg) translateY(-24px) scale(1.08)`;
          pewaktu.push(setTimeout(() => { f.style.transform = `rotate(${rot}deg)`; f.style.boxShadow = ""; }, 750));
        });
        z += 1000;
      }, tiap * (k + 1) * 1000));
    });
    return tiap * lapis.length;
  }

  /* ---------------- kaitan ke rotasi jadwal ---------------- */
  let tampil = false, detikTampil = 15;
  function saatTampil(kind, detik) {
    if (detik) detikTampil = detik;
    const mau = aktif && kind === "timeline";
    if (mau && !tampil) mulaiBabak(detik || 15);
    if (!mau) hentikan();
    tampil = mau;
    el.classList.toggle("on", mau);
  }

  /* ---------------- sambutan ---------------- */
  function sambut() {
    const f = foto[foto.length - 1];
    if (!aktif || !f || f.sesi == null || f.sesi !== sesiTerakhir) return;
    sesiTerakhir = null;
    sambutEl.innerHTML = `<figure><img src="${f.url}" alt=""></figure><div><h2>Baru saja di lorong ✨</h2><p>Fotomu sudah masuk galeri <b>Lorong hari ini</b> dan tampil di layar ini sampai nanti malam.</p></div>`;
    sambutEl.classList.add("on");
    setTimeout(() => sambutEl.classList.remove("on"), 6500);
  }

  /* ---------------- API ---------------- */
  async function tambah(cv, info) {
    if (!aktif || !cv) return;
    cekHari();
    const k = document.createElement("canvas"); k.width = 540; k.height = Math.round(cv.height * 540 / cv.width);
    k.getContext("2d").drawImage(cv, 0, 0, k.width, k.height);
    const gambar = await new Promise(ok => k.toBlob(ok, "image/jpeg", .85));
    if (!gambar) return;
    const posisi = tempatkan();
    const rec = Object.assign({ tgl, t: Date.now(), no: nomorBaru(), sesi: info && info.sesi, gambar }, posisi);
    await simpanDb(rec);
    rec.url = URL.createObjectURL(gambar);
    foto.push(rec); sesiTerakhir = rec.sesi;
    bangun();
    return rec.no;
  }
  // Turunkan foto tertentu: nomor dari Sheet GALERI_HAPUS, mis. "7" atau "7, 12, 15".
  function hapusNomor(teks) {
    const daftar = new Set((String(teks || "").match(/\d+/g) || []).map(Number));
    nomorDihapus = daftar;
    const kena = foto.filter(f => daftar.has(f.no));
    if (!kena.length) return;
    kena.forEach(f => { hapusDb(f.id); f.url && URL.revokeObjectURL(f.url); });
    foto = foto.filter(f => !daftar.has(f.no));
    bangun();
    if (tampil) mulaiBabak(detikTampil);
    console.log("Spot Foto: foto galeri diturunkan:", kena.map(f => "#" + f.no).join(", "));
  }
  function catat(info) {
    cekHari();
    const tambahSatu = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
    tambahSatu(statistik.bingkai, info.bingkai);
    tambahSatu(statistik.tema, info.tema);
    tambahSatu(statistik.jam, String(new Date().getHours()));
    simpanStatistik();
    if (!tampil) bangun();
  }
  function atur(p) {
    if (!p) return;
    if ("aktif" in p) { aktif = p.aktif !== false; if (!aktif) { el.classList.remove("on"); hentikan(); } }
    if ("hapus" in p) hapusNomor(p.hapus);
    const r = p.reset == null ? "" : String(p.reset).trim();
    let lama = ""; try { lama = localStorage.getItem("spotfoto-galeri-reset") || ""; } catch (e) {}
    if (r && r !== lama) {
      try { localStorage.setItem("spotfoto-galeri-reset", r); } catch (e) {}
      kosongkan();
      console.log("Spot Foto: galeri hari ini dikosongkan lewat GALERI_RESET");
    }
  }
  function cekHari() {
    const h = hariIni();
    if (h !== tgl) { tgl = h; statistik = statistikBaru(); simpanStatistik(); muatHariIni(); }
  }
  setInterval(cekHari, 60000);

  window.SpotGaleri = { tambah, catat, sambut, atur, aktif: () => aktif, saatTampil, _foto: () => foto };
  bukaDb().then(muatHariIni);
})();
