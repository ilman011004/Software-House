import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';
import { publicSubmitLimiter } from '../../middleware/rateLimiter.js';
import { publicImageUploadMiddleware, publicMediaDir } from '../../middleware/upload.js';
import { recordAuditLog } from '../../middleware/audit.js';
import { sanitizeRichText, sanitizeText, slugify } from '../../utils/formatters.js';
import { getSiteSettings, invalidateSiteSettingsCache } from '../../utils/siteSettings.js';
import { generateChatbotReply } from '../../utils/chatbotEngine.js';
import { sendEmail } from '../notifications/service.js';

const router = Router();

const CMS_CONTENT_ROLES = ['owner', 'admin', 'pm', 'sales'];
const CMS_CONFIG_ROLES = ['owner', 'admin'];

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((value) => {
    if (!value) return true;
    try {
      return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, 'Masukkan URL yang valid dengan awalan http:// atau https://.');

const optionalDate = z
  .string()
  .optional()
  .default('')
  .refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Tanggal terbit tidak valid.');

// =========================
// PUBLIC ENDPOINTS (F-01, F-02, F-03)
// =========================

router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getSiteSettings();
    res.json({
      settings,
      isProduction: env.isProd,
      allowDemoGoogleAuth: env.allowDemoGoogleAuth,
      adminRequire2FA: env.adminRequire2FA,
      midtransMode: env.midtrans.isSimulationMode ? 'simulation' : env.midtrans.isProduction ? 'production' : 'sandbox',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/services', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, slug, title, category, short_description, description, deliverables, tech_stack,
              estimated_duration, icon, sort_order, is_published, created_at, updated_at
       FROM services WHERE is_published = TRUE ORDER BY sort_order ASC, created_at ASC`
    );
    res.json({ services: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/packages', async (req, res, next) => {
  try {
    const includeAll = req.query.all === 'true';
    const result = await query(
      `SELECT * FROM packages ${includeAll ? '' : 'WHERE is_published = TRUE'} ORDER BY sort_order ASC, price ASC`
    );
    res.json({ packages: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/packages/:slug', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM packages WHERE slug = $1 AND is_published = TRUE', [req.params.slug]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    res.json({ pkg: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/portfolios', async (req, res, next) => {
  try {
    const { category, featured } = req.query;
    const conditions = ['is_published = TRUE'];
    const params = [];

    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (featured === 'true') {
      conditions.push('is_featured = TRUE');
    }

    const result = await query(
      `SELECT * FROM portfolios WHERE ${conditions.join(' AND ')} ORDER BY is_featured DESC, created_at DESC`,
      params
    );
    res.json({ portfolios: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/portfolios/:slug', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM portfolios WHERE slug = $1 AND is_published = TRUE', [req.params.slug]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Studi kasus portofolio tidak ditemukan.' });
    res.json({ portfolio: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/blog', async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const conditions = ['is_published = TRUE'];
    const params = [];

    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (search) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(`(title ILIKE $${params.length} OR excerpt ILIKE $${params.length})`);
    }

    const result = await query(
      `SELECT id, slug, title, excerpt, category, tags, cover_image, author_name, reading_minutes,
              published_at, updated_at
       FROM blog_posts WHERE ${conditions.join(' AND ')} ORDER BY published_at DESC`,
      params
    );
    res.json({ posts: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/blog/:slug', async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM blog_posts WHERE slug = $1 AND is_published = TRUE', [req.params.slug]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Artikel blog tidak ditemukan.' });
    res.json({ post: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/testimonials', async (_req, res, next) => {
  try {
    const result = await query(
      'SELECT id, client_name, client_role, company_name, rating, quote, created_at FROM testimonials WHERE is_published = TRUE ORDER BY created_at DESC'
    );
    res.json({ testimonials: result.rows });
  } catch (err) {
    next(err);
  }
});

// Daftar Klien / Perusahaan yang Pernah Menggunakan Jasa (Publik)
router.get('/clients', async (req, res, next) => {
  try {
    const featuredOnly = req.query.featured === 'true';
    const where = featuredOnly ? 'WHERE is_published = TRUE AND is_featured = TRUE' : 'WHERE is_published = TRUE';
    const result = await query(
      `SELECT id, name, industry, logo_url, website_url, project_summary, year, is_featured, sort_order
       FROM clients ${where}
       ORDER BY sort_order ASC, created_at DESC`
    );
    res.json({ clients: result.rows });
  } catch (err) {
    next(err);
  }
});

// Serve gambar media publik CMS (logo klien, sampul portofolio, sampul blog)
router.get('/media/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
    return res.status(400).json({ error: 'Nama file media tidak valid.' });
  }
  const fullPath = path.resolve(publicMediaDir, filename);
  if (!fullPath.startsWith(path.resolve(publicMediaDir)) || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Media tidak ditemukan.' });
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.sendFile(fullPath);
});

// POST /api/content/contact
router.post('/contact', publicSubmitLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150),
      email: z.string().email(),
      phone: z.string().max(40).optional().or(z.literal('')),
      subject: z.string().min(3).max(200),
      message: z.string().min(10).max(3000),
    });
    const data = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO contact_messages (name, email, phone, subject, message)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, created_at`,
      [
        sanitizeText(data.name),
        data.email.trim().toLowerCase(),
        sanitizeText(data.phone || ''),
        sanitizeText(data.subject),
        sanitizeText(data.message),
      ]
    );

    const site = await getSiteSettings();
    await sendEmail({
      to: site.sales_email || site.email,
      subject: `[Pesan Kontak] ${data.subject}`,
      text: `Dari: ${data.name} (${data.email} / ${data.phone || '-'})\n\n${data.message}`,
      eventType: 'contact_form_received',
    });

    res.status(201).json({ message: 'Pesan Anda telah diterima. Tim kami akan merespons maksimal 1 hari kerja.', id: inserted.rows[0].id });
  } catch (err) {
    next(err);
  }
});

