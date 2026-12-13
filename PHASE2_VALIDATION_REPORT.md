# PHASE2_VALIDATION_REPORT.md — Laporan Implementasi & Validasi Phase 2

**Tanggal Validasi:** 2026-12-13  
**Baseline Referensi:** `UAS/astar_planner.html` (utuh, tidak dimodifikasi)  
**Cakupan:** Feature A (A* Search Visualization), Feature B (Waypoint & Heading Analysis), Feature C (Trajectory Planning), Feature D (Engineering Analysis & 6 Charts).

---

## 1. Ringkasan Implementasi Phase 2

Seluruh perhitungan matematis dipisahkan bersih ke dalam modul ES di `js/core/` (zero DOM dependency) dan divisualisasikan pada antarmuka *Precision Robotics Workbench*:

| Modul | Peran Phase 2 |
|---|---|
| `js/core/constants.js` | Penambahan parameter konfigurabel `aw` (`Percepatan sudut α`, default `180 °/s²`, bertanda `asumsi`), pemetaan `DIRECTION_DEGREES`, `TURN_LABELS`, dan `TRAJECTORY_ASSUMPTIONS`. |
| `js/core/astar.js` | Penambahan opsi `recordTrace` tanpa mengubah urutan ekspansi maupun hasil optimal A*, plus helper murni `buildSearchSnapshot(trace, stepCount, N)` untuk rekonstruksi *Open Set*, *Closed Set*, dan node aktif `(g, h, f)`. |
| `js/core/kinematics.js` | Penambahan `waypointDetails` (koordinat `X, Y`, heading, jarak segmen, `Δθ`, arah putaran kiri/kanan/putar balik) dan `totalRotationDeg`. |
| `js/core/trajectory.js` | Engine trajectory planning murni: `computeLinearProfile()`, `computeAngularProfile()`, dan `generateTrajectory()` (profil trapesium/segitiga, segmen eksplisit `pivot` + `straight`, sampling waktu presisi termasuk titik sudut profil, serta perhitungan `ωL(t)` & `ωR(t)`). |
| `js/ui/canvasRenderer.js` | Penambahan lapisan visualisasi A* (*Open Set* biru langit, *Closed Set* slate, node aktif amber, dan jalur akhir muncul saat pencarian selesai). |
| `js/ui/chartRenderer.js` | Renderer 6 grafik teknik HiDPI Canvas 2D murni (tanpa library eksternal) dengan *hover crosshair* dan readout nilai presisi. |
| `js/ui/controls.js`, `js/main.js`, `index.html`, `css/` | Integrasi bar kontrol visualisasi A* (`Mulai A*`, `Jeda/Lanjut`, `Langkah`, `Reset`, kecepatan `1–60 node/f`), inspeksi `g/h/f` saat hover sel, dan 4 tab inspector (`Robot`, `Trajectory`, `Grafik`, `Ekspor`). |

---

## 2. Dokumentasi Model Matematis, Asumsi & Batasan

### 2.1 Profil Kecepatan 1D (Trapesium & Segitiga)
Untuk perpindahan $\Delta s$ (linear dalam `cm` atau sudut $|\Delta\theta|$ dalam `°`) dengan batas kecepatan $v_{\max}$ dan percepatan $a_{\max}$:
- Jarak kritis transisi: $d_{\text{crit}} = \frac{v_{\max}^2}{a_{\max}}$
- **Profil Trapesium** ($\Delta s \ge d_{\text{crit}}$):
  $$t_{\text{acc}} = t_{\text{dec}} = \frac{v_{\max}}{a_{\max}}, \quad t_{\text{cruise}} = \frac{\Delta s - d_{\text{crit}}}{v_{\max}}, \quad T = \frac{\Delta s}{v_{\max}} + \frac{v_{\max}}{a_{\max}}, \quad v_{\text{peak}} = v_{\max}$$
- **Profil Segitiga** ($\Delta s < d_{\text{crit}}$):
  $$t_{\text{acc}} = t_{\text{dec}} = \sqrt{\frac{\Delta s}{a_{\max}}}, \quad t_{\text{cruise}} = 0, \quad T = 2\sqrt{\frac{\Delta s}{a_{\max}}}, \quad v_{\text{peak}} = \sqrt{a_{\max}\,\Delta s}$$

### 2.2 Kinematika Roda Differential Drive per Mode
- **Gerak Lurus** ($\omega(t) = 0$): $\omega_L(t) = \omega_R(t) = \frac{v(t)}{r}$
- **Pivot Turn di Tempat** ($v(t) = 0$): $\omega_R(t) = +\frac{(L/2)\,\omega_{\text{rad}}(t)}{r}$, $\omega_L(t) = -\frac{(L/2)\,\omega_{\text{rad}}(t)}{r}$
- **Arc Turn (Referensi Saja):** $\omega_R = \frac{v + (L/2)\omega}{r}$, $\omega_L = \frac{v - (L/2)\omega}{r}$ — **tidak digunakan pada eksekusi trajectory aktual** dan diberi label `ref` hingga karakteristik fisik robot Kelas A diverifikasi.

