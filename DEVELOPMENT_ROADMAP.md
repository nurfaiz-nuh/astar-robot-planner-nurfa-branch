# DEVELOPMENT_ROADMAP.md — Rencana Pengembangan Bertahap

Dokumen ini memetakan jalur pengembangan **A* Robot Planner** dari purwarupa single-file `astar_planner.html` menjadi aplikasi web rekayasa lengkap untuk proyek akhir Teknik Robot (Arduino Nano, MPU6050, Ultrasonic, Photoelectric Encoder, Differential Drive).

---

## Phase 1: Foundation, Audit & Modular Refactoring

**Tujuan:** Memahami kondisi sistem eksisting secara menyeluruh, menetapkan standar desain & kebutuhan hardware, lalu merefaktor aplikasi ke arsitektur modular Vanilla JS dengan UI *dark technical workspace* tanpa menghilangkan fitur eksisting dan tanpa mengubah target firmware sebelum hardware terverifikasi.

### Stage 1A — Audit & Perencanaan *(Selesai)*
- [x] Audit kode `astar_planner.html`, algoritma A*, grid, collision checking, waypoint, trajectory, kinematika, dan generator `.ino`.
- [x] Baseline testing live di browser melalui Playwright CLI.
- [x] Penyusunan dokumen:
  - `TECHNICAL_AUDIT.md`
  - `DESIGN_SYSTEM.md`
  - `DEVELOPMENT_ROADMAP.md`
  - `HARDWARE_REQUIREMENTS.md`
- [x] **Review & Persetujuan User** terhadap hasil audit dan rencana implementasi Stage 1B.

### Stage 1B — Refactoring Modular & UI Overhaul *(Selesai)*
- [x] Bangun struktur modular (`index.html`, `css/`, `js/core/`, `js/export/`, `js/ui/`, `server.mjs`) menggunakan Vanilla HTML, CSS, dan ES Modules (tanpa framework), dengan `astar_planner.html` dipertahankan utuh sebagai baseline.
- [x] Terapkan `DESIGN_SYSTEM.md` (Dark Technical Workspace, canvas-first, 3-tab inspector, tabular metrics).
- [x] Pertahankan 100% fitur eksisting (`Tembok`, `Hapus`, `Start`, `Goal`, preset `Goal 1/2`, `Maze panduan`, `Kosongkan`, 10 parameter, grid `1/2/4 cm`, arah awal `0–3`, toggle zona aman, laporan, ekspor `.txt` & `.ino`, parser log serial).
- [x] Selesaikan bug hasil audit Phase 1:
  - Validasi batas input numerik (`tp >= 0`, parameter fisik `> 0`) untuk mencegah *infinite loop* & `NaN`.
  - Preservasi peta & Start/Goal saat resolusi grid diubah.
  - Optimasi inflasi C-space dengan *precomputed circular kernel* + `requestAnimationFrame` throttling.
  - Stale-entry skip pada heap A* (logika optimalitas A* tetap dipertahankan).
  - Pemisahan jelas kinematika lurus, *pivot turn* (`v = 0`), dan referensi *arc turn* pada laporan.
  - Perbaikan parser log serial (`trim`, skip baris kosong/invalid), guard `Start == Goal` pada ekspor `.ino`, `revokeObjectURL`, undo stack aksi destruktif, dan aksesibilitas WCAG AA.
- [x] Tetap pertahankan template `.ino` target ESP32 dengan penanda status belum kompatibel dengan Robot Kelas A (Arduino Nano).

