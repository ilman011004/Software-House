import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, withTransaction } from '../config/db.js';
import { logger } from '../utils/logger.js';
import { runMigrations } from './migrate.js';
import { generateContractPdf } from '../utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);

export async function runSeed() {
  await runMigrations();

  await withTransaction(async (client) => {
    const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
    const clientPasswordHash = await bcrypt.hash('Klien123!', 12);

    // 1. Seed Users (Internal team + Demo clients)
    const users = [
      {
        name: 'Raka Pratama (Owner)',
        email: 'admin@karsakode.id',
        phone: '6281234567890',
        company_name: 'PT KarsaKode Teknologi Nusantara',
        persona: 'internal',
        password_hash: adminPasswordHash,
        role: 'owner',
        referral_code: 'OWNER01',
      },
      {
        name: 'Nadia Kusuma (Sales & Admin)',
        email: 'sales@karsakode.id',
        phone: '6281234567891',
        company_name: 'PT KarsaKode Teknologi Nusantara',
        persona: 'internal',
        password_hash: adminPasswordHash,
        role: 'sales',
        referral_code: 'SALES01',
      },
      {
        name: 'Dimas Mahendra (Project Manager)',
        email: 'pm@karsakode.id',
        phone: '6281234567892',
        company_name: 'PT KarsaKode Teknologi Nusantara',
        persona: 'internal',
        password_hash: adminPasswordHash,
        role: 'pm',
        referral_code: 'PM001',
      },
      {
        name: 'Budi Santoso',
        email: 'klien@umkmjaya.id',
        phone: '6281398765432',
        company_name: 'Kopi Nusantara Roastery',
        persona: 'umkm',
        password_hash: clientPasswordHash,
        role: 'client',
        referral_code: 'BUDI2026',
      },
      {
        name: 'Sinta Wijaya',
        email: 'sinta@logistikcepat.co.id',
        phone: '6281122334455',
        company_name: 'PT Logistik Cepat Indonesia',
        persona: 'enterprise',
        password_hash: clientPasswordHash,
        role: 'client',
        referral_code: 'SINTA26',
      },
    ];

    const userIds = {};
    for (const u of users) {
      const res = await client.query(
        `INSERT INTO users (name, email, phone, company_name, persona, password_hash, role, pdp_consent_at, referral_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, email`,
        [u.name, u.email, u.phone, u.company_name, u.persona, u.password_hash, u.role, u.referral_code]
      );
      userIds[u.email] = res.rows[0].id;
    }

    // 2. Seed 5 Core Services (PRD: Website, Aplikasi Mobile, Sistem Custom, UI/UX, Pemeliharaan)
    const services = [
      {
        slug: 'pembuatan-website',
        title: 'Pembuatan Website Profesional',
        category: 'website',
        short_description: 'Landing page berkonversi tinggi, company profile kredibel, hingga toko online lengkap dengan pembayaran Midtrans.',
        description:
          'Kami membangun website cepat, responsif mulai lebar layar 360px, dan ramah SEO untuk UMKM hingga perusahaan nasional. Setiap website dilengkapi struktur rapi, optimasi Core Web Vitals, dan kemudahan pengelolaan konten.',
        deliverables: [
          'Desain responsif mobile-first & aksesibel (WCAG AA)',
          'Optimasi SEO dasar (meta tag, sitemap XML, URL bersih)',
          'Panel admin konten (CMS) tanpa coding',
          'Integrasi WhatsApp & Midtrans (khusus toko online)',
          'Garansi perbaikan bug 30 hari pasca rilis',
        ],
        tech_stack: ['React', 'Next.js', 'Node.js', 'PostgreSQL', 'Tailwind CSS'],
        starting_price: 2500000,
        estimated_duration: '7 – 30 hari kerja',
        icon: 'globe',
        sort_order: 1,
      },
      {
        slug: 'aplikasi-mobile',
        title: 'Aplikasi Mobile (Android & iOS)',
        category: 'mobile',
        short_description: 'Bangun MVP startup maupun aplikasi bisnis operasional yang stabil di Play Store dan App Store.',
        description:
          'Pendampingan penuh untuk founder startup dan tim bisnis: mulai dari perancangan alur produk, arsitektur API, pengembangan aplikasi Android/iOS, pengujian kualitas, hingga publikasi ke Google Play dan Apple App Store.',
        deliverables: [
          'Riset alur pengguna & prototipe interaktif',
          'Aplikasi Android dan/atau iOS berperforma tinggi',
          'Backend API aman & skalabel dengan PostgreSQL',
          'Notifikasi push & integrasi pembayaran Midtrans',
          'Bantuan submit ke Play Store & App Store',
        ],
        tech_stack: ['React Native', 'Flutter', 'Express.js', 'PostgreSQL', 'Firebase'],
        starting_price: 45000000,
        estimated_duration: '8 – 14 minggu',
        icon: 'smartphone',
        sort_order: 2,
      },
      {
        slug: 'sistem-custom-enterprise',
        title: 'Sistem Custom (ERP, Sekolah & Internal)',
        category: 'custom_system',
        short_description: 'Perangkat lunak khusus sesuai alur kerja unik perusahaan atau instansi dengan standar keamanan tinggi.',
        description:
          'Dirancang untuk perusahaan, lembaga pendidikan, dan instansi yang membutuhkan otomasi operasional: ERP, manajemen inventaris, sistem akademik sekolah, portal pengadaan, hingga integrasi API internal dengan kepatuhan UU PDP.',
        deliverables: [
          'Dokumen spesifikasi teknis, ERD & arsitektur sistem',
          'Hak akses bertingkat (RBAC) & autentikasi 2FA',
          'Laporan eksekutif, ekspor PDF/Excel & jejak audit',
          'Dokumentasi resmi & pelatihan tim internal',
          'SLA pemeliharaan dan cadangan data terjadwal',
        ],
        tech_stack: ['React', 'Node.js', 'Express.js', 'PostgreSQL', 'Redis', 'Docker'],
        starting_price: 50000000,
        estimated_duration: '10 – 16 minggu',
        icon: 'layers',
        sort_order: 3,
      },
      {
        slug: 'desain-ui-ux',
        title: 'Desain UI/UX & Sistem Desain',
        category: 'uiux',
        short_description: 'Prototipe interaktif siap uji pengguna agar produk mudah dipahami dan menekan biaya revisi pengembangan.',
        description:
          'Cocok sebagai proyek terpisah sebelum coding dimulai maupun bagian dari pengembangan produk. Kami memetakan kebutuhan pengguna, membuat wireframe, high-fidelity UI di Figma, hingga design system yang siap diserahkan ke developer.',
        deliverables: [
          'User flow, information architecture & wireframe',
          'Desain antarmuka high-fidelity (Desktop & Mobile)',
          'Prototipe klik interaktif untuk presentasi/investor',
          'Design system & panduan komponen untuk tim engineering',
        ],
        tech_stack: ['Figma', 'Design Tokens', 'WCAG 2.1 AA', 'Usability Testing'],
        starting_price: 6000000,
        estimated_duration: '2 – 4 minggu',
        icon: 'palette',
        sort_order: 4,
      },
      {
        slug: 'pemeliharaan-hosting',
        title: 'Pemeliharaan, Hosting & Dukungan Teknis',
        category: 'maintenance',
        short_description: 'Jaga website dan sistem tetap cepat, aman, dan selalu ter-backup tanpa perlu merekrut tim IT penuh waktu.',
        description:
          'Layanan pemeliharaan bulanan mencakup pemantauan uptime 24/7, backup database harian, pembaruan keamanan, optimasi performa, serta dukungan teknis melalui sistem tiket terukur.',
        deliverables: [
          'Managed cloud server & sertifikat SSL HTTPS otomatis',
          'Backup database harian & uji pemulihan berkala',
          'Pemantauan error & peringatan dini',
          'Update minor konten & patch keamanan rutin',
        ],
        tech_stack: ['Linux', 'Nginx', 'PostgreSQL Backup', 'Monitoring', 'SLA 99.5%'],
        starting_price: 750000,
        estimated_duration: 'Berlangganan bulanan',
        icon: 'shield',
        sort_order: 5,
      },
    ];

    for (const s of services) {
      await client.query(
        `INSERT INTO services (slug, title, category, short_description, description, deliverables, tech_stack, starting_price, estimated_duration, icon, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, starting_price = EXCLUDED.starting_price`,
        [
          s.slug,
          s.title,
          s.category,
          s.short_description,
          s.description,
          JSON.stringify(s.deliverables),
          JSON.stringify(s.tech_stack),
          s.starting_price,
          s.estimated_duration,
          s.icon,
          s.sort_order,
        ]
      );
    }

    // 3. Seed Pricing Packages (Exact match to PRD Model Bisnis table)
    const packages = [
      {
        slug: 'landing-page',
        name: 'Landing Page',
        category: 'website',
        mechanism: 'checkout',
        price: 2500000,
        price_prefix: '',
        billing_cycle: 'sekali_bayar',
        estimated_days: 7,
        estimated_duration_label: '5 – 7 hari kerja',
        summary: 'Halaman penawaran tunggal fokus konversi untuk promosi produk, event, atau jasa lokal UMKM.',
        features: [
          '1 halaman responsif (hingga 7 seksi terstruktur)',
          'Copywriting rapi & tombol CTA WhatsApp langsung',
          'Optimasi kecepatan muat & SEO dasar',
          'Domain .com/.id + hosting tahun pertama (opsional)',
          '2x putaran revisi desain & garansi bug 30 hari',
        ],
        ideal_for: 'Pemilik UMKM, kampanye iklan, & peluncuran produk',
        is_featured: false,
        sort_order: 1,
      },
      {
        slug: 'website-company-profile',
        name: 'Website Company Profile',
        category: 'website',
        mechanism: 'checkout',
        price: 5000000,
        price_prefix: '',
        billing_cycle: 'sekali_bayar',
        estimated_days: 14,
        estimated_duration_label: '10 – 14 hari kerja',
        summary: 'Website resmi multi-halaman untuk membangun kepercayaan klien korporasi maupun pelanggan ritel.',
        features: [
          'Hingga 6 halaman (Beranda, Tentang, Layanan, Portofolio, Blog, Kontak)',
          'Panel admin CMS untuk ubah konten & artikel sendiri',
          'Formulir leads masuk langsung ke email & WhatsApp',
          'Optimasi SEO per halaman, sitemap & Core Web Vitals',
          'Sertifikat SSL HTTPS + pelatihan penggunaan 1 sesi',
        ],
        ideal_for: 'UMKM berkembang, klinik, kontraktor & perusahaan jasa',
        is_featured: true,
        sort_order: 2,
      },
      {
        slug: 'toko-online-midtrans',
        name: 'Toko Online',
        category: 'website',
        mechanism: 'proposal',
        price: 12000000,
        price_prefix: 'Mulai dari',
        billing_cycle: 'bertahap',
        estimated_days: 30,
        estimated_duration_label: '3 – 5 minggu',
        summary: 'E-commerce milik sendiri bebas komisi marketplace, lengkap dengan keranjang, ongkir, & pembayaran Midtrans.',
        features: [
          'Katalog produk, varian, stok & kode kupon',
          'Checkout otomatis via Midtrans (QRIS, VA, E-Wallet, Kartu)',
          'Hitung ongkos kirim ekspedisi Indonesia otomatis',
          'Portal riwayat pesanan pelanggan & dasbor penjualan',
          'Skema pembayaran DP 40% – Termin 40% – Pelunasan 20%',
        ],
        ideal_for: 'Brand lokal, distributor & pemilik toko ritel',
        is_featured: false,
        sort_order: 3,
      },
      {
        slug: 'aplikasi-mobile-android',
        name: 'Aplikasi Mobile (Android)',
        category: 'mobile',
        mechanism: 'proposal',
        price: 45000000,
        price_prefix: 'Mulai dari',
        billing_cycle: 'milestone',
        estimated_days: 60,
        estimated_duration_label: '8 – 10 minggu',
        summary: 'Pengembangan aplikasi Android native/cross-platform plus backend API siap rilis di Google Play Store.',
        features: [
          'Desain UI/UX interaktif di Figma sebelum coding',
          'Aplikasi Android stabil + REST API & PostgreSQL',
          'Notifikasi push & integrasi pembayaran Midtrans',
          'Dasbor admin web untuk operasional',
          'Pendampingan rilis Google Play Store',
        ],
        ideal_for: 'Startup tahap MVP & operasional lapangan',
        is_featured: false,
        sort_order: 4,
      },
      {
        slug: 'aplikasi-mobile-android-ios',
        name: 'Aplikasi Mobile (Android & iOS)',
        category: 'mobile',
        mechanism: 'proposal',
        price: 75000000,
        price_prefix: 'Mulai dari',
        billing_cycle: 'milestone',
        estimated_days: 90,
        estimated_duration_label: '10 – 14 minggu',
        summary: 'Aplikasi lintas platform Android dan iOS untuk jangkauan pasar nasional yang lebih luas.',
        features: [
          'Satu basis kode modern untuk Android & iOS',
          'Arsitektur backend modular & keamanan API ketat',
          'QA terstruktur di berbagai perangkat',
          'Publikasi penuh ke Play Store & Apple App Store',
          'Dokumentasi teknis lengkap & transfer source code',
        ],
        ideal_for: 'Startup pendanaan awal & perusahaan consumer-facing',
        is_featured: true,
        sort_order: 5,
      },
      {
        slug: 'sistem-custom-enterprise',
        name: 'Sistem Custom (ERP / Internal)',
        category: 'custom_system',
        mechanism: 'proposal',
        price: 50000000,
        price_prefix: 'Mulai dari',
        billing_cycle: 'milestone',
        estimated_days: 90,
        estimated_duration_label: '10 – 16 minggu',
        summary: 'Sistem ERP, akademik sekolah, HRIS, atau operasional perusahaan sesuai SOP dan standar pengadaan resmi.',
        features: [
          'Workshop kebutuhan, dokumen FSD & kontrak resmi PT',
          'Multi-role RBAC, 2FA Admin & audit trail lengkap',
          'Kepatuhan perlindungan data (UU PDP No. 27/2022)',
          'Integrasi sistem eksisting (akuntansi/API/hardware)',
          'UAT terukur, pelatihan staf & garansi pasca go-live',
        ],
        ideal_for: 'Perusahaan menengah-besar, yayasan & instansi',
        is_featured: false,
        sort_order: 6,
      },
      {
        slug: 'desain-ui-ux',
        name: 'Desain UI/UX',
        category: 'uiux',
        mechanism: 'proposal',
        price: 6000000,
        price_prefix: 'Mulai dari',
        billing_cycle: 'bertahap',
        estimated_days: 14,
        estimated_duration_label: '2 – 3 minggu',
        summary: 'Proyek terpisah atau tahap awal untuk memvalidasi konsep produk dengan prototipe klik realistis.',
        features: [
          'Riset singkat pengguna & pemetaan alur (user flow)',
          'Wireframe & high-fidelity UI di Figma',
          'Prototipe interaktif untuk validasi pasar/investor',
          'Komponen design system siap serah terima ke developer',
        ],
        ideal_for: 'Founder startup & tim produk yang ingin redesign',
        is_featured: false,
        sort_order: 7,
      },
      {
        slug: 'pemeliharaan-dan-hosting',
        name: 'Pemeliharaan & Hosting',
        category: 'maintenance',
        mechanism: 'monthly',
        price: 750000,
        price_prefix: '',
        billing_cycle: 'bulanan',
        estimated_days: 30,
        estimated_duration_label: 'Tagihan per bulan',
        summary: 'Operasional tenang dengan server terkelola, backup harian, pemantauan error, dan dukungan teknis prioritas.',
        features: [
          'Cloud hosting & pembaruan SSL HTTPS otomatis',
          'Backup database PostgreSQL harian otomatis',
          'Monitoring uptime 99,5% & peringatan error',
          'Kuota pembaruan konten/bug minor hingga 4 jam/bulan',
        ],
        ideal_for: 'Semua klien pasca serah terima proyek',
        is_featured: false,
        sort_order: 8,
      },
    ];

    const packageIds = {};
    for (const p of packages) {
      const res = await client.query(
        `INSERT INTO packages (slug, name, category, mechanism, price, price_prefix, billing_cycle, estimated_days, estimated_duration_label, summary, features, ideal_for, is_featured, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, price = EXCLUDED.price
         RETURNING id, slug`,
        [
          p.slug,
          p.name,
          p.category,
          p.mechanism,
          p.price,
          p.price_prefix,
          p.billing_cycle,
          p.estimated_days,
          p.estimated_duration_label,
          p.summary,
          JSON.stringify(p.features),
          p.ideal_for,
          p.is_featured,
          p.sort_order,
        ]
      );
      packageIds[p.slug] = res.rows[0].id;
    }

    // 4. Seed Portfolios with Detailed Case Studies (F-01, F-03)
    const portfolios = [
      {
        slug: 'kopi-nusantara-ecommerce-d2c',
        title: 'Platform Toko Online D2C Kopi Nusantara Roastery',
        client_name: 'Kopi Nusantara Roastery',
        industry: 'F&B / UMKM Ritel',
        category: 'website',
        summary: 'Memindahkan 65% pesanan pelanggan tetap dari chat manual ke toko online sendiri dengan pembayaran QRIS & Virtual Account Midtrans.',
        challenge:
          'Sebelumnya admin kewalahan membalas ratusan chat WhatsApp untuk cek stok biji kopi, hitung ongkir manual, dan verifikasi transfer bank yang rawan salah catat.',
        solution:
          'Kami membangun storefront web responsif mobile-first dengan pilihan tingkat sangrai, hitung ongkir otomatis, dan webhook Midtrans yang langsung mengubah status pesanan tanpa cek mutasi manual.',
        results: [
          { metric: '+142%', label: 'Kenaikan transaksi online dalam 3 bulan' },
          { metric: '1,4 dtk', label: 'Waktu muat halaman utama di jaringan 4G' },
          { metric: '0', label: 'Kesalahan verifikasi transfer sejak pakai Midtrans' },
        ],
        tech_stack: ['React', 'Express.js', 'PostgreSQL', 'Midtrans Snap', 'Tailwind CSS'],
        cover_image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80',
        duration_label: '4 minggu',
        seo_title: 'Studi Kasus Toko Online Kopi Nusantara — KarsaKode Studio',
        seo_description: 'Bagaimana toko online berbasis React, Express, dan Midtrans meningkatkan penjualan UMKM kopi hingga 142%.',
        is_featured: true,
      },
      {
        slug: 'sigap-armada-erp-logistik',
        title: 'Sistem ERP Armada & Pengiriman PT Logistik Cepat',
        client_name: 'PT Logistik Cepat Indonesia',
        industry: 'Logistik & Distribusi',
        category: 'custom_system',
        summary: 'Digitalisasi 18 cabang gudang dengan pelacakan surat jalan real-time, penagihan B2B otomatis, dan kontrol akses berlapis.',
        challenge:
          'Data pengiriman antar cabang tersebar di puluhan file spreadsheet, menyebabkan keterlambatan penagihan invoice hingga 14 hari dan sulit memantau arus kas.',
        solution:
          'Membangun sistem web custom terpusat dengan PostgreSQL, audit log per transaksi, 2FA untuk manajemen keuangan, serta ekspor faktur PDF otomatis.',
        results: [
          { metric: '78%', label: 'Pengurangan waktu rekap penagihan bulanan' },
          { metric: '18 Cabang', label: 'Terintegrasi dalam satu dasbor real-time' },
          { metric: '99,8%', label: 'Uptime operasional selama 12 bulan terakhir' },
        ],
        tech_stack: ['React', 'Node.js', 'PostgreSQL', 'Redis', 'PDFKit'],
        cover_image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80',
        duration_label: '14 minggu',
        seo_title: 'Studi Kasus Sistem ERP Logistik — KarsaKode Studio',
        seo_description: 'Sistem ERP custom untuk 18 cabang logistik nasional dengan keamanan data dan pelacakan real-time.',
        is_featured: true,
      },
      {
        slug: 'sehatkita-mvp-aplikasi-klinik',
        title: 'Aplikasi Mobile Reservasi & Rekam Antrean SehatKita',
        client_name: 'SehatKita Medika (Startup)',
        industry: 'Healthtech / Startup',
        category: 'mobile',
        summary: 'MVP aplikasi Android & iOS untuk founder non-teknis yang membantu pasien memesan jadwal dokter tanpa antre lama di klinik.',
        challenge:
          'Founder membutuhkan MVP dalam 10 minggu dengan anggaran terkendali, kode bersih agar mudah dikembangkan tim internal kelak, dan perlindungan data pasien.',
        solution:
          'Dimulai dari validasi prototipe Figma selama 2 minggu, lalu dilanjutkan pengembangan aplikasi lintas platform dengan milestone mingguan transparan di Portal Klien.',
        results: [
          { metric: '12.400+', label: 'Pasien terdaftar dalam 60 hari pertama' },
          { metric: '4,8 / 5', label: 'Rating pengguna di Google Play Store' },
          { metric: 'Tepat Waktu', label: 'Rilis sesuai jadwal 10 minggu tanpa pembengkakan biaya' },
        ],
        tech_stack: ['React Native', 'Express.js', 'PostgreSQL', 'Midtrans', 'Figma'],
        cover_image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80',
        duration_label: '10 minggu',
        seo_title: 'Studi Kasus MVP Aplikasi Mobile SehatKita — KarsaKode Studio',
        seo_description: 'Pembuatan MVP aplikasi klinik Android dan iOS tepat waktu untuk startup kesehatan Indonesia.',
        is_featured: true,
      },
      {
        slug: 'edusmart-redesign-uiux-sekolah',
        title: 'Redesign UI/UX Portal Akademik Yayasan Cendekia',
        client_name: 'Yayasan Pendidikan Cendekia',
        industry: 'Pendidikan',
        category: 'uiux',
        summary: 'Menyederhanakan portal pembayaran SPP dan rapor digital agar mudah dipakai orang tua murid di layar ponsel.',
        challenge:
          'Portal lama membingungkan pengguna mobile sehingga 40% orang tua tetap datang ke tata usaha untuk membayar SPP.',
        solution:
          'Melakukan wawancara singkat dengan 15 orang tua & staf TU, lalu merancang ulang antarmuka mobile-first dengan kontras WCAG AA dan alur bayar 3 ketukan.',
        results: [
          { metric: '89%', label: 'Orang tua menyelesaikan pembayaran SPP via ponsel' },
          { metric: '-60%', label: 'Penurunan pertanyaan kendala ke staf tata usaha' },
          { metric: 'WCAG AA', label: 'Lolos standar kontras & kemudahan navigasi' },
        ],
        tech_stack: ['Figma', 'User Research', 'Design System', 'Prototyping'],
        cover_image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
        duration_label: '3 minggu',
        seo_title: 'Studi Kasus Redesign UI/UX Portal Sekolah — KarsaKode Studio',
        seo_description: 'Redesign UI/UX portal pendidikan yang meningkatkan pembayaran SPP online hingga 89%.',
        is_featured: false,
      },
    ];

    for (const item of portfolios) {
      await client.query(
        `INSERT INTO portfolios (slug, title, client_name, industry, category, summary, challenge, solution, results, tech_stack, cover_image, duration_label, seo_title, seo_description, is_featured)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title`,
        [
          item.slug,
          item.title,
          item.client_name,
          item.industry,
          item.category,
          item.summary,
          item.challenge,
          item.solution,
          JSON.stringify(item.results),
          JSON.stringify(item.tech_stack),
          item.cover_image,
          item.duration_label,
          item.seo_title,
          item.seo_description,
          item.is_featured,
        ]
      );
    }

    // 5. Seed Blog Articles (F-01, F-03)
    const posts = [
      {
        slug: 'cara-menghitung-anggaran-pembuatan-website-umkm-2026',
        title: 'Panduan Transparan Menghitung Biaya Pembuatan Website UMKM Tanpa Biaya Tersembunyi',
        excerpt: 'Pahami perbedaan landing page, company profile, dan toko online agar pemilik usaha tidak salah pilih paket dan anggaran tetap terkendali.',
        content: `Banyak pemilik UMKM ragu membuat website karena mendengar cerita biaya yang tiba-tiba membengkak di tengah jalan. Padahal, kunci utamanya adalah memahami lingkup pekerjaan sebelum pengerjaan dimulai.

### 1. Tentukan Tujuan Utama Website
Jika Anda baru memulai kampanye iklan untuk satu produk unggulan, **Landing Page (Rp 2,5 juta)** sudah sangat cukup. Namun jika Anda ingin membangun kredibilitas jangka panjang di Google dan menampilkan katalog layanan lengkap, **Website Company Profile (Rp 5 juta)** adalah pilihan paling hemat.

### 2. Kapan Butuh Toko Online Custom?
Apabila transaksi harian mulai padat dan pencatatan transfer bank manual sering keliru, **Toko Online dengan Midtrans (mulai Rp 12 juta)** akan memangkas jam kerja admin secara drastis karena status lunas terverifikasi otomatis.

### 3. Pastikan Ada Dokumen Penawaran & Milestone
Jangan pernah mentransfer dana tanpa rincian fitur, estimasi waktu, dan skema pembayaran bertahap yang jelas (misalnya DP 40%, Termin 40%, dan Pelunasan 20% saat serah terima). Di KarsaKode Studio, seluruh kontrak, file, dan tagihan tersimpan rapi dalam satu Portal Klien.`,
        category: 'Panduan UMKM',
        tags: ['UMKM', 'Website', 'Estimasi Biaya'],
        cover_image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
        author_name: 'Raka Pratama',
        reading_minutes: 4,
        seo_title: 'Panduan Biaya Pembuatan Website UMKM Transparan | KarsaKode',
        seo_description: 'Pelajari rincian biaya landing page, company profile, dan toko online untuk UMKM di Indonesia tanpa biaya tersembunyi.',
      },
      {
        slug: 'tips-founder-non-teknis-membangun-mvp-aplikasi',
        title: '5 Kesalahan Founder Non-Teknis Saat Membangun MVP Aplikasi (dan Cara Menghindarinya)',
        excerpt: 'Hindari risiko developer menghilang dan fitur berlarut-larut dengan kontrak milestone terukur dan prototipe sebelum coding.',
        content: `Membangun produk digital pertama tanpa latar belakang teknik sering kali terasa menegangkan. Berikut lima langkah praktis agar MVP startup Anda rilis tepat waktu dengan kualitas kode yang siap diskalakan.

### 1. Mulai dari Alur Inti, Bukan Semua Fitur Sekaligus
Fokus pada satu masalah paling mendesak bagi pengguna awal. Fitur sekunder seperti multi-bahasa atau otomasi kompleks sebaiknya menunggu validasi pasar.

### 2. Wajib Validasi Prototipe UI/UX Terlebih Dahulu
Mengubah tata letak di Figma hanya butuh hitungan jam; mengubahnya setelah masuk tahap kode bisa memakan biaya berkali lipat.

### 3. Gunakan Pembayaran Berbasis Milestone
Pastikan pencairan termin terhubung dengan hasil nyata yang bisa Anda uji langsung. Jika ada revisi sesuai kesepakatan, catat dalam sistem tiket agar riwayat perubahan terdokumentasi jelas.

### 4. Pastikan Kepemilikan Source Code & Dokumentasi
Setelah pelunasan, repositori kode sumber dan kredensial server sepenuhnya harus menjadi milik perusahaan Anda.`,
        category: 'Startup & Produk',
        tags: ['Startup', 'MVP', 'Aplikasi Mobile'],
        cover_image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
        author_name: 'Dimas Mahendra',
        reading_minutes: 5,
        seo_title: 'Cara Founder Non-Teknis Membangun MVP Aplikasi dengan Aman | KarsaKode',
        seo_description: 'Tips memilih software house, menyusun milestone, dan menjaga kualitas kode MVP aplikasi untuk founder startup.',
      },
      {
        slug: 'kepatuhan-uu-pdp-pada-sistem-internal-perusahaan',
        title: 'Standar Keamanan & Kepatuhan UU PDP No. 27/2022 untuk Sistem Custom Perusahaan',
        excerpt: 'Hal-hal wajib yang perlu diperiksa tim IT dan pengadaan sebelum menunjuk vendor pembuat aplikasi internal.',
        content: `Sejak berlakunya UU Perlindungan Data Pribadi (UU PDP No. 27 Tahun 2022), perusahaan dan instansi di Indonesia wajib memastikan sistem internal yang dibangun vendor mematuhi prinsip keamanan data sejak tahap desain.

### Checklist Keamanan Minimum Vendor Software House
1. **Enkripsi & Hashing Modern**: Seluruh halaman wajib HTTPS dan kata sandi pengguna di-hash dengan bcrypt atau argon2.
2. **Kontrol Akses Ketat**: File proyek dan data pribadi hanya boleh diakses oleh pihak yang berwenang, serta akun admin dilengkapi autentikasi dua langkah (2FA).
3. **Persetujuan Eksplisit & Hak Hapus Data**: Formulir pendaftaran maupun brief harus mencatat stempel waktu persetujuan privasi, dan pengguna memiliki mekanisme penghapusan akun.
4. **Keamanan Transaksi Pembayaran**: Aplikasi tidak pernah menyimpan nomor kartu pelanggan; seluruh proses pembayaran diserahkan ke gerbang tersertifikasi seperti Midtrans dengan verifikasi tanda tangan webhook SHA-512.`,
        category: 'Keamanan & Enterprise',
        tags: ['UU PDP', 'Keamanan', 'Enterprise', 'ERP'],
        cover_image: 'https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?auto=format&fit=crop&w=1200&q=80',
        author_name: 'Tim Security KarsaKode',
        reading_minutes: 6,
        seo_title: 'Standar Keamanan & UU PDP Sistem Custom Perusahaan | KarsaKode',
        seo_description: 'Checklist keamanan aplikasi custom dan kepatuhan UU PDP No. 27/2022 untuk tim IT dan pengadaan perusahaan.',
      },
    ];

    for (const post of posts) {
      await client.query(
        `INSERT INTO blog_posts (slug, title, excerpt, content, category, tags, cover_image, author_name, reading_minutes, seo_title, seo_description)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title`,
        [
          post.slug,
          post.title,
          post.excerpt,
          post.content,
          post.category,
          JSON.stringify(post.tags),
          post.cover_image,
          post.author_name,
          post.reading_minutes,
          post.seo_title,
          post.seo_description,
        ]
      );
    }

    // 6. Seed Published Testimonials
    const existingTestimonials = await client.query('SELECT COUNT(*)::int AS cnt FROM testimonials');
    if (existingTestimonials.rows[0].cnt === 0) {
      const testimonials = [
        {
          client_name: 'Budi Santoso',
          client_role: 'Pemilik Usaha',
          company_name: 'Kopi Nusantara Roastery',
          rating: 5,
          quote:
            'Bahasa tim KarsaKode gampang dipahami dan harganya transparan dari awal. Sejak toko online kami live dengan Midtrans, pesanan masuk rapi tanpa repot cek mutasi bank lagi.',
        },
        {
          client_name: 'dr. Aditya Mahesa',
          client_role: 'Co-Founder',
          company_name: 'SehatKita Medika',
          rating: 5,
          quote:
            'Sebagai founder non-teknis, saya sangat terbantu dengan Portal Klien. Setiap minggu progres milestone jelas, bisa langsung kasih catatan revisi, dan MVP kami rilis tepat waktu.',
        },
        {
          client_name: 'Sinta Wijaya',
          client_role: 'Head of IT Procurement',
          company_name: 'PT Logistik Cepat Indonesia',
          rating: 5,
          quote:
            'Dokumen penawaran, kontrak resmi, hingga standar keamanan data dan 2FA-nya memenuhi audit pengadaan kami. Sistem ERP 18 cabang berjalan stabil tanpa hambatan.',
        },
      ];
      for (const t of testimonials) {
        await client.query(
          `INSERT INTO testimonials (client_name, client_role, company_name, rating, quote, is_published)
           VALUES ($1,$2,$3,$4,$5,TRUE)`,
          [t.client_name, t.client_role, t.company_name, t.rating, t.quote]
        );
      }
    }

    // 7. Seed Realistic Pipeline Demo Data (Leads, Proposals, Active Project, Milestones, Invoices, Ticket)
    const existingLeads = await client.query('SELECT COUNT(*)::int AS cnt FROM leads');
    if (existingLeads.rows[0].cnt === 0) {
      const budiId = userIds['klien@umkmjaya.id'];
      const sintaId = userIds['sinta@logistikcepat.co.id'];
      const salesId = userIds['sales@karsakode.id'];
      const pmId = userIds['pm@karsakode.id'];
      const ownerId = userIds['admin@karsakode.id'];

      // Demo Leads across pipeline stages (F-17)
      const leadRes1 = await client.query(
        `INSERT INTO leads (lead_code, user_id, name, email, phone, company_name, persona, service_category, project_title, requirements, features_selected, budget_range, target_deadline, estimated_min_price, estimated_max_price, status, assigned_to, internal_notes)
         VALUES ('LD-2612-UMKM01', $1, 'Budi Santoso', 'klien@umkmjaya.id', '6281398765432', 'Kopi Nusantara Roastery', 'umkm', 'website', 'Toko Online Biji Kopi & Pembayaran Midtrans', 'Butuh toko online untuk jual kopi roasted dengan katalog varian berat, ongkir otomatis, dan pembayaran QRIS/VA.', '["payment_gateway","admin_dashboard","whatsapp_notif"]'::jsonb, 'Rp 10 jt - Rp 20 jt', '1 bulan', 14000000, 22000000, 'menang', $2, 'Sudah disetujui dan masuk pengerjaan.')
         RETURNING id`,
        [budiId, salesId]
      );

      await client.query(
        `INSERT INTO leads (lead_code, user_id, name, email, phone, company_name, persona, service_category, project_title, requirements, features_selected, budget_range, target_deadline, estimated_min_price, estimated_max_price, status, assigned_to, internal_notes)
         VALUES
         ('LD-2612-STRT02', NULL, 'Fajar Ramadhan', 'fajar@taniexpress.id', '628157778899', 'TaniExpress Startup', 'startup', 'mobile', 'MVP Aplikasi Kurir Hasil Panen Android', 'Aplikasi untuk petani menjadwalkan jemput panen, tracking kurir, dan pembayaran digital.', '["payment_gateway","auth_rbac","uiux_custom"]'::jsonb, 'Rp 40 jt - Rp 60 jt', '3 bulan', 53500000, 78500000, 'penawaran', $1, 'Penawaran tahap 1 sudah dikirim, menunggu review co-founder.'),
         ('LD-2612-ENTP03', $2, 'Sinta Wijaya', 'sinta@logistikcepat.co.id', '6281122334455', 'PT Logistik Cepat Indonesia', 'enterprise', 'custom_system', 'Modul Manajemen Gudang & Audit Stok v2', 'Penambahan modul multi-gudang barcode dan laporan arus kas terintegrasi.', '["multi_branch","audit_security","custom_api"]'::jsonb, 'Rp 75 jt - Rp 120 jt', '4 bulan', 77000000, 180000000, 'dihubungi', $1, 'Jadwal discovery call Kamis pukul 10.00 WIB.'),
         ('LD-2612-UMKM04', NULL, 'Dewi Kartika', 'dewi@batiksekar.id', '6281911223344', 'Batik Sekar Solo', 'umkm', 'website', 'Website Company Profile & Katalog Batik', 'Website profil butik batik agar mudah ditemukan di Google dan bisa terima permintaan grosir.', '["seo_blog"]'::jsonb, 'Rp 5 jt - Rp 8 jt', '2 minggu', 6500000, 11500000, 'baru', NULL, 'Baru masuk dari formulir brief.')`,
        [salesId, sintaId]
      );

      // Approved Proposal for Budi (Toko Online Rp 15.000.000)
      const propApproved = await client.query(
        `INSERT INTO proposals (proposal_number, share_token, lead_id, client_id, client_name, client_email, client_company, created_by, title, service_category, scope_summary, deliverables, milestones_plan, total_price, dp_percentage, termin_percentage, pelunasan_percentage, duration_days, valid_until, status, approved_at, approved_ip)
         VALUES (
           'PNW-2612-001', 'demo-approved-token-001', $1, $2, 'Budi Santoso', 'klien@umkmjaya.id', 'Kopi Nusantara Roastery', $3,
           'Pengembangan Toko Online Kopi Nusantara Roastery', 'website',
           'Pembangunan toko online responsif lengkap dengan katalog varian kopi, keranjang belanja, hitung ongkir otomatis, pembayaran Midtrans (QRIS/VA/E-Wallet), dan dasbor pengelolaan pesanan.',
           '["Desain UI/UX Desktop & Mobile di Figma","Storefront Toko Online Responsif","Integrasi Pembayaran Midtrans Snap + Webhook","Dasbor Admin Produk & Pesanan","Pelatihan Admin & Garansi Bug 30 Hari"]'::jsonb,
           '[{"title":"Desain UI/UX & Wireframe","description":"Perancangan tampilan halaman utama, katalog, dan alur checkout","duration_days":7,"payment_percentage":0},{"title":"Pengembangan Storefront & Integrasi Midtrans","description":"Implementasi katalog, keranjang, ongkir, dan webhook Midtrans","duration_days":16,"payment_percentage":40},{"title":"Pengujian UAT, Deploy & Serah Terima","description":"Uji coba transaksi, optimasi SEO, pelatihan admin, dan serah terima","duration_days":7,"payment_percentage":20}]'::jsonb,
           15000000, 40, 40, 20, 30, CURRENT_DATE + INTERVAL '14 days', 'disetujui', NOW() - INTERVAL '10 days', '127.0.0.1'
         ) RETURNING *`,
        [leadRes1.rows[0].id, budiId, ownerId]
      );

      // Pending Proposal for Budi so client can test online Approval -> Auto PDF Contract + DP Invoice!
      await client.query(
        `INSERT INTO proposals (proposal_number, share_token, client_id, client_name, client_email, client_company, created_by, title, service_category, scope_summary, deliverables, milestones_plan, total_price, dp_percentage, termin_percentage, pelunasan_percentage, duration_days, valid_until, status)
         VALUES (
           'PNW-2612-002', 'demo-review-penawaran-2026', $1, 'Budi Santoso', 'klien@umkmjaya.id', 'Kopi Nusantara Roastery', $2,
           'Desain UI/UX & Aplikasi Loyalty Member Kopi Nusantara', 'uiux',
           'Perancangan antarmuka aplikasi poin loyalitas pelanggan agar pelanggan kedai dan toko online dapat mengumpulkan kupon gratis kopi.',
           '["Riset Alur Pelanggan & Wireframe","High-Fidelity UI 18 Layar Mobile","Prototipe Interaktif Figma","Design System & Handover Developer"]'::jsonb,
           '[{"title":"User Flow & Wireframe","description":"Pemetaan alur registrasi, scan struk, dan tukar poin","duration_days":5,"payment_percentage":0},{"title":"Desain Visual & Prototipe Interaktif","description":"Desain layar penuh dengan komponen konsisten dan uji klik","duration_days":9,"payment_percentage":40},{"title":"Revisi Akhir & Penyerahan Design System","description":"Finalisasi aset Figma siap dipakai tim engineering","duration_days":4,"payment_percentage":20}]'::jsonb,
           8000000, 40, 40, 20, 18, CURRENT_DATE + INTERVAL '21 days', 'terkirim'
         )`,
        [budiId, salesId]
      );

      // Active Project from Approved Proposal
      const projRes = await client.query(
        `INSERT INTO projects (project_code, proposal_id, client_id, pm_id, lead_dev_id, title, category, description, total_value, status, progress_percent, start_date, target_end_date)
         VALUES ('PRJ-2612-001', $1, $2, $3, $4, 'Pengembangan Toko Online Kopi Nusantara Roastery', 'website', 'Storefront toko online D2C dengan pembayaran otomatis Midtrans dan dasbor pesanan.', 15000000, 'menunggu_review', 65, CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE + INTERVAL '20 days')
         RETURNING *`,
        [propApproved.rows[0].id, budiId, pmId, ownerId]
      );
      const project = projRes.rows[0];

      // Generate real PDF Contract for the seeded project
      const contractNumber = 'KTR-2612-001';
      const pdfInfo = await generateContractPdf({
        contractNumber,
        proposal: propApproved.rows[0],
        client: {
          name: 'Budi Santoso',
          email: 'klien@umkmjaya.id',
          phone: '6281398765432',
          company_name: 'Kopi Nusantara Roastery',
        },
        approvedAt: new Date(Date.now() - 10 * 86400000),
        approvedIp: '127.0.0.1',
      });

      await client.query(
        `INSERT INTO contracts (contract_number, proposal_id, project_id, client_id, pdf_path, signed_by_name, signed_at, signed_ip)
         VALUES ($1, $2, $3, $4, $5, 'Budi Santoso', NOW() - INTERVAL '10 days', '127.0.0.1')`,
        [contractNumber, propApproved.rows[0].id, project.id, budiId, pdfInfo.relativePath]
      );

      // Milestones for Active Project (1 approved, 1 waiting client approval so user can test F-15 immediately, 1 not started)
      const msRes = await client.query(
        `INSERT INTO milestones (project_id, order_index, title, description, deliverables_note, due_date, status, approved_at)
         VALUES
         ($1, 1, 'Desain UI/UX & Wireframe', 'Perancangan tampilan halaman utama, katalog varian kopi, dan alur checkout mobile-first.', 'Tautan Figma & spesifikasi warna telah disetujui klien.', CURRENT_DATE - INTERVAL '3 days', 'disetujui', NOW() - INTERVAL '4 days'),
         ($1, 2, 'Pengembangan Storefront & Integrasi Midtrans', 'Implementasi katalog, keranjang belanja, hitung ongkir, serta pembayaran Midtrans Sandbox.', 'Staging URL aktif: fitur katalog, keranjang, dan simulasi pembayaran QRIS siap direview klien.', CURRENT_DATE + INTERVAL '5 days', 'menunggu_persetujuan', NULL),
         ($1, 3, 'Pengujian UAT, Deploy & Serah Terima', 'Uji coba penuh, optimasi SEO, pelatihan admin, dan serah terima source code.', 'Menunggu persetujuan milestone 2.', CURRENT_DATE + INTERVAL '18 days', 'belum_mulai', NULL)
         RETURNING id, order_index`,
        [project.id]
      );

      // Invoices: DP 40% PAID (Rp 6.000.000), Termin 40% UNPAID (Rp 6.000.000 — ready to pay via Midtrans!), and 1 EXPIRED sample to test re-issue!
      await client.query(
        `INSERT INTO invoices (invoice_number, order_id, project_id, client_id, invoice_type, description, amount, status, due_date, expires_at, midtrans_payment_type, midtrans_transaction_id, midtrans_transaction_status, paid_at)
         VALUES
         ('INV-2612-001', 'KRSA-DP-2612001', $1, $2, 'dp', 'DP 40% — Pengembangan Toko Online Kopi Nusantara Roastery', 6000000, 'lunas', NOW() - INTERVAL '8 days', NOW() - INTERVAL '7 days', 'qris', 'SIM-TX-99887766', 'settlement', NOW() - INTERVAL '9 days'),
         ('INV-2612-002', 'KRSA-TRM-2612002', $1, $2, 'termin', 'Termin 40% — Milestone Storefront & Integrasi Midtrans', 6000000, 'belum_dibayar', NOW() + INTERVAL '5 days', NOW() + INTERVAL '5 days', NULL, NULL, NULL, NULL),
         ('INV-2612-003', 'KRSA-MNT-2612003', $1, $2, 'pemeliharaan', 'Pemeliharaan & Hosting Bulan Pertama (Kedaluwarsa - Contoh Uji Terbit Ulang)', 750000, 'kedaluwarsa', NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day', NULL, NULL, 'expire', NULL)`,
        [project.id, budiId]
      );

      // Sample Support/Revision Ticket (F-16)
      const ticketRes = await client.query(
        `INSERT INTO tickets (ticket_code, project_id, milestone_id, client_id, assigned_to, subject, category, priority, status)
         VALUES ('TKT-2612-001', $1, $2, $3, $4, 'Penyesuaian Label Berat Kemasan 250gr & 1kg', 'revisi', 'sedang', 'menunggu_klien')
         RETURNING id`,
        [project.id, msRes.rows[1].id, budiId, pmId]
      );

      await client.query(
        `INSERT INTO ticket_messages (ticket_id, sender_id, message)
         VALUES
         ($1, $2, 'Halo tim KarsaKode, mohon pada halaman produk opsi berat kemasan ditampilkan sebagai tombol pilihan (250gr, 500gr, 1kg) agar lebih mudah diklik di HP.'),
         ($1, $3, 'Siap Pak Budi! Sudah kami ubah menjadi tombol pilihan cepat yang nyaman di layar 360px dan diperbarui di staging. Silakan dicek kembali ya Pak.')`,
        [ticketRes.rows[0].id, budiId, pmId]
      );

      // Seed notification logs for visibility in Admin Dashboard
      await client.query(
        `INSERT INTO notification_logs (user_id, channel, recipient, subject, message, event_type, status)
         VALUES
         ($1, 'email', 'klien@umkmjaya.id', 'Pembayaran DP Lunas — INV-2612-001', 'Terima kasih, pembayaran DP sebesar Rp 6.000.000 telah diverifikasi melalui Midtrans. Pengerjaan proyek dimulai.', 'invoice_paid', 'simulasi'),
         ($1, 'whatsapp', '6281398765432', NULL, '[KarsaKode] Milestone 2 proyek Toko Online siap direview di Portal Klien.', 'milestone_ready', 'simulasi')`,
        [budiId]
      );
    }

    // Seed sample Clients / Perusahaan yang Pernah Menggunakan Jasa (hanya jika tabel clients masih kosong)
    const existingClients = await client.query('SELECT COUNT(*)::int AS cnt FROM clients');
    if (existingClients.rows[0].cnt === 0) {
      const sampleClients = [
        ['PT Logistik Cepat Indonesia', 'Logistik & Distribusi', 'Sistem ERP Monitoring Armada & Gudang 18 Cabang', '2025', 1],
        ['Kopi Nusantara Roastery', 'F&B & Retail', 'Toko Online E-Commerce + Pembayaran Midtrans & Ongkir', '2025', 2],
        ['Klinik Sehat Sentosa', 'Kesehatan', 'Website Profil Resmi & Sistem Reservasi Antrean Pasien', '2025', 3],
        ['PT Graha Karya Konstruksi', 'Properti & Konstruksi', 'Website Company Profile Korporat & Katalog Proyek', '2024', 4],
        ['EduPrima Academy', 'Pendidikan', 'Platform Belajar Online & Aplikasi Mobile Siswa', '2025', 5],
        ['CV Batik Arjuna Solo', 'Fashion & Ekspor', 'Katalog Multi-Bahasa & Pemesanan B2B Grosir', '2024', 6],
      ];
      for (const [name, industry, summary, year, sortOrder] of sampleClients) {
        await client.query(
          `INSERT INTO clients (name, industry, project_summary, year, is_featured, is_published, sort_order)
           VALUES ($1, $2, $3, $4, TRUE, TRUE, $5)`,
          [name, industry, summary, year, sortOrder]
        );
      }
    }
  });

  logger.info('Database seed completed successfully.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runSeed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error('Seed failed', { error: err.message, stack: err.stack });
      await pool.end();
      process.exit(1);
    });
}
