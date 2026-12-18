# Spot Foto – modul foto untuk layar Jadwal TV (versi 4)

Layar TV menampilkan jadwal. Mahasiswa memindai QR tercetak di dekat TV, mengetik kode yang muncul di layar, lalu mengatur gaya dan memotret dari HP. Layar kembali ke jadwal setelah 20 detik tanpa aktivitas.

```
HP (spot.html) ──perintah──► Firebase Realtime DB ◄──status/hasil── TV (index.html + spotfoto.js)
  masuk anonim                 aturan keamanan                       masuk dengan akun TV
                                                                          │ unggah + token sesi
                                                                          ▼
                                     Apps Script Spot Foto ──► Google Drive (foto, 7 hari)
                                       (proyek mandiri)    ──► Google Sheet (Pengaturan + Log)
```

## Berkas

| Berkas | Fungsi |
|---|---|
| `spotfoto-config.js` | Satu-satunya tempat pengaturan (Firebase, Apps Script, teks bingkai, dll.) |
| `spotfoto-transport.js` | Lapisan data: Firebase (dengan Auth) atau mode lokal untuk uji coba; daftar filter, bingkai, ukuran |
| `spotfoto.js` | Modul TV: sesi, antrean, kamera, bingkai, unggah, catatan |
| `spotfoto-rute.js` | Bingkai **Rute MK**: 4 tema acak dan rute (dipakai TV) |
| `spotfoto-galeri.js` | Galeri **Lorong hari ini**: foto Polaroid hari itu di layar TV (dipakai TV) |
| `fonts/` | Barlow dan Barlow Semi Condensed (OFL) dan Montserrat (OFL), dimuat dari repo sendiri |
| `manifest.json`, `ikon-*.png` | Supaya halaman TV bisa dipasang sebagai aplikasi layar penuh di Chrome |
| `spot.html`, `spot.js` | Halaman HP yang dibuka dari QR |
| `cek-perangkat.html` | Pemeriksaan TV box + tempat menyimpan login akun TV |
| `cetak-qr.html` | Poster QR A5 untuk dicetak |
| `database.rules.json` | Aturan keamanan Firebase |
| `apps-script/SpotFoto.gs`, `apps-script/appsscript.json` | Apps Script mandiri (Drive, Sheet, token, batas) |

Di `index.html` hanya ada tiga tag `<script>` Spot Foto di akhir halaman, objek `window.JadwalTV` (ringkasan kelas berikutnya), dan penahan reload saat ada yang berfoto.

## Urutan pemasangan

### 1. Uji perangkat dulu
Unggah semua berkas ke GitHub Pages, lalu buka `cek-perangkat.html` di TV box (lewat Fully Kiosk). Yang paling penting: **Kamera** harus ✅ atau ⚠️, dan **Kecepatan olah foto** tidak ❌. Kalau kamera ❌, selesaikan dulu masalah perangkat sebelum langkah lain. Tombol **Salin laporan** bisa dipakai untuk mengirim hasil pemeriksaan.

### 2. Uji coba lokal (opsional, tanpa Firebase)
Biarkan `FIREBASE: null`, jalankan `python -m http.server 8000`, lalu buka `index.html?lokasi=F4` dan beberapa tab `spot.html?lokasi=F4` di browser yang sama. Semua fitur (kode, antrean, hasil, layar terputus) bisa dicoba.

### 3. Firebase
1. Buat proyek di console.firebase.google.com **dengan akun Google yang sama dengan Apps Script Spot Foto** (langkah 4). Ini diperlukan agar Apps Script boleh membaca token sesi.
2. **Build → Realtime Database → Create database** (lokasi Singapura).
3. **Build → Authentication → Sign-in method**: aktifkan **Anonymous** dan **Email/Password**.
4. **Authentication → Users → Add user**: buat akun khusus layar TV, misalnya `tv-f4@prodi-ti.id`, dengan kata sandi kuat.
5. Buka `database.rules.json`, ganti semua `tv@spotfoto.example` dengan email akun TV tadi, lalu tempel ke tab **Rules** dan **Publish**.
6. **Project settings → Your apps → Web**: salin config ke `FIREBASE` di `spotfoto-config.js`.
7. Di TV box, buka `cek-perangkat.html`, isi **Login akun layar TV**, lalu **Simpan login**. Pemeriksaan **Firebase** harus ✅.

Kata sandi akun TV tidak pernah ditulis di kode; ia hanya tersimpan di TV box tersebut.

