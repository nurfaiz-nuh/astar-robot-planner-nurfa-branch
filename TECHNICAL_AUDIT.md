# TECHNICAL_AUDIT.md — Audit Teknis `astar_planner.html`

**Tanggal Audit:** 2026-12-13  
**Target File:** `UAS/astar_planner.html` (137 baris, 13.392 byte, single-file HTML/CSS/Vanilla JS)  
**Metode:** Inspeksi kode baris-demi-baris, audit statis Impeccable (`impeccable detect`), tinjauan Vercel Web Interface Guidelines, dan eksekusi baseline browser live menggunakan Playwright CLI pada local HTTP server (`http://127.0.0.1:4173/astar_planner.html`).

---

## 1. Ringkasan Eksekutif & Baseline Empiris

`astar_planner.html` adalah prototipe fungsional *path planner* berbasis algoritma A* 3D `(x, y, heading)` untuk arena robot berukuran `122×122 cm`. Meskipun logika dasar perencanaan jalur dan *configuration space (C-space)* sudah berjalan dengan baik sebagai purwarupa cepat, kode bersifat monolitik, terkompresi dengan variabel satu huruf (`A, $, cv, cx, P, F, blk, st, gl, res, act`), tidak memiliki validasi batas input (rentan *browser freeze*), memiliki anomali pada kalkulasi kinematika belok dan preservasi peta saat resolusi diubah, serta menargetkan firmware **ESP32 (Arduino core 3.x)** alih-alih target proyek **Arduino Nano**.

### Baseline Pengujian Live (Playwright CLI)
- **Kondisi Default:** Arena `122×122 cm`, grid `2 cm (61×61)`, Maze panduan aktif, Robot `12×14 cm`, margin `1 cm` (`radius aman 10.2 cm`), Start `(109, 15)` menghadap Barat, Goal `(17, 107)`, penalti belokan `3`.
- **Output Status (`#st`):** `Jalur ditemukan: 236 cm, 4 belokan`
- **Output Laporan (`#rp`):**
  - Panjang jalur: `236.0 cm (118 sel)`
  - Jumlah belokan: `4`
  - Estimasi waktu: `19.5 s (Vmax 20 cm/s, a 40 cm/s2, w 90 deg/s)`
  - Kinematika: `w roda lurus = 6.15 rad/s; belok: wR=[v+(L/2)w]/r=9.30, wL=3.01 rad/s`
  - Waypoint: `S. (109,15) Barat` → `1. (77,15) Barat | segmen 32 cm` → `2. (77,55) Utara | segmen 40 cm` → `3. (103,55) Timur | segmen 26 cm` → `4. (103,107) Utara | segmen 52 cm` → `5. (17,107) Barat | segmen 86 cm`
- **Console Errors:** `1 error` (`404 /favicon.ico`).
- **Catatan Lingkungan Testing:** Playwright CLI memblokir protokol `file://`, sehingga seluruh pengujian browser dan pemuatan ES Modules pada fase berikutnya wajib dijalankan melalui local HTTP server (`127.0.0.1`).

### Impeccable Audit Health Score

| # | Dimensi | Skor | Temuan Kunci |
|---|---|---:|---|
| 1 | Accessibility | 1/4 | Tidak ada landmarks (`<main>`, `<header>`), tidak ada `<h1>`, tidak ada `:focus-visible`, `<canvas>` & `<textarea>` tanpa label/ARIA, `#st` tanpa `aria-live="polite"`, tidak ada kontrol keyboard untuk menggambar/navigasi arena. |
| 2 | Performance | 2/4 | `pointermove` memanggil `plan()` penuh di setiap gerakan piksel; quadruple loop `Math.hypot` pada inflasi C-space; heap pop A* tanpa closed-set check; tanpa HiDPI `devicePixelRatio` scaling; `URL.createObjectURL` tidak pernah di-revoke. |
| 3 | Theming | 0/4 | Seluruh warna di-hardcode di CSS dan Canvas (`#eef0f3`, `#1b1f27`, `#1d5c63`, dll.); tidak ada design tokens; tema terang generik; tidak ada `color-scheme: dark`. |
| 4 | Responsive Design | 1/4 | Touch target `< 44px` pada kontrol/radio; drag pointer tidak memakai `setPointerCapture` / `pointercancel`; panel kontrol memanjang ke bawah tanpa pengelompokan tab. |
| 5 | Implementation Integrity | 1/4 | Kode monolitik 137 baris dengan penamaan variabel 1–2 huruf; tidak ada pemisahan modul UI/algoritma/ekspor; memakai `alert()` blocking; tombol destruktif (`Kosongkan`, `Maze panduan`, ubah grid) langsung menimpa peta tanpa undo/konfirmasi. |
| **Total** | | **5 / 20** | **Critical — Memerlukan refactoring arsitektur & overhaul UI/UX menyeluruh.** |

