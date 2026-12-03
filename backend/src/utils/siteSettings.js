import { query } from '../config/db.js';
import { env } from '../config/env.js';

const CACHE_TTL_MS = 30 * 1000;
let cachedSettings = null;
let cachedAt = 0;

export function getDefaultSiteSettings() {
  return {
    brand_name: env.appName,
    legal_name: env.companyLegalName,
    tagline: 'Software House Indonesia',
    hero_badge: 'Software House Resmi Indonesia • Pembayaran Terverifikasi Midtrans',
    hero_title: 'Bangun Website & Aplikasi Bisnis dengan Harga Jelas dan Milestone Terukur.',
    hero_subtitle:
      'Dari landing page UMKM hingga aplikasi mobile dan sistem ERP perusahaan — dikerjakan langsung oleh tim internal kami dengan harga transparan, kontrak PDF resmi, dan progres yang mudah dipantau langsung di akun Anda.',
    email: 'halo@karsakode.id',
    sales_email: 'sales@karsakode.id',
    whatsapp_number: env.whatsapp.adminPhone,
    phone_display: '+62 812-3456-7890',
    address: env.companyAddress,
    business_hours: 'Senin–Jumat, 09.00–18.00 WIB',
    referral_commission_percent: 10,
  };
}

export function invalidateSiteSettingsCache() {
  cachedSettings = null;
  cachedAt = 0;
}

/**
 * Ambil pengaturan situs (email tim, nama brand, persentase komisi referral) dari tabel site_settings.
 * Menggunakan cache memori 30 detik untuk performa, atau membaca langsung saat dipanggil di dalam transaksi DB.
 */
export async function getSiteSettings(dbClient = null) {
  if (!dbClient && cachedSettings && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedSettings;
  }

  try {
    const runner = dbClient || { query };
    const result = await runner.query('SELECT * FROM site_settings WHERE id = 1');
    const merged = { ...getDefaultSiteSettings(), ...(result.rows[0] || {}) };
    if (!dbClient) {
      cachedSettings = merged;
      cachedAt = Date.now();
    }
    return merged;
  } catch {
    return getDefaultSiteSettings();
  }
}
