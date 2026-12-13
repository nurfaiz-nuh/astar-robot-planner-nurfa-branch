# PHASE1_VALIDATION_REPORT.md — Laporan Implementasi & Validasi Phase 1B/1C

**Tanggal Validasi:** 2026-12-13  
**Baseline Referensi:** `UAS/astar_planner.html` (137 baris, 13.392 byte — **utuh, tidak dimodifikasi**)  
**Aplikasi Modular Baru:** `UAS/index.html` + `css/` + `js/` + `server.mjs`

---

## 1. Ringkasan Arsitektur Modular (Phase 1B)

Seluruh fitur eksisting pada `astar_planner.html` telah direfaktor ke dalam arsitektur modular Vanilla HTML, CSS, dan JavaScript ES Modules (zero external frameworks):

| File | Peran & Tanggung Jawab |
|---|---|
| `server.mjs` | HTTP static server lokal zero-dependency (`127.0.0.1:4173`) dengan MIME type eksplisit untuk ES Modules dan proteksi path traversal. |
| `index.html` | Shell semantik HTML5 (`<header>`, `<main>`, `<aside>`, ARIA tabs, skip link, ikon inline SVG, favicon inline untuk nol error 404). |
| `css/tokens.css` | Design tokens *Precision Robotics Workbench* (`color-scheme: dark`, palet slate/cyan/semantic robotics, tabular typography). |
| `css/base.css` | Reset ringan, `:focus-visible`, `::selection`, dark scrollbars, utilitas `[hidden]`, dan `@media (prefers-reduced-motion: reduce)`. |
| `css/layout.css` | Layout *canvas-first* `100dvh` (Topbar `48px`, Center Arena Stage `1fr`, Right Inspector Dock `390px`/`340px`, serta stacked responsive `< 960px`). |
| `css/components.css` | Styling tombol, tool selector, tabs, input unit tervalidasi, tabel kinematika & waypoint, notice box, dan non-blocking toast. |
| `js/core/constants.js` | Konstanta arena `122×122 cm`, preset `Goal 1/2` & `SEG`, skema 10 parameter, serta `validateParams()` dengan batas aman. |
| `js/core/grid.js` | Grid `Uint8Array`, `resampleWallGrid()` (preservasi peta saat ganti resolusi), precomputed circular kernel C-space, dan undo stack (30 langkah). |
| `js/core/astar.js` | Algoritma A* 3D `(x, y, heading)` + binary min-heap + `closed` array (skip *stale entries*), menjaga optimalitas identik dengan baseline. |
| `js/core/kinematics.js` | Ekstraksi waypoint, profil waktu trapesium/segitiga, serta pemisahan tegas **Gerak Lurus**, **Pivot Turn (`v=0`)**, dan **Referensi Arc Turn (`v=Vmax`)**. |
| `js/core/logParser.js` | Parser Serial log (`LOG,t,x,y,yaw,depan` & `x,y`) dengan trimming/CRLF & filter baris kosong, plus kalkulasi CTE RMSE & galat Goal. |
| `js/export/reportGenerator.js` | Generator laporan teks + unduh file aman dengan `URL.revokeObjectURL`. |
| `js/export/firmwareExporter.js` | Generator template ESP32 (Arduino core 3.x) yang dipertahankan dari baseline dengan guard `Start == Goal` (`NWP=0`) dan peringatan kompatibilitas Arduino Nano. |
| `js/ui/canvasRenderer.js` | Renderer HiDPI Canvas 2D (`devicePixelRatio`), penggaris `cm`, klip ketat batas `122 cm`, panah arah jalur, dan *heading arrow* Start. |
| `js/ui/controls.js` | Pembentuk form parameter, render error inline, tabel kinematika & waypoint, ringkasan log, dan toast Undo. |
| `js/main.js` | State store, `setPointerCapture` + `pointercancel`, `requestAnimationFrame` throttling saat drag, dan shortcut keyboard (`1–4`, `Ctrl+Z`, Arrow+Space). |

---

## 2. Investigasi & Perbaikan Penyebab Exit Code 1 pada Playwright CLI Sebelumnya

Pada audit awal Phase 1A, perintah Playwright CLI gagal dengan **exit code 1** karena tiga faktor teknis:
1. **Pemblokiran `file://` oleh Playwright CLI:** Membuka `file:///.../astar_planner.html` ditolak langsung oleh kebijakan keamanan Playwright CLI (`Access to "file:" protocol is blocked`).
2. **Lifecycle Background Server pada Inline PowerShell:** Pemanggilan `node -e "..."` di dalam `Start-Process` memutus quoting sehingga proses server keluar sebelum Playwright terhubung (`ERR_CONNECTION_REFUSED`).
3. **Quoting `eval` di PowerShell:** Ekspresi multi-pernyataan atau tanda kutip ganda bersarang pada `npx playwright-cli eval` menghasilkan `SyntaxError` atau terpecah menjadi beberapa argumen CLI.