### Stage 1C — Validasi Phase 1 *(Selesai & Lulus)*
- [x] Pengujian fungsional lengkap via Playwright CLI (local HTTP server `server.mjs`):
  - Verifikasi hasil default A* identik dengan baseline (`236.0 cm`, `4 belokan`, `118 sel`, `5 waypoint` / 6 titik, `19.5 s`) dan Goal 2 (`154 cm`, `3 belokan`).
  - Uji seluruh alat gambar (klik & drag), preset `Goal 1`, `Goal 2`, `Maze panduan`, `Kosongkan` + `Undo`.
  - Uji ganti resolusi `1 cm`, `2 cm`, `4 cm` tanpa kehilangan dinding custom.
  - Uji input ekstrem/negatif (`tp = -5`, `vm = 0`, teks non-angka) tidak menyebabkan freeze/crash.
  - Uji parser log serial (`LOG,...` dan `x,y`) + validasi overlay magenta & metrik CTE di canvas.
  - Uji ekspor `.txt` dan `.ino` (termasuk guard `Start == Goal`).
  - Uji responsivitas desktop (`1440×900`) dan mobile (`390×844`), zero console errors, keyboard navigation, serta lulus `impeccable detect --json` (`[]`).
- [x] Dokumentasi hasil validasi di `PHASE1_VALIDATION_REPORT.md`.

---

## Phase 2: Advanced Path Planning, Trajectory Planning & Engineering Analysis *(Selesai & Tervalidasi)*

**Prasyarat:** Phase 1 selesai dan tervalidasi 100%.

**Implementasi yang Diselesaikan:**
- [x] **Feature A — A\* Search Visualization:** Visualisasi *Open Set*, *Closed Set*, node aktif beserta nilai `g(n), h(n), f(n)` di bar telemetri dan HUD kursor, dengan kontrol `Mulai A*`, `Jeda/Lanjut`, `Langkah`, `Reset`, dan pengaturan kecepatan (`1–60 node/f`) tanpa mengubah hasil optimalitas A\*.
- [x] **Feature B — Waypoint & Heading Analysis:** Analisis koordinat `(X, Y)`, heading per waypoint, jarak antar-titik, sudut perubahan arah `Δθ`, label arah putaran (`Lurus`, `Belok Kiri (CCW)`, `Belok Kanan (CW)`, `Putar Balik (180°)`), jumlah belokan, dan total sudut rotasi.
- [x] **Feature C — Trajectory Planning (`js/core/trajectory.js`):** Profil kecepatan trapesium & segitiga untuk gerak lurus dan *pivot turn* (`v = 0`) dengan percepatan linear `a` dan percepatan sudut `α` (konfigurabel/asumsi), segmentasi gerak eksplisit, serta pemisahan tegas *Arc Turn* sebagai mode referensi.
- [x] **Feature D — Engineering Analysis (`js/ui/chartRenderer.js`):** 6 grafik teknik HiDPI Canvas 2D murni (`Position X`, `Position Y`, `Linear Velocity`, `Angular Velocity`, `Linear Acceleration`, `Wheel Angular Velocity ωL & ωR`) lengkap dengan *hover crosshair* dan ringkasan 6 metrik utama.
- [x] **Validasi Matematis & Browser:** 9 uji matematis independen di `tests/verify-phase2-math.mjs` + uji interaktif & visual Playwright CLI + `impeccable detect --json` (`[]`), terdokumentasi di `PHASE2_VALIDATION_REPORT.md`.

---

## Phase 3: Differential Drive Robot Simulation *(Selesai & Tervalidasi)*

**Prasyarat:** Phase 1 & Phase 2 selesai dan tervalidasi 100%.

