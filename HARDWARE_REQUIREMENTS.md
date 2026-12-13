# HARDWARE_REQUIREMENTS.md — Spesifikasi Hardware & Gap Migrasi Arduino Nano

**Status Dokumen:** Menunggu Verifikasi Rangkaian Fisik  
**Aturan Teknis Phase 1:** Dilarang mengarang parameter hardware, pinout, atau mengubah target kode `.ino` dari template ESP32 existing ke Arduino Nano sebelum seluruh tabel verifikasi di bawah dikonfirmasi oleh tim pengembang robot.

---

## 1. Inventaris Komponen Proyek (Berdasarkan Brief)

| Komponen | Peran Sistem | Fakta Datasheet Kunci | Parameter Spesifik Proyek |
|---|---|---|---|
| **Arduino Nano** | Mikrokontroler utama (ATmega328P) | 5V logika, clock 16 MHz, **32 KB Flash**, **2 KB SRAM**, 1 KB EEPROM; I2C di `A4 (SDA)` & `A5 (SCL)`; External Interrupt hardware hanya di `D2 (INT0)` & `D3 (INT1)`; PWM hardware di `D3, D5, D6, D9, D10, D11`; `A6` & `A7` hanya input analog (tidak bisa `digitalRead/Write`). | Pinout aktual: `[TBD — Perlu Verifikasi]` |
| **MPU6050** | IMU 6-axis (gyro Z untuk heading/yaw) | Komunikasi I2C (alamat `0x68` jika `AD0=GND` atau `0x69` jika `AD0=VCC`); chip inti beroperasi pada 3.3V (modul breakout seperti GY-521 umumnya memiliki LDO 5V→3.3V on-board). | Tipe breakout & level shifter I2C: `[TBD — Perlu Verifikasi]` |
| **Sensor Ultrasonic** | Deteksi rintangan / validasi jarak dinding | Umumnya menggunakan pin `TRIG` & `ECHO` (5V atau 3.3V tergantung model, mis. HC-SR04 bekerja di 5V). | Model, jumlah sensor, dan apakah fixed atau memakai servo: `[TBD — Perlu Verifikasi]` |
| **Photoelectric Encoder** | Odometri jarak tempuh roda kiri & kanan | Menghasilkan pulsa digital saat celah piringan encoder melewati sensor optik. | Jumlah slot/PPR aktual, kanal (single vs quadrature), dan metode debouncing: `[TBD — Perlu Verifikasi]` |
| **Differential Drive** | Penggerak dua roda independen + roda bantu/caster | Kendali kecepatan & arah melalui dua kanal motor DC via H-Bridge driver. | Tipe driver motor (L298N / TB6612FNG / MX1508 / lainnya), jumlah pin kontrol (2-pin vs 3-pin per motor), tegangan suplai: `[TBD — Perlu Verifikasi]` |

---

## 2. Analisis Gap: Template Firmware Existing (ESP32) vs Arduino Nano

Template fungsi `ino()` di `astar_planner.html` (baris 88–135) saat ini **hanya kompatibel dengan ESP32 (Arduino Core 3.x)** dan **akan gagal kompilasi serta gagal jalan** jika dipaksakan ke Arduino Nano. Berikut rincian kesenjangannya:

| Aspek | Template Existing (`astar_planner.html`) | Kendala di Arduino Nano (ATmega328P) | Solusi Arsitektur saat Phase 3 |
|---|---|---|---|
| **Kapasitas SRAM** | Menyimpan `MAP_ROWS[61]` sebagai array string di RAM (`~3.78 KB` untuk grid `2 cm`, atau `~15 KB` untuk `1 cm`). | **CRITICAL:** Arduino Nano hanya memiliki **2 KB SRAM** total (termasuk stack, Serial buffer `64B`, Wire buffer, dan variabel). Menaruh `MAP_ROWS` di RAM menyebabkan crash/reset instan. | Pindahkan peta dan waypoint ke Flash menggunakan **`PROGMEM`** + *bit-packing* (1 bit/sel: grid 61×61 hanya butuh ~466 byte di Flash). *(Catatan: apakah Arduino Nano benar-benar membutuhkan peta dinding penuh di board jika hanya mengikuti `WP` dan mengecek ultrasonic? Perlu dikonfirmasi).* |
| **Pinout GPIO** | `25, 26, 27, 33, 32, 13, 34, 35, 4, 18, 19` | Pin nomor >19 tidak ada di Arduino Nano (`D2–D13`, `A0–A7`). | Gunakan tabel pemetaan pin yang telah diverifikasi rangkaian fisik. |
| **Interrupt Encoder** | `IRAM_ATTR` + `attachInterrupt(ENC_L, isrL, RISING)` pada pin `34, 35`. | `IRAM_ATTR` tidak dikenal di AVR. External interrupt hardware hanya tersedia pada **`D2 (INT0)`** dan **`D3 (INT1)`** (penggunaan `attachInterrupt(digitalPinToInterrupt(pin), ...)` wajib pada pin ini; jika terpasang di pin lain perlu PinChangeInterrupt). Selain itu, pembacaan `volatile long cntL/cntR` di CPU 8-bit **tidak atomik** tanpa `noInterrupts()`/`interrupts()`. | Wajib alokasikan encoder kiri & kanan ke `D2` & `D3` jika memungkinkan, dan gunakan blok akses atomik. |
| **Kontrol PWM Motor** | `ledcAttach(pin, 20000, 8)` & `ledcWrite(...)` (API ESP32 Core 3.x). | Fungsi `ledc*` tidak ada di AVR. Arduino Nano memakai `analogWrite(pin, 0..255)` hanya pada pin PWM hardware (`D3, D5, D6, D9, D10, D11`). | Gunakan `analogWrite()`, dengan memperhatikan penggunaan `D3` jika dipakai oleh encoder `INT1`. |
| **Konflik Timer1 & Servo** | `ledcAttach(SERVO, 50, 14)` pada pin 19. | Jika menggunakan library `Servo.h` standar AVR, **Timer1 diambil alih sehingga PWM `analogWrite()` pada pin `D9` dan `D10` mati total**. | Pastikan apakah sensor ultrasonic memakai servo atau dipasang tetap. Jika memakai servo, hindari `D9`/`D10` untuk PWM motor (gunakan `D5, D6, D11`). |
| **Level Tegangan** | `3.3V` (komentar meminta pembagi tegangan 5V→3.3V untuk ECHO). | Arduino Nano bekerja pada **`5V`**. HC-SR04 terhubung langsung ke 5V tanpa pembagi tegangan, namun modul MPU6050 tanpa regulator/level-shifter berisiko rusak jika diberi 5V langsung pada pin logika/VCC. | Verifikasi tipe modul breakout MPU6050 dan koneksi VCC/SDA/SCL. |
| **Serial Formatting** | `Serial.printf(...)` | `HardwareSerial` bawaan AVR tidak mendukung `Serial.printf()` secara default. | Ganti dengan `Serial.print()` / `snprintf()`. |
| **Blocking Ultrasonic** | `pulseIn(ECHO, HIGH, 12000)` dipanggil di setiap iterasi loop `goTo()`. | Memblokir hingga `12 ms` saat tidak ada pantulan → menyebabkan `dt` integrasi gyro `updateYaw()` melonjak dan *heading PID* berosilasi. | Batasi interval sampling ultrasonic (mis. setiap `50–80 ms`) atau pakai interrupt/timeout singkat. |

---

## 3. Checklist Verifikasi Hardware (Wajib Diisi Sebelum Phase 3)

Mohon lengkapi nilai kolom **Nilai Aktual Terverifikasi** berdasarkan robot fisik yang dirakit sebelum kita mengubah generator `.ino`.

### 3.1 Parameter Dimensi Fisik & Arena
*(Nilai default di `astar_planner.html` dicantumkan hanya sebagai pembanding dari prototipe lama — bukan asumsi hardware final).*

| Parameter | Variabel Web | Nilai Default Prototipe Lama | Nilai Aktual Terverifikasi | Catatan Pengukuran |
|---|---|---:|---|---|
| Ukuran arena (persegi / persegi panjang) | `A` | `122 cm × 122 cm` | `[TBD]` | Ukur panjang × lebar bersih dalam dinding |
| Lebar bodi robot total (termasuk roda) | `rw` | `12 cm` | `[TBD]` | Sisi kiri terluar ke sisi kanan terluar |
| Panjang bodi robot total | `rl` | `14 cm` | `[TBD]` | Ujung depan (termasuk ultrasonic/bumper) ke belakang |
| Radius roda | `rr` | `3.25 cm` | `[TBD]` | Diameter roda dibagi 2 |
| Jarak antar-roda (*wheelbase* / track width) | `LL` | `13 cm` | `[TBD]` | Jarak titik tengah tapak ban kiri ke kanan |
| Resolusi encoder | `ppr` | `20 pulsa/putaran` | `[TBD]` | Jumlah celah piringan × mode trigger (`RISING` vs `CHANGE`) |
| Offset sensor ultrasonic dari pusat robot | `SENSOR_OFFSET` | `5 cm` | `[TBD]` | Jarak pusat putar robot ke muka transduser |

### 3.2 Pemetaan Pin Arduino Nano
Isi sesuai wiring aktual pada board Arduino Nano:

| Pin Arduino Nano | Fungsi Terhubung | Catatan Kemampuan Hardware | Status |
|---|---|---|---|
| `D2` (`INT0`) | `[TBD]` | External Interrupt 0 (Direkomendasikan untuk Encoder Kiri) | `[TBD]` |
| `D3` (`INT1`, PWM) | `[TBD]` | External Interrupt 1 / PWM Timer2 (Direkomendasikan untuk Encoder Kanan) | `[TBD]` |
| `D4` | `[TBD]` | Digital I/O | `[TBD]` |
| `D5` (PWM) | `[TBD]` | PWM Timer0 (aman saat pakai `Servo.h`) | `[TBD]` |
| `D6` (PWM) | `[TBD]` | PWM Timer0 (aman saat pakai `Servo.h`) | `[TBD]` |
| `D7` | `[TBD]` | Digital I/O | `[TBD]` |
| `D8` | `[TBD]` | Digital I/O | `[TBD]` |
| `D9` (PWM) | `[TBD]` | PWM Timer1 (**nonaktif jika `Servo.h` aktif**) | `[TBD]` |
| `D10` (PWM) | `[TBD]` | PWM Timer1 (**nonaktif jika `Servo.h` aktif**) | `[TBD]` |
| `D11` (PWM) | `[TBD]` | PWM Timer2 (aman saat pakai `Servo.h`) | `[TBD]` |
| `D12` | `[TBD]` | Digital I/O | `[TBD]` |
| `D13` | `[TBD]` | Digital I/O (terhubung LED on-board `LED_BUILTIN`) | `[TBD]` |
| `A0`–`A3` | `[TBD]` | Analog / Digital I/O | `[TBD]` |
| `A4` (`SDA`) | `[TBD — MPU6050 SDA?]` | I2C Data Hardware | `[TBD]` |
| `A5` (`SCL`) | `[TBD — MPU6050 SCL?]` | I2C Clock Hardware | `[TBD]` |
| `A6`, `A7` | `[TBD]` | **Hanya Analog Input** (tidak bisa `digitalWrite`/`digitalRead`) | `[TBD]` |

### 3.3 Driver Motor & Kelistrikan

| Item | Pertanyaan Verifikasi | Jawaban Terverifikasi |
|---|---|---|
| Model Motor Driver | L298N / TB6612FNG / L293D / MX1508 / lainnya? | `[TBD]` |
| Pola Kontrol per Motor | 3-pin (`ENA/ENB` PWM + `IN1/IN2` arah) atau 2-pin PWM (`IN1/IN2` seperti MX1508)? | `[TBD]` |
| Sumber Daya & Tegangan | Tipe baterai (mis. 2S/3S Li-Ion), regulator 5V ke pin `5V` atau `VIN`? | `[TBD]` |
| Modul MPU6050 | GY-521 (berregulator) atau bare board? Terpasang pull-up ke 3.3V atau 5V? Orientasi pemasangan sumbu chip terhadap depan robot? | `[TBD]` |
| Konfigurasi Ultrasonic | 1 sensor fixed depan, 3 sensor fixed (depan/kiri/kanan), atau 1 sensor di atas servo? | `[TBD]` |

---

## 4. Batasan Keselamatan & Status Integrasi (Phase 4 Update)

1. **Arsitektur Firmware Multi-MCU Siap (Terverifikasi Kompilasi):** Generator firmware modular pada aplikasi web (`js/hardware/firmwareGenerator.js`) kini mendukung target **Arduino Nano Classic (`arduino:avr:nano:cpu=atmega328`)** dan keluarga **ESP32** melalui lapisan HAL terpisah, dengan waypoint disimpan di `PROGMEM` (hasil kompilasi aktual Arduino Nano: **10.950 B Flash [35%]**, **560 B SRAM [27%]**, 0 warning).
2. **Validasi Pra-Generasi Aktif:** Seluruh kombinasi board, komponen, pin, PWM, interrupt, I2C, level tegangan, dan batas SRAM divalidasi oleh `compatibilityValidator.js` (`PASS` / `WARNING` / `BLOCKED`) sebelum kode `.ino` dapat diunduh.
3. **Verifikasi Fisik Belum Dilakukan (`NOT TESTED`):** Tabel Bagian 3 di atas masih berstatus `[TBD]` / `provisional`. Dilarang melakukan flashing atau menjalankan motor fisik sebelum pinout, model motor driver, arah putaran, PPR encoder, dan tegangan MPU6050 diverifikasi langsung pada robot fisik UAS.
4. **Protokol Keselamatan Firmware:** Motor dinonaktifkan secara default saat boot (`NAV_DISARMED`). Penggerakan hanya dapat terjadi setelah perintah eksplisit `ARM` dan `GO`, serta tersedia `DISARM`, `STOP` (E-Stop), obstacle stop, dan communication timeout.
