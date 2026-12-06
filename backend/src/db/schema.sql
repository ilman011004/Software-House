-- Skema Database PostgreSQL: Platform Website Software House (KarsaKode Studio)
-- Mendukung situs publik, brief & estimasi, penawaran & kontrak PDF, pembayaran Midtrans, portal klien, dan dasbor admin.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Pengguna (Klien & Tim Internal)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(40),
  company_name VARCHAR(180),
  persona VARCHAR(40) DEFAULT 'umkm' CHECK (persona IN ('umkm', 'startup', 'enterprise', 'internal')),
  password_hash TEXT,
  google_id VARCHAR(255) UNIQUE,
  role VARCHAR(30) NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'sales', 'pm', 'developer', 'owner', 'admin')),
  totp_secret VARCHAR(128),
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  pdp_consent_at TIMESTAMPTZ,
  pdp_consent_version VARCHAR(30) DEFAULT 'v1.0-uupdp-2022',
  referral_code VARCHAR(32) UNIQUE,
  referred_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  reset_token_hash VARCHAR(255),
  reset_token_expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code);

-- 2. Layanan Utama
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('website', 'mobile', 'custom_system', 'uiux', 'maintenance')),
  short_description TEXT NOT NULL,
  description TEXT NOT NULL,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  starting_price BIGINT NOT NULL DEFAULT 0,
  estimated_duration VARCHAR(100) NOT NULL,
  icon VARCHAR(60) DEFAULT 'code',
  sort_order INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Paket Harga (Siap Beli & Estimasi Custom)
CREATE TABLE IF NOT EXISTS packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('website', 'mobile', 'custom_system', 'uiux', 'maintenance')),
  mechanism VARCHAR(30) NOT NULL CHECK (mechanism IN ('checkout', 'proposal', 'monthly')),
  price BIGINT NOT NULL,
  price_prefix VARCHAR(40) DEFAULT '',
  billing_cycle VARCHAR(30) DEFAULT 'sekali_bayar',
  estimated_days INT NOT NULL DEFAULT 14,
  estimated_duration_label VARCHAR(80) NOT NULL,
  summary TEXT NOT NULL,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  ideal_for VARCHAR(180),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Portofolio & Studi Kasus (CMS)
CREATE TABLE IF NOT EXISTS portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(150) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  client_name VARCHAR(160) NOT NULL,
  industry VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('website', 'mobile', 'custom_system', 'uiux', 'maintenance')),
  summary TEXT NOT NULL,
  challenge TEXT NOT NULL,
  solution TEXT NOT NULL,
  results JSONB NOT NULL DEFAULT '[]'::jsonb,
  tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image TEXT,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  live_url TEXT,
  duration_label VARCHAR(80),
  seo_title VARCHAR(200),
  seo_description TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS live_url TEXT;

CREATE INDEX IF NOT EXISTS idx_portfolios_category ON portfolios(category);

-- 5. Blog & Artikel Edukasi (CMS + SEO)
CREATE TABLE IF NOT EXISTS blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(180) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image TEXT,
  author_name VARCHAR(120) NOT NULL DEFAULT 'Tim Engineering KarsaKode',
  reading_minutes INT NOT NULL DEFAULT 5,
  seo_title VARCHAR(220),
  seo_description TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

UPDATE blog_posts
SET content = $updated_content$
Sebelum menunjuk vendor, gunakan daftar berikut sebagai bahan diskusi dengan tim IT dan legal Anda.

### 1. Enkripsi & Hashing Modern

Seluruh halaman wajib HTTPS dan kata sandi pengguna di-hash dengan bcrypt atau argon2.

### 2. Kontrol Akses Ketat

File proyek dan data pribadi hanya boleh diakses oleh pihak yang berwenang, serta akun admin dilengkapi autentikasi dua langkah (2FA).

### 3. Persetujuan Eksplisit & Hak Hapus Data

Formulir pendaftaran maupun brief harus mencatat stempel waktu persetujuan privasi, dan pengguna memiliki mekanisme penghapusan akun.

### 4. Keamanan Transaksi Pembayaran

Aplikasi tidak pernah menyimpan nomor kartu pelanggan; seluruh proses pembayaran diserahkan ke gerbang tersertifikasi seperti Midtrans dengan verifikasi tanda tangan webhook SHA-512.

## Penutup

Gunakan checklist ini sebagai bahan awal. Cocokkan kebutuhan dengan konteks sistem Anda dan tinjau bersama pihak yang berwenang.
$updated_content$,
    updated_at = NOW()
