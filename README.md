# KarsaKode Studio — Platform Website Software House (React, Node.js, Express.js & PostgreSQL)

Platform lengkap software house milik sendiri berbahasa Indonesia dengan mata uang Rupiah (IDR), mencakup **Situs Publik**, **Portal Klien**, dan **Dasbor Admin Internal**, terintegrasi dengan **Midtrans Snap & Webhook SHA-512** serta **PostgreSQL**.

## Arsitektur Monolit Modular
Mengikuti rancangan arsitektur PRD:
- **Frontend (`frontend/`)**: React 18 + Vite + Tailwind CSS (responsif mulai lebar layar `360px`, aksesibel WCAG 2.1 AA, SEO per halaman).
- **Backend API (`backend/`)**: Express.js Monolit Modular dengan 6 domain utama:
  1. `auth` — Registrasi & login (email/Google), reset password, proteksi CSRF, rate limiting, 2FA TOTP untuk admin, serta hak ekspor/hapus data UU PDP No. 27/2022.
  2. `content` — Layanan, paket harga, portofolio studi kasus, blog, testimoni, sitemap XML, dan CMS tanpa coding.
  3. `leads` — Formulir brief dengan lampiran, kalkulator estimasi harga Rupiah otomatis, pipeline leads (`baru` → `dihubungi` → `penawaran` → `menang`/`kalah`), penawaran digital, persetujuan online, dan penerbitan **Kontrak Kerja PDF otomatis**.
  4. `projects` — Proyek aktif, persetujuan/revisi milestone tercatat oleh klien, unggah/unduh file proyek terproteksi kepemilikan.
  5. `billing` — Checkout paket siap beli via Midtrans, invoice DP (40%) / Termin (40%) / Pelunasan (20%), verifikasi webhook SHA-512, idempotensi transaksi, pemblokiran & penerbitan ulang invoice kedaluwarsa, kwitansi PDF otomatis, serta pengingat jatuh tempo.
  6. `portal` & `notifications` — Tiket dukungan & revisi dengan riwayat percakapan, ulasan pasca serah terima, notifikasi Email & WhatsApp, komisi referral 10%, laporan pendapatan/piutang/konversi, dan audit log.
- **Database**: PostgreSQL (skema lengkap pada `backend/src/db/schema.sql`).

## Menjalankan Proyek Secara Lokal

### 1. Siapkan Database PostgreSQL
**Opsi A — Menggunakan PostgreSQL Lokal (misal PostgreSQL 18 yang sudah terpasang di port `5432`):**
Buat database baru `karsakode_db` via pgAdmin atau `psql`:
```sql
CREATE DATABASE karsakode_db;
```
Lalu sesuaikan `DATABASE_URL` di `backend/.env`:
```env
DATABASE_URL=postgresql://postgres:PASSWORD_POSTGRES_ANDA@localhost:5432/karsakode_db
```

**Opsi B — Menggunakan Docker Compose:**
```bash
# Jika port 5432 sudah dipakai PostgreSQL lokal, jalankan di port 5433:
$env:POSTGRES_PORT=5433; docker compose up -d
```
(Lalu arahkan `DATABASE_URL` di `backend/.env` ke port `5433`.)

### 2. Konfigurasi Environment Backend
Salin `backend/.env.example` menjadi `backend/.env`:
```bash
copy backend\.env.example backend\.env
```
> **Catatan Midtrans:** Jika `MIDTRANS_SERVER_KEY` dibiarkan kosong, aplikasi otomatis berjalan pada **Mode Simulasi Sandbox Lokal** sehingga Anda dapat langsung menguji checkout QRIS/VA/GoPay, webhook SHA-512, status lunas otomatis, dan kwitansi PDF tanpa akun Midtrans dulu. Untuk Midtrans Sandbox/Production sungguhan, isi `MIDTRANS_SERVER_KEY` dan `MIDTRANS_CLIENT_KEY` lalu arahkan Notification URL Midtrans ke `POST /api/billing/midtrans/webhook`.

### 3. Install Dependensi, Migrasi & Seed Data
```bash
npm run install:all
npm run db:setup
```

### 4. Jalankan Backend & Frontend
Buka dua terminal terpisah:
```bash
# Terminal 1 — Express API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — React Vite (http://localhost:5173)
npm run dev:frontend
```

## Akun Demo (Hasil `npm run db:seed`)
| Peran | Email | Kata Sandi | Akses |
| :--- | :--- | :--- | :--- |
| **Owner / Admin** | `admin@karsakode.id` | `Admin123!` | `/admin` (Laporan, Leads, Penawaran, Proyek, Invoice, CMS, 2FA) |
| **Sales & Admin** | `sales@karsakode.id` | `Admin123!` | `/admin` |
| **Project Manager** | `pm@karsakode.id` | `Admin123!` | `/admin` |
| **Klien UMKM (Aktif)** | `klien@umkmjaya.id` | `Klien123!` | `/portal` (Proyek berjalan, Milestone siap review, Invoice Termin & Kedaluwarsa, Tiket, Penawaran siap disetujui) |

- Tautan uji persetujuan penawaran online langsung: `http://localhost:5173/penawaran/demo-review-penawaran-2026`

## Pengujian Otomatis
```bash
npm test
```
Menjalankan unit test untuk:
- Kalkulator estimasi harga Rupiah (F-05) & pembagian DP 40% / Termin 40% / Pelunasan 20%
- RFC 6238 TOTP 2FA untuk akun admin
- Verifikasi tanda tangan SHA-512 webhook Midtrans & pemetaan status transaksi (F-12)
