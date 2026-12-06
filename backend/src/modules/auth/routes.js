import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import {
  clearAuthCookies,
  isStaffRole,
  requireAuth,
  requireRoles,
  requireStaff,
  requireStaffAllowPending2FA,
  setAuthCookies,
  signAuthToken,
  signTwoFaChallengeToken,
} from '../../middleware/auth.js';
import { loginLimiter } from '../../middleware/rateLimiter.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { generateReferralCode, sanitizeText } from '../../utils/formatters.js';
import { getSiteSettings } from '../../utils/siteSettings.js';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from '../../utils/totp.js';
import { streamPersonalDataPdf } from '../../utils/pdfGenerator.js';
import { sendEmail } from '../notifications/service.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2, 'Nama lengkap minimal 2 karakter').max(150),
  email: z.string().email('Format email tidak valid').max(255),
  phone: z.string().min(8, 'Nomor WhatsApp/telepon minimal 8 digit').max(30).optional().or(z.literal('')),
  company_name: z.string().max(180).optional().or(z.literal('')),
  persona: z.enum(['umkm', 'startup', 'enterprise']).default('umkm'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
  referral_code: z.string().max(32).optional().or(z.literal('')),
  pdp_consent: z.literal(true, {
    errorMap: () => ({ message: 'Anda wajib menyetujui Kebijakan Privasi (UU PDP No. 27/2022) untuk mendaftar.' }),
  }),
});

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

// GET /api/auth/csrf (ensure CSRF cookie is present)
router.get('/csrf', (req, res) => {
  res.json({ csrfToken: req.cookies?.kk_csrf || null });
});