### 4. Apps Script dan Google Sheet (penyimpanan terpisah dari Momen TI)
1. Masuk dengan akun Google untuk Spot Foto, buka script.google.com → **Proyek baru**, beri nama "Spot Foto".
2. **Setelan proyek** → centang **Tampilkan file manifes "appsscript.json"**, lalu ganti isinya dengan `apps-script/appsscript.json`.
3. Tempel `apps-script/SpotFoto.gs`. Isi `FIREBASE_DB_URL` (sama dengan `databaseURL`) dan `KUNCI_LOG` (teks acak).
4. Jalankan `siapkanSpotFoto` sekali dan setujui izin. Ini membuat Sheet **"Spot Foto – Pengaturan & Catatan"** dan pemicu perawatan harian pukul 02.00. Link Sheet muncul di log eksekusi.
5. **Terapkan → Deployment baru → Aplikasi web** (jalankan sebagai Saya, akses Siapa saja). Salin URL `/exec` ke `APPS_SCRIPT`, dan `KUNCI_LOG` yang sama ke `spotfoto-config.js`.
6. Buka lagi `cek-perangkat.html`; **Apps Script & Sheet** harus ✅.

### 5. Pasang
Cetak poster dari `cetak-qr.html`, tempel di dekat TV, tempel stiker penanda lantai sekitar 2–3 meter dari TV.

## Mengelola dari Google Sheet

Lembar **Pengaturan** dibaca TV setiap 5 menit, jadi perubahan berlaku tanpa mengubah kode:

| Kunci | Fungsi |
|---|---|
| `FOTO_AKTIF` | `FALSE` mematikan Spot Foto (HP melihat "Spot Foto sedang tidak aktif"); jadwal tetap tampil |
| `TEKS_AKTIF` | `FALSE` menyembunyikan kolom tulisan polaroid |
| `JUDUL`, `NAMA_TEMPAT` | `NAMA_TEMPAT` kosong = tidak ada tulisan lokasi di bingkai. Isi untuk acara, misalnya `Wisuda Oktober 2026` |
| `KAMPUS` | Dipakai hanya bila logo gagal dimuat (cap teks cadangan) |
| `PROMOSI` | Teks promosi kecil di bingkai, misalnya akun Instagram atau situs prodi (kosong = tidak tampil) |
| `GALERI_AKTIF` | `FALSE` = galeri "Lorong hari ini" dimatikan (halaman linimasa tampil seperti biasa, sakelar di HP disembunyikan) |
| `GALERI_HAPUS` | Nomor foto yang diturunkan dari galeri, persis seperti di selotip foto: `#7`, atau beberapa sekaligus `#7 #12`. Nomor tidak pernah diulang (juga antarhari), jadi isian lama boleh dibiarkan |
| `GALERI_RESET` | (Opsional, jarang dipakai) teks **baru** apa saja untuk mengosongkan **seluruh** galeri hari itu |
| `KATA_TERLARANG` | Daftar kata (dipisah koma) yang ditolak di tulisan polaroid |
| `KUNCI@LOKASI` | Pengaturan khusus satu lokasi, misalnya `NAMA_TEMPAT@F6` |

Lembar **Log** mencatat: `sesi_mulai`, `foto` (ukuran, bingkai, filter), `teks` (isi tulisan polaroid), `teks_ditolak`, `kode_salah`, `sesi_selesai` (alasan, jumlah foto, durasi), `unggah`, `unggah_ditolak`, `galat`, dan `perawatan`. Log dirapikan otomatis bila lebih dari 20.000 baris.

## Keamanan dan privasi

- **Kode 4 angka** hanya tampil di layar TV dan tidak pernah dikirim ke HP, jadi link QR yang tersebar tidak bisa dipakai dari jauh.
- **HP masuk anonim, TV masuk dengan akun email khusus.** Pemilik sesi dikenali dari uid Firebase, sehingga tidak bisa dipalsukan.
- **Hasil foto hanya bisa dibaca pemilik sesi** (`sesi/<id>`), dan seluruh data sesi dihapus 60 detik setelah sesi selesai. Status publik (`layar`) hanya berisi status, pemilik, antrean, dan detak.
- **Tidak ada QR unduhan di layar TV**, jadi orang lain tidak bisa mengambil foto orang lain dari layar.
- **Unggahan ke Drive** hanya diterima dengan token sesi yang ditulis TV di Firebase (hanya bisa dibaca TV dan Apps Script), dibatasi 40 unggahan per 10 menit per lokasi, dan ditolak bila Drive terisi lebih dari 95%.
- **Kamera** hanya menyala setelah kode benar dan mati begitu sesi selesai. Preview kamera tidak pernah dikirim ke HP.
- **Foto di Drive** dihapus otomatis setelah 7 hari.

## Antrean dan layar terputus

