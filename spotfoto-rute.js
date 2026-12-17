/* =====================================================================
   SPOT FOTO TI — Bingkai "Rute MK" (dipakai TV)
   ---------------------------------------------------------------------
   Empat tema bergaya unggahan aplikasi olahraga, khas perkuliahan:
     SKS Run · Kopi Run · Debug Run · Skripsi Run
   Tema dan angka statistik dipilih ACAK setiap foto (lihat acakRute()).
   Rute berupa garis bergaya GPS yang membentuk simbol tema.
   Tidak memakai nama, logo, atau warna resmi aplikasi mana pun.

   API (window.SpotRute):
     acakRute(sebelum)                -> { tema, seed }   tema + angka baru (beda dari sebelumnya)
     gambarOverlay(ctx, W, H, d)      gambar di atas foto (9:16 atau 4:5)
     kanvasStiker(d, W=1080)          kanvas PNG transparan 9:16 (stiker)
     siap(logoSrc)                    muat huruf + logo putih (Promise)
     namaTema(d)                      nama tema, mis. "Kopi Run"
   d = { tema: indeks 0..3, seed: bilangan, waktu: Date }
   ===================================================================== */
(function () {
  "use strict";

  const EMAS = "#F6A807", MERAH = "#A41F24";
  const HURUF = "SpotRute Montserrat";

  /* ---------- angka acak tetap per seed (foto & stiker sama) ---------- */
  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const ACAK = (r, a, b, langkah = 1) => a + Math.floor(r() * ((b - a) / langkah + 1)) * langkah;
  const ribuan = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  /* ---------- bentuk rute (koordinat 0..1), tiap tema = daftar garis ---------- */
  const busur = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const ombak = (x, y0, y1, amp, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x + amp * Math.sin(t * Math.PI * 2.2), y0 + (y1 - y0) * t]; });
  const BENTUK = {
    toga: [
      [[0, .36], [.5, .12], [1, .36], [.5, .6], [0, .36]],
      [[.2, .48], [.2, .76], [.35, .86], [.5, .89], [.65, .86], [.8, .76], [.8, .48]],
      [[.5, .36], [.93, .42], [.93, .78]],
      [[.88, .78], [.93, .92], [.98, .78], [.88, .78]]
    ],
    kopi: [
      ombak(.33, .02, .22, .03, 30), ombak(.5, 0, .22, .03, 30), ombak(.67, .02, .22, .03, 30),
      [[.16, .38], [.2, .3], [.8, .3], [.84, .38], [.16, .38]],
      [[.2, .4], [.28, .98], [.72, .98], [.8, .4]],
      busur(.5, .66, .12, 0, Math.PI * 2, 30),
      [[.45, .76], [.52, .66], [.47, .56]]
    ],
    kode: [[[.32, .22], [.06, .5], [.32, .78]], [[.6, .08], [.42, .92]], [[.7, .22], [.96, .5], [.7, .78]]],
    skripsi: (() => {
      // simpul tak berujung: angka 8 diputari berkali-kali dengan sedikit melenceng
      const r = prng(7), out = [];
      for (let k = 0; k < 9; k++) {
        const ax = .46 + r() * .06, ay = .21 + r() * .05, g = (r() - .5) * .05;
        out.push(Array.from({ length: 81 }, (_, i) => {
          const t = i / 80 * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
          return [.5 + ax * Math.cos(t) / d + g, .5 + ay * Math.sin(t) * Math.cos(t) / d * 2 + g * .5];
        }));
      }
      return out;
    })()
  };

  /* ---------- empat tema ---------- */
  const TEMA = [
    { nama: "SKS Run", judul: ["academic", "marathon."], kutip: "Bukan soal siapa yang tercepat, tapi siapa yang berhasil tamat.", rute: "toga",
      stat: r => [["Distance", "144 SKS"], ["Survival Rate", "99%"], ["Duration", String(ACAK(r, 35, 50, 5) / 10).replace(".", ",") + " Tahun"]] },
    { nama: "Kopi Run", judul: ["midnight", "athlete."], kutip: "Tidur hanyalah mata kuliah pilihan.", rute: "kopi",
      stat: r => [["Coffee Intake", ACAK(r, 3, 9) + " Cups"], ["Sleep Time", ACAK(r, 12, 59) + "m"], ["Brain Battery", ACAK(r, 1, 15) + "%"]] },
    { nama: "Debug Run", judul: ["debugging", "marathon."], kutip: "Fix one bug, unlock 37 new adventures.", rute: "kode",
      stat: r => [["Lines of Code", ribuan(ACAK(r, 512, 9999))], ["Errors Fixed", String(ACAK(r, 1, 3))], ["New Errors", String(ACAK(r, 37, 999))]] },
    { nama: "Skripsi Run", judul: ["endless", "journey."], kutip: "Every revision is a new personal record.", rute: "skripsi",
      stat: r => [["Total Revisions", String(ACAK(r, 12, 200))], ["Supervisor", "Offline"], ["Graduation ETA", "Unknown"]] }
  ];

  // Tema acak, tetapi tidak sama dengan tema foto sebelumnya (bila diberikan).
  function acakRute(sebelum) {
    let t = Math.floor(Math.random() * TEMA.length);
    if (sebelum && t === sebelum.tema) t = (t + 1 + Math.floor(Math.random() * (TEMA.length - 1))) % TEMA.length;
    return { tema: t, seed: Math.floor(Math.random() * 2147483647) };
  }
  const temaDari = d => TEMA[(d && d.tema >= 0 && d.tema < TEMA.length) ? d.tema : 0];
  const statDari = d => temaDari(d).stat(prng((d && d.seed) || 1));

  /* ---------- huruf & logo ---------- */
  let logoPutih = null, janjiSiap = null;
  function siap(logoSrc) {
    if (janjiSiap) return janjiSiap;
    const huruf = [500, 600, 700, 800].map(w => {
      try {
        const f = new FontFace(HURUF, `url(fonts/montserrat-${w}.woff2) format("woff2")`, { weight: String(w) });
        document.fonts.add(f);
        return f.load().catch(() => null);
      } catch (e) { return Promise.resolve(null); }
    });
    const logo = new Promise(selesai => {
      if (!logoSrc) return selesai();
      const img = new Image();
      img.onload = () => {
        // Logo versi putih: bagian merah logo diputihkan, bagian emas tetap.
        try {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          const x = c.getContext("2d"); x.drawImage(img, 0, 0);
          const px = x.getImageData(0, 0, c.width, c.height), p = px.data;
          for (let i = 0; i < p.length; i += 4) if (p[i] > 110 && p[i + 1] < 100) { p[i] = p[i + 1] = p[i + 2] = 255; }
          x.putImageData(px, 0, 0);
          logoPutih = c;
        } catch (e) { logoPutih = null; }
        selesai();
      };
      img.onerror = () => { janjiSiap = null; selesai(); };   // dicoba lagi pada pemanggilan siap() berikutnya
      img.src = logoSrc;
    });
    janjiSiap = Promise.all(huruf.concat(logo)).then(() => true);
    return janjiSiap;
  }

  /* ---------- alat gambar ---------- */
  function gambarRute(ctx, nama, x, y, w, h, seed) {
    const r = prng(seed), garis = BENTUK[nama] || BENTUK.toga, tebal = nama === "skripsi" ? w * .012 : w * .03;
    ctx.save();
    ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = EMAS; ctx.lineWidth = tebal;
    ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = w * .03;
    let awal = null, akhir = null;
    garis.forEach(g => {
      ctx.beginPath();
      for (let i = 0; i < g.length; i++) {
        const [px, py] = g[i];
        if (i === 0) {
          const nx = x + px * w + (r() - .5) * w * .018, ny = y + py * h + (r() - .5) * h * .018;
          ctx.moveTo(nx, ny); if (!awal) awal = [nx, ny];
        } else {
          // dipecah halus + goyangan kecil supaya tampak seperti jejak GPS
          const [qx, qy] = g[i - 1], n = Math.max(1, Math.round(Math.hypot(px - qx, py - qy) * 12));
          for (let s = 1; s <= n; s++) {
            const t = s / n;
            ctx.lineTo(x + (qx + (px - qx) * t) * w + (r() - .5) * w * .012, y + (qy + (py - qy) * t) * h + (r() - .5) * h * .012);
          }
        }
        akhir = [x + px * w, y + py * h];
      }
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
    const d = w * .035;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(awal[0], awal[1], d, 0, 7); ctx.fill();
    ctx.fillStyle = MERAH; ctx.strokeStyle = "#fff"; ctx.lineWidth = d * .5;
    ctx.beginPath(); ctx.arc(akhir[0], akhir[1], d * 1.15, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function label(ctx, teks, x, y, uk) {
    ctx.font = `600 ${uk}px "${HURUF}"`;
    const w = ctx.measureText(teks).width, h = uk * 1.9;
    ctx.fillStyle = MERAH; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w + h * .9, h, uk * .25); else ctx.rect(x, y, w + h * .9, h);
    ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.fillText(teks, x + h * .45, y + h / 2 + 1); ctx.textBaseline = "alphabetic";
  }
  function bungkus(ctx, t, maks) {
    const kata = t.split(" "), baris = []; let s = "";
    kata.forEach(w => { const c = s ? s + " " + w : w; if (ctx.measureText(c).width > maks && s) { baris.push(s); s = w; } else s = c; });
    if (s) baris.push(s);
    return baris;
  }
  function spasi(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }
  function pasFont(ctx, berat, uk, teks, maks, min) {
    do { ctx.font = `${berat} ${uk}px "${HURUF}"`; if (ctx.measureText(teks).width <= maks) break; uk -= 2; } while (uk > min);
    return uk;
  }
  function gambarLogo(ctx, x, y, h, rata) {
    if (!logoPutih) return;
    const w = h * logoPutih.width / logoPutih.height;
    ctx.drawImage(logoPutih, rata === "tengah" ? x - w / 2 : rata === "kanan" ? x - w : x, y, w, h);
  }
  function judulBesar(ctx, t, x, y, maks, ukAwal, satuBaris) {
    const baris = satuBaris ? [t.judul.join(" ")] : t.judul;
    let uk = ukAwal;
    do { ctx.font = `800 ${uk}px "${HURUF}"`; spasi(ctx, -uk * .035); uk -= 3; }
    while (Math.max(...baris.map(b => ctx.measureText(b).width)) > maks && uk > 40);
    uk += 3;
    ctx.fillStyle = "#fff";
    baris.forEach((b, i) => ctx.fillText(b, x - uk * .035, y + uk * .95 * (i + 1)));
    spasi(ctx, 0);
    return uk * .95 * baris.length + uk * .3;
  }
  function gradasi(ctx, W, H, atas, bawahMulai, gelapBawah) {
    let g = ctx.createLinearGradient(0, 0, 0, H * atas);
    g.addColorStop(0, "rgba(8,10,14,.66)"); g.addColorStop(1, "rgba(8,10,14,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * atas);
    g = ctx.createLinearGradient(0, H * bawahMulai, 0, H);
    g.addColorStop(0, "rgba(8,10,14,0)"); g.addColorStop(1, `rgba(8,10,14,${gelapBawah})`);
    ctx.fillStyle = g; ctx.fillRect(0, H * bawahMulai, W, H * (1 - bawahMulai));
  }

  /* ---------- overlay di atas foto ---------- */
  function gambarOverlay(ctx, W, H, d) {
    const t = temaDari(d), st = statDari(d), seed = ((d && d.seed) || 1) % 1000 + 11;
    ctx.save();
    if (H / W > 1.5) story(ctx, W, H, t, st, seed); else feed(ctx, W, H, t, st, seed);
    ctx.restore();
  }
  // Story 9:16 (desain acuan 1080 x 1920)
  function story(ctx, W, H, t, st, seed) {
    const s = W / 1080;
    gradasi(ctx, W, H, .45, .6, .72);
    ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 14 * s;
    const x = 96 * s; let y = 210 * s;
    ctx.fillStyle = EMAS; ctx.font = `800 ${34 * s}px "${HURUF}"`; spasi(ctx, 4 * s);
    ctx.fillText(t.nama.toUpperCase() + "  ·  TI", x, y); spasi(ctx, 0);
    y += 20 * s;
    y += judulBesar(ctx, t, x, y, W - 2 * x, 168 * s, false) + 40 * s;
    ctx.font = `italic 500 ${36 * s}px "${HURUF}"`; ctx.fillStyle = "rgba(255,255,255,.93)";
    bungkus(ctx, "“" + t.kutip + "”", W - 2 * x - 60 * s).forEach(b => { ctx.fillText(b, x, y); y += 48 * s; });
    label(ctx, "captured at Spot Foto TI", x, y + 4 * s, 26 * s);
    // bawah: statistik (kolom kiri, rata tengah), rute dan logo (kanan)
    const cx = 320 * s; let yy = H - 490 * s;
    ctx.textAlign = "center";
    st.forEach(([l, v]) => {
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `600 ${32 * s}px "${HURUF}"`; ctx.fillText(l, cx, yy);
      ctx.fillStyle = "#fff"; pasFont(ctx, 800, 74 * s, v, 420 * s, 40 * s); ctx.fillText(v, cx, yy + 78 * s);
      yy += 156 * s;
    });
    ctx.textAlign = "start"; ctx.shadowBlur = 0;
    gambarRute(ctx, t.rute, 640 * s, H - 525 * s, 320 * s, 300 * s, seed);
    gambarLogo(ctx, 800 * s, H - 165 * s, 92 * s, "tengah");
  }
  // Feed 4:5 (desain acuan 1080 x 1350); juga dipakai untuk rasio lain yang tidak tinggi
  function feed(ctx, W, H, t, st, seed) {
    const s = W / 1080;
    gradasi(ctx, W, H, .42, .66, .78);
    ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 12 * s;
    const x = 72 * s; let y = 96 * s;
    ctx.fillStyle = EMAS; ctx.font = `800 ${26 * s}px "${HURUF}"`; spasi(ctx, 3 * s);
    ctx.fillText(t.nama.toUpperCase() + "  ·  TI", x, y); spasi(ctx, 0);
    y += judulBesar(ctx, t, x, y - 8 * s, W - 2 * x, 112 * s, true) + 28 * s;
    ctx.font = `italic 500 ${28 * s}px "${HURUF}"`; ctx.fillStyle = "rgba(255,255,255,.93)";
    bungkus(ctx, "“" + t.kutip + "”", W - 2 * x - 80 * s).forEach(b => { ctx.fillText(b, x, y); y += 38 * s; });
    label(ctx, "captured at Spot Foto TI", x, y, 21 * s);
    let xx = x; const yb = H - 180 * s;
    st.forEach(([l, v]) => {
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `600 ${22 * s}px "${HURUF}"`; ctx.fillText(l, xx, yb);
      ctx.fillStyle = "#fff"; pasFont(ctx, 800, 48 * s, v, 210 * s, 26 * s); ctx.fillText(v, xx, yb + 54 * s);
      xx += 232 * s;
    });
    ctx.shadowBlur = 0;
    gambarLogo(ctx, x, H - 100 * s, 58 * s, "kiri");
    gambarRute(ctx, t.rute, 812 * s, H - 290 * s, 200 * s, 190 * s, seed);
  }

  /* ---------- stiker PNG transparan 9:16 ---------- */
  function kanvasStiker(d, W) {
    W = W || 1080;
    const H = Math.round(W * 16 / 9), s = W / 1080, t = temaDari(d), st = statDari(d), seed = ((d && d.seed) || 1) % 1000 + 11;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 16 * s; ctx.textAlign = "center";
    let y = 330 * s;
    ctx.fillStyle = EMAS; ctx.font = `800 ${34 * s}px "${HURUF}"`; spasi(ctx, 4 * s);
    ctx.fillText(t.nama.toUpperCase() + "  ·  TI", W / 2, y); spasi(ctx, 0);
    y += 40 * s;
    st.forEach(([l, v]) => {
      ctx.fillStyle = "#fff"; ctx.font = `600 ${40 * s}px "${HURUF}"`; ctx.fillText(l, W / 2, y + 50 * s);
      pasFont(ctx, 800, 100 * s, v, 900 * s, 50 * s); ctx.fillText(v, W / 2, y + 150 * s);
      y += 200 * s;
    });
    ctx.shadowBlur = 0; ctx.textAlign = "start";
    gambarRute(ctx, t.rute, W / 2 - 210 * s, y + 30 * s, 420 * s, 380 * s, seed);
    gambarLogo(ctx, W / 2, y + 480 * s, 100 * s, "tengah");
    return cv;
  }

  window.SpotRute = {
    TEMA, acakRute, gambarOverlay, kanvasStiker, siap,
    namaTema: d => temaDari(d).nama
  };
})();