---

## 2. Inventaris Fitur Existing (Wajib Dipertahankan 100%)

Seluruh fungsi berikut terverifikasi ada di `astar_planner.html` dan harus dipertahankan pada refactoring Phase 1B:

| No | Fitur | Elemen / Baris | Perilaku Saat Ini |
|---|---|---|---|
| 1 | Canvas Arena `122×122 cm` | `#c` (baris 17, 72–81) | Render dinding, zona aman merah transparan, lintasan A* (`#1d5c63`), titik waypoint (`#e08a1e`), trace log serial (`#b0307a`), lingkaran footprint robot, titik Start (`#2e8b57`), dan ikon Goal (`⚑`). |
| 2 | Alat Gambar Interaktif | `[name="t"]` (baris 20, 78–81) | Klik/drag untuk mode `Tembok (w)`, `Hapus (e)`, `Start (s)`, dan `Goal (g)` dengan origin koordinat `(0,0)` di kiri bawah. |
| 3 | Preset Arena & Goal | `#g1, #g2, #rs, #cl` (baris 21, 82) | `Goal 1 (16,106)`, `Goal 2 (106,106)`, `Maze panduan` (4 segmen dinding `SEG`), dan `Kosongkan` (hapus seluruh dinding). |
| 4 | 10 Parameter Robot & Gerak | `#f` / `F` (baris 22, 32–33) | `rw` (12), `rl` (14), `mg` (1), `tp` (3), `rr` (3.25), `LL` (13), `ppr` (20), `vm` (20), `ac` (40), `wm` (90). |
| 5 | Resolusi Grid | `#cs` (baris 23, 36, 83) | Pilihan `1 cm`, `2 cm` (default), `4 cm`. |
| 6 | Arah Awal Robot | `#hd` (baris 24, 34, 45) | Pilihan `0: Timur`, `1: Utara`, `2: Barat` (default), `3: Selatan`. |
| 7 | Toggle Zona Aman | `#sf` (baris 25, 73) | Menampilkan/menyembunyikan overlay C-space (`blk`). |
| 8 | Perencanaan A* + Laporan | `#st, #rp` (baris 26, 41–71) | Menghitung jalur, status ringkas, dan laporan terstruktur (arena, radius aman, panjang jalur, jumlah belokan, estimasi waktu, kinematika roda, daftar waypoint). |
| 9 | Ekspor Kode & Laporan | `#d1, #d2` (baris 27, 85–135) | Unduh `robot_astar.ino` (saat ini template ESP32) dan `laporan_astar.txt`. |
| 10 | Validasi Log Serial | `#lg` (baris 28, 84) | Parse baris `LOG,t,x,y,yaw,depan` atau pasangan `x,y` untuk menggambar lintasan aktual robot di atas canvas. |

---

## 3. Audit Algoritma A*, Grid, Collision Checking, Waypoint, Trajectory & Kinematika

### 3.1 Grid & Rasterisasi Peta
- **Kekuatan:** Representasi `Uint8Array(N * N)` cepat, hemat memori, dan mendukung origin koordinat kartesian `(0,0)` di kiri bawah (konsisten dengan dunia robotika dan konversi Y-terbalik canvas `Y(y) = (A - y) * s`).
- **`[P1]` Kehilangan Peta Saat Mengubah Resolusi (`astar_planner.html:83`):**  
  `$('cs').onchange = () => init(1)` memanggil `init(1)` yang mereset `wall` kembali ke `Maze panduan` dan mengembalikan posisi `st`/`gl` ke default. Pengguna yang sudah menggambar peta custom kehilangan seluruh pekerjaannya jika mengganti resolusi `2 cm` ke `1 cm` atau `4 cm`.
  - *Rekomendasi:* Saat resolusi berubah, lakukan resampling koordinat fisik dinding/Start/Goal dari grid lama ke grid baru (atau simpan representasi dalam cm) tanpa mereset peta.