- HP yang datang saat layar dipakai mendapat **nomor antrean** dan otomatis mendapat giliran. HP yang dipanggil punya 15 detik untuk merespons; jika tidak, giliran pindah ke berikutnya. Menutup halaman otomatis keluar dari antrean.
- TV mengirim **detak** setiap 5 detik. Jika TV mati atau putus koneksi, HP menampilkan "Layar terputus" (langsung bila Firebase mendeteksi putus, paling lambat 15 detik).

## Galeri "Lorong hari ini"

- Menggantikan halaman **linimasa** di rotasi jadwal, tampil **layar penuh** (tanpa info jadwal) selama durasi linimasa (`DURASI_TAMPILAN.timeline`, bawaan 15 detik).
- Hanya foto bingkai **Polaroid**. Di HP ada sakelar **"Tampilkan di layar lorong hari ini"** (menyala secara bawaan); bila dimatikan, foto itu tidak dipajang.
- Foto disimpan **di perangkat TV saja** (IndexedDB browser), tidak diunggah ke mana pun, dan **terhapus otomatis saat ganti hari**. Jumlah foto tidak dibatasi.
- Penempatan seperti orang menempel foto di papan: setiap foto baru memilih tempat yang paling longgar (jauh dari foto lain, sedikit acak). Bila papan sudah penuh, foto baru masuk lapis berikutnya dan diselipkan di celah antara foto lama (menutup sebagian, bukan menutup satu foto penuh), boleh juga menutupi judul.
- Animasi: waktu tampil dibagi rata per lapis (minimal 5 detik per lapis). Tumpukan apa adanya tampil dulu, lalu foto-foto yang tertutup naik **bersamaan** ke atas tumpukan per lapis.
- Statistik kecil (bingkai favorit, tema terbanyak, jam tersibuk) dihitung dari semua foto hari itu, semua bingkai.
- Setelah sesi yang menghasilkan foto Polaroid terpajang, layar menampilkan sambutan **"Baru saja di lorong ✨"** selama ±6 detik.
- Setiap foto bernomor (tertulis di selotip foto, mis. `#7`, dan tercatat di lembar **Log** dengan jenis `galeri` beserta tulisannya). Untuk menurunkan foto tertentu: tulis nomornya di `GALERI_HAPUS`; dalam ±5 menit foto itu hilang dari layar dan dari penyimpanan TV.
- Pengaturan dari Sheet: `GALERI_AKTIF`, `GALERI_HAPUS`, `GALERI_RESET` (lihat tabel di atas). Berkas: `spotfoto-galeri.js`.

## Logo prodi di bingkai

Bingkai Polaroid, Pita lorong, dan Strip memakai `logo-prodi.png` (PNG transparan) dari folder yang sama dengan `index.html`. Untuk mengganti logo, unggah PNG baru dengan nama yang sama. Bila berkas tidak ada, bingkai otomatis memakai cap teks (lencana "TI" + nama prodi).

## Data di Firebase tetap kecil

- **Perintah HP** (`perintah/<uid>`) dihapus TV begitu selesai diproses. TV hanya menerima perintah yang baru atau berubah, tidak membaca ulang seluruh daftar. Penghapusan memakai transaksi: perintah yang baru dikirim HP tidak ikut terhapus. Aturan Firebase mengizinkan akun TV **menghapus** (bukan menulis) perintah.
- **Foto utuh** disimpan di `sesi/<sid>/berkas/<id>` dan dibaca HP **sekali** per foto. `sesi/<sid>/hasil/<id>` hanya berisi data kecil (nama, status, link Drive, pratinjau), jadi perubahan status tidak ikut membawa foto besar.
- Perawatan harian Apps Script (`rawatSpotFoto`, pukul 02.00) juga membersihkan sisa perintah dan antrean yang lebih tua dari 1 jam, sebagai pengaman bila TV mati di tengah sesi. Hasilnya tercatat di lembar Log (jenis `perawatan`).

## Ukuran hasil

| Ukuran | Hasil | Keterangan |
|---|---|---|
| Feed 4:5 | 1080 × 1350 | Bagian tengah kamera; cocok untuk 1–2 orang |
| Story 9:16 | 1080 × 1920 | Hanya untuk bingkai Rute MK; bagian tengah kamera |

Di layar TV, area di luar foto diredupkan; label dan info kelas berikutnya dipindah ke sisi kiri/kanan agar area foto bersih.

## Pilihan di HP (diringkas)

