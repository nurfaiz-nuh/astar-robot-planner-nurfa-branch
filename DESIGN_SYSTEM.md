---
name: A* Robot Planner — Precision Robotics Workbench
description: Dark technical engineering workspace design system for 2D grid path planning, C-space visualization, and differential-drive kinematics analysis.
colors:
  bg-canvas: "#0b0f14"
  bg-surface: "#111720"
  bg-elevated: "#18212e"
  border-subtle: "#243041"
  border-strong: "#334155"
  text-primary: "#e6edf3"
  text-secondary: "#94a3b8"
  text-muted: "#7b8ea8"
  accent-primary: "#22d3ee"
  accent-primary-hover: "#06b6d4"
  accent-primary-text: "#042f2e"
  state-success: "#22c55e"
  state-warning: "#f59e0b"
  state-danger: "#ef4444"
  trace-actual: "#e879f9"
typography:
  title:
    fontFamily: "'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  section:
    fontFamily: "'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
  body:
    fontFamily: "'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.01em"
  mono-metric:
    fontFamily: "'Cascadia Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0em"
  mono-code:
    fontFamily: "'Cascadia Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.accent-primary-text}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  button-primary-hover:
    backgroundColor: "{colors.accent-primary-hover}"
  button-secondary:
    backgroundColor: "{colors.bg-elevated}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  button-tool-active:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.accent-primary-text}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  panel-surface:
    backgroundColor: "{colors.bg-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "12px"
  input-numeric:
    backgroundColor: "{colors.bg-canvas}"
    textColor: "{colors.text-primary}"
    typography: "{typography.mono-metric}"
    rounded: "{rounded.sm}"
    padding: "6px 8px"
  badge-status:
    backgroundColor: "{colors.bg-elevated}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.xs}"
    padding: "4px 8px"
---

# Design System: A* Robot Planner — Precision Robotics Workbench

## Overview

**Creative North Star: "The Precision Robotics Workbench"**

Sistem desain ini dirancang untuk mode **Operate**: sebuah aplikasi rekayasa (*engineering workbench*) tempat mahasiswa dan engineer robotika merancang peta rintangan, memeriksa batas aman kinematika *differential drive*, dan memvalidasi jejak pergerakan robot fisik. Antarmuka mengutamakan kejelasan spasial, kepadatan informasi yang disiplin, dan kontras tinggi yang nyaman untuk sesi eksperimen panjang.

Desain ini menolak estetika template dashboard generik (kartu-kartu mengambang penuh bayangan, gradien neon berlebihan, dan widget dekoratif). Sebaliknya, kanvas arena maze `122×122 cm` tampil sebagai elemen dominan dengan skala milimeter/sentimeter yang presisi, sementara panel kontrol duduk rapi di sisi kanan sebagai *inspector dock* yang ringkas dan terstruktur.

**Key Characteristics:**
- **Canvas-First Engineering Shell:** ≥65% ruang layar desktop didedikasikan untuk arena maze dan visualisasi jalur.
- **Dark Technical Slate:** Permukaan gelap bernuansa biru-grafit (`bg-canvas`, `bg-surface`) agar warna semantik jalur A*, zona bahaya C-space, dan jejak log serial terbaca tajam tanpa silau.
- **Tabular Precision:** Seluruh angka koordinat, panjang jalur, waktu tempuh, dan kecepatan sudut roda memakai `font-variant-numeric: tabular-nums` dan font monospace agar tidak bergeser saat di-update real-time.
- **Zero Decorative Chrome:** Kedalaman dibangun melalui kontras permukaan datar (*tonal layering*) dan garis batas `1px` yang tegas.

---

## Colors

Palet warna bersifat **Restrained** dengan lapisan semantik khusus domain robotika agar setiap elemen di arena langsung dikenali tanpa menebak.

### Primary
- **Precision Cyan** (`#22d3ee`, token `accent-primary`): Digunakan untuk aksi utama (*primary CTA*), tombol alat aktif (*selected drawing tool*), tab aktif, indikator fokus (`focus-visible`), serta jalur rencana A* pada kanvas arena.
- **Cyan Hover** (`#06b6d4`, token `accent-primary-hover`): Status hover untuk tombol utama dan elemen aktif.
- **Deep Teal Ink** (`#042f2e`, token `accent-primary-text`): Teks di atas latar `accent-primary` untuk menjamin rasio kontras ≥ 10:1 (WCAG AAA).

