# FINAL_DESIGN_SYSTEM.md — Warm Carbon & Precision Sage (Taste-Led Phase 6 Final)

Dokumen ini mendefinisikan sistem desain final **A* Robot Planner** yang diarahkan oleh **Taste Skill (`design-taste-frontend`)** sebagai otoritas desain utama (*palette `charcoal-room-sage`*, *typography pairing `manrope`*, *sharp industrial geometry*, *tactile motion*), dengan **Impeccable**, **Web Design Guidelines**, dan **Playwright CLI** sebagai alat penyempurnaan dan verifikasi.

---

## 1. Identitas Produk & Filosofi Desain

- **Arah Visual:** *Warm Carbon & Precision Sage Robotics Workstation* — terinspirasi dari perangkat lunak rekayasa/CAD presisi dan instrumentasi laboratorium industri, bukan template dashboard AI biru-slate/neon-cyan.
- **Aturan 90–95% Netral (Taste Skill):** Lebih dari 90% antarmuka tetap berada pada spektrum karbon hangat yang tenang agar objek kerja utama (**Kanvas Arena Maze `122×122 cm`**, jalur A\*, robot simulasi, dan 6 grafik kinematika) menjadi pusat perhatian visual.
- **Satu Aksen Primer Terkendali:** Hanya **satu tombol aksi utama** per workspace yang terisi aksen **Precision Sage (`#8fa68e`)**.
- **Tanpa *Boxes-Inside-Boxes*:** Permukaan datar bertingkat (`--bg-canvas` → `--bg-sidebar` → `--bg-surface` → `--bg-elevated`) dengan garis pembatas *hairline* tipis (`rgba(241, 241, 239, 0.08)`), tabel ber-garis horizontal saja, dan *sentence case* di seluruh antarmuka (nol `UPPERCASE` berjarak).

---

## 2. Sistem Warna (`css/tokens.css`)

### Lapisan Netral (*charcoal-room-sage*)
| Token | Nilai | Peran |
|---|---|---|
| `--bg-canvas` | `#141514` | Ground utama aplikasi & bidang arena maze |
| `--bg-sidebar` | `#181918` | Sidebar navigasi, contextual inspector, & bingkai kanvas |
| `--bg-surface` | `#1e201e` | Panel workspace, KPI block, bottom studio dock |
| `--bg-elevated` | `#262826` | Tombol sekunder, tab aktif, item navigasi aktif |
| `--bg-hover` | `#2f322f` | Hover state & tombol alat gambar aktif |
| `--bg-inset` | `#161816` | Input, select, area kode & console |

### Teks & Kontras (WCAG AA/AAA Terverifikasi)
| Token | Nilai | Kontras / Peran |
|---|---|---|
| `--text-primary` | `#f1f1ef` | Teks utama, angka KPI, nilai tabel (> 14:1 pada `#1e201e`) |
| `--text-secondary` | `#b4b6b0` | Label, deskripsi, header tabel (> 7.5:1) |
| `--text-muted` | `#9b9e98` | Metadata, shortcut, unit input (≥ 4.9:1 bahkan pada `#2f322f`) |

### Aksen & Semantik Lapisan Robotika
- **Primary Accent:** `--accent-primary: #8fa68e` (hover `#a2b9a1`, teks `#141514`, rasio 7.7:1 AAA).
- **Status Tenang:** Success `#4ec47d`, Warning `#e5a93c`, Danger `#e05a5a`.
- **Lapisan Kanvas & Grafik (Harmoni Warm Carbon):**
  - Jalur A\* & `X(t)` & `ωR`: `#56c4d8`
  - Jejak Simulasi Differential Drive: `#a8db59`
  - Waypoint & `ω(t)`: `#e5a93c`
  - Start & `v(t)`: `#4ec47d`
  - Goal, C-Space & `a(t)`: `#e05a5a`
  - Log Serial & `ωL`: `#d682e8`
  - Dinding Fisik: `#5c615d` / `#7e847f`

---

## 3. Tipografi (`Manrope` + `JetBrains Mono`)

- **UI & Headings:** `'Manrope', 'Segoe UI', system-ui, sans-serif` (angka terbuka, *sentence case*, root `html { font-size: 16px }` sehingga tidak ada satu pun teks UI di bawah `13px`).
- **Koordinat, Metrik & Kode:** `'JetBrains Mono', 'Cascadia Code', ui-monospace, monospace` dengan `font-variant-numeric: tabular-nums`.
- **Skala Tetap:**
  - `--text-xs`: `13px` (`0.8125rem`) — lantai absolut untuk label, shortcut, badge, legenda
  - `--text-sm`: `14px` (`0.875rem`) — navigasi, tombol, tabel, deskripsi
  - `--text-base`: `15px` (`0.9375rem`) — judul breadcrumb topbar
  - `--text-md`: `17px` (`1.0625rem`) — judul panel & dialog
  - `--text-lg`: `24px` (`1.5rem`, tracking `-0.03em`, weight `500`) — judul halaman workspace
  - `--text-kpi`: `26px` (`1.625rem`) — metrik KPI utama

---

## 4. Arsitektur Shell *Canvas-First* & 9 Workspace

- **Left Navigation Sidebar (`204px` / `58px` collapsed):** Navigasi tanpa border per item, dikelompokkan dalam 3 kategori tenang (`Workspace`, `Hardware & Live`, `Data & System`), setiap tombol dilengkapi `aria-label` dan shortcut `Alt+1`–`Alt+9`.
- **Top Command Bar (`48px`):** Ultra-bersih tanpa derau visual; memuat breadcrumb workspace, proyek aktif + dot status simpan, pil status A\* tenang, chip MCU/koneksi, `Simpan`, toggle `Inspector`, dan toggle `Console`.
- **Shared Dominant Canvas Stage (`Planner` & `Simulation`):**
  - Kanvas maze `1:1` mencapai **`714 × 645 px`** (inspector terbuka) hingga **`714 × 679 px`** (inspector tertutup) / **`714 × 696 px`** (Simulation) pada `1440×900`.
  - Di bawah kanvas terdapat satu **Unified Studio Dock (`.stage-dock`)** yang menyatukan playback `Visualisasi A*` / `Simulasi`, telemetri live, progress bar, readout kursor, dan legenda ringkas.
- **Contextual Right Inspector (`308px`, Collapsible):** Menggunakan native `<details class="inspector-group">` sehingga parameter robot terstruktur rapi (hanya grup pertama terbuka default) tanpa dinding input sekaligus.
- **Micro-Interactions (Taste Skill `motion.md`):** Kurva `--ease-ui: cubic-bezier(0.2, 0.8, 0.2, 1)`, tombol naik `1px` saat hover fine-pointer & menekan `scale(0.985)` saat aktif, kartu aksi cepat naik `2px`, focus ring `2px solid #8fa68e` instan tanpa animasi, serta patuh `prefers-reduced-motion`.
