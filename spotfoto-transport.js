/* =====================================================================
   SPOT FOTO – lapisan data bersama (TV dan HP)
   ---------------------------------------------------------------------
   Struktur data per lokasi (spotfoto/<LOKASI>/...):

     layar              publik   status layar: idle / sibuk / jeda / nonaktif / mati,
                                 pemilik sesi (uid), undangan antrean, detak
     antrean/<uid>      publik   HP yang menunggu giliran (ditulis HP sendiri)
     perintah/<uid>     TV saja  perintah dari HP (ditulis HP sendiri, dibaca lalu
                                 dihapus TV setelah diproses)
     sesi/<sid>         pemilik  info sesi dan hasil foto, hanya bisa dibaca
                                 pemilik sesi (aturan Firebase):
                                   info         status sesi
                                   hasil/<id>   data kecil: nama, status, link, pratinjau
                                   berkas/<id>  foto utuh + stiker, dibaca HP sekali saja
     unggah/<sid>       TV saja  token unggah yang diperiksa Apps Script

   Mode:
   - Firebase : HP masuk secara anonim, TV masuk dengan akun email khusus.
                Aturan keamanan ada di database.rules.json.
   - Lokal    : tanpa Firebase, untuk uji coba di satu browser (beberapa tab).
                Data disimpan di localStorage dan disiarkan dengan BroadcastChannel.
   ===================================================================== */
