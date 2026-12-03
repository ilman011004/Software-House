export function formatIDR(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatDateID(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function formatDateTimeID(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export const CATEGORY_LABELS = {
  website: 'Website',
  mobile: 'Aplikasi Mobile',
  custom_system: 'Sistem Custom',
  uiux: 'Desain UI/UX',
  maintenance: 'Pemeliharaan & Hosting',
};

export const PERSONA_LABELS = {
  umkm: 'Pemilik UMKM',
  startup: 'Founder Startup',
  enterprise: 'Perusahaan / Instansi',
  internal: 'Tim Internal',
};

export const STATUS_META = {
  // Pesanan / Leads
  baru: { label: 'Pesanan Baru', tone: 'blue' },
  dihubungi: { label: 'Sedang Diskusi', tone: 'amber' },
  penawaran: { label: 'Penawaran Dikirim', tone: 'indigo' },
  menang: { label: 'Deal / Disetujui', tone: 'emerald' },
  kalah: { label: 'Dibatalkan', tone: 'slate' },

  // Proposals
  draft: { label: 'Draft', tone: 'slate' },
  terkirim: { label: 'Terkirim', tone: 'blue' },
  revisi_diminta: { label: 'Revisi Diminta', tone: 'amber' },
  disetujui: { label: 'Disetujui', tone: 'emerald' },
  ditolak: { label: 'Ditolak', tone: 'rose' },

  // Projects
  menunggu_dp: { label: 'Menunggu Pembayaran Awal', tone: 'amber' },
  berjalan: { label: 'Berjalan', tone: 'blue' },
  menunggu_review: { label: 'Menunggu Review Klien', tone: 'indigo' },
  revisi: { label: 'Dalam Revisi', tone: 'amber' },
  serah_terima: { label: 'Serah Terima', tone: 'emerald' },
  selesai: { label: 'Selesai', tone: 'emerald' },
  dibatalkan: { label: 'Dibatalkan', tone: 'rose' },

  // Milestones
  belum_mulai: { label: 'Belum Mulai', tone: 'slate' },
  dikerjakan: { label: 'Dikerjakan', tone: 'blue' },
  menunggu_persetujuan: { label: 'Menunggu Persetujuan', tone: 'indigo' },

  // Invoices
  belum_dibayar: { label: 'Belum Dibayar', tone: 'amber' },
  menunggu_pembayaran: { label: 'Menunggu Midtrans', tone: 'blue' },
  lunas: { label: 'Lunas', tone: 'emerald' },
  kedaluwarsa: { label: 'Kedaluwarsa', tone: 'rose' },
  gagal: { label: 'Gagal', tone: 'rose' },

  // Tickets
  terbuka: { label: 'Terbuka', tone: 'blue' },
  diproses: { label: 'Diproses Tim', tone: 'indigo' },
  menunggu_klien: { label: 'Menunggu Klien', tone: 'amber' },

  // Referrals
  menunggu_pelunasan: { label: 'Menunggu Pelunasan', tone: 'amber' },
  siap_dibayar: { label: 'Siap Dibayar', tone: 'blue' },
  dibayar: { label: 'Dibayar', tone: 'emerald' },
};

export const INVOICE_TYPE_LABELS = {
  paket: 'Pembayaran Lunas (100%)',
  dp: 'Uang Muka (DP)',
  termin: 'Termin Pengerjaan',
  pelunasan: 'Pelunasan Akhir',
  pemeliharaan: 'Pemeliharaan Bulanan',
};