- **`[P2]` Ketidaksinkronan Ukuran Arena pada Grid `4 cm` (`astar_planner.html:36, 72`):**  
  Pada `cell = 4 cm`, `N = Math.ceil(122 / 4) = 31`, sehingga total lebar grid adalah `31 × 4 = 124 cm`. Karena skala gambar memakai `s = 610 / 122`, kolom ke-31 dan baris ke-31 melewati tepi kanan/atas canvas sebesar `2 cm` (`10 px`).
  - *Rekomendasi:* Gunakan `N` sesuai `Math.ceil(A / cell)` secara konsisten atau kliping render sel agar tidak menggambar melewati batas `A = 122 cm`.
- **`[P2]` Ketebalan Dinding Bervariasi per Resolusi (`astar_planner.html:38`):**  
  Rasterisasi `SEG` memakai toleransi `t = cell / 2`, sehingga dinding preset memiliki ketebalan efektif ~`2 cm` di grid `1 cm`, ~`4 cm` di grid `2 cm`, dan ~`4–8 cm` di grid `4 cm`.

### 3.2 Collision Checking / Configuration Space (C-Space)
- **Kekuatan:** Menggunakan circumradius robot ditambah margin keamanan:  
  $$r_{\text{aman}} = \frac{\sqrt{w^2 + l^2}}{2} + m$$  
  Dengan nilai default `rw = 12`, `rl = 14`, `mg = 1`, diperoleh `r = 10.22 cm`. Pendekatan ini tepat dan aman secara konservatif untuk robot *differential drive* yang melakukan *pivot turn* 360° di tempat tanpa menabrak sudut dinding.
- **`[P2]` Asimetri Radius Inflasi Dinding vs Batas Arena (`astar_planner.html:43-44`):**  
  Batas tepi arena mengecek `Math.min(X, Y, A - X, A - Y) < r`, sedangkan inflasi sel dinding memakai `Math.hypot(a, b) <= R + 0.5` (menambahkan ekstra `0.5 × cell` radius keamanan pada dinding internal dibanding batas luar).
- **`[P1]` Beban Komputasi Berlebih Saat Drag (`astar_planner.html:44, 81`):**  
  Setiap event `pointermove` saat menggambar dinding langsung memanggil `plan()` penuh, yang mengeksekusi quadruple loop `(j, i, b, a)` dengan `Math.hypot` berulang-ulang. Pada `cell = 1 cm` (`N = 122`, `K = 12`), ini menghasilkan jutaan iterasi di main thread saat drag cepat.
  - *Rekomendasi:* Precompute circular kernel offset `[(da, db)]` satu kali per perubahan `r/cell`, dan jadwalkan kalkulasi ulang via `requestAnimationFrame` (coalescing pointer events).

### 3.3 Implementasi Algoritma A*
- **Verifikasi Matematis:**
  - Ruang keadaan 3D: `(x, y, heading)` dengan `heading ∈ {0, 1, 2, 3}` (Timur, Utara, Barat, Selatan), total state `4 × N²`.
  - Struktur antrean: Binary min-heap `[f, stateKey]`.
  - Heuristik: Jarak Manhattan `|x - gx| + |y - gy|`. Karena biaya per langkah `>= 1` dan tidak ada gerak diagonal, heuristik bersifat *admissible* dan *consistent* selama `tp >= 0`.
  - Fungsi biaya transisi: `nc = g[k] + 1 + (dd ? tp * (dd == 2 ? 2 : 1) : 0)` (biaya 1 sel + penalti belok 90° sebesar `tp`, atau putar balik 180° sebesar `2 * tp`).
  - **Keputusan Teknis:** Inti formulasi A* 3D + penalti belokan sudah tepat secara teoritis dan **dipertahankan** pada Phase 1 tanpa mengubah logika optimalitas jalur.