### 2.3 Asumsi & Batasan Perhitungan
1. Percepatan sudut `aw` (`180 °/s²`) bersifat **asumsi / konfigurabel** hingga diukur pada robot fisik (Arduino Nano + MPU6050 + motor DC).
2. Profil gerak diasumsikan simetris dengan kecepatan awal dan akhir nol pada setiap segmen (stop-and-turn antar waypoint).
3. Waktu trajectory Phase 2 (`20.30 s` pada Maze Panduan default) memperhitungkan ramp percepatan sudut $\alpha$, sementara estimasi waktu Phase 1 (`19.5 s`, $\omega$ konstan + jeda `0.3 s`) tetap dipertahankan pada laporan teks sebagai referensi pembanding.
4. Dinamika beban, slip ban, gesekan lantai, dan deadzone PWM belum dimodelkan sebelum kalibrasi fisik Phase 3.

---

## 3. Hasil Validasi Matematis Independen (`tests/verify-phase2-math.mjs`)

Dieksekusi melalui `node tests/verify-phase2-math.mjs` (**9/9 PASS, exit code 0**):

| # | Kasus Uji | Nilai Analitik Independen | Hasil Aktual | Status |
|---|---|---|---|---|
| 1a | Lurus tanpa belokan (Trapesium `40 cm`, `v=20`, `a=40`) | `T = 2.5000 s`, `vPeak = 20.0 cm/s`, `turns = 0` | `2.5000 s`, `20.0 cm/s`, `0` | **PASS** |
| 1b | Lurus tanpa belokan (Segitiga `8 cm`, `v=20`, `a=40`) | `T = 2√0.2 = 0.8944 s`, `vPeak = √320 = 17.8885 cm/s` | `0.8944 s`, `17.8885 cm/s` | **PASS** |
| 2 | Satu belokan 90° (`dx=30, dy=30`, `wm=90, aw=180`) | `T = 2.0 + 1.5 + 2.0 = 5.5000 s`, `ωR = +π`, `ωL = -π rad/s` | `5.5000 s`, `±3.1416 rad/s` | **PASS** |
| 3 | Belokan 180° (hadap Barat, Goal Timur `40 cm`) | `T_rot = 2.5000 s`, `T_total = 5.0000 s`, `Putar Balik (180°)` | `2.5000 s`, `5.0000 s` | **PASS** |
| 4 | Multi-waypoint Maze Panduan + Paritas Phase 1 | `236.0 cm`, `118 sel`, `4 belokan`, `360°`, `recordTrace === fast` | `236.0 cm`, `118 sel`, `4`, `360°`, identik | **PASS** |
| 5 | `Start == Goal` | `0 cm`, `0 segmen`, `0 s`, nol `NaN` | `0 cm`, `0 segmen`, `0 s` | **PASS** |
| 6 | Goal tidak dapat dijangkau (dinding pemisah penuh) | `ok = false`, `reason = 'no_path'`, trace tercatat | `ok = false`, `no_path`, trace > 0 | **PASS** |
| 7 | Perubahan resolusi grid (`1 cm`, `2 cm`, `4 cm`) | Dinding custom ter-resample, trajectory valid di semua resolusi | Valid di `1/2/4 cm` | **PASS** |
| 8 | Kecepatan & percepatan ekstrem + input invalid | `vm=300,ac=1000` (segitiga), `vm=1,ac=1` (`41.0 s`), `tp=-1/aw=0` ditolak | Sesuai analitik & tertolak bersih | **PASS** |

---

## 4. Hasil Validasi Browser & Visual (Playwright CLI + Impeccable)

| # | Aspek Uji | Hasil Terverifikasi | Status |
|---|---|---|---|
| 1 | Paritas Baseline Phase 1 | `Jalur ditemukan: 236 cm, 4 belokan`, `6` baris waypoint (`S + 5`), `9` segmen trajectory (`5` lurus + `4` pivot) | **PASS** |
| 2 | Visualisasi A* (Step, Start, Pause, Resume, Reset, Speed) | Langkah 1: `1/3809`, `Open 4`, `Closed 1`, `g=0.0 h=92.0 f=92.0`; langkah 61: `Open 104`, `Closed 61`, `Node (47,21) g=37.0 h=58.0 f=95.0`; Pause/Resume/Reset ke `idle` berfungsi normal | **PASS** |
| 3 | Tab `Trajectory` (KPI & Tabel) | 6 KPI tampil (`236.0 cm`, `20.30 s`, `20.0 cm/s`, `40 cm/s²`, `4`, `360°`), tabel Waypoint & Segment-Based Trajectory terisi akurat | **PASS** |
| 4 | Tab `Grafik` (6 Grafik Teknik) | Seluruh 6 kanvas (`chart-pos-x`, `chart-pos-y`, `chart-lin-vel`, `chart-ang-vel`, `chart-accel`, `chart-wheels`) ter-render (`347×132`) dengan kurva trapesium/pulsa akselerasi tajam | **PASS** |
| 5 | Responsivitas & Overflow | Desktop `1440×900` (`sw=1440`) & Mobile `390×844` (`sw=390`) — nol *horizontal overflow* | **PASS** |
| 6 | Console Browser & Impeccable Detector | **0 Errors, 0 Warnings** pada konsol browser; `impeccable detect --json` mengembalikan `[]` (0 temuan) | **PASS** |