Urutan di layar kamera: **Mode** (Foto/Strip) → **Bingkai** (Pita lorong, Rute MK, Polaroid, CCTV) → **Ukuran** (hanya muncul untuk Rute MK: Feed 4:5 atau Story 9:16) → **Tulisan** (Polaroid dan Strip) → **Filter** (Normal, Hangat, Hitam putih; tidak tampil untuk CCTV). Pita lorong dan Polaroid selalu Feed 4:5; CCTV selalu Story 9:16. Strip selalu 4 foto. Lebar 16:9, filter Film, dan Strip 3 foto bisa diaktifkan lagi di `spotfoto-transport.js` (daftar `PILIHAN`).

## Bingkai CCTV

Selalu **Story 9:16**. Tampilan rekaman kamera pengawas: foto selalu hitam putih (filter pilihan diabaikan), garis pindai, butiran halus, sudut gelap, tanda sudut bidik, tulisan **CAM 01**, titik merah **REC**, dan cap waktu bergaya `DEC 16, 2026   18:22:13`. Huruf VT323 dimuat dari Google Fonts; bila tidak tersedia memakai huruf monospace bawaan.

## Bingkai Rute MK

Dipilih dari menu **Bingkai** di HP seperti bingkai lain (tidak ada layar isian). Setiap foto mendapat **tema acak** (tidak sama dengan foto sebelumnya) dan **angka acak**:

| Tema | Judul | Statistik | Rute |
|---|---|---|---|
| SKS Run | academic marathon. | Distance 18–144 SKS · Survival Rate 99% · Duration 3,5–7 Tahun | toga |
| Kopi Run | midnight athlete. | Coffee Intake 3–9 Cups · Sleep Time 12–59m · Brain Battery 1–15% | cangkir kopi |
| Debug Run | debugging marathon. | Lines of Code 512–9.999 · Errors Fixed 1–3 · New Errors 37–999 | `</>` |
| Skripsi Run | endless journey. | Total Revisions 12–200 · Supervisor Offline · Graduation ETA Unknown | simpul tak berujung |

- Pratinjau di TV menampilkan tema yang akan terfoto; setelah jepret, tema diganti.
- Format: **Feed 4:5** atau **Story 9:16** (Story hanya untuk bingkai ini; Lebar 16:9 tidak tersedia).
- Huruf Montserrat (`fonts/montserrat-*.woff2`, lisensi OFL) dan logo putih dibuat otomatis dari `logo-prodi.png`.
- Teks tema dan rentang angka diubah di `spotfoto-rute.js` (daftar `TEMA`).
- Baris `WARNA_AKSEN` dan `AMBANG_LEVEL` di Sheet tidak dipakai lagi dan boleh dihapus.

## Mode Strip (foto beruntun)

Di HP pilih **🎞️ Strip** (selalu 4 foto). TV menghitung mundur sebelum setiap foto ("Foto 2 dari 4"), sehingga ada waktu ganti gaya. Foto yang sudah diambil muncul sebagai thumbnail di pojok layar. Hasilnya satu gambar **1080 × 1920 (9:16)** bergaya kertas photobooth, dengan tulisan sendiri (huruf besar berjarak, maksimal 2 baris dan 40 karakter) serta tanggal di bagian bawah.

| Jumlah | Ukuran tiap foto | Keterangan |
|---|---|---|
| 3 foto | 920 × 518 (16:9) | Sama dengan rasio kamera, tidak ada yang terpotong |
| 4 foto | 860 × 376 (sekitar 2,3:1) | Lebih sinematik; bagian atas dan bawah kamera dipotong, area potongnya ditandai di TV |

Filter tetap berlaku. Tulisan strip melewati saringan `KATA_TERLARANG` yang sama, ikut tercatat di Sheet, dan disembunyikan bila `TEKS_AKTIF = FALSE`. Ukuran strip bisa diubah di `PILIHAN.strip` dalam `spotfoto-transport.js`.

## Ditunda

- **Boomerang**: kodenya ada, tetapi dimatikan (`BOOMERANG: false`). Hasil `cek-perangkat.html` bagian *Video* menunjukkan apakah TV box siap bila nanti diaktifkan.
- **Kirim ke Momen TI**: menunggu API dari aplikasi Momen TI, karena penyimpanan Spot Foto sekarang terpisah.

## Pengaturan lain di `spotfoto-config.js` / `SPOTFOTO_CONFIG`

`JEDA_DETIK` (20), `FORMAT_AWAL` (`feed`), `HITUNG_MUNDUR` (3), `MAKS_SALAH_KODE` (3), `JEDA_SETELAH_GAGAL_DETIK` (30), `UNDANGAN_DETIK` (15), `HAPUS_SESI_DETIK` (60), `CERMIN` (true: layar TV seperti cermin) / `SIMPAN_CERMIN` (false: foto disimpan tidak terbalik agar tulisan di latar terbaca). Tombol **Esc** pada remote/keyboard TV mengakhiri sesi.