- **`[P0]` Tidak Ada Validasi Input — Risiko Browser Hang / Infinite Loop (`astar_planner.html:33, 54`):**  
  Seluruh input numerik dibaca mentah melalui `+$(i).value`. Jika pengguna memasukkan `tp < 0` (mis. `-5`), bobot transisi putar arah menjadi negatif (`1 - 10 = -9`), merusak sifat non-negatif graf dan memicu **infinite loop** di dalam `while (H.length)` yang membekukan tab browser. Selain itu, input `<= 0` pada `vm, ac, wm, rr, ppr, LL` atau `NaN` menghasilkan `Infinity`/`NaN` pada estimasi waktu dan kinematika.
  - *Rekomendasi:* Terapkan sanitasi dan batas valid (`tp >= 0`, parameter fisik `> 0`, `rw/rl > 0`, `mg >= 0`) beserta pesan error inline sebelum menjalankan A*.
- **`[P1]` Stale Heap Entries Tidak Dilewati (`astar_planner.html:52`):**  
  Karena min-heap melakukan *lazy push* (duplikat `nk` dimasukkan setiap ada perbaikan `nc < g[nk]`) tanpa `decrease-key`, `pop()` wajib membuang entri usang. Saat ini tidak ada pengecekan `if (f > g[k] + hf(x, y)) continue;` (atau `closed` array), sehingga node yang sudah diekspansi dapat diekspansi ulang berkali-kali.
- **`[P2]` Edge Case `Start == Goal` (`astar_planner.html:56-62, 98`):**  
  Jika sel Start dan Goal sama, `res.wp` hanya berisi 1 titik sehingga `NWP = 0`, menghasilkan deklarasi C++ tidak valid `const float WP[0][2]={};` saat tombol ekspor `.ino` ditekan.

### 3.4 Waypoint, Trajectory & Kinematika
- **Ekstraksi Waypoint (`astar_planner.html:57-58`):**  
  Waypoint diekstrak tepat pada sel terakhir sebelum perubahan heading (`cs[i][2] != cs[i+1][2]`) dan pada Goal. Ini menghasilkan segmen-segmen ortogonal bersih tanpa titik redundan di garis lurus.
- **Profil Kecepatan Linear (`astar_planner.html:59`):**  
  Fungsi `tt(d, v, a) = d >= v*v/a ? d/v + v/a : 2*Math.sqrt(d/a)` sudah benar secara fisika untuk profil gerak trapesium (*d ≥ v²/a*) dan profil segitiga (*d < v²/a*).
- **`[P1]` Ketidaksesuaian Rumus Kinematika Belok di Laporan (`astar_planner.html:70`):**  
  Baris laporan menampilkan:
  `belok: wR=[v+(L/2)w]/r=9.30, wL=3.01 rad/s` dengan memakai `v = Vmax` (`20 cm/s`).  
  Secara kinematika *differential drive*, rumus tersebut adalah **arc turn** (belok sambil melaju pada `Vmax` dengan radius kelengkungan `R = v/ω`). Namun waypoint A* dan firmware `turnTo()` melakukan **pivot turn di tempat (`v = 0`)**, di mana roda berputar berlawanan arah:
  $$\omega_R = +\frac{(L/2)\omega}{r}, \quad \omega_L = -\frac{(L/2)\omega}{r}$$
  Untuk parameter default (`L=13`, `r=3.25`, `ω=90°/s = π/2 rad/s`), pivot turn menghasilkan `ωR = +3.14 rad/s` dan `ωL = -3.14 rad/s`.
  - *Rekomendasi:* Pada laporan & panel analisis, tampilkan secara terpisah dan jelas: (1) Kecepatan roda gerak lurus (`v = Vmax`), (2) Kecepatan roda *pivot turn* di tempat (`v = 0`), dan (3) Referensi *arc turn* (`v = Vmax`), agar tidak membingungkan saat penyusunan laporan UAS.
