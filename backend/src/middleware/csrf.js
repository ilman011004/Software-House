import crypto from 'crypto';
import { env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PREFIXES = ['/api/billing/midtrans/webhook'];

/**
 * Proteksi CSRF Double-Submit Cookie untuk semua mutasi berbasis sesi cookie.
 * Webhook Midtrans dikecualikan karena menggunakan verifikasi tanda tangan SHA-512.
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    if (!req.cookies?.kk_csrf) {
      const token = crypto.randomBytes(24).toString('hex');
      res.cookie('kk_csrf', token, {
        httpOnly: false,
        sameSite: 'lax',
        secure: env.cookieSecure,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });
    }
    return next();
  }

  if (CSRF_EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    return next();
  }

  // Only enforce double-submit token when cookie auth session is active
  if (req.cookies?.kk_token) {
    const cookieCsrf = req.cookies?.kk_csrf;
    const headerCsrf = req.headers['x-csrf-token'];
    if (!cookieCsrf || !headerCsrf || cookieCsrf !== headerCsrf) {
      return res.status(403).json({
        error: 'Validasi keamanan CSRF gagal. Muat ulang halaman lalu coba kembali.',
      });
    }
  }

  return next();
}
