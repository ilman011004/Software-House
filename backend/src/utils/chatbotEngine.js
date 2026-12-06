import { formatIDR } from './formatters.js';

const NORMALIZE_RE = /[^a-z0-9\s/+-]/g;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(NORMALIZE_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAny(text, keywords) {
  return keywords.some((kw) => text.includes(kw));
}

function buildWhatsAppUrl(whatsappNumber, brandName, userMessage = '') {
  const digits = String(whatsappNumber || '6285349994825').replace(/[^0-9]/g, '').replace(/^0/, '62');
  const text = userMessage
    ? `Halo ${brandName}, saya bertanya dari website: "${userMessage}". Mohon bantuannya ya.`
    : `Halo ${brandName}, saya ingin konsultasi dan memesan jasa pembuatan website/aplikasi.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Mesin Chatbot Cerdas Berbasis Data Website (Gratis, 0 API Key, Real-Time dari PostgreSQL).
 * Menjawab pertanyaan seputar layanan, paket harga, cara pesan, DP/Lunas, portofolio, klien, garansi, & lokasi.
 */
export function generateChatbotReply({
  message = '',
  settings = {},
  services = [],
  packages = [],
  portfolios = [],
  clients = [],
}) {
  const raw = String(message || '').trim();
  const q = normalize(raw);
  const brand = settings.brand_name || 'UlinOde';
  const waUrl = buildWhatsAppUrl(settings.whatsapp_number, brand, raw);

  const defaultQuickReplies = [
    'Daftar Paket & Harga',
    'Layanan yang Tersedia',
    'Cara Pesan & Alur',
    'Bisa DP atau Lunas?',
    'Lihat Portofolio & Klien',
    'Hubungi via WhatsApp',
  ];

  if (!q || hasAny(q, ['halo', 'hai', 'hello', 'hi', 'assalam', 'pagi', 'siang', 'sore', 'malam', 'mulai', 'menu', 'bantuan', 'help'])) {
    return {
      intent: 'greeting',
      reply: `Halo! Selamat datang di **${brand}** 👋\nSaya asisten virtual yang siap membantu Anda mengecek layanan, daftar paket harga, estimasi pengerjaan, hingga cara pemesanan. Ada yang ingin ditanyakan?`,
      items: [],
      quickReplies: defaultQuickReplies,
      whatsappUrl: waUrl,
      whatsappLabel: 'Chat Langsung via WhatsApp',
      showWhatsAppCta: false,
    };
  }

  // 1. Ingin langsung bicara ke admin / CS / WhatsApp / kontak / alamat / jam kerja
  if (hasAny(q, ['whatsapp', 'wa', 'hubungi', 'kontak', 'contact', 'admin', 'cs', 'telepon', 'telpon', 'nomor', 'alamat', 'kantor', 'lokasi', 'jam kerja', 'jam buka', 'email'])) {
    return {
      intent: 'contact',
      reply: `Anda bisa langsung terhubung dengan tim **${brand}** melalui WhatsApp untuk konsultasi gratis:\n\n• **WhatsApp:** ${settings.phone_display || settings.whatsapp_number}\n• **Email:** ${settings.email || '-'}\n• **Jam Kerja:** ${settings.business_hours || 'Senin–Jumat, 09.00–18.00 WIB'}\n• **Alamat:** ${settings.address || '-'}\n\nKlik tombol WhatsApp di bawah agar langsung tersambung ke tim kami!`,
      items: [
        { title: 'Isi Form Pesan Cepat', subtitle: 'Data langsung masuk ke tim & lanjut WhatsApp', to: '/pesan' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Layanan yang Tersedia', 'Cara Pesan & Alur'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Chat WhatsApp Sekarang',
      showWhatsAppCta: true,
    };
  }

  // 2. Pembayaran: DP vs Lunas / Midtrans / cicil / termin
  if (hasAny(q, ['dp', 'lunas', 'bayar', 'pembayaran', 'termin', 'cicil', 'midtrans', 'transfer', 'qris', 'rekening', 'kontrak'])) {
    return {
      intent: 'payment',
      reply: `Di **${brand}**, pembayaran sangat fleksibel dan transparan:\n\n1. **Bayar DP Dulu (Bertahap):** Umumnya DP 40% di awal → Termin 40% saat fitur inti selesai → Pelunasan 20% sebelum Go-Live.\n2. **Bayar Langsung Lunas (100%):** Praktis cukup 1x bayar penuh tanpa tagihan lanjutan.\n\nSetiap proyek dilengkapi **Kontrak PDF resmi** dan metode pembayaran lengkap (QRIS, Virtual Account Bank, E-Wallet, atau transfer sesuai kesepakatan di WhatsApp).`,
      items: [
        { title: 'Pilih Paket & Pesan Sekarang', subtitle: 'Bisa pilih DP atau Lunas saat mengisi pesanan', to: '/paket-harga' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Cara Pesan & Alur', 'Berapa Lama Pengerjaan?', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Diskusikan Skema Bayar via WA',
      showWhatsAppCta: true,
    };
  }

  // 3. Cara pesan / alur / proses
  if (hasAny(q, ['cara pesan', 'pesan', 'order', 'alur', 'proses', 'beli', 'daftar', 'login', 'akun'])) {
    return {
      intent: 'order_flow',
      reply: `Cara pesan di **${brand}** sangat mudah dan **tidak perlu daftar/login akun**:\n\n1. Pilih paket di halaman **Paket & Harga** (atau langsung klik **Pesan**).\n2. Isi nama, nomor WhatsApp, dan kebutuhan singkat Anda.\n3. Klik **Kirim & Lanjut ke WhatsApp** — pesan berisi detail kebutuhan Anda otomatis terkirim ke tim kami untuk diskusi, kesepakatan harga, dan mulai pengerjaan!`,
      items: [
        { title: 'Mulai Pesan Sekarang', subtitle: 'Tanpa login — langsung lanjut WhatsApp', to: '/pesan' },
        { title: 'Lihat Semua Paket & Harga', subtitle: 'Bandingkan fitur dan harga transparan', to: '/paket-harga' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Bisa DP atau Lunas?', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Langsung Pesan via WhatsApp',
      showWhatsAppCta: true,
    };
  }

  // 4. Paket & Harga (spesifik kategori atau semua paket)
  if (hasAny(q, ['harga', 'biaya', 'tarif', 'paket', 'berapa', 'budget', 'estimasi', 'murah', 'mahal', 'landing page', 'company profile', 'toko online', 'ecommerce', 'e-commerce'])) {
    const publishedPkgs = packages.filter((p) => p.is_published !== false);
    let matchedPkgs = publishedPkgs;

    if (hasAny(q, ['landing'])) {
      matchedPkgs = publishedPkgs.filter((p) => normalize(`${p.name} ${p.slug}`).includes('landing'));
    } else if (hasAny(q, ['company', 'compro', 'profil'])) {
      matchedPkgs = publishedPkgs.filter((p) => normalize(`${p.name} ${p.slug}`).includes('company'));
    } else if (hasAny(q, ['toko', 'online', 'commerce', 'shop'])) {
      matchedPkgs = publishedPkgs.filter((p) => normalize(`${p.name} ${p.slug}`).includes('toko'));
    } else if (hasAny(q, ['mobile', 'android', 'ios', 'aplikasi'])) {
      matchedPkgs = publishedPkgs.filter((p) => p.category === 'mobile');
    } else if (hasAny(q, ['erp', 'custom', 'sistem', 'sekolah'])) {
      matchedPkgs = publishedPkgs.filter((p) => p.category === 'custom_system');
    } else if (hasAny(q, ['ui', 'ux', 'desain', 'figma'])) {
      matchedPkgs = publishedPkgs.filter((p) => p.category === 'uiux');
    } else if (hasAny(q, ['maintenance', 'pemeliharaan', 'hosting', 'bulanan'])) {
      matchedPkgs = publishedPkgs.filter((p) => p.category === 'maintenance');
    }

    if (matchedPkgs.length === 0) matchedPkgs = publishedPkgs;
    const topPkgs = matchedPkgs.slice(0, 5);

    const lines = topPkgs.map(
      (p) => `• **${p.name}** — ${p.price_prefix ? `${p.price_prefix} ` : ''}${formatIDR(p.price)}${p.estimated_duration_label ? ` (${p.estimated_duration_label})` : ''}`
    );

    return {
      intent: 'pricing',
      reply:
        topPkgs.length > 0
          ? `Berikut daftar paket & harga transparan dari **${brand}**:\n\n${lines.join('\n')}\n\nAnda bisa langsung klik paket di bawah untuk memesan atau konsultasi kebutuhan custom via WhatsApp.`
          : `Silakan lihat daftar lengkap paket dan estimasi biaya kami di halaman Paket & Harga, atau ceritakan kebutuhan Anda lewat WhatsApp.`,
      items: topPkgs.slice(0, 3).map((p) => ({
        title: `${p.name} — ${formatIDR(p.price)}`,
        subtitle: p.estimated_duration_label || 'Klik untuk langsung pesan paket ini',
        to: `/pesan/${p.slug}`,
      })),
      quickReplies: ['Bisa DP atau Lunas?', 'Cara Pesan & Alur', 'Berapa Lama Pengerjaan?', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Tanya Estimasi Custom via WA',
      showWhatsAppCta: true,
    };
  }

  // 5. Layanan yang tersedia
  if (hasAny(q, ['layanan', 'jasa', 'service', 'bikin apa', 'buat apa', 'website', 'web', 'mobile', 'android', 'ios', 'aplikasi', 'erp', 'custom', 'uiux', 'ui/ux', 'desain', 'maintenance', 'pemeliharaan'])) {
    const publishedServices = services.filter((s) => s.is_published !== false).slice(0, 5);
    const lines = publishedServices.map(
      (s) => `• **${s.title}**${s.estimated_duration ? ` (${s.estimated_duration})` : ''} — ${s.short_description}`
    );

    return {
      intent: 'services',
      reply:
        publishedServices.length > 0
          ? `**${brand}** menyediakan layanan pengembangan digital berikut:\n\n${lines.join('\n')}\n\nIngin cek kisaran harga paketnya atau langsung konsultasi proyek Anda?`
          : `Kami melayani pembuatan Website, Aplikasi Mobile (Android & iOS), Sistem Custom/ERP, Desain UI/UX, serta Pemeliharaan & Hosting.`,
      items: [
        { title: 'Lihat Detail Semua Layanan', subtitle: 'Teknologi, deliverables & alur kerja', to: '/layanan' },
        { title: 'Lihat Paket & Harga', subtitle: 'Harga transparan dalam Rupiah', to: '/paket-harga' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Lihat Portofolio & Klien', 'Cara Pesan & Alur', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Konsultasi Kebutuhan via WA',
      showWhatsAppCta: true,
    };
  }

  // 6. Portofolio & Klien
  if (hasAny(q, ['portofolio', 'portfolio', 'contoh', 'hasil', 'proyek', 'project', 'klien', 'client', 'perusahaan', 'testimoni', 'bukti'])) {
    const topPf = portfolios.filter((p) => p.is_published !== false).slice(0, 3);
    const clientNames = clients
      .filter((c) => c.is_published !== false)
      .slice(0, 5)
      .map((c) => c.name);

    const pfLines = topPf.map((p) => `• **${p.title}** (${p.industry || p.category})`);
    const clientLine = clientNames.length > 0 ? `\n\nBeberapa klien yang mempercayai kami: **${clientNames.join(', ')}**.` : '';

    return {
      intent: 'portfolio',
      reply: `Berikut beberapa karya & studi kasus pilihan dari **${brand}**:\n\n${pfLines.join('\n') || '• Berbagai proyek website, toko online, aplikasi mobile, dan sistem perusahaan.'}${clientLine}`,
      items: [
        { title: 'Lihat Semua Portofolio', subtitle: 'Studi kasus lengkap & tautan live', to: '/portofolio' },
        { title: 'Lihat Daftar Klien', subtitle: 'Perusahaan & bisnis yang telah bekerja sama', to: '/klien' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Cara Pesan & Alur', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Diskusikan Proyek Serupa via WA',
      showWhatsAppCta: true,
    };
  }

  // 7. Durasi pengerjaan, garansi, revisi, source code
  if (hasAny(q, ['lama', 'durasi', 'waktu', 'berapa hari', 'minggu', 'garansi', 'revisi', 'source code', 'kode sumber', 'domain', 'hosting', 'ssl'])) {
    return {
      intent: 'faq',
      reply: `Informasi pengerjaan & garansi di **${brand}**:\n\n• **Durasi Pengerjaan:** Landing page ±7 hari kerja, Company Profile ±14 hari kerja, Toko Online/Custom ±30 hari kerja (menyesuaikan kompleksitas).\n• **Revisi:** Revisi wajar sesuai lingkup kerja dibahas langsung bersama tim kami via WhatsApp.\n• **Garansi:** Gratis perbaikan bug **30 hari kalender** setelah serah terima.\n• **Kepemilikan:** 100% source code dan akses penuh menjadi milik Anda setelah pelunasan.`,
      items: [
        { title: 'Lihat Paket & Estimasi Durasi', subtitle: 'Bandingkan paket sesuai target waktu Anda', to: '/paket-harga' },
      ],
      quickReplies: ['Daftar Paket & Harga', 'Bisa DP atau Lunas?', 'Cara Pesan & Alur', 'Hubungi via WhatsApp'],
      whatsappUrl: waUrl,
      whatsappLabel: 'Tanya Target Deadline via WA',
      showWhatsAppCta: true,
    };
  }

  // Fallback cerdas — arahkan ke menu utama atau langsung teruskan pertanyaan user ke WhatsApp
  return {
    intent: 'fallback',
    reply: `Terima kasih atas pertanyaannya! Untuk detail khusus mengenai "${raw}", tim **${brand}** siap membantu langsung melalui WhatsApp agar Anda mendapat jawaban dan estimasi yang paling akurat.`,
    items: [
      { title: 'Lihat Paket & Harga', subtitle: 'Cek daftar harga resmi kami', to: '/paket-harga' },
      { title: 'Isi Form Pesan Cepat', subtitle: 'Ceritakan kebutuhan lalu lanjut ke WA', to: '/pesan' },
    ],
    quickReplies: ['Daftar Paket & Harga', 'Layanan yang Tersedia', 'Cara Pesan & Alur', 'Bisa DP atau Lunas?'],
    whatsappUrl: waUrl,
    whatsappLabel: 'Tanyakan Langsung via WhatsApp',
    showWhatsAppCta: true,
  };
}