**Implementasi yang Diselesaikan:**
- [x] **Feature A — Robot Visualization (`js/ui/robotRenderer.js`):** Bodi robot persegi panjang (`12×14 cm` konfigurabel), dua roda kiri & kanan (`L = 13 cm`), indikator arah depan & vektor heading, pose `(X, Y, θ)`, dan jejak *simulated trajectory*.
- [x] **Feature B — Motion Simulation (`js/sim/differentialDrive.js`, `js/sim/simulationEngine.js`):** Integrasi numerik kinematika differential drive dengan *fixed timestep* (`0.01 s`, independen dari frame rate browser), gerak lurus, pivot 90°/180°, multi-waypoint, dan berhenti otomatis di Goal.
- [x] **Feature C — Simulation Controls (`js/ui/simControls.js`):** `Play`, `Pause`/`Resume`, `Step`, `Reset`, `Speed (0.25×–4×)`, waktu simulasi, progress bar, dan indikator visual parameter asumsi.
- [x] **Feature D — Collision Detection (`js/sim/collisionDetection.js`):** Deteksi tabrakan OBB vs dinding & batas arena `122×122 cm` yang menghentikan simulasi otomatis tanpa mengubah jalur A\*.
- [x] **Feature E — Trajectory Comparison (`js/sim/trajectoryComparison.js`):** Perbandingan *Planned Trajectory* vs *Simulated Trajectory* (jarak, durasi, deviasi posisi, *Cross-Track Error*, dan *Final Position Error*).
- [x] **Validasi:** 10 uji matematis independen di `tests/verify-phase3-sim.mjs` + uji Playwright CLI + `impeccable detect --json` (`[]`), terdokumentasi di `PHASE3_VALIDATION_REPORT.md`.

---

## Phase 4: Universal Hardware Integration *(Selesai & Tervalidasi — Kompilasi & Software)*

**Implementasi yang Diselesaikan:**
- [x] **Multi-MCU Board Registry (`js/hardware/boardRegistry.js`):** Profil **Arduino Nano Classic (ATmega328P)** (New & Old Bootloader) + **5 varian ESP32** (`ESP32`, `ESP32-S2`, `ESP32-S3`, `ESP32-C3`, `ESP32-C6`) + *extension hook* untuk STM32/RP2040.
- [x] **Modular Component Registry (`js/hardware/componentRegistry.js`):** Motors, Motor Drivers (Generic 3-pin PWM/DIR & 2-pin Dual-PWM), Photoelectric Encoder, MPU6050, Ultrasonic TRIG/ECHO, UART Serial, serta interface ekstensi (Servo, Stepper, BLDC, BNO055, VL53L0X, Wi-Fi, BLE, MQTT).
- [x] **11-Point Compatibility Validator (`js/hardware/compatibilityValidator.js`):** Validasi MCU-komponen, konflik pin, kapabilitas pin, PWM, Timer, Interrupt, I2C/UART/Wi-Fi/BLE, level tegangan 5V↔3.3V, estimasi SRAM/Flash, dan library (`PASS` / `WARNING` / `BLOCKED`).
- [x] **Layered C++ Firmware & Generator (`firmware/` & `js/hardware/firmwareGenerator.js`):** Pemisahan Robotics Core, HAL Interface, Platform Adapters (AVR & ESP32), Component Drivers, dan Serial Protocol v1. Terverifikasi kompilasi aktual via `arduino-cli` untuk Arduino Nano (**35% Flash, 27% SRAM, 0 warning**) serta ESP32, ESP32-S2, dan ESP32-S3 (limitasi paket SDK lokal untuk C3/C6 didokumentasikan).
- [x] **Serial Protocol v1, Web Serial & Mock Transport (`js/hardware/telemetryParser.js`, `js/hardware/serialTransport.js`, `js/ui/hardwareWorkspace.js`):** Safety ARM/DISARM/E-STOP, safe-stop saat disconnect, communication timeout, Serial Console, Telemetry Dashboard, dan Manual Log Import fallback.
- [x] **Validasi & Laporan:** 12 unit test hardware/protokol + regresi Phase 2 (9/9) & Phase 3 (10/10) + Playwright CLI + `impeccable detect --json` (`[]`), terdokumentasi di `PHASE4_VALIDATION_REPORT.md`. *(Pengujian hardware fisik tetap berstatus `NOT TESTED` hingga robot fisik tersedia).*

---

## Phase 5: Reporting, Data Management & Web Deployment *(Selesai & Tervalidasi)*

