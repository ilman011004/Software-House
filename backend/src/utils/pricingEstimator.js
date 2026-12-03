/**
 * F-05: Estimasi rentang harga otomatis berdasarkan jawaban formulir brief.
 * Selaras dengan tabel model bisnis & estimasi harga pasar Indonesia di PRD.
 */

const BASE_PRICING = {
  website: {
    landing_page: { min: 2500000, max: 4000000, days: 7 },
    company_profile: { min: 5000000, max: 8500000, days: 14 },
    toko_online: { min: 12000000, max: 22000000, days: 30 },
    default: { min: 5000000, max: 12000000, days: 21 },
  },
  mobile: {
    android_only: { min: 45000000, max: 60000000, days: 60 },
    android_ios: { min: 75000000, max: 110000000, days: 90 },
    default: { min: 45000000, max: 80000000, days: 75 },
  },
  custom_system: {
    default: { min: 50000000, max: 120000000, days: 90 },
  },
  uiux: {
    default: { min: 6000000, max: 15000000, days: 14 },
  },
  maintenance: {
    default: { min: 750000, max: 2500000, days: 30 },
  },
};

const FEATURE_ADDONS = {
  payment_gateway: { label: 'Integrasi Pembayaran (Midtrans/QRIS)', min: 2500000, max: 5000000, days: 5 },
  admin_dashboard: { label: 'Dasbor Admin & Laporan', min: 3500000, max: 8000000, days: 10 },
  auth_rbac: { label: 'Login Multi-Role & Hak Akses', min: 2000000, max: 4500000, days: 5 },
  whatsapp_notif: { label: 'Notifikasi Email & WhatsApp', min: 1500000, max: 3500000, days: 3 },
  custom_api: { label: 'Integrasi API Pihak Ketiga / ERP', min: 5000000, max: 15000000, days: 12 },
  seo_blog: { label: 'CMS Blog & Optimasi SEO', min: 1500000, max: 3000000, days: 4 },
  mobile_ios: { label: 'Dukungan iOS (Dual Platform)', min: 25000000, max: 35000000, days: 25 },
  uiux_custom: { label: 'Riset & Desain UI/UX Khusus', min: 4000000, max: 9000000, days: 10 },
  multi_branch: { label: 'Multi-Cabang / Multi-Gudang', min: 8000000, max: 18000000, days: 14 },
  audit_security: { label: 'Hardening Keamanan & Audit Log', min: 4000000, max: 10000000, days: 7 },
};

const URGENCY_MULTIPLIER = {
  fleksibel: 1.0,
  standar: 1.0,
  cepat: 1.2,
  mendesak: 1.35,
};

export function getAvailableFeatureAddons() {
  return Object.entries(FEATURE_ADDONS).map(([key, val]) => ({
    key,
    label: val.label,
    min: val.min,
    max: val.max,
  }));
}

export function estimateProjectPricing({
  serviceCategory = 'website',
  subType = 'default',
  features = [],
  urgency = 'standar',
  persona = 'umkm',
}) {
  const categoryConfig = BASE_PRICING[serviceCategory] || BASE_PRICING.website;
  const base = categoryConfig[subType] || categoryConfig.default;

  let minPrice = base.min;
  let maxPrice = base.max;
  let estimatedDays = base.days;

  const uniqueFeatures = Array.isArray(features) ? [...new Set(features)] : [];
  for (const key of uniqueFeatures) {
    const addon = FEATURE_ADDONS[key];
    if (addon) {
      minPrice += addon.min;
      maxPrice += addon.max;
      estimatedDays += addon.days;
    }
  }

  // Enterprise projects typically involve procurement docs, UAT, SLA & compliance
  if (persona === 'enterprise' && serviceCategory !== 'maintenance') {
    minPrice = Math.round(minPrice * 1.15);
    maxPrice = Math.round(maxPrice * 1.25);
    estimatedDays += 10;
  }

  const multiplier = URGENCY_MULTIPLIER[urgency] || 1.0;
  minPrice = Math.round((minPrice * multiplier) / 100000) * 100000;
  maxPrice = Math.round((maxPrice * multiplier) / 100000) * 100000;

  if (urgency === 'cepat') estimatedDays = Math.max(7, Math.round(estimatedDays * 0.8));
  if (urgency === 'mendesak') estimatedDays = Math.max(5, Math.round(estimatedDays * 0.65));

  const recommendedMechanism =
    serviceCategory === 'maintenance'
      ? 'Tagihan bulanan'
      : serviceCategory === 'website' && (subType === 'landing_page' || subType === 'company_profile') && uniqueFeatures.length === 0
      ? 'Paket siap beli (Checkout langsung via Midtrans)'
      : 'Penawaran resmi & pembayaran bertahap (DP 40% - Termin 40% - Pelunasan 20%)';

  return {
    minPrice,
    maxPrice,
    estimatedDays,
    recommendedMechanism,
    paymentBreakdownMin: calculatePaymentSplit(minPrice),
    paymentBreakdownMax: calculatePaymentSplit(maxPrice),
    note: 'Estimasi awal bersifat indikatif (belum termasuk biaya transaksi Midtrans & PPN bila berlaku). Harga final ditetapkan pada dokumen penawaran resmi.',
  };
}

export function calculatePaymentSplit(totalAmount, dpPct = 40, terminPct = 40, pelunasanPct = 20) {
  const total = Math.round(Number(totalAmount || 0));
  const dp = Math.round((total * dpPct) / 100);
  const termin = Math.round((total * terminPct) / 100);
  const pelunasan = total - dp - termin; // ensures exact sum without rounding drift
  return {
    total,
    dp: { percentage: dpPct, amount: dp },
    termin: { percentage: terminPct, amount: termin },
    pelunasan: { percentage: pelunasanPct, amount: pelunasan },
  };
}