- **`[P2]` Estimasi Waktu Belok & Overhead Jeda (`astar_planner.html:61`):**  
  Waktu belok hanya dihitung `|an|/w + (an ? 0.3 : 0)` (tanpa mempertimbangkan akselerasi sudut, dan mengasumsikan jeda tetap `0.3 s`), padahal di firmware `turnTo()` berhenti `150 ms`, `goTo()` berhenti `200 ms`, dan `validate()` melakukan sweep servo `3×350 ms + 300 ms = 1350 ms` di setiap waypoint.

### 3.5 Validasi Log Serial (`#lg`)
- **`[P2]` Parser Log Rapuh (`astar_planner.html:84`):**
  - Tidak memanggil `.trim()`, sehingga baris dengan spasi awal atau `\r\n` bisa gagal dicocokkan dengan `startsWith('LOG')`.
  - Baris kosong atau baris hanya koma `,` terkonversi `+"" === 0`, menghasilkan titik palsu `[0, 0]` di pojok kiri bawah arena!
  - Data `t` (timestamp), `yaw`, dan `depan` (ultrasonic) dibuang begitu saja; belum ada ringkasan galat lintasan terhadap jalur rencana.

### 3.6 Template Ekspor Firmware (`ino()`, baris 88–135)
- **`[P0 — Ditangguhkan hingga Verifikasi Hardware]` Target Chip Salah (ESP32 vs Arduino Nano):**  
  Template menghasilkan kode khusus **ESP32 Arduino Core 3.x** (`IRAM_ATTR`, `ledcAttach`, `ledcWrite`, `Serial.printf`, pin `25..35`, level logika `3.3V`, `MAP_ROWS` di RAM ~3.78 KB untuk grid 61×61). Ini **tidak dapat dikompilasi maupun dijalankan di Arduino Nano (ATmega328P, SRAM 2 KB)**. Sesuai batasan teknis Phase 1, target firmware **tidak diubah** sebelum spesifikasi pin & rangkaian Arduino Nano diverifikasi (lihat `HARDWARE_REQUIREMENTS.md`).
- **Bug Internal pada Template ESP32 Existing:**
  - `gz()` tidak memeriksa `Wire.available() == 2` sebelum `Wire.read()`.
  - `goTo()` memanggil `us()` (`pulseIn(..., 12000)`) di dalam loop kontrol heading, memblokir loop hingga `12 ms` setiap siklus saat tidak ada pantulan.
  - `Start == Goal` menghasilkan `NWP = 0` (error kompilasi C++).
  - `dl()` (`astar_planner.html:85`) tidak memanggil `URL.revokeObjectURL` sehingga terjadi kebocoran memori Blob URL.

---

## 4. Audit Frontend Quality (Vercel Web Interface Guidelines)

```text
## astar_planner.html

astar_planner.html:1 - missing <meta name="theme-color"> and color-scheme: dark on <html>
astar_planner.html:1 - missing <link rel="icon"> causing 404 console error for /favicon.ico
astar_planner.html:4 - #app lacks semantic landmarks (<header>, <main>, <aside>) and <h1> heading
astar_planner.html:5 - <canvas id="c"> missing role, aria-label, and keyboard drawing/inspection alternative
astar_planner.html:5 - fixed width/height 610x610 without devicePixelRatio HiDPI scaling
astar_planner.html:9 - label/control hit targets < 44x44px for touch devices
astar_planner.html:11 - button missing :hover, :active, and :focus-visible states
astar_planner.html:14 - textarea#lg missing explicit <label for="lg"> or aria-label, spellcheck="false", and placeholder with "…"
astar_planner.html:17 - #st status readout missing aria-live="polite"
astar_planner.html:21 - destructive actions (#rs, #cl) apply immediately with no undo or confirmation
astar_planner.html:23 - <select> options unclosed (<option>) and missing native dark styling
astar_planner.html:33 - numeric <input> elements lack min/max constraints, name attributes, and tabular-nums alignment
astar_planner.html:81 - pointer drag lacks setPointerCapture and pointercancel cleanup
astar_planner.html:85 - URL.createObjectURL never revoked via URL.revokeObjectURL
astar_planner.html:87 - native alert() blocks thread instead of inline feedback
```

---

## 5. Temuan Positif yang Dipertahankan