(function (global) {
  "use strict";

  const FIREBASE_VERSI = "10.12.2";
  const WAKTU = { ".sv": "timestamp" };   // waktu server (lokal: Date.now())

  const PILIHAN = {
    filter: [
      { id: "normal", nama: "Normal", css: "none" },
      { id: "hangat", nama: "Hangat", css: "sepia(.28) saturate(1.25) contrast(1.05) brightness(1.04)" },
      { id: "hitam",  nama: "Hitam putih", css: "grayscale(1) contrast(1.22) brightness(1.04)" }
    ],
    frame: [
      { id: "pita",     nama: "Pita lorong" },
      { id: "rute",     nama: "Rute MK" },   // tema stiker level ruwet (spotfoto-rute.js)
      { id: "polaroid", nama: "Polaroid", teks: true },
      { id: "cctv",     nama: "CCTV" }        // hitam putih + tampilan rekaman kamera pengawas
    ],
    // foto = ukuran bagian foto (diberi bingkai); kartu = posisi foto di poster Story
    format: [
      { id: "feed",       nama: "Feed 4:5",        w: 1080, h: 1350, foto: [1080, 1350], kecuali: ["cctv"] },
      { id: "story",      nama: "Story 9:16",      w: 1080, h: 1920, foto: [1080, 1920], khusus: ["rute", "cctv"] }    // Rute MK (pilihan) dan CCTV (selalu 9:16)
      // Lebar 16:9 dihapus agar pilihan lebih ringkas. Untuk mengaktifkan lagi tambahkan:
      // { id: "lebar", nama: "Lebar 16:9", w: 1600, h: 900, foto: [1600, 900] }
    ],
    mode: [
      { id: "foto",      nama: "Foto" },
      { id: "strip",     nama: "Strip" },
      { id: "boomerang", nama: "Boomerang" }
    ],
    // Strip foto beruntun, hasil 1080x1920. foto = ukuran tiap foto di dalam strip.
    strip: {
      "4": { nama: "4 foto", sisi: 110, atas: 80, jarak: 24, foto: [860, 376] }    // sekitar 2,3:1
    },
    MAKS_TEKS: 40
  };

  function muatScript(src) {
    return new Promise((ok, gagal) => {
      if (document.querySelector(`script[src="${src}"]`)) return ok();
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => gagal(new Error("Gagal memuat " + src));
      document.head.appendChild(s);
    });
  }
  const bersihLokasi = l => String(l || "F4").toUpperCase().replace(/[^A-Z0-9_-]/g, "");

  /* -------------------------------------------------------------------
     MODE LOKAL (uji coba)
     ------------------------------------------------------------------- */
  function dbLokal(lokasi) {
    const KUNCI = "spotfoto-db-" + lokasi;
    const ch = new BroadcastChannel(KUNCI);
    const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch (e) { return {}; } };
    const tulis = o => localStorage.setItem(KUNCI, JSON.stringify(o));
    const bagian = p => String(p).split("/").filter(Boolean);
    const ambil = (o, p) => bagian(p).reduce((x, k) => (x == null ? undefined : x[k]), o);
    const ganti = v => (v && v[".sv"] ? Date.now() : (v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ganti(x)])) : v));
    function pasang(o, p, v) {
      const ks = bagian(p); let x = o;
      for (let i = 0; i < ks.length - 1; i++) { if (typeof x[ks[i]] !== "object" || x[ks[i]] === null) x[ks[i]] = {}; x = x[ks[i]]; }
      if (v === null || v === undefined) delete x[ks[ks.length - 1]]; else x[ks[ks.length - 1]] = ganti(v);
    }
    const pendengar = new Set();
    function beritahu() {
      const db = baca();
      pendengar.forEach(p => {
        const v = ambil(db, p.path), s = JSON.stringify(v === undefined ? null : v);
        if (s !== p.akhir) { p.akhir = s; p.cb(v === undefined ? null : v); }
      });
    }
    ch.onmessage = beritahu;
    // Event "storage" baru terpicu setelah perubahan benar-benar terlihat di tab ini,
    // jadi pesan BroadcastChannel yang datang lebih dulu tidak membuat perubahan terlewat.
    addEventListener("storage", e => { if (e.key === KUNCI) beritahu(); });
    const ubah = fn => { const db = baca(); fn(db); tulis(db); ch.postMessage(1); setTimeout(beritahu, 0); return Promise.resolve(); };
    let uid = null;
    try { uid = sessionStorage.getItem("spotfoto-uid-lokal"); } catch (e) {}
    if (!uid) { uid = "lokal-" + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem("spotfoto-uid-lokal", uid); } catch (e) {} }
    const putus = [];
    addEventListener("pagehide", () => putus.forEach(([p, v]) => ubah(db => pasang(db, p, v))));

    return {
      mode: "lokal", WAKTU,
      masuk: () => Promise.resolve(uid),
      uid: () => uid,
      set: (p, v) => {
        // Meniru aturan Firebase untuk perintah HP, supaya mode uji lokal menolak hal yang sama.
        if (/^perintah\/[^/]+$/.test(p) && v != null) {
          const salah = Object.entries(v).find(([k, x]) => k === "t" ? typeof x !== "number" :
            typeof x !== "string" || x.length > (k === "teks" ? 40 : k === "tipe" ? 10 : 20));
          if (salah || typeof v.tipe !== "string" || typeof v.t !== "number") {
            console.warn("Spot Foto (lokal): perintah ditolak seperti di Firebase:", salah ? salah[0] : "tipe/t");
            return Promise.reject(Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" }));
          }
        }
        return ubah(db => pasang(db, p, v));
      },
      update: (p, o) => ubah(db => Object.keys(o).forEach(k => pasang(db, p + "/" + k, o[k]))),
      hapus: p => ubah(db => pasang(db, p, null)),
      sekali: p => Promise.resolve(ambil(baca(), p) ?? null),
      dengar(p, cb) {
        const e = { path: p, cb, akhir: undefined };
        pendengar.add(e);
        setTimeout(() => { if (!pendengar.has(e)) return; const v = ambil(baca(), p); e.akhir = JSON.stringify(v ?? null); cb(v ?? null); }, 0);
        return () => pendengar.delete(e);
      },
      // Hanya anak yang baru/berubah yang dikirim ke cb(kunci, nilai), seperti child_added/changed.
      dengarAnak(p, cb) {
        let lama = {};
        const e = { path: p, akhir: undefined, cb(v) {
          const baru = {};
          Object.entries(v || {}).forEach(([k, x]) => { baru[k] = JSON.stringify(x); if (baru[k] !== lama[k]) cb(k, x); });
          lama = baru;
        } };
        pendengar.add(e);
        setTimeout(() => { if (!pendengar.has(e)) return; const v = ambil(baca(), p); e.akhir = JSON.stringify(v ?? null); e.cb(v ?? null); }, 0);
        return () => pendengar.delete(e);
      },
      // Hapus hanya bila isi saat ini masih memenuhi syarat (setara transaksi Firebase).
      hapusJika: (p, syarat) => { let ok = false; return ubah(db => { const v = ambil(db, p); if (v != null && syarat(v)) { ok = true; pasang(db, p, null); } }).then(() => ok); },
      saatPutus: (p, v) => { putus.push([p, v]); return Promise.resolve(); },
      batalPutus: p => { for (let i = putus.length - 1; i >= 0; i--) if (putus[i][0] === p) putus.splice(i, 1); return Promise.resolve(); },
      saatTersambung: cb => { setTimeout(() => cb(true), 0); }
    };
  }

  /* -------------------------------------------------------------------
     MODE FIREBASE
     ------------------------------------------------------------------- */
  function dbFirebase(lokasi, config) {
    const base = "https://www.gstatic.com/firebasejs/" + FIREBASE_VERSI + "/";
    let db = null, auth = null;
    const siap = muatScript(base + "firebase-app-compat.js")
      .then(() => Promise.all([muatScript(base + "firebase-auth-compat.js"), muatScript(base + "firebase-database-compat.js")]))
      .then(() => {
        const fb = global.firebase;
        const app = fb.apps.length ? fb.app() : fb.initializeApp(config);
        db = app.database(); auth = app.auth();
      });
    const akar = "spotfoto/" + lokasi + "/";
    const ref = p => db.ref(akar + p);

    return {
      mode: "firebase", WAKTU,
      // login: { email, sandi } untuk TV; kosong = masuk anonim (HP)
      masuk(login) {
        return siap.then(() => (auth.currentUser ? auth.currentUser : null))
          .then(u => u || (login && login.email
            ? auth.signInWithEmailAndPassword(login.email, login.sandi).then(c => c.user)
            : auth.signInAnonymously().then(c => c.user)))
          .then(u => u.uid);
      },
      uid: () => (auth && auth.currentUser ? auth.currentUser.uid : null),
      set: (p, v) => ref(p).set(v),
      update: (p, o) => ref(p).update(o),
      hapus: p => ref(p).remove(),
      sekali: p => ref(p).once("value").then(s => s.val()),
      dengar(p, cb, galat) {
        const r = ref(p);
        const h = r.on("value", s => cb(s.val()), e => { console.warn("Spot Foto: tidak bisa membaca " + p, e && e.code); if (galat) galat(e); });
        return () => r.off("value", h);
      },
      dengarAnak(p, cb, galat) {
        const r = ref(p), f = s => cb(s.key, s.val());
        const lapor = e => { console.warn("Spot Foto: tidak bisa membaca " + p, e && e.code); if (galat) galat(e); };
        r.on("child_added", f, lapor); r.on("child_changed", f, lapor);
        return () => { r.off("child_added", f); r.off("child_changed", f); };
      },
      hapusJika: (p, syarat) => ref(p).transaction(v => (v != null && syarat(v) ? null : undefined), null, false)
        .then(h => h.committed).catch(() => false),
      saatPutus: (p, v) => ref(p).onDisconnect().set(v),
      batalPutus: p => ref(p).onDisconnect().cancel(),
      saatTersambung(cb) { db.ref(".info/connected").on("value", s => cb(!!s.val())); }
    };
  }

  function buat(opsi) {
    const lokasi = bersihLokasi(opsi.lokasi);
    const pakaiFirebase = opsi.firebase && opsi.firebase.databaseURL;
    return pakaiFirebase ? dbFirebase(lokasi, opsi.firebase) : dbLokal(lokasi);
  }

  // Apakah format boleh dipakai dengan bingkai tertentu (dipakai TV dan HP).
  const formatBoleh = (f, frame) => !!f && !(f.khusus && !f.khusus.includes(frame)) && !(f.kecuali && f.kecuali.includes(frame));
  global.SpotTransport = { buat, PILIHAN, bersihLokasi, formatBoleh };
})(window);
