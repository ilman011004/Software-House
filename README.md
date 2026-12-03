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


