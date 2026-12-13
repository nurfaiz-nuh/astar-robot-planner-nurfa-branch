# FINAL_USER_GUIDE.md — Panduan Pengguna A* Robot Planner

**A* Robot Planner** adalah *web-based robotics engineering workspace* untuk merancang lintasan maze `122×122 cm` dengan algoritma A\*, menganalisis trajectory & kinematika *differential drive*, mensimulasikan gerak robot, mengonfigurasi hardware multi-MCU (Arduino Nano & ESP32), memantau telemetri serial, mengelola proyek lokal, dan menghasilkan laporan teknik.

---

## 1. Menjalankan Aplikasi

### Mode Lokal (Pengembangan)
Jalankan server statis lokal dari direktori `UAS`:
```powershell
node server.mjs
```
Buka browser Chromium (Chrome/Edge disarankan bila ingin menggunakan Web Serial API) di:
- **Aplikasi Utama:** `http://127.0.0.1:4173/index.html`
- **Baseline Original Phase 1:** `http://127.0.0.1:4173/astar_planner.html`

### Mode Web Statis (GitHub Pages / HTTPS)
Aplikasi berjalan 100% di sisi klien tanpa server backend (lihat [DEPLOYMENT.md](./DEPLOYMENT.md)).

---

## 2. Navigasi 9 Workspace

Gunakan sidebar kiri (dapat diperkecil via tombol toggle di header sidebar) atau pintasan keyboard `Alt+1` s/d `Alt+9`:

1. **Overview (`Alt+1`):** Ringkasan kondisi proyek aktif, panjang jalur, waktu trajectory, status simulasi, validasi hardware, proyek tersimpan terbaru, dan tombol aksi cepat.
2. **Planner (`Alt+2`):**
   - **Menggambar Arena:** Pilih alat `Tembok (1)`, `Hapus (2)`, `Start (3)`, `Goal (4)` lalu klik atau drag di kanvas. Gunakan `Ctrl+Z` / `Undo` untuk membatalkan.
   - **Grid & Preset:** Ubah resolusi grid (`1 / 2 / 4 cm`), arah awal robot (`0° / 90° / 180° / -90°`), toggle `C-Space`, atau muat preset `Goal 1`, `Goal 2`, dan `Maze Panduan`.
   - **Visualisasi A\*:** Klik `Mulai A*` atau `Langkah` untuk mengamati *Open Set*, *Closed Set*, node aktif, serta nilai `g(n), h(n), f(n)` saat mengarahkan kursor.
   - **Parameter Robot (Inspector Kanan):** Ubah dimensi robot, roda, encoder, kecepatan/percepatan linear & sudut (seluruh nilai awal bertanda **asumsi** hingga diukur di robot fisik).
3. **Trajectory (`Alt+3`):**
   - Menampilkan 6 KPI utama, 6 grafik HiDPI interaktif (arahkan kursor untuk membaca nilai pada waktu `t`), tabel Kinematika (Lurus, Pivot Turn, Referensi Arc Turn, Encoder), tabel Segmen Trajectory, tabel Waypoint & Heading, serta unduhan ringkasan `.txt`.
4. **Simulation (`Alt+4`):**
   - Klik `Play`, `Pause/Resume`, `Step` (`0.10 s` deterministik), atau `Reset` dengan pengaturan kecepatan `0.25×`–`4×`.
   - Amati pergerakan bodi robot berorientasi, dua roda kiri/kanan, jejak hijau limau (*Simulated Trajectory*), deteksi tabrakan OBB dinding/batas arena, serta perbandingan *Planned vs Simulated* (deviasi posisi, Cross-Track RMSE, Final Error).
5. **Hardware (`Alt+5`):**
   - Pilih **MCU Family** (`Arduino AVR` atau `Espressif ESP32`), **Board Profile** (`Arduino Nano Classic ATmega328P`, `ESP32`, `ESP32-S2`, `ESP32-S3`, `ESP32-C3`, `ESP32-C6`), **FQBN/Bootloader**, dan komponen modular.
   - Sesuaikan **Pin Mapping Editor** dan periksa **Compatibility Validator (11-Point)** (`PASS`, `WARNING`, atau `BLOCKED`) serta estimasi SRAM/Flash.
   - Klik **Generate Firmware (.ino)** (otomatis diblokir jika status `BLOCKED`) untuk mengunduh firmware modular beserta instruksi kompilasi `arduino-cli`.
6. **Monitor (`Alt+6`):**
   - Hubungkan ke perangkat fisik via **Hubungkan Web Serial** (Chromium + HTTPS/localhost) atau uji protokol tanpa hardware via **Hubungkan Mock (Offline)**.
   - Output motor selalu nonaktif secara default saat terhubung. Gunakan kontrol eksplisit `ARM`, `DISARM`, `E-STOP`, `GO`, dan `Clear Fault`.
   - Gunakan **Manual Serial Log Fallback** untuk menempel baris `LOG,t,x,y,yaw,depan` atau `x,y` guna menampilkan overlay magenta pada kanvas dan menghitung Cross-Track Error.
7. **Projects (`Alt+7`):**
   - Simpan skenario ke **IndexedDB lokal** (`Simpan ke IndexedDB` / `Ctrl+S`), buat baru, duplikat, ubah nama, hapus (dengan dialog konfirmasi), ekspor/impor **JSON v1.0.0** (mendukung migrasi skema `0.9.x`), serta bandingkan metrik antarskenario tersimpan.
8. **Reports (`Alt+8`):**
   - Pilih dari 15 bagian laporan teknik (atau gunakan preset `Semua` / `Ringkas`), periksa pratinjau langsung format A4 di panel kanan, lalu unduh **HTML Report**, **Cetak / Simpan PDF**, atau ekspor 4 dataset **CSV bermetadata**.
9. **Settings (`Alt+9`):**
   - Atur preferensi fungsional (resolusi grid, default baud rate, visibilitas C-Space/Inspector/Bottom Utility Console), reset parameter robot ke baseline, dan lihat referensi pintasan keyboard.

---

## 3. Bottom Utility Console (`Ctrl+J`)

Klik tombol **Console** di Top Command Bar (atau tekan `Ctrl+J`) untuk membuka panel diagnostik bawah yang memuat:
- **Activity Log:** Riwayat aksi beserta waktu lokal.
- **Hardware Validation:** Ringkasan langsung hasil validator 11-titik.
- **Serial Mirror:** Pantauan cepat baris TX/RX dari Serial Monitor.

---

## 4. Catatan Integritas & Keselamatan

- **Parameter Provisional:** Dimensi robot (`12×14 cm`), roda (`r = 3.25 cm`, `L = 13 cm`), dan profil gerak default adalah parameter simulasi asumsi sampai diverifikasi pada robot fisik Kelas A.
- **Klasifikasi Sumber Data:** Aplikasi memisahkan secara ketat data **PLANNED**, **SIMULATED**, **MOCK**, dan **PHYSICAL: NOT TESTED**.
- **Keselamatan Fisik:** Aplikasi tidak pernah melakukan *flashing* firmware otomatis dan tidak pernah mengaktifkan motor secara otomatis saat port serial terhubung.