### Secondary & Robotics Semantic Layers
- **Waypoint Amber** (`#f59e0b`, token `state-warning`): Titik belokan/waypoint A*, indikator peringatan validasi parameter, dan batas peringatan.
- **Start & Footprint Emerald** (`#22c55e`, token `state-success`): Posisi Start, lingkaran circumradius aman robot, arah hadap awal, dan status *path found*.
- **Goal & C-Space Crimson** (`#ef4444`, token `state-danger`): Penanda Goal, error validasi input, dan zona terlarang C-space pada kanvas dengan opasitas `rgba(239, 68, 68, 0.16)` (serta garis batas tipis `rgba(239, 68, 68, 0.42)` agar tetap terbaca pada berbagai kecerahan monitor).
- **Serial Trace Magenta** (`#e879f9`, token `trace-actual`): Overlay lintasan aktual robot dari log Serial (`LOG,t,x,y,yaw,depan`) serta kurva kecepatan roda kiri (`ωL`) pada grafik teknik.
- **A\* Search Visualization Layers (Phase 2):**
  - **Open Set Frontier** (`rgba(56, 189, 248, 0.28)` isi, `rgba(56, 189, 248, 0.65)` garis tepi): Node kandidat yang berada pada *priority queue* A\*.
  - **Closed Set Explored** (`rgba(148, 163, 184, 0.22)`): Node yang telah diekspansi oleh A\*.
  - **Active Expanding Node** (`#f59e0b` bingkai & sorotan): Node aktif pada langkah visualisasi saat ini (nilai `g(n), h(n), f(n)` tampil di telemetry bar & HUD kursor).
- **Engineering Chart Series (Phase 2):** Position X (`#22d3ee`), Position Y (`#38bdf8`), Linear Velocity (`#22c55e`), Angular Velocity (`#f59e0b`), Linear Acceleration (`#ef4444`), Wheel `ωR` (`#22d3ee`) & `ωL` (`#e879f9`).

### Neutral
- **Deep Obsidian Canvas** (`#0b0f14`, token `bg-canvas`): Latar belakang utama aplikasi dan bidang arena di dalam kanvas.
- **Workbench Slate** (`#111720`, token `bg-surface`): Latar top bar, sidebar inspector, dan panel kode/laporan.
- **Control Surface** (`#18212e`, token `bg-elevated`): Latar tombol sekunder, kartu metrik ringkas, dan elemen interaktif saat hover.
- **Hairline Border** (`#243041`, token `border-subtle`): Pembatas antar-panel, garis grid minor arena, dan bingkai input istirahat.
- **Strong Border / Arena Wall** (`#334155`, token `border-strong` untuk UI; `#64748b` / `#cbd5e1` berarsir pada kanvas dinding arena): Memastikan dinding fisik di atas latar `#0b0f14` memiliki kontras visual tinggi dan berbeda jelas dari garis grid.
- **Primary Ink** (`#e6edf3`, token `text-primary`): Teks utama, nilai metrik, judul panel (kontras > 13:1 terhadap `bg-surface`).
- **Secondary Ink** (`#94a3b8`, token `text-secondary`): Label input, unit satuan (`cm`, `rad/s`, `cm/s`), deskripsi singkat (kontras > 5.5:1).
- **Muted Ink** (`#64748b`, token `text-muted`): Tanda skala penggaris grid pasif dan placeholder.

### Named Rules
- **The Workspace Dominance Rule.** Warna aksen `accent-primary` dan warna semantik ber-saturasi tinggi tidak boleh dipakai sebagai dekorasi panel; ≥85% permukaan UI harus tetap menggunakan lapisan neutral `bg-canvas`, `bg-surface`, dan `bg-elevated`.
- **The Semantic Layer Rule.** Setiap warna di atas kanvas arena terikat pada tepat satu arti fisik (Cyan = Rencana A*, Amber = Waypoint, Hijau = Start/Robot, Merah = Goal/C-Space Terlarang, Magenta = Jejak Aktual Serial). Dilarang menduplikasi warna tersebut untuk fungsi berbeda.

---

## Typography

- **Body / UI Font:** `'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif`
- **Label / Mono Font:** `'Cascadia Code', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`
- **Character:** Tipografi sans-serif netral dengan skala fixed `rem` yang ketat (rasio ~1.15) untuk keterbacaan kontrol padat, dipadukan dengan monospace untuk koordinat `(X, Y)`, hasil kinematika, dan blok log/laporan.

### Hierarchy
- **Title (`1rem` / `16px`, weight `600`, line-height `1.25`, tracking `-0.01em`):** Judul aplikasi di Top Command Bar (`<h1>`) dan judul ringkasan.
- **Body (`0.875rem` / `14px`, weight `400`, line-height `1.45`):** Teks instruksi, pesan status, tombol standar, dan konten tab.
- **Label (`0.75rem` / `12px`, weight `500`, line-height `1.3`):** Label parameter form, badge unit, chip legenda kanvas.
- **Section Header (`0.75rem` / `12px`, weight `600`, tracking `0.06em`, uppercase):** Kepala grup di dalam inspector dock (`Geometri Robot`, `Profil Gerak`, `Ekspor`).
- **Mono Metric (`0.875rem` / `14px`, weight `600`, `tabular-nums`):** Input angka, KPI strip (`236.0 cm`, `4 belokan`, `19.5 s`), dan readout koordinat cursor `(109, 15) cm`.
- **Mono Code (`0.75rem` / `12px`, weight `400`, line-height `1.45`, `tabular-nums`):** Output laporan teknis (`#rp`) dan area tempel log Serial (`#lg`).