WHERE slug = 'kepatuhan-uu-pdp-pada-sistem-internal-perusahaan'
  AND content = $legacy_content$
Sejak berlakunya UU Perlindungan Data Pribadi (UU PDP No. 27 Tahun 2022), perusahaan dan instansi di Indonesia wajib memastikan sistem internal yang dibangun vendor mematuhi prinsip keamanan data sejak tahap desain.

### Checklist Keamanan Minimum Vendor Software House
1. **Enkripsi & Hashing Modern**: Seluruh halaman wajib HTTPS dan kata sandi pengguna di-hash dengan bcrypt atau argon2.
2. **Kontrol Akses Ketat**: File proyek dan data pribadi hanya boleh diakses oleh pihak yang berwenang, serta akun admin dilengkapi autentikasi dua langkah (2FA).
3. **Persetujuan Eksplisit & Hak Hapus Data**: Formulir pendaftaran maupun brief harus mencatat stempel waktu persetujuan privasi, dan pengguna memiliki mekanisme penghapusan akun.
4. **Keamanan Transaksi Pembayaran**: Aplikasi tidak pernah menyimpan nomor kartu pelanggan; seluruh proses pembayaran diserahkan ke gerbang tersertifikasi seperti Midtrans dengan verifikasi tanda tangan webhook SHA-512.
$legacy_content$;

-- 6. Leads & Formulir Brief Proyek (F-04, F-05, F-17)
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code VARCHAR(40) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  company_name VARCHAR(180),
  persona VARCHAR(40) NOT NULL DEFAULT 'umkm' CHECK (persona IN ('umkm', 'startup', 'enterprise')),
  service_category VARCHAR(40) NOT NULL CHECK (service_category IN ('website', 'mobile', 'custom_system', 'uiux', 'maintenance')),
  project_title VARCHAR(220) NOT NULL,
  requirements TEXT NOT NULL,
  features_selected JSONB NOT NULL DEFAULT '[]'::jsonb,
  budget_range VARCHAR(100),
  target_deadline VARCHAR(100),
  estimated_min_price BIGINT,
  estimated_max_price BIGINT,
  attachment_path TEXT,
  attachment_name VARCHAR(255),
  referral_code_used VARCHAR(32),
  status VARCHAR(30) NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'penawaran', 'menang', 'kalah', 'selesai')),
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  internal_notes TEXT,
  pdp_consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_status_check;
UPDATE leads SET status = 'baru' WHERE status = 'dihubungi';
ALTER TABLE leads
  ADD CONSTRAINT leads_status_check
  CHECK (status IN ('baru', 'penawaran', 'menang', 'kalah', 'selesai'));

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);

-- 7. Penawaran Digital (F-08, F-09)
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_number VARCHAR(50) NOT NULL UNIQUE,
  share_token VARCHAR(120) NOT NULL UNIQUE,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  client_id UUID REFERENCES users(id) ON DELETE SET NULL,
  client_name VARCHAR(150) NOT NULL,
  client_email VARCHAR(255) NOT NULL,
  client_company VARCHAR(180),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(220) NOT NULL,
  service_category VARCHAR(40) NOT NULL DEFAULT 'website',
  scope_summary TEXT NOT NULL,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  milestones_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_price BIGINT NOT NULL,
  dp_percentage INT NOT NULL DEFAULT 40,
  termin_percentage INT NOT NULL DEFAULT 40,
  pelunasan_percentage INT NOT NULL DEFAULT 20,
  duration_days INT NOT NULL DEFAULT 30,
  valid_until DATE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'terkirim' CHECK (status IN ('draft', 'terkirim', 'revisi_diminta', 'disetujui', 'ditolak', 'kedaluwarsa')),
  client_feedback TEXT,
  approved_at TIMESTAMPTZ,
  approved_ip VARCHAR(64),
  approved_user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proposals_client ON proposals(client_id);
CREATE INDEX IF NOT EXISTS idx_proposals_token ON proposals(share_token);

