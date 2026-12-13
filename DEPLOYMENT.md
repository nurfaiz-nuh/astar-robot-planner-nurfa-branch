# DEPLOYMENT.md — Panduan Deployment Web Statis (GitHub Pages)

Aplikasi **A* Robot Planner** (Phase 6 Final Release) dibangun menggunakan Vanilla HTML, CSS, dan JavaScript ES Modules tanpa backend, tanpa bundler wajib, dan tanpa kredensial tertanam, sehingga siap di-deploy ke **GitHub Pages** maupun layanan hosting statis HTTPS lainnya.

---

## 1. Jaminan Kompatibilitas Subpath & Produksi

- **Relative Asset Paths (`./`):** Seluruh stylesheet (`./css/*.css`), skrip modul (`./js/main.js`), dan impor ES Module memakai path relatif. Aplikasi berjalan identik pada root domain (`https://user.github.io/`) maupun subpath repositori (`https://user.github.io/<nama-repo>/`).
- **Hash-Based Workspace Routing (`#overview` – `#settings`):** Navigasi 9 workspace menggunakan *URL fragment* (`#planner`, `#trajectory`, `#simulation`, `#hardware`, `#monitor`, `#projects`, `#reports`, `#settings`, `#overview`) sehingga tidak pernah menghasilkan 404 saat halaman di-refresh di static hosting tanpa konfigurasi server rewrite.
- **`.nojekyll`:** File `.nojekyll` disertakan agar GitHub Pages tidak memproses direktori melalui Jekyll dan melayani seluruh ES Modules secara langsung.
- **Zero Localhost Dependency:** `server.mjs` hanya dipakai untuk pengembangan lokal (`node server.mjs`); versi produksi berjalan sepenuhnya sebagai berkas statis.
- **Browser-Local Persistence:** Manajemen proyek memakai **IndexedDB** lokal di browser pengguna (`astar_robot_planner_db`) tanpa membutuhkan server basis data.
- **Mobile & Safe-Area Ready:** Menggunakan `viewport-fit=cover` dan `env(safe-area-inset-bottom)` dengan 0px overflow horizontal di viewport mobile (`390×844`) maupun tablet (`820×1180`).
- **HTTPS & Web Serial Feature Detection:**
  - GitHub Pages menyediakan **HTTPS** secara otomatis (syarat wajib Web Serial API).
  - Aplikasi mendeteksi dukungan `navigator.serial` secara dinamis. Pada browser yang tidak mendukung Web Serial (mis. Firefox / Safari / mobile), tombol `Hubungkan Web Serial` dinonaktifkan otomatis dengan keterangan yang jelas, sementara **Mock (Offline) Mode**, **Manual Serial Log Import**, **Simulasi**, dan **Ekspor Laporan/Firmware** tetap berfungsi 100%.

---

## 2. Langkah Deployment ke GitHub Pages (GitHub Actions)

1. Inisialisasi repositori Git di folder `UAS` (jika belum ada) dan push ke branch `main` di GitHub (pastikan hanya berkas proyek yang di-commit, bukan `node_modules/`).
2. Buka tab **Settings → Pages** pada repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) akan memaketkan `index.html`, `astar_planner.html`, `.nojekyll`, `css/`, dan `js/` ke artefak `_site` lalu menerbitkannya ke URL HTTPS GitHub Pages.

> **Catatan Otorisasi:** Workflow dan berkas konfigurasi telah disiapkan dan diverifikasi secara lokal, namun belum dipublikasikan ke repositori eksternal tanpa otorisasi pengguna.

---

## 3. Menjalankan Secara Lokal (Development)

```powershell
node server.mjs
```

Buka `http://127.0.0.1:4173/index.html` untuk aplikasi final 9-workspace atau `http://127.0.0.1:4173/astar_planner.html` untuk baseline original Phase 1.
