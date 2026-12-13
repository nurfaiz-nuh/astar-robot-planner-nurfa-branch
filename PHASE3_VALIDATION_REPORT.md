# PHASE3_VALIDATION_REPORT.md — Laporan Implementasi & Validasi Phase 3

**Tanggal Validasi:** 2026-12-13  
**Baseline Referensi:** `UAS/astar_planner.html` (utuh, `13.392 byte`, tidak dimodifikasi)  
**Cakupan:** Differential Drive Robot Simulation (Robot Visualization, Fixed-Timestep Motion Simulation, Simulation Controls, Footprint Collision Detection, Planned vs Simulated Trajectory Comparison).

---

## 1. Arsitektur Modular Phase 3

Perhitungan matematis simulasi dipisahkan penuh dari rendering Canvas dan binding kontrol UI menggunakan Vanilla JavaScript ES Modules:

| Modul | Peran & Tanggung Jawab |
|---|---|
| `js/sim/differentialDrive.js` | Model kinematika murni differential drive (`v = (r/2)(ωR+ωL)`, `ω = (r/L)(ωR-ωL)`, `dx/dt = v cos θ`, `dy/dt = v sin θ`, `dθ/dt = ω`) dengan integrasi numerik *fixed-timestep* RK2 midpoint dan *extension hook* (`dynamicsHook`) untuk fase dinamika mendatang. |
| `js/sim/robotState.js` | Struktur state pose robot (`status, t, x, y, thetaRad, thetaDeg, v, omegaRad, wL, wR, distanceTraveled, progress, collision, trail`). |
| `js/sim/collisionDetection.js` | Deteksi tabrakan berbasis footprint persegi panjang berorientasi (`rw × rl`) menggunakan *Separating Axis Theorem (OBB vs AABB)* terhadap sel dinding dan batas arena `122×122 cm`. |
| `js/sim/trajectoryComparison.js` | Perbandingan *Planned Trajectory* (Phase 2) vs *Simulated Trajectory* (Phase 3): jarak tempuh, durasi, deviasi posisi sesaat/maksimum, *Cross-Track Error* (Mean/Max/RMSE), dan *Final Position Error* ke Goal. |
| `js/sim/simulationEngine.js` | Engine simulasi deterministik `DifferentialDriveSimulator` (`dt = 0.01 s` / 100 Hz) dengan akumulator independen dari frame rate browser, `play()`, `pause()`, `resume()`, `reset()`, `stepFixed()`, auto-stop pada Goal & Collision (tanpa memodifikasi jalur A*). |
| `js/ui/robotRenderer.js` | Renderer Canvas 2D khusus robot differential drive: bodi persegi panjang berorientasi, dua roda kiri/kanan terpisah `L`, indikator arah depan & vektor heading, jejak *simulated trajectory* (`#a3e635`), dan penanda lokasi tabrakan. |
| `js/ui/simControls.js` | Binding UI untuk kontrol simulasi, indikator *parameter asumsi*, status collision detection, tabel state robot, dan tabel perbandingan trajectory. |

---

## 2. Batasan Rekayasa & Parameter Asumsi

- Seluruh simulasi menggunakan konfigurasi existing sebagai *single source of truth* (`rw = 12 cm`, `rl = 14 cm`, `r = 3.25 cm`, `L = 13 cm`, `vm = 20 cm/s`, `ac = 40 cm/s²`, `wm = 90 °/s`, `aw = 180 °/s²`) yang secara eksplisit diberi indikator visual **`asumsi`** (*provisional simulation assumptions*, bukan data hardware fisik).
- Model bersifat kinematika murni tanpa torsi motor, slip roda, friksi, atau telemetri sensor hardware palsu.
- Tidak ada koneksi hardware, tidak ada implementasi firmware baru, dan tidak ada flashing.

---

## 3. Hasil Pengujian Matematis Independen (`tests/verify-phase3-sim.mjs`)

Dieksekusi via `node tests/verify-phase3-sim.mjs` (**10/10 PASS, exit code 0**) bersama regresi `node tests/verify-phase2-math.mjs` (**9/9 PASS, exit code 0**):