-- 8. Proyek Aktif (F-14, F-18)
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_code VARCHAR(40) NOT NULL UNIQUE,
  proposal_id UUID REFERENCES proposals(id) ON DELETE SET NULL,
  package_id UUID REFERENCES packages(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pm_id UUID REFERENCES users(id) ON DELETE SET NULL,
  lead_dev_id UUID REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(220) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'website',
  description TEXT,
  total_value BIGINT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'menunggu_dp' CHECK (status IN ('menunggu_dp', 'berjalan', 'menunggu_review', 'revisi', 'serah_terima', 'selesai', 'dibatalkan')),
  progress_percent INT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  start_date DATE,
  target_end_date DATE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

-- 9. Kontrak PDF Otomatis (F-10)
CREATE TABLE IF NOT EXISTS contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_number VARCHAR(60) NOT NULL UNIQUE,
  proposal_id UUID REFERENCES proposals(id) ON DELETE SET NULL,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pdf_path TEXT NOT NULL,
  signed_by_name VARCHAR(150) NOT NULL,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  signed_ip VARCHAR(64),
  terms_version VARCHAR(40) NOT NULL DEFAULT 'v1.0-2026',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Milestone Proyek (F-14, F-15, F-18)
CREATE TABLE IF NOT EXISTS milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  order_index INT NOT NULL DEFAULT 1,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  deliverables_note TEXT,
  due_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'belum_mulai' CHECK (status IN ('belum_mulai', 'dikerjakan', 'menunggu_persetujuan', 'revisi_diminta', 'disetujui')),
  client_feedback TEXT,
  approved_at TIMESTAMPTZ,
  revision_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_milestones_project ON milestones(project_id);

-- 11. File Proyek Terproteksi (F-14, F-18, UU PDP)
CREATE TABLE IF NOT EXISTS project_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES milestones(id) ON DELETE SET NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  file_name VARCHAR(255) NOT NULL,
  stored_path TEXT NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  category VARCHAR(40) NOT NULL DEFAULT 'deliverable' CHECK (category IN ('deliverable', 'dokumen', 'desain', 'kontrak', 'lainnya')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_files_project ON project_files(project_id);

-- 12. Invoice & Pembayaran Midtrans (F-06, F-11, F-12, F-13)
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number VARCHAR(50) NOT NULL UNIQUE,
  order_id VARCHAR(100) NOT NULL UNIQUE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  package_id UUID REFERENCES packages(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_type VARCHAR(30) NOT NULL CHECK (invoice_type IN ('paket', 'dp', 'termin', 'pelunasan', 'pemeliharaan')),
  description TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'IDR',
  status VARCHAR(30) NOT NULL DEFAULT 'belum_dibayar' CHECK (status IN ('belum_dibayar', 'menunggu_pembayaran', 'lunas', 'kedaluwarsa', 'dibatalkan', 'gagal')),
  due_date TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  midtrans_snap_token TEXT,
  midtrans_redirect_url TEXT,
  midtrans_payment_type VARCHAR(60),
  midtrans_transaction_id VARCHAR(120),
  midtrans_transaction_status VARCHAR(60),
  paid_at TIMESTAMPTZ,
  receipt_pdf_path TEXT,
  reissued_from_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  reminder_count INT NOT NULL DEFAULT 0,
  last_reminder_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_project ON invoices(project_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON invoices(order_id);

-- 13. Riwayat Transaksi & Idempotensi Webhook Midtrans (F-12)
CREATE TABLE IF NOT EXISTS payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  order_id VARCHAR(100) NOT NULL,
  transaction_id VARCHAR(120),
  idempotency_key VARCHAR(255) NOT NULL UNIQUE,
  gross_amount BIGINT,
  payment_type VARCHAR(60),
  transaction_status VARCHAR(60),
  fraud_status VARCHAR(40),
  signature_valid BOOLEAN NOT NULL,
  raw_payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON payment_transactions(order_id);

-- 14. Tiket Dukungan & Revisi (F-16)
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code VARCHAR(40) NOT NULL UNIQUE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES milestones(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  subject VARCHAR(200) NOT NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'revisi' CHECK (category IN ('revisi', 'bug', 'dukungan', 'pertanyaan')),
  priority VARCHAR(20) NOT NULL DEFAULT 'sedang' CHECK (priority IN ('rendah', 'sedang', 'tinggi')),
  status VARCHAR(30) NOT NULL DEFAULT 'terbuka' CHECK (status IN ('terbuka', 'diproses', 'menunggu_klien', 'selesai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  attachment_path TEXT,
  attachment_name VARCHAR(255),
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id);

-- 15. Testimoni & Rating Pasca Serah Terima (F-19, F-22)
CREATE TABLE IF NOT EXISTS testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  client_id UUID REFERENCES users(id) ON DELETE SET NULL,
  client_name VARCHAR(150) NOT NULL,
  client_role VARCHAR(120),
  company_name VARCHAR(160),
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  quote TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Komisi Referral 10% (Dibayar Setelah Pelunasan)
CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  project_value BIGINT NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  commission_amount BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'menunggu_pelunasan' CHECK (status IN ('menunggu_pelunasan', 'siap_dibayar', 'dibayar')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Log Notifikasi Email & WhatsApp (F-13, F-21)
CREATE TABLE IF NOT EXISTS notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'whatsapp', 'system')),
  recipient VARCHAR(255) NOT NULL,
  subject VARCHAR(255),
  message TEXT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'terkirim' CHECK (status IN ('terkirim', 'simulasi', 'gagal')),
  error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Pesan Halaman Kontak
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40),
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'baru',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Audit Log Keamanan & Pembayaran
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(120),
  ip_address VARCHAR(64),
  user_agent TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- 20. Pengaturan Identitas Situs (Brand, Kontak, WhatsApp — editable dari CMS Admin tanpa coding)
CREATE TABLE IF NOT EXISTS site_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name VARCHAR(120) NOT NULL DEFAULT 'UlinOde',
  legal_name VARCHAR(180) NOT NULL DEFAULT 'PT KarsaKode Teknologi Nusantara',
  tagline VARCHAR(200) NOT NULL DEFAULT 'Software House Indonesia',
  hero_badge VARCHAR(180) NOT NULL DEFAULT 'Software House Resmi Indonesia • Pembayaran Terverifikasi Midtrans',
  hero_title VARCHAR(260) NOT NULL DEFAULT 'Bangun Website & Aplikasi Bisnis dengan Harga Jelas dan Milestone Terukur.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Dari landing page UMKM hingga aplikasi mobile dan sistem ERP perusahaan — dikerjakan langsung oleh tim internal kami dengan harga transparan, kontrak PDF resmi, dan progres yang mudah dipantau langsung di akun Anda.',
  email VARCHAR(255) NOT NULL DEFAULT 'halo@karsakode.id',
  sales_email VARCHAR(255) NOT NULL DEFAULT 'sales@karsakode.id',
  whatsapp_number VARCHAR(30) NOT NULL DEFAULT '6285349994825',
  phone_display VARCHAR(40) NOT NULL DEFAULT '+62 853-4999-4825',
  address TEXT NOT NULL DEFAULT 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan 12190',
  business_hours VARCHAR(120) NOT NULL DEFAULT 'Senin–Jumat, 09.00–18.00 WIB',
  referral_commission_percent INT NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Tambahan kolom biodata usaha/PT & preferensi pembayaran pada tabel leads (aman untuk migrasi ulang)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS business_field VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS city VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS desired_domain VARCHAR(180);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS package_slug VARCHAR(120);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS payment_preference VARCHAR(20) NOT NULL DEFAULT 'dp';

-- 21. Daftar Klien / Perusahaan yang Pernah Menggunakan Jasa (Bukti Kepercayaan, dikelola dari CMS Admin)
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  industry VARCHAR(120) NOT NULL DEFAULT '',
  logo_url TEXT,
  website_url TEXT,
  project_summary TEXT NOT NULL DEFAULT '',
  year VARCHAR(16) NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_published ON clients(is_published, is_featured, sort_order);

-- Link one order to at most one project; existing links are populated by the reviewed backfill.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES leads(id) ON DELETE SET NULL;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS client_company VARCHAR(180);
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_lead_id_unique
  ON projects(lead_id) WHERE lead_id IS NOT NULL;

-- Archived milestones remain available for audit and preserve file/ticket references.
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE milestones ADD COLUMN IF NOT EXISTS archive_reason TEXT;

CREATE TABLE IF NOT EXISTS milestone_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id UUID REFERENCES milestones(id) ON DELETE SET NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  from_status VARCHAR(30),
  to_status VARCHAR(30) NOT NULL,
  change_source VARCHAR(20) NOT NULL CHECK (change_source IN ('admin', 'client', 'system')),
  reason TEXT,
  is_override BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_milestone_status_history_project
  ON milestone_status_history(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_milestone_status_history_milestone
  ON milestone_status_history(milestone_id, created_at DESC);

-- Token tautan bayar publik per invoice (klien bisa bayar & unduh kwitansi tanpa login via WA)
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS public_token VARCHAR(120);
UPDATE invoices SET public_token = encode(gen_random_bytes(18), 'hex') WHERE public_token IS NULL;
ALTER TABLE invoices ALTER COLUMN public_token SET DEFAULT encode(gen_random_bytes(18), 'hex');
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_public_token ON invoices(public_token);