**Solusi yang Diimplementasikan:**
- Menambahkan `server.mjs` sebagai HTTP server lokal yang stabil dan portabel (`node server.mjs`).
- Membungkus ekspresi `playwright-cli eval` sebagai arrow function bersih `() => ({ ... })` tanpa semicolon/quoting bersarang yang terpecah di PowerShell.

---

## 3. Matriks Pengujian Phase 1C (Playwright CLI + Static Detector)

Seluruh skenario di bawah dijalankan setelah edit terakhir terhadap `http://127.0.0.1:4173/index.html` dan dibandingkan terhadap baseline `http://127.0.0.1:4173/astar_planner.html`:

| # | Skenario Uji | Hasil Baseline (`astar_planner.html`) | Hasil Aktual (`index.html`) | Status |
|---|---|---|---|---|
| 1 | **Default Maze Panduan (`2 cm`, Barat → Goal 1)** | `236 cm`, `4 belokan`, `118 sel`, `19.5 s`, 5 segmen waypoint | `236.0 cm`, `4 belokan`, `118 sel`, `19.5 s`, 6 baris waypoint (`S + 5`) | **PASS (100% Paritas)** |
| 2 | **Preset Goal 2 (Kanan Atas)** | `Jalur ditemukan: 154 cm, 3 belokan` | `Jalur ditemukan: 154 cm, 3 belokan` | **PASS (100% Paritas)** |
| 3 | **Pemisahan Kinematika** | Hanya arc turn (`9.30 / 3.01 rad/s`) | Lurus `6.15 rad/s (58.8 RPM)`, Pivot `+3.14 / -3.14 rad/s`, Arc `9.30 / 3.01 rad/s (R 12.7 cm)`, Encoder `1.021 cm/tick` | **PASS** |
| 4 | **Gambar Dinding + Ganti Resolusi (`2 → 1 → 4 cm`)** | Peta hilang ter-reset ke default | Dinding `81 → 82` sel, lalu di-resample ke `328` sel (`1 cm`) dan `42` sel (`4 cm`) tanpa kehilangan peta | **PASS (`[P1]` Fixed)** |
| 5 | **Kosongkan + Undo** | Tidak ada undo | `Kosongkan` → `0` sel, klik `Undo` → pulih ke `42` sel | **PASS** |
| 6 | **Validasi Input Ekstrem (`tp = -5`, `vm = 0`)** | Browser hang / `Infinity` | Error inline muncul untuk `tp` & `vm`, status `"Periksa parameter robot yang tidak valid."`, nol hang, pulih ke `248 cm` saat diperbaiki | **PASS (`[P0]` Fixed)** |
| 7 | **Edge Case `Start == Goal` + Guard `.ino`** | `NWP = 0` → `WP[0][2]={}` ilegal | Status `0 cm, 0 belokan`, `#export-notice` tampil non-blocking menolak ekspor `.ino` saat 0 waypoint | **PASS (`[P2]` Fixed)** |
| 8 | **Parser Log Serial (spasi, CRLF, baris `,` & kosong)** | Baris `,` terbaca sebagai `[0, 0]` | `3` titik valid (`[109,15], [77,15], [77,55]`), `1` baris invalid diabaikan, nol titik `[0,0]` palsu; `RMSE 3.00 cm`, `maks 5.00 cm` | **PASS (`[P2]` Fixed)** |
| 9 | **Ekspor Laporan `.txt` & Template ESP32 `.ino`** | `.txt` & `.ino` terunduh (kebocoran Blob URL) | Keduanya terunduh bersih, `URL.revokeObjectURL` dipanggil, `.ino` memuat header peringatan kompatibilitas Robot Kelas A (Arduino Nano) | **PASS** |
| 10 | **Shortcut Keyboard (`1`, `2`, `3`, `4`)** | Tidak tersedia | Penekanan tombol `2` mengaktifkan `Hapus`, tombol `1` mengaktifkan `Tembok` | **PASS** |
| 11 | **Responsivitas Desktop (`1440×900`) & Mobile (`390×844`)** | Panel memanjang tanpa adaptasi | Desktop `scrollWidth === 1440`, Mobile `scrollWidth === 390` (nol horizontal overflow); inspeksi visual screenshot bersih | **PASS** |
| 12 | **Console Browser & Impeccable Static Detector** | 1 console error (`404 favicon.ico`) | Console browser: **0 Errors, 0 Warnings**. `impeccable detect --json`: **`[]` (0 temuan)** | **PASS** |

---

## 4. Verifikasi Preservasi File Baseline

- `astar_planner.html`: Terverifikasi utuh (`13.392 byte`, timestamp asli `12/13/2026 7:21:12 PM`, tidak tersentuh selama seluruh Phase 1B & 1C).
- Port `4173` dipastikan ditutup bersih setelah verifikasi selesai.
