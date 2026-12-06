import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { PassThrough, Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { generateContractPdf, generateReceiptPdf } from '../src/utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * In-process Express request helper (tanpa membuka TCP socket, cocok untuk CI & sandbox ketat)
 */
function invokeExpress(app, { method = 'GET', url = '/', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    const reqSocket = new PassThrough();
    reqSocket.remoteAddress = '127.0.0.1';

    const req = new http.IncomingMessage(reqSocket);
    req.method = method;
    req.url = url;
    req.headers = {
      host: 'localhost',
      ...(payload ? { 'content-type': 'application/json', 'content-length': String(payload.length) } : {}),
      ...headers,
    };
    if (payload) req.push(payload);
    req.push(null);

    const resSocket = new PassThrough();
    const chunks = [];
    resSocket.on('data', (chunk) => chunks.push(chunk));

    const res = new http.ServerResponse(req);
    res.assignSocket(resSocket);

    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const splitIdx = raw.indexOf('\r\n\r\n');
      const text = splitIdx !== -1 ? raw.slice(splitIdx + 4) : raw;
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        // non-json response
      }
      resolve({ status: res.statusCode, text, json, headers: res.getHeaders() });
    });

    app.handle(req, res, reject);
  });
}

test('F-10: generateContractPdf dan generateReceiptPdf menghasilkan berkas PDF valid (%PDF-)', async () => {
  const contractRes = await generateContractPdf({
    contractNumber: 'KTR-TEST-001',
    proposal: {
      proposal_number: 'PNW-TEST-001',
      title: 'Website Company Profile Uji',
      scope_summary: 'Pembuatan website company profile responsif dengan CMS.',
      deliverables: ['Desain UI/UX', 'Website Responsif', 'Garansi 30 Hari'],
      milestones_plan: [
        { title: 'Desain', description: 'Wireframe & UI', duration_days: 5 },
        { title: 'Go-Live', description: 'Deploy & serah terima', duration_days: 9 },
      ],
      total_price: 5000000,
      dp_percentage: 40,
      termin_percentage: 40,
      pelunasan_percentage: 20,
      duration_days: 14,
    },
    client: {
      name: 'Budi Uji',
      email: 'budi@uji.id',
      phone: '62812345678',
      company_name: 'CV Uji Sejahtera',
    },
    approvedAt: new Date(),
    approvedIp: '127.0.0.1',
  });

  assert.ok(fs.existsSync(contractRes.filePath));
  const contractBytes = fs.readFileSync(contractRes.filePath);
  assert.equal(contractBytes.subarray(0, 5).toString('utf8'), '%PDF-');
  assert.ok(contractBytes.length > 1500);
  fs.unlinkSync(contractRes.filePath);

  const receiptRes = await generateReceiptPdf({
    invoice: {
      invoice_number: 'INV-TEST-001',
      order_id: 'KRSA-TEST-001',
      invoice_type: 'dp',
      description: 'DP 40% Uji',
      amount: 2000000,
      midtrans_payment_type: 'qris',
      paid_at: new Date(),
    },
    client: { name: 'Budi Uji', email: 'budi@uji.id', company_name: 'CV Uji Sejahtera' },
    project: { title: 'Website Uji', project_code: 'PRJ-TEST-001' },
  });

  assert.ok(fs.existsSync(receiptRes.filePath));
  const receiptBytes = fs.readFileSync(receiptRes.filePath);
  assert.equal(receiptBytes.subarray(0, 5).toString('utf8'), '%PDF-');
  fs.unlinkSync(receiptRes.filePath);
});

test('Schema SQL berisi seluruh 19 tabel inti PRD', () => {
  const schemaPath = path.resolve(__dirname, '../src/db/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const requiredTables = [
    'users',
    'services',
    'packages',
    'portfolios',
    'blog_posts',
    'leads',
    'proposals',
    'projects',
    'contracts',
    'milestones',
    'project_files',
    'invoices',
    'payment_transactions',
    'tickets',
    'ticket_messages',
    'testimonials',
    'referrals',
    'notification_logs',
    'contact_messages',
    'audit_logs',
    'site_settings',
    'clients',
  ];
  for (const tbl of requiredTables) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${tbl}\\b`), `Tabel ${tbl} harus ada di schema.sql`);
  }
});

test('Express API: endpoint publik, proteksi autentikasi 401, dan penolakan webhook Midtrans tanpa tanda tangan valid', async () => {
  const app = createApp();

  // 1. robots.txt (F-03)
  const robots = await invokeExpress(app, { method: 'GET', url: '/robots.txt' });
  assert.equal(robots.status, 200);
  assert.match(robots.text, /Sitemap:/);

  // 2. Estimator API (F-05)
  const estRes = await invokeExpress(app, {
    method: 'POST',
    url: '/api/leads/estimate',
    body: {
      service_category: 'website',
      sub_type: 'company_profile',
      features: ['payment_gateway'],
      urgency: 'standar',
      persona: 'umkm',
    },
  });
  assert.equal(estRes.status, 200);
  assert.equal(estRes.json.estimate.minPrice, 7500000);

  // 3. Midtrans public config
  const cfgRes = await invokeExpress(app, { method: 'GET', url: '/api/billing/config' });
  assert.equal(cfgRes.status, 200);
  assert.equal(cfgRes.json.mode, 'simulation');

  // 4. Protected admin/project endpoints must return 401 without session; public guest brief validates input (400)
  const projRes = await invokeExpress(app, { method: 'GET', url: '/api/projects' });
  assert.equal(projRes.status, 401);

  const briefRes = await invokeExpress(app, {
    method: 'POST',
    url: '/api/leads/brief',
    body: { project_title: 'Test tanpa login' },
  });
  assert.equal(briefRes.status, 400);

  const adminRes = await invokeExpress(app, { method: 'GET', url: '/api/notifications/admin/reports' });
  assert.equal(adminRes.status, 401);

  // 5. F-12 Criteria #2: Invalid Midtrans webhook signature MUST be rejected with 401
  const badWebhook = await invokeExpress(app, {
    method: 'POST',
    url: '/api/billing/midtrans/webhook',
    body: {
      order_id: 'KRSA-FAKE-001',
      status_code: '200',
      gross_amount: '5000000.00',
      transaction_status: 'settlement',
      signature_key: 'tanda_tangan_palsu_tidak_valid',
    },
  });
  assert.equal(badWebhook.status, 401);
});