### Named Rules
- **The Tabular Figures Rule.** Semua angka telemetri, input koordinat, dan tabel waypoint wajib mengaktifkan `font-variant-numeric: tabular-nums` agar perubahan nilai saat drag tidak memicu *layout jitter*.

---

## Layout

Aplikasi menggunakan shell desktop penuh tinggi viewport (`height: 100dvh` pada layar `>= 960px`) dengan pembagian 3 zona tetap:

1. **Top Command Bar (`height: 48px`):**
   - Kiri: Identitas aplikasi (`<h1>A* Robot Planner</h1>`), badge dimensi arena (`122×122 cm`), dan indikator status jalur real-time (`aria-live="polite"`).
   - Kanan: Aksi cepat peta (`Maze Panduan`, `Kosongkan`, `Undo`, `Goal 1`, `Goal 2`).
2. **Center Maze Workspace (Fluid `1fr`, ~65–72% lebar viewport):**
   - **Floating / Top Tool Strip:** Segmented tool selector (`Tembok`, `Hapus`, `Start`, `Goal`), pilihan resolusi grid (`1 / 2 / 4 cm`), arah awal (`Timur / Utara / Barat / Selatan`), dan toggle `Zona Aman`.
   - **HiDPI Canvas Stage:** Kanvas persegi responsif (`aspect-ratio: 1 / 1`, skalabel hingga `min(100%, calc(100dvh - 150px))`) lengkap dengan penggaris sumbu `X` dan `Y` dalam `cm` (origin `(0,0)` kiri bawah) serta readout live koordinat kursor.
   - **Bottom Legend Bar:** Legenda ringkas warna layer kanvas.
3. **Right Inspector Dock (`width: 390px` pada desktop `>= 1200px`, `340px` pada `960–1199px`):**
   - 4 Tab Segmented untuk menjaga panel tetap ringkas tanpa scroll panjang:
     - **Tab 1 — `Robot`:** 10 parameter numerik baseline + `Percepatan sudut α` (bertanda `asumsi` / konfigurabel) yang dikelompokkan rapi (`Dimensi & Margin`, `Roda & Encoder`, `Profil Gerak & A*`) dengan unit eksplisit dan validasi batas.
     - **Tab 2 — `Trajectory`:** Strip 6 metrik teknik (Total Jarak, Waktu Trajectory, V Maks Aktual, A Maks Aktual, Jumlah Belokan, Total Rotasi), ringkasan kinematika (Lurus, Pivot Turn, Referensi Arc Turn), tabel Waypoint & Heading Analysis, tabel Segment-Based Trajectory, dan laporan teks penuh.
     - **Tab 3 — `Grafik`:** 6 grafik teknik HiDPI Canvas 2D interaktif dengan *hover crosshair* (`Position X`, `Position Y`, `Linear Velocity`, `Angular Velocity`, `Linear Acceleration`, `Wheel Angular Velocity ωL & ωR`).
     - **Tab 4 — `Ekspor`:** Input Serial Log (`LOG,t,x,y,yaw,depan`) beserta metrik perbandingan jejak aktual, serta tombol unduh `laporan_astar.txt` dan `robot_astar.ino` (dengan peringatan status kompatibilitas ESP32 vs Arduino Nano).

### Responsive Breakpoints
- **`>= 1200px`:** Side-by-side (`1fr` canvas + `380px` inspector), non-scrolling outer viewport; inspector scroll internal per tab.
- **`960px – 1199px`:** Side-by-side (`1fr` canvas + `340px` inspector).
- **`< 960px` (Tablet Portrait & Mobile):** Layout bertumpuk vertikal (`height: auto`), kanvas tetap berada di atas sebagai fokus utama (`max-width: 100%`), kontrol alat membungkus rapi dengan target sentuh minimal `44×44 px`, dan inspector bertab berada tepat di bawah kanvas.

---

## Elevation & Depth

Sistem ini **flat by default** dan tidak menggunakan `box-shadow` dekoratif atau `backdrop-filter: blur()` berat. Hierarki kedalaman dibentuk oleh pergeseran nilai latar belakang (`#0b0f14` → `#111720` → `#18212e`) dan batas `1px solid` (`border-subtle` / `border-strong`). Fokus keyboard menggunakan cincin luar solid `2px solid #22d3ee` dengan `outline-offset: 2px`.

---

## Shapes