// POST /api/content/chat — Chatbot interaktif berbasis data website (menggantikan halaman Kontak)
router.post('/chat', async (req, res, next) => {
  try {
    const { message } = z
      .object({
        message: z.string().trim().max(500).optional().default(''),
      })
      .parse(req.body || {});

    const [settings, servicesRes, packagesRes, portfoliosRes, clientsRes] = await Promise.all([
      getSiteSettings(),
      query('SELECT title, category, short_description, estimated_duration, is_published FROM services WHERE is_published = TRUE ORDER BY sort_order ASC'),
      query('SELECT slug, name, category, price, price_prefix, estimated_duration_label, is_published FROM packages WHERE is_published = TRUE ORDER BY sort_order ASC'),
      query('SELECT slug, title, industry, category, is_published FROM portfolios WHERE is_published = TRUE ORDER BY is_featured DESC, created_at DESC LIMIT 6'),
      query('SELECT name, industry, is_published FROM clients WHERE is_published = TRUE ORDER BY is_featured DESC, sort_order ASC LIMIT 10'),
    ]);

    const result = generateChatbotReply({
      message: sanitizeText(message),
      settings,
      services: servicesRes.rows,
      packages: packagesRes.rows,
      portfolios: portfoliosRes.rows,
      clients: clientsRes.rows,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/content/sitemap.xml (F-03 SEO dasar)
router.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const [portfolios, posts] = await Promise.all([
      query('SELECT slug, updated_at FROM portfolios WHERE is_published = TRUE'),
      query('SELECT slug, updated_at FROM blog_posts WHERE is_published = TRUE'),
    ]);

    const base = env.frontendUrl.replace(/\/$/, '');
    const staticPaths = ['', '/layanan', '/paket-harga', '/portofolio', '/klien', '/blog', '/pesan', '/legal/privasi', '/legal/syarat'];
    const urls = [
      ...staticPaths.map((p) => `<url><loc>${base}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...portfolios.rows.map(
        (r) => `<url><loc>${base}/portofolio/${r.slug}</loc><lastmod>${new Date(r.updated_at).toISOString()}</lastmod></url>`
      ),
      ...posts.rows.map(
        (r) => `<url><loc>${base}/blog/${r.slug}</loc><lastmod>${new Date(r.updated_at).toISOString()}</lastmod></url>`
      ),
    ];

    res.setHeader('Content-Type', 'application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  } catch (err) {
    next(err);
  }
});

// =========================
// ADMIN CMS ENDPOINTS (F-19)
// =========================

router.get('/admin/all', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (_req, res, next) => {
  try {
    const [settings, services, packages, portfolios, clients, posts, testimonials] = await Promise.all([
      query('SELECT * FROM site_settings WHERE id = 1'),
      query('SELECT * FROM services ORDER BY sort_order ASC, created_at ASC'),
      query('SELECT * FROM packages ORDER BY sort_order ASC, created_at DESC'),
      query('SELECT * FROM portfolios ORDER BY created_at DESC'),
      query('SELECT * FROM clients ORDER BY sort_order ASC, created_at DESC'),
      query('SELECT * FROM blog_posts ORDER BY created_at DESC'),
      query('SELECT * FROM testimonials ORDER BY created_at DESC'),
    ]);
    res.json({
      settings: settings.rows[0] || null,
      services: services.rows,
      packages: packages.rows,
      portfolios: portfolios.rows,
      clients: clients.rows,
      posts: posts.rows,
      testimonials: testimonials.rows,
    });
  } catch (err) {
    next(err);
  }
});

// Admin Upload Gambar CMS (Logo Klien / Cover Portofolio / Cover Blog)
router.post('/admin/upload-media', requireAuth, requireRoles(...CMS_CONTENT_ROLES), publicImageUploadMiddleware.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Pilih file gambar PNG, JPG, atau WebP terlebih dahulu.' });
  }
  const url = `/api/content/media/${req.file.filename}`;
  return res.status(201).json({ url, filename: req.file.filename });
});

// CMS: Site Settings (Identitas, Brand, WhatsApp, Alamat, Komisi Referral — Khusus Owner & Admin)
router.put('/admin/settings', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      brand_name: z.string().min(2).max(120),
      legal_name: z.string().min(2).max(180),
      tagline: z.string().min(2).max(200),
      hero_badge: z.string().max(180).optional().default(''),
      hero_title: z.string().min(5).max(260),
      hero_subtitle: z.string().min(10).max(1200),
      email: z.string().email(),
      sales_email: z.string().email(),
      whatsapp_number: z.string().min(8).max(30),
      phone_display: z.string().min(6).max(40),
      address: z.string().min(5).max(500),
      business_hours: z.string().max(120).optional().default('Senin–Jumat, 09.00–18.00 WIB'),
      referral_commission_percent: z.coerce.number().int().min(0).max(50).default(10),
    });
    const d = schema.parse(req.body);
    const cleanWa = d.whatsapp_number.replace(/[^0-9]/g, '').replace(/^0/, '62');
    const updated = await query(
      `INSERT INTO site_settings (id, brand_name, legal_name, tagline, hero_badge, hero_title, hero_subtitle, email, sales_email, whatsapp_number, phone_display, address, business_hours, referral_commission_percent, updated_at)
       VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
       ON CONFLICT (id) DO UPDATE SET
         brand_name = EXCLUDED.brand_name,
         legal_name = EXCLUDED.legal_name,
         tagline = EXCLUDED.tagline,
         hero_badge = EXCLUDED.hero_badge,
         hero_title = EXCLUDED.hero_title,
         hero_subtitle = EXCLUDED.hero_subtitle,
         email = EXCLUDED.email,
         sales_email = EXCLUDED.sales_email,
         whatsapp_number = EXCLUDED.whatsapp_number,
         phone_display = EXCLUDED.phone_display,
         address = EXCLUDED.address,
         business_hours = EXCLUDED.business_hours,
         referral_commission_percent = EXCLUDED.referral_commission_percent,
         updated_at = NOW()
       RETURNING *`,
      [
        sanitizeText(d.brand_name),
        sanitizeText(d.legal_name),
        sanitizeText(d.tagline),
        sanitizeText(d.hero_badge),
        sanitizeText(d.hero_title),
        sanitizeText(d.hero_subtitle),
        d.email.trim().toLowerCase(),
        d.sales_email.trim().toLowerCase(),
        cleanWa,
        sanitizeText(d.phone_display),
        sanitizeText(d.address),
        sanitizeText(d.business_hours),
        d.referral_commission_percent,
      ]
    );
    invalidateSiteSettingsCache();
    await recordAuditLog({ userId: req.user.id, action: 'cms.settings_updated', entityType: 'site_settings', entityId: '1', req });
    res.json({ settings: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// CMS: Services Full CRUD (Khusus Owner & Admin)
router.post('/admin/services', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(180),
      slug: z.string().optional(),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']).default('website'),
      icon: z.enum(['globe', 'smartphone', 'layers', 'palette', 'shield']).default('globe'),
      short_description: z.string().min(5),
      description: z.string().min(10),
      estimated_duration: z.string().min(2).max(100),
      deliverables: z.array(z.string()).default([]),
      tech_stack: z.array(z.string()).default([]),
      sort_order: z.coerce.number().int().min(0).default(0),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const slug = slugify(d.slug || d.title);
    const inserted = await query(
      `INSERT INTO services (slug, title, category, short_description, description, icon, estimated_duration, deliverables, tech_stack, sort_order, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        slug,
        sanitizeText(d.title),
        d.category,
        sanitizeText(d.short_description),
        sanitizeText(d.description),
        d.icon,
        sanitizeText(d.estimated_duration),
        JSON.stringify(d.deliverables.map(sanitizeText)),
        JSON.stringify(d.tech_stack.map(sanitizeText)),
        d.sort_order,
        d.is_published,
      ]
    );
    await recordAuditLog({ userId: req.user.id, action: 'cms.service_created', entityType: 'service', entityId: inserted.rows[0].id, req });
    res.status(201).json({ service: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/services/:id', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(180),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']).optional(),
      icon: z.enum(['globe', 'smartphone', 'layers', 'palette', 'shield']).optional(),
      short_description: z.string().min(5),
      description: z.string().min(10),
      estimated_duration: z.string().min(2).max(100),
      deliverables: z.array(z.string()).default([]),
      tech_stack: z.array(z.string()).default([]),
      sort_order: z.coerce.number().int().min(0).optional(),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const updated = await query(
      `UPDATE services
       SET title=$1,
           category=COALESCE($2, category),
           icon=COALESCE($3, icon),
           short_description=$4,
           description=$5,
           estimated_duration=$6,
           deliverables=$7,
           tech_stack=$8,
           sort_order=COALESCE($9, sort_order),
           is_published=$10,
           updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [
        sanitizeText(d.title),
        d.category || null,
        d.icon || null,
        sanitizeText(d.short_description),
        sanitizeText(d.description),
        sanitizeText(d.estimated_duration),
        JSON.stringify(d.deliverables.map(sanitizeText)),
        JSON.stringify(d.tech_stack.map(sanitizeText)),
        d.sort_order !== undefined ? d.sort_order : null,
        d.is_published,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Layanan tidak ditemukan.' });
    res.json({ service: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/services/:id', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM services WHERE id = $1', [req.params.id]);
    res.json({ message: 'Layanan berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// CMS: Packages CRUD (Khusus Owner & Admin)
router.post('/admin/packages', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(180),
      slug: z.string().optional(),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']),
      mechanism: z.enum(['checkout', 'proposal', 'monthly']),
      price: z.coerce.number().int().positive(),
      price_prefix: z.string().max(40).optional().default(''),
      estimated_days: z.coerce.number().int().positive().default(14),
      estimated_duration_label: z.string().min(2).max(80),
      summary: z.string().min(5),
      features: z.array(z.string()).default([]),
      ideal_for: z.string().max(180).optional().default(''),
      is_featured: z.boolean().default(false),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const slug = slugify(d.slug || d.name);

    const inserted = await query(
      `INSERT INTO packages (slug, name, category, mechanism, price, price_prefix, estimated_days, estimated_duration_label, summary, features, ideal_for, is_featured, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        slug,
        sanitizeText(d.name),
        d.category,
        d.mechanism,
        d.price,
        sanitizeText(d.price_prefix),
        d.estimated_days,
        sanitizeText(d.estimated_duration_label),
        sanitizeText(d.summary),
        JSON.stringify(d.features.map(sanitizeText)),
        sanitizeText(d.ideal_for),
        d.is_featured,
        d.is_published,
      ]
    );
    await recordAuditLog({ userId: req.user.id, action: 'cms.package_created', entityType: 'package', entityId: inserted.rows[0].id, req });
    res.status(201).json({ pkg: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/packages/:id', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(180),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']),
      mechanism: z.enum(['checkout', 'proposal', 'monthly']),
      price: z.coerce.number().int().positive(),
      price_prefix: z.string().max(40).optional().default(''),
      estimated_days: z.coerce.number().int().positive().default(14),
      estimated_duration_label: z.string().min(2).max(80),
      summary: z.string().min(5),
      features: z.array(z.string()).default([]),
      ideal_for: z.string().max(180).optional().default(''),
      is_featured: z.boolean().default(false),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);

    const updated = await query(
      `UPDATE packages SET name=$1, category=$2, mechanism=$3, price=$4, price_prefix=$5, estimated_days=$6,
       estimated_duration_label=$7, summary=$8, features=$9, ideal_for=$10, is_featured=$11, is_published=$12, updated_at=NOW()
       WHERE id=$13 RETURNING *`,
      [
        sanitizeText(d.name),
        d.category,
        d.mechanism,
        d.price,
        sanitizeText(d.price_prefix),
        d.estimated_days,
        sanitizeText(d.estimated_duration_label),
        sanitizeText(d.summary),
        JSON.stringify(d.features.map(sanitizeText)),
        sanitizeText(d.ideal_for),
        d.is_featured,
        d.is_published,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Paket tidak ditemukan.' });
    res.json({ pkg: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/packages/:id', requireAuth, requireRoles(...CMS_CONFIG_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM packages WHERE id = $1', [req.params.id]);
    res.json({ message: 'Paket berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// CMS: Portfolios CRUD (Owner, Admin, PM, Sales)
router.post('/admin/portfolios', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(200),
      slug: z.string().optional(),
      client_name: z.string().min(2).max(160),
      industry: z.string().min(2).max(120),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']),
      summary: z.string().min(5),
      challenge: z.string().min(5),
      solution: z.string().min(5),
      results: z.array(z.object({ metric: z.string(), label: z.string() })).default([]),
      tech_stack: z.array(z.string()).default([]),
      cover_image: z.string().optional().default(''),
      live_url: optionalHttpUrl,
      duration_label: z.string().optional().default(''),
      seo_title: z.string().optional().default(''),
      seo_description: z.string().optional().default(''),
      is_featured: z.boolean().default(false),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const slug = slugify(d.slug || d.title);

    const inserted = await query(
      `INSERT INTO portfolios (slug, title, client_name, industry, category, summary, challenge, solution, results, tech_stack, cover_image, live_url, duration_label, seo_title, seo_description, is_featured, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
      [
        slug,
        sanitizeText(d.title),
        sanitizeText(d.client_name),
        sanitizeText(d.industry),
        d.category,
        sanitizeText(d.summary),
        sanitizeText(d.challenge),
        sanitizeText(d.solution),
        JSON.stringify(d.results),
        JSON.stringify(d.tech_stack.map(sanitizeText)),
        d.cover_image,
        d.live_url,
        sanitizeText(d.duration_label),
        sanitizeText(d.seo_title || d.title),
        sanitizeText(d.seo_description || d.summary),
        d.is_featured,
        d.is_published,
      ]
    );
    res.status(201).json({ portfolio: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/portfolios/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(200),
      client_name: z.string().min(2).max(160),
      industry: z.string().min(2).max(120),
      category: z.enum(['website', 'mobile', 'custom_system', 'uiux', 'maintenance']),
      summary: z.string().min(5),
      challenge: z.string().min(5),
      solution: z.string().min(5),
      results: z.array(z.object({ metric: z.string(), label: z.string() })).optional(),
      tech_stack: z.array(z.string()).optional(),
      duration_label: z.string().optional().default(''),
      cover_image: z.string().optional().default(''),
      live_url: optionalHttpUrl,
      is_featured: z.boolean().default(false),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const updated = await query(
      `UPDATE portfolios
       SET title=$1,
           client_name=$2,
           industry=$3,
           category=$4,
           summary=$5,
           challenge=$6,
           solution=$7,
           results=COALESCE($8::jsonb, results),
           tech_stack=COALESCE($9::jsonb, tech_stack),
           duration_label=$10,
           cover_image=$11,
           live_url=$12,
           is_featured=$13,
           is_published=$14,
           updated_at=NOW()
       WHERE id=$15 RETURNING *`,
      [
        sanitizeText(d.title),
        sanitizeText(d.client_name),
        sanitizeText(d.industry),
        d.category,
        sanitizeText(d.summary),
        sanitizeText(d.challenge),
        sanitizeText(d.solution),
        d.results !== undefined ? JSON.stringify(d.results) : null,
        d.tech_stack !== undefined ? JSON.stringify(d.tech_stack.map(sanitizeText)) : null,
        sanitizeText(d.duration_label),
        d.cover_image,
        d.live_url,
        d.is_featured,
        d.is_published,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Portofolio tidak ditemukan.' });
    res.json({ portfolio: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/portfolios/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM portfolios WHERE id = $1', [req.params.id]);
    res.json({ message: 'Portofolio berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// CMS: Blog CRUD (Owner, Admin, PM, Sales)
router.post('/admin/blog', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(220),
      slug: z.string().optional(),
      excerpt: z.string().min(10),
      content: z.string().min(20),
      category: z.string().min(2).max(80),
      tags: z.array(z.string()).default([]),
      cover_image: z.string().optional().default(''),
      author_name: z.string().max(120).optional().default(req.user.name),
      reading_minutes: z.coerce.number().int().positive().default(5),
      seo_title: z.string().max(220).optional().default(''),
      seo_description: z.string().optional().default(''),
      published_at: optionalDate,
      is_published: z.boolean().default(false),
    });
    const d = schema.parse(req.body);
    const slug = slugify(d.slug || d.title);

    const inserted = await query(
      `INSERT INTO blog_posts (slug, title, excerpt, content, category, tags, cover_image, author_name, reading_minutes, seo_title, seo_description, is_published, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
         CASE WHEN $12 THEN COALESCE(NULLIF($13::text, '')::timestamptz, NOW()) ELSE NULLIF($13::text, '')::timestamptz END)
       RETURNING *`,
      [
        slug,
        sanitizeText(d.title),
        sanitizeText(d.excerpt),
        sanitizeRichText(d.content),
        sanitizeText(d.category),
        JSON.stringify(d.tags.map(sanitizeText)),
        d.cover_image,
        sanitizeText(d.author_name || req.user.name),
        d.reading_minutes,
        sanitizeText(d.seo_title || d.title),
        sanitizeText(d.seo_description || d.excerpt),
        d.is_published,
        d.published_at,
      ]
    );
    res.status(201).json({ post: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/blog/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(4).max(220),
      slug: z.string().optional().default(''),
      excerpt: z.string().min(10),
      content: z.string().min(20),
      category: z.string().min(2).max(80),
      tags: z.array(z.string()).default([]),
      cover_image: z.string().optional().default(''),
      author_name: z.string().max(120).optional().default(req.user.name),
      reading_minutes: z.coerce.number().int().positive().max(120).default(5),
      seo_title: z.string().max(220).optional().default(''),
      seo_description: z.string().optional().default(''),
      published_at: optionalDate,
      is_published: z.boolean().default(false),
    });
    const d = schema.parse(req.body);
    const slug = slugify(d.slug || d.title);
    const updated = await query(
      `UPDATE blog_posts
       SET slug=$1, title=$2, excerpt=$3, content=$4, category=$5, tags=$6, cover_image=$7,
           author_name=$8, reading_minutes=$9, seo_title=$10, seo_description=$11, is_published=$12,
           published_at=CASE WHEN $12 THEN COALESCE(NULLIF($13::text, '')::timestamptz, published_at, NOW())
                             ELSE NULLIF($13::text, '')::timestamptz END,
           updated_at=NOW()
       WHERE id=$14 RETURNING *`,
      [
        slug,
        sanitizeText(d.title),
        sanitizeText(d.excerpt),
        sanitizeRichText(d.content),
        sanitizeText(d.category),
        JSON.stringify(d.tags.map(sanitizeText)),
        d.cover_image,
        sanitizeText(d.author_name || req.user.name),
        d.reading_minutes,
        sanitizeText(d.seo_title || d.title),
        sanitizeText(d.seo_description || d.excerpt),
        d.is_published,
        d.published_at,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Artikel blog tidak ditemukan.' });
    res.json({ post: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/blog/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM blog_posts WHERE id = $1', [req.params.id]);
    res.json({ message: 'Artikel blog berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// CMS: Testimonials moderation & create
router.post('/admin/testimonials', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      client_name: z.string().min(2).max(150),
      client_role: z.string().max(120).optional().default(''),
      company_name: z.string().max(160).optional().default(''),
      rating: z.coerce.number().int().min(1).max(5).default(5),
      quote: z.string().min(10),
      is_published: z.boolean().default(true),
    });
    const d = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO testimonials (client_name, client_role, company_name, rating, quote, is_published)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [sanitizeText(d.client_name), sanitizeText(d.client_role), sanitizeText(d.company_name), d.rating, sanitizeText(d.quote), d.is_published]
    );
    res.status(201).json({ testimonial: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/testimonials/:id/publish', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const { is_published } = z.object({ is_published: z.boolean() }).parse(req.body);
    const updated = await query(
      'UPDATE testimonials SET is_published = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [is_published, req.params.id]
    );
    res.json({ testimonial: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/testimonials/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM testimonials WHERE id = $1', [req.params.id]);
    res.json({ message: 'Testimoni berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// CMS: Clients (Bukti Perusahaan / Partner yang Pernah Menggunakan Jasa)
router.post('/admin/clients', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2, 'Nama perusahaan/klien wajib diisi').max(180),
      industry: z.string().max(120).optional().default(''),
      logo_url: z.string().max(1000).optional().default(''),
      website_url: z.string().max(500).optional().default(''),
      project_summary: z.string().max(500).optional().default(''),
      year: z.string().max(16).optional().default(''),
      is_featured: z.boolean().default(true),
      is_published: z.boolean().default(true),
      sort_order: z.coerce.number().int().min(0).default(0),
    });
    const d = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO clients (name, industry, logo_url, website_url, project_summary, year, is_featured, is_published, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        sanitizeText(d.name),
        sanitizeText(d.industry),
        d.logo_url.trim(),
        d.website_url.trim(),
        sanitizeText(d.project_summary),
        sanitizeText(d.year),
        d.is_featured,
        d.is_published,
        d.sort_order,
      ]
    );
    await recordAuditLog({ userId: req.user.id, action: 'cms.client_created', entityType: 'client', entityId: inserted.rows[0].id, req });
    res.status(201).json({ client: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/clients/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(180),
      industry: z.string().max(120).optional().default(''),
      logo_url: z.string().max(1000).optional().default(''),
      website_url: z.string().max(500).optional().default(''),
      project_summary: z.string().max(500).optional().default(''),
      year: z.string().max(16).optional().default(''),
      is_featured: z.boolean().default(true),
      is_published: z.boolean().default(true),
      sort_order: z.coerce.number().int().min(0).default(0),
    });
    const d = schema.parse(req.body);
    const updated = await query(
      `UPDATE clients
       SET name=$1, industry=$2, logo_url=$3, website_url=$4, project_summary=$5, year=$6,
           is_featured=$7, is_published=$8, sort_order=$9, updated_at=NOW()
       WHERE id=$10 RETURNING *`,
      [
        sanitizeText(d.name),
        sanitizeText(d.industry),
        d.logo_url.trim(),
        d.website_url.trim(),
        sanitizeText(d.project_summary),
        sanitizeText(d.year),
        d.is_featured,
        d.is_published,
        d.sort_order,
        req.params.id,
      ]
    );
    if (!updated.rows[0]) return res.status(404).json({ error: 'Data klien tidak ditemukan.' });
    res.json({ client: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/admin/clients/:id', requireAuth, requireRoles(...CMS_CONTENT_ROLES), async (req, res, next) => {
  try {
    await query('DELETE FROM clients WHERE id = $1', [req.params.id]);
    res.json({ message: 'Data klien berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
