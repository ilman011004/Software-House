import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

export const STAFF_ROLES = ['sales', 'pm', 'developer', 'owner', 'admin'];

export function isStaffRole(role) {
  return STAFF_ROLES.includes(role);
}

export function signAuthToken(user, { twoFaVerified = true } = {}) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      twoFaVerified,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function signTwoFaChallengeToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      purpose: '2fa_challenge',
    },
    env.jwtSecret,
    { expiresIn: '10m' }
  );
}

export function setAuthCookies(res, token) {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie('kk_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  res.cookie('kk_csrf', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return csrfToken;
}

export function clearAuthCookies(res) {
  res.clearCookie('kk_token', { path: '/' });
  res.clearCookie('kk_csrf', { path: '/' });
}

function extractToken(req) {
  if (req.cookies?.kk_token) return req.cookies.kk_token;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.purpose === '2fa_challenge') return next();

    const result = await query(
      `SELECT id, name, email, phone, company_name, persona, role, totp_enabled, referral_code, is_active
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [payload.sub]
    );
    if (result.rows[0] && result.rows[0].is_active) {
      req.user = { ...result.rows[0], twoFaVerified: Boolean(payload.twoFaVerified) };
    }
  } catch {
    // Ignore invalid/expired token for optional auth routes
  }
  return next();
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk mengakses halaman ini.' });
    }
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload.purpose === '2fa_challenge') {
      return res.status(401).json({ error: 'Verifikasi autentikasi dua langkah (2FA) diperlukan.' });
    }
    const result = await query(
      `SELECT id, name, email, phone, company_name, persona, role, totp_enabled, referral_code, is_active
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [payload.sub]
    );
    const user = result.rows[0];
    if (!user || !user.is_active) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'Sesi tidak valid atau akun telah dinonaktifkan.' });
    }
    req.user = { ...user, twoFaVerified: Boolean(payload.twoFaVerified) };
    return next();
  } catch {
    return res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' });
  }
}

export function requireStaffAllowPending2FA(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }
  if (!isStaffRole(req.user.role)) {
    return res.status(403).json({ error: 'Akses ditolak. Khusus tim internal.' });
  }
  if (req.user.totp_enabled && !req.user.twoFaVerified) {
    return res.status(403).json({ error: 'Verifikasi 2FA diperlukan untuk mengakses dasbor admin.' });
  }
  return next();
}

export function requireStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }
  if (!isStaffRole(req.user.role)) {
    return res.status(403).json({ error: 'Akses ditolak. Khusus tim internal.' });
  }
  if (req.user.totp_enabled && !req.user.twoFaVerified) {
    return res.status(403).json({ error: 'Verifikasi 2FA diperlukan untuk mengakses dasbor admin.' });
  }
  if (env.adminRequire2FA && !req.user.totp_enabled) {
    return res.status(403).json({
      error: 'Autentikasi dua langkah (2FA) wajib diaktifkan untuk akun tim sebelum mengakses dasbor admin.',
      code: 'TWO_FACTOR_SETUP_REQUIRED',
    });
  }
  return next();
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    }
    if (isStaffRole(req.user.role)) {
      if (req.user.totp_enabled && !req.user.twoFaVerified) {
        return res.status(403).json({ error: 'Verifikasi 2FA diperlukan.' });
      }
      if (env.adminRequire2FA && !req.user.totp_enabled) {
        return res.status(403).json({
          error: 'Autentikasi dua langkah (2FA) wajib diaktifkan untuk akun tim sebelum mengakses fitur ini.',
          code: 'TWO_FACTOR_SETUP_REQUIRED',
        });
      }
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Anda tidak memiliki izin peran (role) untuk tindakan ini.' });
    }
    return next();
  };
}
