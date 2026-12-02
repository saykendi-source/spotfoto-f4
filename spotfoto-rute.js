/* =====================================================================
   SPOT FOTO – tema "Rute MK" (stiker level ruwet bertingkat)
   ---------------------------------------------------------------------
   Dipakai bersama oleh TV (spotfoto.js) dan HP (spot.js), sehingga rute
   di pratinjau HP sama persis dengan rute di foto.

   - Level ditentukan dari jumlah MK hari ini dan ambang (pengaturan
     AMBANG_LEVEL, bawaan "1,2,3,5" = jumlah MK minimal Level 1..4).
   - Rute dibuat dari angka acak ber-seed "tanggal|jumlah MK": foto ulang
     di hari yang sama menghasilkan rute yang sama, besok berbeda.
   - Rute digambar sekali ke kanvas cadangan lalu dipakai ulang.
   ===================================================================== */
(function (global) {
  "use strict";

  /* ---------------------------------------------------------------
     KONFIGURASI LEVEL (koordinat rute dalam kotak 200 x 200)
     tebal  = tebal garis dalam satuan kotak 200
     putaran, ragam (variasi ukuran tiap putaran), geser (pergeseran
     pusat), ragamSudut (variasi kemiringan, derajat), jitter (goyangan
     tiap titik), titik = titik per putaran
     --------------------------------------------------------------- */
  const LEVEL = [
    { nama: "Kuliah Santai", tebal: 2.6,
      rute: { jenis: "bolakbalik", lintasan: 4, goyang: 5, jitter: 2.2, titik: 11 } },
    { nama: "Lumayan", tebal: 2.2,
      rute: { jenis: "elips", putaran: 7, rx: 40, ry: 60, sudut: -35, ragam: 0.13, geser: 7, ragamSudut: 10, jitter: 3, titik: 11 } },
    { nama: "Hari Sibuk", tebal: 1.9,
      rute: { jenis: "gumpal", putaran: 13, rx: 44, ry: 36, sudut: -25, ragam: 0.3, geser: 12, ragamSudut: 28, jitter: 6, titik: 9, lonjakan: 2 } },
    { nama: "Kuliah Maraton", tebal: 1.6,
      rute: { jenis: "delapan", putaran: 28, ragam: 0.2, geser: 9, ragamSudut: 18, jitter: 5, titik: 10 } }
  ];
  const AMBANG_AWAL = [1, 2, 3, 5];
  const AKSEN_AWAL = "#FF7A2F";
  const MK_MAKS = 6;                       // 6 = "6+"

  const F_ISI = '"Barlow", "Barlow Semi Condensed", system-ui, sans-serif';
  const F_JUDUL = '"Barlow Semi Condensed", "Barlow", system-ui, sans-serif';

  /* ---------------------------------------------------------------
     ATURAN LEVEL & PENGATURAN
     --------------------------------------------------------------- */
  function bacaAmbang(v) {
    const a = String(v == null ? "" : v).split(/[^0-9]+/).filter(Boolean).map(Number);
    const sah = a.length === 4 && a[0] >= 1 && a.every((x, i) => i === 0 || x > a[i - 1]);
    return sah ? a : AMBANG_AWAL.slice();
  }
  const bacaAksen = v => (/^#[0-9a-f]{6}$/i.test(String(v || "").trim()) ? String(v).trim().toUpperCase() : AKSEN_AWAL);
  function level(mk, ambang) {
    const a = Array.isArray(ambang) ? ambang : bacaAmbang(ambang);
    let l = 0;
    a.forEach((min, i) => { if (mk >= min) l = i; });
    return l;                                  // 0..3
  }
  const labelMK = mk => (mk >= MK_MAKS ? MK_MAKS + "+" : String(mk));
  const tanggalKunci = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

  /* ---------------------------------------------------------------
     ANGKA ACAK BER-SEED
     --------------------------------------------------------------- */
  function pengacak(teks) {
    let h = 1779033703 ^ teks.length;
    for (let i = 0; i < teks.length; i++) { h = Math.imul(h ^ teks.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    let a = (h ^= h >>> 16) >>> 0;
    const rnd = () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rnd.g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;   // -1..1, cenderung ke 0
    rnd.r = (a1, b1) => a1 + (b1 - a1) * rnd();
    return rnd;
  }

  /* ---------------------------------------------------------------
     PEMBUAT RUTE
     --------------------------------------------------------------- */
  // Putaran elips: tiap putaran sedikit berbeda ukuran/posisi, berubah halus antarputaran.
  function putarElips(pts, rnd, o, n, sudutMulai, arah, sisip) {
    const par = [];
    for (let i = 0; i <= n; i++) par.push({
      cx: o.cx + rnd.g() * o.geser, cy: o.cy + rnd.g() * o.geser,
      rx: o.rx * (1 + rnd.g() * o.ragam), ry: o.ry * (1 + rnd.g() * o.ragam),
      rot: (o.sudut + rnd.g() * (o.ragamSudut || 6)) * Math.PI / 180
    });
    const m = o.titik, total = Math.round(n * m);
    for (let j = 0; j <= total; j++) {
      const i = Math.min(n - 1, Math.floor(j / m)), f = (j - i * m) / m, a = par[i], b = par[i + 1];
      const L = k => a[k] + (b[k] - a[k]) * f;
      const th = sudutMulai + arah * 2 * Math.PI * j / m;
      const cx = L("cx"), cy = L("cy"), rx = L("rx"), ry = L("ry"), r = L("rot");
      const ex = rx * Math.cos(th), ey = ry * Math.sin(th);
      pts.push([cx + ex * Math.cos(r) - ey * Math.sin(r) + rnd.g() * o.jitter,
                cy + ex * Math.sin(r) + ey * Math.cos(r) + rnd.g() * o.jitter]);
      if (sisip) sisip(j, total, pts, { cx, cy });
    }
  }

  const PEMBUAT = {
    // Level 1: goresan bolak-balik memanjang diagonal, goyangan kecil.
    bolakbalik(rnd, o) {
      const A = [58, 54], B = [146, 152], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      const u = [dx / L, dy / L], p = [-u[1], u[0]], pts = [];
      for (let k = 0; k < o.lintasan; k++) {
        const maju = k % 2 === 0, lajur = rnd.g() * 4, fase = rnd.r(0, 6.28), ujung = rnd.r(0.02, 0.06);
        for (let j = 0; j <= o.titik; j++) {
          if (k > 0 && j === 0) continue;
          let t = j / o.titik;
          t = maju ? t : 1 - t;
          const tt = -ujung + t * (1 + 2 * ujung);
          const lat = lajur + Math.sin(tt * Math.PI * 2 + fase) * o.goyang + rnd.g() * o.jitter
            + ((j === 0 || j === o.titik) ? rnd.g() * 3 : 0);
          pts.push([A[0] + u[0] * tt * L + p[0] * lat, A[1] + u[1] * tt * L + p[1] * lat]);
        }
      }
      return pts;
    },

    // Level 2: satu elips miring diputari beberapa kali.
    elips(rnd, o) {
      const pts = [];
      putarElips(pts, rnd, Object.assign({ cx: 100, cy: 98 }, o), o.putaran, rnd.r(0, 6.28), 1);
      return pts;
    },

    // Level 3: ekor dari kiri, gumpalan liar dengan dua lonjakan ke kanan atas, ekor keluar ke kiri bawah.
    gumpal(rnd, o) {
      const pts = [[2, 70], [15, 66 + rnd.g() * 2], [32, 70 + rnd.g() * 3], [52, 80 + rnd.g() * 3], [70, 92]];
      const m = o.titik, total = o.putaran * m;
      const pilih = [];
      for (let i = 0; i < o.lonjakan; i++) pilih.push(Math.round(total * (0.25 + 0.45 * i / Math.max(1, o.lonjakan - 1)) + rnd.g() * m));
      const dipakai = new Set();
      putarElips(pts, rnd, Object.assign({ cx: 118, cy: 100 }, o), o.putaran, Math.PI, 1, (j, tot, arr, c) => {
        const sasaran = pilih.find(s => !dipakai.has(s) && j >= s);
        if (sasaran == null) return;
        const last = arr[arr.length - 1];
        if (last[0] < c.cx || last[1] > c.cy) return;            // tunggu sampai di sisi kanan atas
        dipakai.add(sasaran);
        arr.push([c.cx + rnd.r(58, 74), c.cy - rnd.r(80, 96)]);   // ujung lonjakan
        arr.push([last[0] + rnd.g() * 3, last[1] + rnd.g() * 3]);
      });
      pts.push([72, 132 + rnd.g() * 3], [50, 148 + rnd.g() * 3], [28, 158 + rnd.g() * 2], [12, 164]);
      return pts;
    },

    // Level 4: dua gumpalan membentuk angka 8, diputari bergantian.
    delapan(rnd, o) {
      const atas = { cx: 80, cy: 62, rx: 44, ry: 34, sudut: -10 }, bawah = { cx: 126, cy: 138, rx: 46, ry: 44, sudut: 12 };
      const pts = [];
      let sisa = o.putaran, diAtas = true;
      while (sisa > 0) {
        const k = Math.min(sisa, 1 + Math.floor(rnd() * 3));
        const b = Object.assign({}, diAtas ? atas : bawah, o);
        // masuk dari sisi yang menghadap gumpalan lain: atas lewat bawahnya, bawah lewat atasnya
        putarElips(pts, rnd, b, k, diAtas ? Math.PI / 2 : -Math.PI / 2, diAtas ? -1 : 1);
        sisa -= k; diAtas = !diAtas;
      }
      return pts;
    }
  };

  // Rapikan ke kotak 200 x 200 dengan tepi, rasio tetap.
  function rapikan(pts, tepi) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const s = (200 - 2 * tepi) / Math.max(x1 - x0, y1 - y0);
    const ox = (200 - (x1 - x0) * s) / 2, oy = (200 - (y1 - y0) * s) / 2;
    return pts.map(([x, y]) => [ox + (x - x0) * s, oy + (y - y0) * s]);
  }

  // Catmull-Rom -> bezier kubik
  function jalur(pts) {
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
      p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    return p;
  }

  const cacheRute = new Map();
  function rute(mk, tanggal, ambang) {
    const lv = level(mk, ambang), kunci = tanggalKunci(tanggal) + "|" + mk + "|" + lv;
    if (!cacheRute.has(kunci)) {
      const cfg = LEVEL[lv], rnd = pengacak(tanggalKunci(tanggal) + "|" + mk);
      const pts = rapikan(PEMBUAT[cfg.rute.jenis](rnd, cfg.rute), 10);
      cacheRute.set(kunci, { level: lv, tebal: cfg.tebal, pts, path: jalur(pts), awal: pts[0], akhir: pts[pts.length - 1] });
      if (cacheRute.size > 12) cacheRute.delete(cacheRute.keys().next().value);
    }
    return cacheRute.get(kunci);
  }

  /* ---------------------------------------------------------------
     MENGGAMBAR
     --------------------------------------------------------------- */
  const kanvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // Rute digambar sekali ke kanvas cadangan (dengan bayangan), lalu dipakai ulang.
  const cacheGambar = new Map();
  function gambarRuteKanvas(r, aksen, px) {
    const kunci = r.pts.length + "|" + r.awal.join() + "|" + aksen + "|" + Math.round(px);
    if (cacheGambar.has(kunci)) return cacheGambar.get(kunci);
    const tepi = Math.ceil(px * 0.06), c = kanvas(px + 2 * tepi, px + 2 * tepi), ctx = c.getContext("2d"), k = px / 200;
    ctx.translate(tepi, tepi); ctx.scale(k, k);
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 5 * px / 400; ctx.shadowOffsetY = 2 * px / 400;
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = r.tebal; ctx.strokeStyle = aksen;
    ctx.stroke(r.path);
    ctx.beginPath(); ctx.arc(r.awal[0], r.awal[1], 4, 0, Math.PI * 2); ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.beginPath(); ctx.arc(r.akhir[0], r.akhir[1], 4, 0, Math.PI * 2); ctx.fillStyle = aksen; ctx.fill();
    ctx.shadowColor = "transparent"; ctx.lineWidth = 1.6; ctx.strokeStyle = "#ffffff"; ctx.stroke();
    const hasil = { kanvas: c, tepi };
    cacheGambar.set(kunci, hasil);
    if (cacheGambar.size > 8) cacheGambar.delete(cacheGambar.keys().next().value);
    return hasil;
  }
  function tempelRute(ctx, r, aksen, x, y, ukuran) {
    const g = gambarRuteKanvas(r, aksen, ukuran * (ctx.getTransform ? Math.abs(ctx.getTransform().a) || 1 : 1));
    const t = g.tepi * ukuran / (g.kanvas.width - 2 * g.tepi);
    ctx.drawImage(g.kanvas, x - t, y - t, ukuran + 2 * t, ukuran + 2 * t);
  }

  function teks(ctx, isi, x, y, ukuran, berat, keluarga, rata, spasi) {
    ctx.font = `${berat} ${ukuran}px ${keluarga}`;
    ctx.textAlign = rata || "center";
    if ("letterSpacing" in ctx) ctx.letterSpacing = spasi ? (spasi * ukuran).toFixed(2) + "px" : "0px";
    ctx.fillText(isi, x, y);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  function meter(ctx, x, y, s, lv, aksen, rata) {
    const w = 40 * s, h = 8 * s, g = 6 * s, total = 4 * w + 3 * g;
    const x0 = rata === "left" ? x : x - total / 2;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i <= lv ? aksen : "rgba(255,255,255,0.35)";
      const xx = x0 + i * (w + g);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(xx, y, w, h, h / 2); else ctx.rect(xx, y, w, h);
      ctx.fill();
    }
  }
  function logo(ctx, x, y, s, aksen, rata) {
    ctx.font = `700 ${14 * s}px ${F_ISI}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = (0.06 * 14 * s).toFixed(2) + "px";
    const lebarTeks = ctx.measureText("SPOT FOTO TI").width, ik = 18 * s, total = ik + 8 * s + lebarTeks;
    const x0 = rata === "left" ? x : x - total / 2;
    ctx.save();
    ctx.translate(x0, y - ik / 2); ctx.scale(ik / 24, ik / 24);
    ctx.strokeStyle = aksen; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.stroke(new Path2D("M3 17l5-6 4 4 5-7 4 5"));
    ctx.restore();
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText("SPOT FOTO TI", x0 + ik + 8 * s, y + s);
    ctx.textBaseline = "alphabetic";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  const tglPendek = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
  function dataStiker(d) {
    const amb = bacaAmbang(d.ambang), mk = Math.max(1, Math.min(MK_MAKS, Number(d.mk) || 1));
    const w = d.waktu || new Date(), r = rute(mk, w, amb);
    return {
      r, lv: r.level, nama: LEVEL[r.level].nama, aksen: bacaAksen(d.aksen),
      stat: [["MK HARI INI", labelMK(mk)],
             ["JAM FOTO", String(w.getHours()).padStart(2, "0") + "." + String(w.getMinutes()).padStart(2, "0")],
             ["TANGGAL", tglPendek.format(w).replace(/\./g, "")],
             ["LOKASI", d.lokasi || "Lorong F4"]]
    };
  }
  function bayangTeks(ctx, s) { ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 1 * s; }

  // Susunan tegak seperti mockup: meter, LEVEL x DARI 4, nama, rute, statistik 2x2, logo.
  // Tinggi = 294 + R (satuan mockup 540 x 960).
  function tumpukTegak(ctx, cx, atas, s, R, st) {
    ctx.save(); bayangTeks(ctx, s); ctx.fillStyle = "#ffffff";
    let y = atas;
    meter(ctx, cx, y, s, st.lv, st.aksen); y += 8 * s + 8 * s;
    ctx.fillStyle = "#ffffff";
    teks(ctx, `LEVEL ${st.lv + 1} DARI 4`, cx, y + 12 * s, 13 * s, 700, F_ISI, "center", 0.1); y += 16 * s + 8 * s;
    teks(ctx, st.nama, cx, y + 38 * s, 42 * s, 800, F_JUDUL, "center"); y += 44 * s + 26 * s;
    ctx.restore();
    tempelRute(ctx, st.r, st.aksen, cx - R * s / 2, y, R * s); y += R * s + 26 * s;
    ctx.save(); bayangTeks(ctx, s); ctx.fillStyle = "#ffffff";
    st.stat.forEach(([lab, nil], i) => {
      const x = cx + (i % 2 ? 111 : -111) * s, yy = y + Math.floor(i / 2) * 64 * s;
      teks(ctx, lab, x, yy + 11 * s, 12 * s, 600, F_ISI, "center", 0.08);
      teks(ctx, nil, x, yy + 44 * s, 30 * s, 800, F_JUDUL, "center");
    });
    y += 114 * s + 26 * s;
    logo(ctx, cx, y + 9 * s, s, st.aksen);
    ctx.restore();
  }

  // Susunan mendatar untuk foto 4:5: teks di kiri, rute di kanan, di bagian bawah foto.
  function tumpukMendatar(ctx, kiri, atas, s, R, lebar, st) {
    ctx.save(); bayangTeks(ctx, s); ctx.fillStyle = "#ffffff";
    let y = atas;
    meter(ctx, kiri, y, s, st.lv, st.aksen, "left"); y += 16 * s;
    ctx.fillStyle = "#ffffff";
    teks(ctx, `LEVEL ${st.lv + 1} DARI 4`, kiri, y + 12 * s, 13 * s, 700, F_ISI, "left", 0.1); y += 24 * s;
    teks(ctx, st.nama, kiri, y + 36 * s, 40 * s, 800, F_JUDUL, "left"); y += 42 * s + 18 * s;
    st.stat.forEach(([lab, nil], i) => {
      const x = kiri + (i % 2 ? 140 : 0) * s, yy = y + Math.floor(i / 2) * 60 * s;
      teks(ctx, lab, x, yy + 11 * s, 12 * s, 600, F_ISI, "left", 0.08);
      teks(ctx, nil, x, yy + 42 * s, 28 * s, 800, F_JUDUL, "left");
    });
    y += 108 * s + 16 * s;
    logo(ctx, kiri, y + 9 * s, s, st.aksen, "left");
    ctx.restore();
    const tinggi = y + 18 * s - atas;
    tempelRute(ctx, st.r, st.aksen, kiri + (lebar - R) * s, atas + (tinggi - R * s) / 2, R * s);
    return tinggi;
  }

  function gelapBawah(ctx, W, H, mulai) {
    const g = ctx.createLinearGradient(0, mulai, 0, H);
    g.addColorStop(0, "rgba(10,12,15,0)");
    g.addColorStop(0.35, "rgba(10,12,15,0.45)");
    g.addColorStop(1, "rgba(10,12,15,0.78)");
    ctx.fillStyle = g; ctx.fillRect(0, mulai, W, H - mulai);
  }

  // Overlay di atas foto (dipanggil sebagai "bingkai"). W x H = ukuran foto.
  // Susunan tegak di tengah, sama seperti stiker saja. Ukuran rute menyesuaikan
  // tinggi foto: 9:16 memakai ukuran penuh, 4:5 sedikit lebih kecil agar muat.
  function gambarOverlay(ctx, W, H, d) {
    const st = dataStiker(d), s = W / 540, tinggiU = H / s, tepi = 36;
    const R = Math.max(200, Math.min(400, tinggiU - 2 * tepi - 294));
    const atas = (tinggiU - (294 + R)) / 2;
    ctx.save();
    // Redupkan foto tipis-tipis supaya garis dan teks putih tetap terbaca di latar terang.
    ctx.fillStyle = "rgba(10,12,15,0.22)"; ctx.fillRect(0, 0, W, H);
    gelapBawah(ctx, W, H, H * 0.55);
    tumpukTegak(ctx, W / 2, atas * s, s, R, st);
    ctx.restore();
  }

  // Stiker saja: PNG transparan 1080 x 1920.
  function kanvasStiker(d, W) {
    W = W || 1080;
    const H = Math.round(W * 16 / 9), c = kanvas(W, H), ctx = c.getContext("2d"), s = W / 540, st = dataStiker(d);
    tumpukTegak(ctx, W / 2, ((960 - (294 + 400)) / 2) * s, s, 400, st);
    return c;
  }

  // Pratinjau rute saja (layar HP).
  function gambarPratinjau(ctx, ukuran, d) {
    const st = dataStiker(d);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    tempelRute(ctx, st.r, st.aksen, ukuran * 0.06, ukuran * 0.06, ukuran * 0.88);
    return st;
  }

  let siapJanji = null;
  function siap() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    if (!siapJanji) siapJanji = Promise.all([
      `500 20px "Barlow"`, `600 20px "Barlow"`, `700 20px "Barlow"`,
      `700 20px "Barlow Semi Condensed"`, `800 20px "Barlow Semi Condensed"`
    ].map(f => document.fonts.load(f))).catch(() => {});
    return siapJanji;
  }

  global.SpotRute = {
    LEVEL, AMBANG_AWAL, AKSEN_AWAL, MK_MAKS,
    level, labelMK, bacaAmbang, bacaAksen, rute, dataStiker,
    gambarOverlay, kanvasStiker, gambarPratinjau, siap
  };
})(window);