Geometri komponen mencerminkan alat CAD/rekayasa presisi: sudut tajam terkendali tanpa bentuk *pill* berlebihan.
- **Container & Panel:** `border-radius: 6px` (`rounded.md`)
- **Buttons, Inputs, Tabs, Tool Chips:** `border-radius: 4px` (`rounded.sm`)
- **Status Badges & Keyboard Keycaps:** `border-radius: 2px` (`rounded.xs`)
- **Border Stroke:** Konsisten `1px solid` pada seluruh komponen berbingkai.

---

## Components

Setiap komponen interaktif wajib menyediakan state `default`, `hover`, `focus-visible`, `active`, `disabled`, dan (bila relevan) `error`:

### Buttons
- **Shape:** `4px` radius (`rounded.sm`), tinggi minimum `36px` di desktop dan `44px` di viewport `< 960px` (atau area hit padding mencukupi aturan WCAG 2.5.8).
- **Primary:** Latar `#22d3ee`, teks `#042f2e`, font-weight `600`, padding `8px 12px`. Hover: `#06b6d4`.
- **Secondary:** Latar `#18212e`, border `1px solid #334155`, teks `#e6edf3`. Hover: latar `#1f2b3d`, border `#475569`.
- **Danger / Destructive Trigger (mis. `Kosongkan`):** Teks `#ef4444` atau border merah halus saat hover, selalu disertai opsi `Undo` atau konfirmasi non-blocking.
- **Transition:** Eksplisit `background-color 150ms ease, border-color 150ms ease, color 150ms ease` (dilarang `transition: all`).

### Tool Selector & Segmented Tabs
- **Segmented Group:** Wadah `bg-canvas` dengan border `border-subtle` (`4px` radius), item aktif mengisi `accent-primary` (untuk tool aktif) atau `bg-elevated` dengan aksen bawah `2px solid #22d3ee` (untuk tab inspector).
- **Keyboard Support:** Mendukung tombol `Tab`, `Enter`/`Space`, serta shortcut angka `1`–`4` untuk pindah tool gambar saat fokus tidak di input teks.

### Inputs / Numeric Fields
- **Layout:** Label di atas atau di kiri (`12px`, `text-secondary`), field angka sejajar kanan (`tabular-nums`) dengan akhiran satuan (`cm`, `cm/s`, `°/s`, `sel`, `ppr`) yang terpasang rapi di dalam bingkai komposit (`:focus-within` menyorot bingkai luar dengan `#22d3ee`).
- **Error State:** Bingkai berubah ke `#ef4444` dan pesan kesalahan spesifik tampil tepat di bawah field (tidak memblokir dengan `alert()`).
- **Native `<select>`:** Wajib mendeklarasikan `color-scheme: dark`, `background-color: var(--bg-canvas)`, dan `color: var(--text-primary)` agar popup dropdown terbaca benar di Windows.

### Canvas Arena & Telemetry HUD
- **Rendering:** Menggunakan `window.devicePixelRatio` agar garis grid, lintasan, dan label penggaris tajam di layar HiDPI.
- **Interactive Feedback:** Kursor crosshair pada kanvas, pratinjau sel/koordinat `(X, Y) cm` di status bar kanvas, serta mendukung navigasi keyboard pada kanvas jika dipusatkan.

### Motion & Reduced Motion
- Transisi UI dibatasi `150ms–200ms` hanya untuk umpan balik state (hover, tab switch, toast).
- Di bawah `@media (prefers-reduced-motion: reduce)`, durasi transisi dipangkas namun perubahan state visual (warna aktif, fokus, toast muncul) tetap utuh tanpa menghilang.

---

## Do's and Don'ts

### Do:
- **Do** gunakan `color-scheme: dark` dan `<meta name="theme-color" content="#0b0f14">` pada dokumen HTML.
- **Do** tampilkan unit fisik (`cm`, `cm/s`, `cm/s²`, `°/s`, `rad/s`, `ppr`) pada setiap input dan hasil perhitungan.
- **Do** jaga ukuran kanvas arena sebagai fokus utama tanpa memotong aspek rasio `1:1` arena `122×122 cm`.
- **Do** sediakan state `focus-visible` yang kontras tinggi (`#22d3ee`) di semua kontrol.

### Don't:
- **Don't** gunakan `transition: all`, animasi dekoratif terus-menerus, atau `box-shadow` neon berpendar (*glowing cyber-slop*).
- **Don't** gunakan `alert()` atau `confirm()` bawaan browser yang memblokir thread; gunakan pesan error inline dan tombol `Undo`.
- **Don't** sembunyikan informasi penting di dalam modal atau dropdown tersembunyi ketika bisa ditampilkan ringkas di tab inspector.
- **Don't** gunakan angka non-tabular pada metrik yang berubah saat mouse digerakkan.