**Implementasi yang Diselesaikan:**
- [x] **Project & Scenario Management (`js/data/projectSchema.js`, `js/data/projectStorage.js`, `js/ui/projectWorkspace.js`):** Persistensi lokal browser berbasis **IndexedDB** (`astar_robot_planner_db`) untuk buat baru, simpan, muat, duplikat, ubah nama, hapus, serta ekspor/impor JSON berversi (`1.0.0`) dengan validasi ketat dan migrasi skema lama (`0.9.x`).
- [x] **Metadata-Rich Data Exporter (`js/data/dataExporter.js`):** Ekspor Trajectory CSV, Simulation Log CSV, Telemetry CSV, Hardware & Build CSV, dan Project JSON lengkap dengan metadata (timestamp, nama proyek, sumber data, profil MCU, satuan, versi skema).
- [x] **Selective 15-Section Engineering Report Generator (`js/data/engineeringReport.js`):** Laporan HTML standalone (dengan embed PNG canvas Maze & Grafik) dan cetak PDF native (`@media print` iframe), dilengkapi klasifikasi sumber data eksplisit (`PLANNED`, `SIMULATED`, `MOCK`, `PHYSICAL: NOT TESTED`).
- [x] **Engineering Results & Scenario Comparison Dashboard:** Ringkasan metrik lintas fase (jarak, belokan, waktu trajectory vs simulasi, kecepatan/akselerasi maks, CTE, final error, kompatibilitas hardware, status build & fisik) serta tabel perbandingan antarskenario tersimpan.
- [x] **Static Web Deployment (GitHub Pages):** Path aset relatif penuh (aman untuk subpath repositori), `.nojekyll`, `.github/workflows/deploy-pages.yml`, `DEPLOYMENT.md`, dan feature detection Web Serial tanpa dependensi backend.
- [x] **Validasi & Laporan:** 6 unit test Phase 5 (`tests/phase5/verify-phase5-data.mjs`) + regresi penuh 37/37 PASS (Phase 2–5) + Playwright CLI (desktop/mobile zero-overflow, 0 console errors) + `impeccable detect --json` (`[]`), terdokumentasi di `PHASE5_VALIDATION_REPORT.md`. *(Pengujian hardware fisik tetap berstatus `NOT TESTED` hingga robot fisik tersedia).*

---

## Phase 6: Complete UI/UX Redesign & Product Polish *(Selesai & Tervalidasi — Taste-Led Rilis Final)*

**Implementasi yang Diselesaikan:**
- [x] **Taste-Led Design Direction (`design-taste-frontend` + Impeccable):** Transformasi penuh dari dashboard biru-slate/neon-cyan ke **Warm Carbon & Precision Sage (`charcoal-room-sage`)** dengan tipografi **`Manrope` + `JetBrains Mono`**, 90–95% permukaan netral, satu aksen terisi per view, 100% *sentence case*, dan nol teks di bawah `13px` (`FINAL_DESIGN_SYSTEM.md`).
- [x] **Global Canvas-First Shell (`js/ui/appShell.js`):** Sidebar ramping `204px` (collapsible ke `58px` + mobile drawer + bottom nav), Top Command Bar `48px` bersih, Shared Dominant Arena Stage (`714×645 px` hingga `714×696 px`) dengan 1 Unified Studio Dock, Contextual Right Inspector `308px` collapsible ber-accordion `<details>`, Bottom Utility Console, serta native `<dialog>` confirmation.
- [x] **Redesign Konsisten 9 Workspace:** `Overview`, `Planner`, `Trajectory` (6 grafik Warm Carbon), `Simulation`, `Hardware` (pin mapping bersih tanpa spam badge & meteran SRAM/Flash), `Monitor`, `Projects`, `Reports` (pratinjau A4 langsung), dan `Settings`.
- [x] **Validasi & Regresi Final:** `impeccable detect --json` = `[]` (exit `0`), Web Design Guidelines review, **37/37** unit/regression test Node.js PASS, Playwright CLI di 9 workspace & 4 viewport (`1440`, `1366`, `820`, `390` — `0px` overflow, 0 console errors), dan `astar_planner.html` utuh. *(Pengujian hardware fisik tetap berstatus `PHYSICAL: NOT TESTED`).*