// POST /api/auth/register (F-07 + UU PDP explicit consent)
router.post('/register', loginLimiter, async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const normalizedEmail = data.email.trim().toLowerCase();

    const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan fitur lupa kata sandi.' });
    }

    let referredById = null;
    if (data.referral_code) {
      const refRes = await query(
        'SELECT id FROM users WHERE UPPER(referral_code) = UPPER($1) AND is_active = TRUE',
        [data.referral_code.trim()]
      );
      if (refRes.rows[0]) {
        referredById = refRes.rows[0].id;
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const myReferralCode = generateReferralCode(data.name);

    const inserted = await query(
      `INSERT INTO users (name, email, phone, company_name, persona, password_hash, role, pdp_consent_at, referral_code, referred_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'client', NOW(), $7, $8)
       RETURNING id, name, email, phone, company_name, persona, role, totp_enabled, referral_code`,
      [
        sanitizeText(data.name),
        normalizedEmail,
        sanitizeText(data.phone || ''),
        sanitizeText(data.company_name || ''),
        data.persona,
        passwordHash,
        myReferralCode,
        referredById,
      ]
    );

    const user = inserted.rows[0];
    // Automatically link any prior brief leads or proposals matching this email
    await query('UPDATE leads SET user_id = $1 WHERE LOWER(email) = $2 AND user_id IS NULL', [user.id, normalizedEmail]);
    await query('UPDATE proposals SET client_id = $1 WHERE LOWER(client_email) = $2 AND client_id IS NULL', [user.id, normalizedEmail]);

    const token = signAuthToken(user);
    const csrfToken = setAuthCookies(res, token);

    const site = await getSiteSettings();
    const refPct = Number(site.referral_commission_percent ?? 10);

    await recordAuditLog({ userId: user.id, action: 'user.register', entityType: 'user', entityId: user.id, req });
    await sendEmail({
      userId: user.id,
      to: user.email,
      subject: `Selamat Datang di ${site.brand_name}`,
      text: `Halo ${user.name},\n\nAkun Anda telah aktif. Anda dapat memantau penawaran, progres proyek, kontrak, dan tagihan di ${env.frontendUrl}/profil.\nKode referral Anda: ${user.referral_code} (komisi ${refPct}% untuk setiap klien baru yang menyelesaikan proyek pertama).`,
      eventType: 'user_welcome',
    });

    res.status(201).json({ user, csrfToken });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login (F-07 + Rate Limit + Admin 2FA TOTP)
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const normalizedEmail = data.email.trim().toLowerCase();

    const result = await query(
      `SELECT id, name, email, phone, company_name, persona, password_hash, role, totp_enabled, referral_code, is_active
       FROM users WHERE email = $1 AND deleted_at IS NULL`,
      [normalizedEmail]
    );
    const user = result.rows[0];

    if (!user || !user.password_hash || !user.is_active) {
      await recordAuditLog({ action: 'auth.login_failed', details: { email: normalizedEmail }, req });
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }

    const valid = await bcrypt.compare(data.password, user.password_hash);
    if (!valid) {
      await recordAuditLog({ userId: user.id, action: 'auth.login_failed', details: { email: normalizedEmail }, req });
      return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
    }

    // Check 2FA TOTP for internal admin/staff accounts
    if (isStaffRole(user.role) && user.totp_enabled) {
      const challengeToken = signTwoFaChallengeToken(user);
      return res.json({
        requiresTwoFactor: true,
        challengeToken,
        message: 'Masukkan kode 6 digit dari aplikasi Authenticator Anda.',
      });
    }

    const requiresTwoFactorSetup = isStaffRole(user.role) && env.adminRequire2FA && !user.totp_enabled;

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      company_name: user.company_name,
      persona: user.persona,
      role: user.role,
      totp_enabled: user.totp_enabled,
      referral_code: user.referral_code,
    };

    const token = signAuthToken(safeUser, { twoFaVerified: !requiresTwoFactorSetup });
    const csrfToken = setAuthCookies(res, token);
    await recordAuditLog({ userId: user.id, action: 'auth.login_success', entityType: 'user', entityId: user.id, req });

    res.json({ user: safeUser, csrfToken, ...(requiresTwoFactorSetup ? { requiresTwoFactorSetup: true } : {}) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login/2fa — Verify TOTP code during login
router.post('/login/2fa', loginLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      challengeToken: z.string().min(10),
      code: z.string().length(6, 'Kode 2FA harus 6 digit angka'),
    });
    const { challengeToken, code } = schema.parse(req.body);

    const payload = jwt.verify(challengeToken, env.jwtSecret);
    if (payload.purpose !== '2fa_challenge') {
      return res.status(400).json({ error: 'Token verifikasi 2FA tidak valid.' });
    }

    const result = await query(
      `SELECT id, name, email, phone, company_name, persona, role, totp_secret, totp_enabled, referral_code
       FROM users WHERE id = $1 AND is_active = TRUE AND deleted_at IS NULL`,
      [payload.sub]
    );
    const user = result.rows[0];
    if (!user || !user.totp_secret) {
      return res.status(400).json({ error: 'Konfigurasi 2FA pengguna tidak ditemukan.' });
    }

    if (!verifyTotpCode(user.totp_secret, code)) {
      await recordAuditLog({ userId: user.id, action: 'auth.2fa_failed', req });
      return res.status(401).json({ error: 'Kode autentikasi 2FA salah atau kedaluwarsa.' });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      company_name: user.company_name,
      persona: user.persona,
      role: user.role,
      totp_enabled: user.totp_enabled,
      referral_code: user.referral_code,
    };
    const token = signAuthToken(safeUser, { twoFaVerified: true });
    const csrfToken = setAuthCookies(res, token);
    await recordAuditLog({ userId: user.id, action: 'auth.2fa_success', req });

    res.json({ user: safeUser, csrfToken });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/google — Login/Register dengan Akun Google (F-07)
// Wajib Google ID Token terverifikasi; simulator lokal hanya aktif jika ALLOW_DEMO_GOOGLE_AUTH=true di development & dilarang untuk akun staf/admin.
router.post('/google', loginLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      idToken: z.string().optional(),
      email: z.string().email().optional(),
      name: z.string().optional(),
    });
    const { idToken, email: fallbackEmail, name: fallbackName } = schema.parse(req.body);

    let googleEmail = null;
    let googleName = null;
    let googleSub = null;
    let isDemoFallback = false;

    if (idToken && env.googleClientId) {
      const verifyResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (!verifyResp.ok) {
        return res.status(401).json({ error: 'Token Google tidak valid.' });
      }
      const gData = await verifyResp.json();
      if (gData.aud !== env.googleClientId) {
        return res.status(401).json({ error: 'Client ID Google tidak sesuai.' });
      }
      if (gData.email_verified !== 'true' && gData.email_verified !== true) {
        return res.status(401).json({ error: 'Email akun Google Anda belum terverifikasi.' });
      }
      googleEmail = gData.email.toLowerCase();
      googleName = gData.name || googleEmail.split('@')[0];
      googleSub = gData.sub;
    } else if (env.allowDemoGoogleAuth && fallbackEmail) {
      // Simulator lokal khusus development opt-in (ALLOW_DEMO_GOOGLE_AUTH=true) — tidak pernah aktif di staging/produksi
      isDemoFallback = true;
      googleEmail = fallbackEmail.trim().toLowerCase();
      googleName = sanitizeText(fallbackName || googleEmail.split('@')[0]);
      googleSub = `dev-google-${crypto.createHash('sha256').update(googleEmail).digest('hex').slice(0, 16)}`;
    } else {
      return res.status(403).json({
        error: 'Login Google membutuhkan Google OAuth ID Token yang valid (mode simulasi dinonaktifkan).',
      });
    }

    let userRes = await query(
      `SELECT id, name, email, phone, company_name, persona, role, totp_enabled, referral_code, is_active
       FROM users WHERE email = $1 AND deleted_at IS NULL`,
      [googleEmail]
    );

    let user = userRes.rows[0];
    if (isDemoFallback && user && isStaffRole(user.role)) {
      await recordAuditLog({
        userId: user.id,
        action: 'auth.google_demo_staff_blocked',
        details: { email: googleEmail, role: user.role },
        req,
      });
      return res.status(403).json({ error: 'Login Google simulasi tidak diizinkan untuk akun tim/admin.' });
    }

    if (!user) {
      const created = await query(
        `INSERT INTO users (name, email, google_id, role, persona, pdp_consent_at, referral_code)
         VALUES ($1, $2, $3, 'client', 'umkm', NOW(), $4)
         RETURNING id, name, email, phone, company_name, persona, role, totp_enabled, referral_code`,
        [googleName, googleEmail, googleSub, generateReferralCode(googleName)]
      );
      user = created.rows[0];
      await query('UPDATE leads SET user_id = $1 WHERE LOWER(email) = $2 AND user_id IS NULL', [user.id, googleEmail]);
      await query('UPDATE proposals SET client_id = $1 WHERE LOWER(client_email) = $2 AND client_id IS NULL', [user.id, googleEmail]);
    } else if (!user.is_active) {
      return res.status(403).json({ error: 'Akun ini dinonaktifkan.' });
    }

    // Wajib 2FA TOTP juga pada jalur login Google untuk staf/admin!
    if (isStaffRole(user.role) && user.totp_enabled) {
      const challengeToken = signTwoFaChallengeToken(user);
      return res.json({
        requiresTwoFactor: true,
        challengeToken,
        message: 'Masukkan kode 6 digit dari aplikasi Authenticator Anda untuk menyelesaikan login Google.',
      });
    }

    const requiresTwoFactorSetup = isStaffRole(user.role) && env.adminRequire2FA && !user.totp_enabled;
    const token = signAuthToken(user, { twoFaVerified: !requiresTwoFactorSetup });
    const csrfToken = setAuthCookies(res, token);
    await recordAuditLog({ userId: user.id, action: 'auth.google_login', req });

    res.json({ user, csrfToken, ...(requiresTwoFactorSetup ? { requiresTwoFactorSetup: true } : {}) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password (F-07)
router.post('/forgot-password', loginLimiter, async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();
    const resUser = await query('SELECT id, name, email FROM users WHERE email = $1 AND deleted_at IS NULL', [normalizedEmail]);
    const user = resUser.rows[0];

    let devResetToken = null;
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await query(
        `UPDATE users SET reset_token_hash = $1, reset_token_expires_at = NOW() + INTERVAL '1 hour' WHERE id = $2`,
        [tokenHash, user.id]
      );

      const resetLink = `${env.frontendUrl}/reset-password?token=${rawToken}`;
      await sendEmail({
        userId: user.id,
        to: user.email,
        subject: `Reset Kata Sandi — ${env.appName}`,
        text: `Halo ${user.name},\n\nKlik tautan berikut untuk mengatur ulang kata sandi Anda (berlaku 1 jam):\n${resetLink}\n\nJika Anda tidak meminta reset kata sandi, abaikan email ini.`,
        eventType: 'password_reset',
      });
      if (!env.isProd) devResetToken = rawToken;
    }

    res.json({
      message: 'Jika email terdaftar, tautan reset kata sandi telah dikirim ke kotak masuk Anda.',
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password (F-07)
router.post('/reset-password', loginLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      token: z.string().min(10),
      password: z.string().min(8, 'Kata sandi baru minimal 8 karakter'),
    });
    const { token, password } = schema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const resUser = await query(
      `SELECT id FROM users
       WHERE reset_token_hash = $1 AND reset_token_expires_at > NOW() AND deleted_at IS NULL`,
      [tokenHash]
    );
    const user = resUser.rows[0];
    if (!user) {
      return res.status(400).json({ error: 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await query(
      `UPDATE users SET password_hash = $1, reset_token_hash = NULL, reset_token_expires_at = NULL, updated_at = NOW() WHERE id = $2`,
      [passwordHash, user.id]
    );
    await recordAuditLog({ userId: user.id, action: 'auth.password_reset_completed', req });

    res.json({ message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  clearAuthCookies(res);
  res.json({ message: 'Berhasil keluar dari sesi.' });
});

// PATCH /api/auth/profile
router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150).optional(),
      phone: z.string().max(40).optional(),
      company_name: z.string().max(180).optional(),
      persona: z.enum(['umkm', 'startup', 'enterprise', 'internal']).optional(),
    });
    const data = schema.parse(req.body);

    const updated = await query(
      `UPDATE users
       SET name = COALESCE($1, name),
           phone = COALESCE($2, phone),
           company_name = COALESCE($3, company_name),
           persona = COALESCE($4, persona),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, name, email, phone, company_name, persona, role, totp_enabled, referral_code`,
      [
        data.name ? sanitizeText(data.name) : null,
        data.phone !== undefined ? sanitizeText(data.phone) : null,
        data.company_name !== undefined ? sanitizeText(data.company_name) : null,
        data.persona || null,
        req.user.id,
      ]
    );
    res.json({ user: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/2fa/setup — Admin/Staff 2FA TOTP Setup (diizinkan saat pending wajib 2FA)
router.post('/2fa/setup', requireAuth, requireStaffAllowPending2FA, async (req, res, next) => {
  try {
    const site = await getSiteSettings();
    const secret = generateTotpSecret();
    await query('UPDATE users SET totp_secret = $1 WHERE id = $2', [secret, req.user.id]);
    const otpAuthUri = buildOtpAuthUri({
      issuer: site.brand_name,
      accountName: req.user.email,
      secret,
    });
    res.json({
      secret,
      otpAuthUri,
      instructions: 'Pindai URI atau masukkan kode secret ke Google Authenticator / Authy, lalu verifikasi kode 6 digit.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/2fa/verify — Enable 2FA after confirming first code & langsung perbarui token sesi
router.post('/2fa/verify', requireAuth, requireStaffAllowPending2FA, async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string().length(6) }).parse(req.body);
    const resUser = await query('SELECT totp_secret FROM users WHERE id = $1', [req.user.id]);
    const secret = resUser.rows[0]?.totp_secret;
    if (!secret) {
      return res.status(400).json({ error: 'Silakan mulai pengaturan 2FA terlebih dahulu.' });
    }
    if (!verifyTotpCode(secret, code)) {
      return res.status(400).json({ error: 'Kode 6 digit tidak valid. Pastikan jam perangkat Anda sinkron.' });
    }
    await query('UPDATE users SET totp_enabled = TRUE, updated_at = NOW() WHERE id = $1', [req.user.id]);
    const token = signAuthToken({ ...req.user, totp_enabled: true }, { twoFaVerified: true });
    setAuthCookies(res, token);
    await recordAuditLog({ userId: req.user.id, action: 'auth.2fa_enabled', req });
    res.json({ message: 'Autentikasi dua langkah (2FA) berhasil diaktifkan.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/2fa/disable
router.post('/2fa/disable', requireAuth, requireStaff, async (req, res, next) => {
  try {
    if (env.adminRequire2FA) {
      return res.status(400).json({
        error: '2FA tidak dapat dinonaktifkan karena kebijakan ADMIN_REQUIRE_2FA sedang aktif di server.',
      });
    }
    const { code } = z.object({ code: z.string().length(6) }).parse(req.body);
    const resUser = await query('SELECT totp_secret FROM users WHERE id = $1', [req.user.id]);
    if (!verifyTotpCode(resUser.rows[0]?.totp_secret, code)) {
      return res.status(400).json({ error: 'Kode 2FA tidak valid.' });
    }
    await query('UPDATE users SET totp_enabled = FALSE, totp_secret = NULL, updated_at = NOW() WHERE id = $1', [req.user.id]);
    await recordAuditLog({ userId: req.user.id, action: 'auth.2fa_disabled', req });
    res.json({ message: 'Autentikasi dua langkah (2FA) telah dinonaktifkan.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/pdp/export — Hak portabilitas data pribadi dalam PDF yang mudah dibaca (UU PDP No. 27/2022)
router.get('/pdp/export', requireAuth, async (req, res, next) => {
  try {
    const [userRes, leadsRes, projectsRes, invoicesRes] = await Promise.all([
      query('SELECT id, name, email, phone, company_name, persona, pdp_consent_at, pdp_consent_version, created_at FROM users WHERE id = $1', [req.user.id]),
      query('SELECT lead_code, project_title, service_category, status, created_at FROM leads WHERE user_id = $1 OR LOWER(email) = LOWER($2) ORDER BY created_at DESC', [req.user.id, req.user.email]),
      query('SELECT project_code, title, status, total_value, created_at FROM projects WHERE client_id = $1 ORDER BY created_at DESC', [req.user.id]),
      query('SELECT invoice_number, amount, status, paid_at, created_at FROM invoices WHERE client_id = $1 ORDER BY created_at DESC', [req.user.id]),
    ]);
    const exportedLeads = leadsRes.rows.map((lead) => ({
      ...lead,
      status: lead.status === 'dihubungi' ? 'baru' : lead.status,
    }));

    if (req.query.format === 'json') {
      return res.json({
        exportedAt: new Date().toISOString(),
        regulation: 'UU Perlindungan Data Pribadi (UU No. 27 Tahun 2022)',
        profile: userRes.rows[0],
        leads: exportedLeads,
        projects: projectsRes.rows,
        invoices: invoicesRes.rows,
      });
    }

    streamPersonalDataPdf(res, {
      profile: userRes.rows[0],
      leads: exportedLeads,
      projects: projectsRes.rows,
      invoices: invoicesRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/account — Hak hapus akun & anonimisasi data (UU PDP No. 27/2022)
router.delete('/account', requireAuth, async (req, res, next) => {
  try {
    if (isStaffRole(req.user.role)) {
      return res.status(400).json({ error: 'Akun staf internal hanya dapat dinonaktifkan oleh Owner.' });
    }
    const activeProjects = await query(
      `SELECT COUNT(*)::int AS cnt FROM projects WHERE client_id = $1 AND status IN ('berjalan', 'menunggu_review', 'revisi')`,
      [req.user.id]
    );
    if (activeProjects.rows[0].cnt > 0) {
      return res.status(400).json({
        error: 'Akun tidak dapat dihapus saat masih memiliki proyek aktif berjalan. Hubungi admin untuk penyelesaian serah terima terlebih dahulu.',
      });
    }

    const anonymizedEmail = `deleted_${req.user.id}@anonymized.karsakode.local`;
    await query(
      `UPDATE users
       SET name = 'Pengguna Dihapus (UU PDP)',
           email = $1,
           phone = NULL,
           company_name = NULL,
           password_hash = NULL,
           google_id = NULL,
           is_active = FALSE,
           deleted_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [anonymizedEmail, req.user.id]
    );

    await recordAuditLog({ userId: req.user.id, action: 'user.pdp_account_deleted', req });
    clearAuthCookies(res);
    res.json({ message: 'Akun dan data pribadi Anda telah dihapus/dianonimkan sesuai UU PDP No. 27/2022.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/change-password — Ubah kata sandi untuk klien maupun admin
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      current_password: z.string().min(1, 'Kata sandi saat ini wajib diisi'),
      new_password: z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(128),
    });
    const { current_password, new_password } = schema.parse(req.body);
    const resUser = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const hash = resUser.rows[0]?.password_hash;

    if (hash) {
      const ok = await bcrypt.compare(current_password, hash);
      if (!ok) {
        return res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      }
    }

    const newHash = await bcrypt.hash(new_password, 12);
    await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [newHash, req.user.id]);
    await recordAuditLog({ userId: req.user.id, action: 'auth.password_changed', req });
    res.json({ message: 'Kata sandi berhasil diperbarui.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/admin/users — Kelola tim internal & daftar klien (Khusus Owner & Admin)
router.get('/admin/users', requireAuth, requireRoles('owner', 'admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, email, phone, company_name, persona, role, totp_enabled, is_active, created_at
       FROM users WHERE deleted_at IS NULL ORDER BY CASE WHEN role = 'client' THEN 2 ELSE 1 END, created_at DESC`
    );
    res.json({ users: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/admin/users — Owner/Admin menambah anggota tim internal atau akun klien
router.post('/admin/users', requireAuth, requireRoles('owner', 'admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150),
      email: z.string().email(),
      phone: z.string().max(40).optional().default(''),
      company_name: z.string().max(180).optional().default(''),
      role: z.enum(['client', 'sales', 'pm', 'developer', 'admin', 'owner']),
      password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
    });
    const d = schema.parse(req.body);
    const normalizedEmail = d.email.trim().toLowerCase();
    const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email tersebut sudah digunakan.' });
    }
    const passwordHash = await bcrypt.hash(d.password, 12);
    const inserted = await query(
      `INSERT INTO users (name, email, phone, company_name, persona, password_hash, role, pdp_consent_at, referral_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),$8)
       RETURNING id, name, email, phone, company_name, role, is_active, created_at`,
      [
        sanitizeText(d.name),
        normalizedEmail,
        sanitizeText(d.phone),
        sanitizeText(d.company_name),
        d.role === 'client' ? 'umkm' : 'internal',
        passwordHash,
        d.role,
        generateReferralCode(d.name),
      ]
    );
    await recordAuditLog({ userId: req.user.id, action: 'admin.user_created', entityType: 'user', entityId: inserted.rows[0].id, req, details: { role: d.role } });
    res.status(201).json({ user: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/admin/users/:id/toggle — Aktifkan / nonaktifkan akun pengguna (Khusus Owner & Admin)
router.patch('/admin/users/:id/toggle', requireAuth, requireRoles('owner', 'admin'), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun sendiri.' });
    }
    const updated = await query(
      `UPDATE users SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1
       RETURNING id, name, email, role, is_active`,
      [req.params.id]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    res.json({ user: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/staff-list (for PM / sales assignment dropdowns)
router.get('/staff-list', requireAuth, requireRoles('owner', 'admin', 'pm', 'sales'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, email, role FROM users WHERE role != 'client' AND is_active = TRUE ORDER BY name ASC`
    );
    res.json({ staff: result.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
