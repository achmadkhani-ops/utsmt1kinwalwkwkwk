# 🎓 CBT Latihan Soal Universitas Terbuka (UT)
### Mobile Companion Study App (Foku Style) 45 Butir Soal per Mata Kuliah

Aplikasi CBT Latihan Soal UT mandiri berbasis web mobile modern yang mengadopsi antarmuka visual **Foku Study Companion** (kartu pastel, maskot pintar, speech bubble, pill button, bottom bar, dan dark mode).

---

## 🔐 Kredensial Login Resmi (Rahasia)

Aplikasi dilindungi sistem login keamanan tanpa petunjuk di layar:
- **Username:** `utkanwil`
- **Password:** `lulus100%`
- *Tersedia opsi "Ingat Saya" agar perangkat Anda tetap terhubung.*

---

## 🌟 Fitur Utama v3.5 (Instant Preloaded Bank Soal)

1. **Semua Soal Sudah Tersimpan di Aplikasi (Tanpa Upload):**
   - 559 butir soal dari seluruh 6 mata kuliah kisi-kisi telah di-decode dan disimpan langsung di dalam `data-matkul.js`.
   - **Bebas Error CORS / Offline:** Anda bisa langsung klik tombol matkul dan latihan soal langsung terbuka dalam 0.001 detik tanpa error popup browser dan tanpa perlu upload file manual lagi.
   - Bekerja 100% offline via browser, via server lokal `Buka_Aplikasi.bat`, maupun saat di-deploy ke Vercel App.

2. **Desain Baru Terinspirasi Foku Companion App:**
   - **Maskot Teman Belajar UT:** Karakter biru menggemaskan dengan balon kata penyemangat yang berganti sesuai mata kuliah yang dipilih.
   - **Kartu Hero Bergradasi Lembut:** Menampilkan stats `🎯 Paket: 45 Butir` dan `⏱️ Waktu: 90 Menit`.
   - **Chip Pemilih Mata Kuliah Horizontal:**
     - 📑 `Akun. Manajemen`
     - 📊 `AKM II`
     - ⚖️ `Hukum Bisnis`
     - 💰 `Manaj. Keuangan`
     - 📈 `Manajemen`
     - 📉 `Eko. Mikro`
   - **Pengatur Durasi Waktu:** Tombol `− 90 menit +` dan preset waktu cepat (`45m`, `60m`, `90m`, `Santai`).
   - **Tombol Utama Hitam Rounded Pill:** *Mulai Latihan Sekarang 🚀*

2. **Opsi Dark Mode / Light Mode:**
   - Tombol toggle 🌙 / ☀️ di pojok kanan atas header.
   - Tema gelap menggunakan warna *OLED Deep Navy* yang nyaman di mata untuk belajar malam hari.
   - Pilihan mode otomatis tersimpan di perangkat (`localStorage`).

3. **Keamanan Login:**
   - Teks petunjuk username dan password pada halaman login telah dihapus total demi keamanan agar tidak diakses pihak luar.

4. **Pembersihan Otomatis Watermark Iklan:**
   - Otomatis membuang teks iklan `By. Tata`, `Tiktok @Taataa00_00`, `Wa. 085745040692`, dan `Rp. 20.000/matkul` dari file PDF kisi-kisi.

5. **Responsif Sempurna di HP & Bottom Navigation Bar:**
   - Tab navigasi bawah iOS-style: `Home`, `Latihan`, `Kisi-kisi`, `Skor`.
   - Floating controls saat ujian aktif: Tombol `‹ Prev`, `🚩 Ragu`, `📋 No. X/45`, dan `Next ›`.
   - Slide-up Drawer untuk memilih 45 nomor soal langsung dari bawah layar.

---

## 🚀 Panduan Hosting Gratis ke GitHub & Vercel

1. **Upload ke GitHub:**
   - Buat repositori di [github.com](https://github.com/) (misal: `latihan-soal-ut`).
   - Upload seluruh file di folder `d:\KhaniAjarNgoding\NGULIK AI\LatihanSoalUT\` termasuk folder `pdf soal/`.
2. **Deploy di Vercel:**
   - Buka [vercel.com](https://vercel.com/) ➔ **Add New...** ➔ **Project** ➔ pilih repositori tadi ➔ klik **Deploy**.
   - Dalam 30 detik website siap diakses di HP dari mana saja.