1. **Zero-Dependency & Ringan:** Berjalan langsung di browser tanpa bundler atau library eksternal.
2. **Feedback Real-Time:** Perubahan parameter dan gambar dinding langsung memperbarui C-space, jalur A*, dan laporan secara instan.
3. **Model C-Space Konservatif:** Pemakaian circumradius `hypot(rw, rl)/2 + mg` menjamin robot *differential drive* aman berotasi di sel mana pun yang dinyatakan bebas.
4. **Alur End-to-End Terpadu:** Menggabungkan perencanaan peta, kinematika, ekspor kode, dan overlay log serial aktual dalam satu antarmuka.

---

## 6. Usulan Arsitektur Modular (Rencana Phase 1B)

Refactoring memisahkan aplikasi menjadi modul ES (`<script type="module">`) tanpa mengubah inti A* maupun memaksa migrasi firmware sebelum verifikasi hardware:

```text
UAS/
├── astar_planner.html         # Dipertahankan sebagai arsip baseline (atau diganti setelah review)
├── index.html                 # Entry point aplikasi modular (semantic HTML5, dark shell)
├── css/
│   ├── tokens.css             # Variabel CSS dari DESIGN_SYSTEM.md
│   ├── base.css               # Reset ringan, tipografi, focus-visible, color-scheme: dark
│   ├── layout.css             # Engineering workspace grid (Topbar + Canvas Stage + Inspector)
│   └── components.css         # Buttons, tool strip, tabs, inputs, KPI cards, status badges
└── js/
    ├── main.js                # State store terpusat, orchestrator UI & A*, keyboard shortcuts
    ├── core/
    │   ├── constants.js       # Dimensi arena (122 cm), preset maze SEG, batas validasi input
    │   ├── grid.js            # Grid dinding, resampling resolusi tanpa hilang peta, C-space kernel cache, undo stack
    │   ├── astar.js           # Pure 3D A* (x,y,heading) + binary min-heap + stale-entry guard
    │   ├── kinematics.js      # Waypoint extraction, profil trapesium/segitiga, lurus + pivot + arc kinematics
    │   └── logParser.js       # Parser Serial LOG/CSV + statistik galat posisi terhadap jalur rencana
    ├── export/
    │   ├── reportGenerator.js # Format laporan teknis + download helper aman (revokeObjectURL)
    │   └── firmwareExporter.js# Template ESP32 existing (+ guard NWP=0 & warning verifikasi hardware)
    └── ui/
        ├── canvasRenderer.js  # HiDPI 2D canvas renderer, grid cm, penggaris tepi, koordinat hover, layer toggles
        └── controls.js        # Tabbed inspector, inline validation errors, non-blocking toast/undo
```

---

## 7. Ringkasan Checklist Perubahan yang Diajukan untuk Phase 1B

- [ ] Terapkan Dark Technical Workspace sesuai `DESIGN_SYSTEM.md` (fokus utama pada maze arena).
- [ ] Pertahankan 100% seluruh fitur existing (`astar_planner.html`).
- [ ] Perbaiki `[P0]` validasi input numerik (`tp >= 0`, parameter fisik `> 0`) agar tidak pernah terjadi *infinite loop* atau `NaN`.
- [ ] Perbaiki `[P1]` preservasi peta & Start/Goal saat mengganti resolusi grid (`1/2/4 cm`).
- [ ] Perbaiki `[P1]` performa inflasi C-space (precomputed circular kernel) + `requestAnimationFrame` throttling + `setPointerCapture` / `pointercancel`.
- [ ] Perbaiki `[P1]` stale-entry skip pada binary heap A* (hasil jalur identik, ekspansi lebih efisien).
- [ ] Perbaiki `[P1]` kejelasan laporan kinematika (tampilkan pivot turn `v=0` dan arc turn terpisah).
- [ ] Perbaiki `[P2]` parser log serial (abaikan baris kosong/invalid, dukung CRLF/trim), guard `Start == Goal` pada ekspor `.ino`, `revokeObjectURL`, dan undo/konfirmasi untuk `Kosongkan` & `Maze panduan`.
- [ ] Lengkapi aksesibilitas (`<h1>`, landmarks, `aria-live`, keyboard shortcuts, `:focus-visible`, touch targets) dan hapus error 404 favicon.