| # | Skenario Uji | Validasi Matematis / Perilaku | Status |
|---|---|---|---|
| 1 | **Gerak lurus** (`40 cm` Timur) | Sampai tepat di Goal (`finalError = 0.000 cm`), `θ = 0°`, `T = 2.5000 s`, `simulatedDistance = 40.00 cm` | **PASS** |
| 2 | **Pivot 90°** (CCW di tempat) | Setelah `150` step (`1.50 s`): `x, y` tetap konstan, `θ = +90.0°` | **PASS** |
| 3 | **Pivot 180°** (Barat → Timur) | Setelah `250` step (`2.50 s`): `x, y` tetap konstan, `θ = 0.0°` | **PASS** |
| 4 | **Wheel velocity berbeda** (`ωL=2, ωR=6 rad/s`) | `v = 13.0 cm/s`, `ω = 1.0 rad/s`, `R = 13.0 cm`; integrasi setengah lingkaran dari `(60,40)` mencapai `(60.0, 66.0)` hadap `180°` | **PASS** |
| 5 | **Multi-waypoint Maze Panduan + Determinisme** | Dua run terpisah identik bit-for-bit; `plannedDistance = 236.0 cm`, `simulatedDistance = 236.0 cm`, `finalError < 0.05 cm`, `maxCTE < 0.05 cm` | **PASS** |
| 6 | **Collision dengan dinding** | Robot menabrak dinding vertikal `x = 60 cm` tepat saat muka depan `x + 7 >= 60` (`x ≈ 53 cm`), berhenti otomatis (`status = 'collision'`, `type = 'wall'`, `v = 0`), jalur A* tidak berubah | **PASS** |
| 7 | **Robot keluar arena** | Robot melewati batas `x = 122 cm` → berhenti otomatis (`status = 'collision'`, `type = 'out_of_bounds'`) | **PASS** |
| 8 | **Pause & Resume** | Saat `paused`, `advanceWallClock()` tidak memajukan `t` atau `x`; `resume()` menyelesaikan hingga `goal_reached` | **PASS** |
| 9 | **Reset** | Mengembalikan `status = 'idle'`, `t = 0`, pose awal, `trail.length = 1`, `collision = null` | **PASS** |
| 10 | **Goal reached & nol NaN/Infinity** | Termasuk kasus trivial `Start == Goal` → berhenti bersih `progress = 1`, `v = 0`, `ω = 0`, nol `NaN`/`Infinity` | **PASS** |

---

## 4. Hasil Pengujian Browser & Visual (Playwright CLI + Impeccable)

| # | Skenario Browser | Hasil Terverifikasi | Status |
|---|---|---|---|
| 1 | Paritas Baseline Phase 1–2 | `Jalur ditemukan: 236 cm, 4 belokan`, mode `Visualisasi A*` tetap berjalan (`Langkah` → `stepCount = 1`, `openCount = 4`) | **PASS** |
| 2 | Step, Play (4×), Pause mid-run | `Step` → `t = 0.10 s`; `Play 4×` + `Pause` → `t = 8.90 s (44%)`, pose `(98.0, 55.0) cm`, bodi robot persegi panjang + 2 roda + jejak lime ter-render rapi | **PASS** |
| 3 | Resume hingga Goal Tercapai | Berhenti otomatis pada `t = 20.30 s (100%)`, `(17.00, 107.00) cm`, `Planned vs Simulated = 236.00 / 236.00 cm`, `Final Position Error = 0.000 cm`, `Cross-Track RMSE = 0.000 cm` | **PASS** |
| 4 | Reset | Kembali ke `status = 'idle'`, `t = 0` | **PASS** |
| 5 | Responsivitas Desktop & Mobile | Desktop `1440×900` (`sw = 1440`) & Mobile `390×844` (`sw = 390`) — nol *horizontal overflow* | **PASS** |
| 6 | Console & Impeccable Detector | **0 Errors, 0 Warnings** pada konsol browser; `impeccable detect --json` mengembalikan `[]` (0 temuan setelah perbaikan padding `.mode-switch` & ukuran font `11px` pada `.tag-assumption`) | **PASS** |
