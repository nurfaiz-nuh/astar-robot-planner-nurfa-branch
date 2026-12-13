# A* Robot Planner — Robotics Engineering Workspace

Aplikasi web rekayasa berbasis **Vanilla HTML, CSS, dan JavaScript ES Modules** (tanpa framework, tanpa backend) untuk perancangan jalur maze `122×122 cm` dengan algoritma **A\***, analisis trajectory & kinematika *differential drive*, simulasi kinematika real-time, integrasi hardware multi-MCU (**Arduino Nano ATmega328P** & keluarga **ESP32**), komunikasi serial terproteksi, persistensi proyek IndexedDB, dan generasi laporan teknik.

---

## Fitur Utama (9 Workspace Terintegrasi)

1. **Overview:** Ringkasan real-time proyek aktif, perencanaan A\*, simulasi, kompatibilitas hardware, dan proyek tersimpan.
2. **Planner:** Editor maze `122×122 cm` HiDPI (`1 / 2 / 4 cm`), inflasi zona aman C-space, preset peta + `Undo`, Visualisasi A\* (*Open/Closed Set* & `g/h/f`), serta inspector parameter robot.
3. **Trajectory:** Profil kecepatan trapesium/segitiga untuk gerak lurus & *pivot turn* (`v = 0`), referensi *arc turn*, 6 grafik teknik HiDPI dengan hover crosshair, tabel segmen & waypoint.
4. **Simulation:** Simulasi kinematika *differential drive* dengan *fixed timestep* (`0.01 s`), deteksi tabrakan OBB dinding/batas arena, serta perbandingan *Planned vs Simulated Trajectory* (CTE & Final Error).
5. **Hardware:** Multi-MCU Board Registry (Arduino Nano Classic + 5 varian ESP32 + extension hooks STM32/RP2040), Modular Component Registry, Pin Mapping Editor, Compatibility Validator 11-titik (`PASS`/`WARNING`/`BLOCKED`), meteran estimasi SRAM/Flash, dan Multi-MCU Firmware Generator (`.ino`).
6. **Monitor:** Protokol Serial v1 melalui Web Serial API & Mock (Offline) Mode, keselamatan motor eksplisit (`ARM/DISARM/E-STOP/GO/Clear Fault`), telemetri langsung, dan Manual Serial Log Fallback.
7. **Projects:** Persistensi lokal **IndexedDB** dengan skema JSON berversi `1.0.0` (+ migrasi `0.9.x`), dialog konfirmasi hapus, ekspor/impor JSON, dan perbandingan antarskenario.
8. **Reports:** Generator laporan teknik selektif 15 bagian dengan pratinjau langsung A4, ekspor HTML standalone, Print-to-PDF native, 4 ekspor CSV bermetadata, dan label klasifikasi sumber data eksplisit.
9. **Settings:** Preferensi ruang kerja fungsional, pintasan keyboard, dan informasi dukungan browser.

---

## Menjalankan Secara Lokal

```powershell
node server.mjs
```
- **Aplikasi Utama:** `http://127.0.0.1:4173/index.html`
- **Baseline Original (Utuh):** `http://127.0.0.1:4173/astar_planner.html`

---

## Pengujian & Regresi Otomatis

```powershell
# Unit & regression tests (37/37 PASS)
node tests/verify-phase2-math.mjs
node tests/verify-phase3-sim.mjs
node tests/hardware/verify-phase4-hardware.mjs
node tests/phase5/verify-phase5-data.mjs

# Verifikasi kompilasi firmware lokal (membutuhkan arduino-cli + core terpasang)
node tests/firmware/verify-phase4-compile.mjs
```

---

## Struktur Proyek

```text
UAS/
├── index.html                  # Aplikasi final 9-workspace
├── astar_planner.html          # Baseline original Phase 1 (dipertahankan utuh)
├── server.mjs                  # Server HTTP statis untuk pengembangan lokal
├── css/                        # tokens.css, base.css, layout.css, components.css
├── js/
│   ├── main.js                 # Entry point & orkestrasi state
│   ├── core/                   # constants, grid, astar, kinematics, trajectory, logParser
│   ├── sim/                    # differentialDrive, robotState, collisionDetection, trajectoryComparison, simulationEngine
│   ├── hardware/               # boardRegistry, componentRegistry, compatibilityValidator, configurationManager, firmwareGenerator, telemetryParser, serialTransport
│   ├── data/                   # projectSchema, projectStorage, dataExporter, engineeringReport
│   ├── export/                 # reportGenerator, firmwareExporter
│   └── ui/                     # appShell, canvasRenderer, robotRenderer, chartRenderer, controls, simControls, hardwareWorkspace, projectWorkspace
├── firmware/                   # Core, HAL, AVR/ESP32 adapters, component drivers, protocol v1
├── tests/                      # Automated math, sim, hardware, compile, and data tests
└── .github/workflows/          # GitHub Pages static deployment workflow
```

---

## Dokumentasi Lengkap

- [FINAL_USER_GUIDE.md](./FINAL_USER_GUIDE.md) — Panduan penggunaan seluruh workspace & fitur
- [FINAL_DESIGN_SYSTEM.md](./FINAL_DESIGN_SYSTEM.md) — Sistem desain final Phase 6 (*Precision Robotics Engineering Workspace*)
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Panduan deployment statis GitHub Pages
- [HARDWARE_REQUIREMENTS.md](./HARDWARE_REQUIREMENTS.md) — Spesifikasi, pinout provisional & batas verifikasi hardware fisik
- [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) — Status penyelesaian Phase 1–6
- Laporan Validasi: [Phase 1](./PHASE1_VALIDATION_REPORT.md) · [Phase 2](./PHASE2_VALIDATION_REPORT.md) · [Phase 3](./PHASE3_VALIDATION_REPORT.md) · [Phase 4](./PHASE4_VALIDATION_REPORT.md) · [Phase 5](./PHASE5_VALIDATION_REPORT.md) · [Phase 6](./PHASE6_VALIDATION_REPORT.md)
