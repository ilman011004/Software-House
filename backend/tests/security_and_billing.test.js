import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { createApp } from '../src/app.js';
import { requireRoles, requireStaff, requireStaffAllowPending2FA } from '../src/middleware/auth.js';
import { computeMidtransSignature, verifyMidtransSignature } from '../src/utils/midtrans.js';
import { isDueForRecurringBilling } from '../src/modules/billing/recurringService.js';
import { buildProposalPaymentSchedule, buildProjectPaymentPlan } from '../src/utils/paymentSchedule.js';
import { generateChatbotReply } from '../src/utils/chatbotEngine.js';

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
        // non-json
      }
      resolve({ status: res.statusCode, text, json });
    });

    app.handle(req, res, reject);
  });
}

function makeMockRes() {
  const out = { statusCode: 200, body: null };
  return {
    out,
    status(code) {
      out.statusCode = code;
      return this;
    },
    json(data) {
      out.body = data;
      return this;
    },
  };
}

test('Keamanan #1: Login Google tanpa ID Token ditolak (403) saat ALLOW_DEMO_GOOGLE_AUTH tidak aktif', async () => {
  const prevDemo = process.env.ALLOW_DEMO_GOOGLE_AUTH;
  delete process.env.ALLOW_DEMO_GOOGLE_AUTH;
  try {
    const app = createApp();
    const res = await invokeExpress(app, {
      method: 'POST',
      url: '/api/auth/google',
      body: { email: 'admin@karsakode.id', name: 'Penyerang' },
    });
    assert.equal(res.status, 403);
  } finally {
    if (prevDemo !== undefined) process.env.ALLOW_DEMO_GOOGLE_AUTH = prevDemo;
  }
});

test('Keamanan #2: Di NODE_ENV=production tanpa MIDTRANS_SERVER_KEY, tanda tangan simulasi ditolak dan isSimulationMode=false', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevKey = process.env.MIDTRANS_SERVER_KEY;
  process.env.NODE_ENV = 'production';
  process.env.MIDTRANS_SERVER_KEY = '';
  try {
    const sig = computeMidtransSignature({ orderId: 'ORD-1', statusCode: '200', grossAmount: '100000.00' });
    assert.equal(sig, null);
    const valid = verifyMidtransSignature({
      order_id: 'ORD-1',
      status_code: '200',
      gross_amount: '100000.00',
      signature_key: 'fake',
    });
    assert.equal(valid, false);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevKey !== undefined) process.env.MIDTRANS_SERVER_KEY = prevKey;
    else delete process.env.MIDTRANS_SERVER_KEY;
  }
});

test('Keamanan #3: ADMIN_REQUIRE_2FA memblokir staf tanpa 2FA di requireStaff & requireRoles, namun mengizinkan setup 2FA', () => {
  const prevFlag = process.env.ADMIN_REQUIRE_2FA;
  process.env.ADMIN_REQUIRE_2FA = 'true';
  try {
    const reqNo2FA = { user: { id: '1', role: 'admin', totp_enabled: false, twoFaVerified: false } };

    // requireStaff harus menolak dengan TWO_FACTOR_SETUP_REQUIRED
    let nextCalled = false;
    const res1 = makeMockRes();
    requireStaff(reqNo2FA, res1, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res1.out.statusCode, 403);
    assert.equal(res1.out.body.code, 'TWO_FACTOR_SETUP_REQUIRED');

    // requireRoles juga wajib menolak
    const res2 = makeMockRes();
    requireRoles('owner', 'admin')(reqNo2FA, res2, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res2.out.statusCode, 403);
    assert.equal(res2.out.body.code, 'TWO_FACTOR_SETUP_REQUIRED');

    // requireStaffAllowPending2FA harus mengizinkan agar admin bisa setup 2FA
    const res3 = makeMockRes();
    requireStaffAllowPending2FA(reqNo2FA, res3, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  } finally {
    if (prevFlag !== undefined) process.env.ADMIN_REQUIRE_2FA = prevFlag;
    else delete process.env.ADMIN_REQUIRE_2FA;
  }
});

test('Keamanan #4: Pembatasan peran (RBAC) menolak developer pada rute Owner/Admin dan meloloskan Owner', () => {
  const prevFlag = process.env.ADMIN_REQUIRE_2FA;
  process.env.ADMIN_REQUIRE_2FA = 'false';
  try {
    const guard = requireRoles('owner', 'admin');

    let allowedDev = false;
    const resDev = makeMockRes();
    guard({ user: { id: '2', role: 'developer', totp_enabled: false, twoFaVerified: true } }, resDev, () => {
      allowedDev = true;
    });
    assert.equal(allowedDev, false);
    assert.equal(resDev.out.statusCode, 403);

    let allowedOwner = false;
    const resOwner = makeMockRes();
    guard({ user: { id: '3', role: 'owner', totp_enabled: true, twoFaVerified: true } }, resOwner, () => {
      allowedOwner = true;
    });
    assert.equal(allowedOwner, true);
  } finally {
    if (prevFlag !== undefined) process.env.ADMIN_REQUIRE_2FA = prevFlag;
    else delete process.env.ADMIN_REQUIRE_2FA;
  }
});

test('Keamanan #7: Penjadwal tagihan pemeliharaan bulanan akurat dan idempoten', () => {
  const now = new Date('2026-12-03T10:00:00Z').getTime();
  const daysAgo = (d) => new Date(now - d * 86400000).toISOString();

  // Tidak ada tagihan terbuka dan sudah 31 hari sejak tagihan terakhir -> terbitkan!
  assert.equal(isDueForRecurringBilling({ latestInvoiceCreatedAt: daysAgo(31), hasOpenInvoice: false, now }), true);
  // Baru 15 hari sejak tagihan terakhir -> belum waktunya
  assert.equal(isDueForRecurringBilling({ latestInvoiceCreatedAt: daysAgo(15), hasOpenInvoice: false, now }), false);
  // Masih ada tagihan terbuka -> jangan terbitkan dobel
  assert.equal(isDueForRecurringBilling({ latestInvoiceCreatedAt: daysAgo(40), hasOpenInvoice: true, now }), false);
  // Belum pernah ada tagihan pemeliharaan sama sekali -> terbitkan!
  assert.equal(isDueForRecurringBilling({ latestInvoiceCreatedAt: null, hasOpenInvoice: false, now }), true);
});

test('Jadwal Pembayaran: Pilihan DP vs Lunas 100% & info kapan bayar selanjutnya', () => {
  const baseDate = new Date('2026-12-03T00:00:00Z');
  const milestonesPlan = [
    { title: 'Desain UI/UX', duration_days: 7 },
    { title: 'Pengembangan Fitur Inti', duration_days: 14 },
    { title: 'UAT & Go-Live', duration_days: 7 },
  ];

  // 1. Skema DP 40/40/20 -> harus memberi tahu tahap berikutnya (Termin) + estimasi hari ke-21
  const dpSched = buildProposalPaymentSchedule({
    totalPrice: 10000000,
    dpPercentage: 40,
    terminPercentage: 40,
    pelunasanPercentage: 20,
    milestonesPlan,
    durationDays: 28,
    baseDate,
  });
  assert.equal(dpSched.mode, 'dp');
  assert.equal(dpSched.stages.length, 3);
  assert.equal(dpSched.stages[0].amount, 4000000);
  assert.equal(dpSched.nextAfterFirst.key, 'termin');
  assert.equal(dpSched.nextAfterFirst.amount, 4000000);
  assert.equal(dpSched.nextAfterFirst.estimatedDaysOffset, 21);
  assert.match(dpSched.nextAfterFirst.whenText, /Pengembangan Fitur Inti/);

  // 2. Skema Lunas 100% -> hanya 1 tahap, tidak ada bayar selanjutnya
  const lunasSched = buildProposalPaymentSchedule({
    totalPrice: 10000000,
    dpPercentage: 100,
    terminPercentage: 0,
    pelunasanPercentage: 0,
    milestonesPlan,
    durationDays: 28,
    baseDate,
  });
  assert.equal(lunasSched.mode, 'lunas');
  assert.equal(lunasSched.stages.length, 1);
  assert.equal(lunasSched.stages[0].amount, 10000000);
  assert.equal(lunasSched.nextAfterFirst, null);

  // 3. Proyek live setelah DP lunas -> nextPayment otomatis menunjuk Termin beserta due_date milestone nyata
  const livePlan = buildProjectPaymentPlan({
    project: { id: 'p1', total_value: 10000000, start_date: '2026-12-03', target_end_date: '2026-12-31' },
    proposal: { total_price: 10000000, dp_percentage: 40, termin_percentage: 40, pelunasan_percentage: 20, duration_days: 28 },
    milestones: [
      { order_index: 1, title: 'Desain UI/UX', status: 'disetujui', due_date: '2026-12-10T00:00:00Z' },
      { order_index: 2, title: 'Pengembangan Fitur Inti', status: 'dikerjakan', due_date: '2026-12-24T00:00:00Z' },
      { order_index: 3, title: 'UAT & Go-Live', status: 'belum_mulai', due_date: '2026-12-31T00:00:00Z' },
    ],
    invoices: [
      { id: 'inv1', invoice_number: 'INV-1', invoice_type: 'dp', amount: 4000000, status: 'lunas', paid_at: '2026-12-04T00:00:00Z' },
    ],
  });
  assert.equal(livePlan.paidTotal, 4000000);
  assert.equal(livePlan.remainingAmount, 6000000);
  assert.equal(livePlan.isFullyPaid, false);
  assert.equal(livePlan.nextPayment.key, 'termin');
  assert.equal(livePlan.nextPayment.status, 'terjadwal');
  assert.equal(livePlan.nextPayment.estimatedDate, '2026-12-24T00:00:00.000Z');

  // 4. Proyek live dengan pembayaran Lunas 100% -> isFullyPaid = true, nextPayment = null
  const fullPaidPlan = buildProjectPaymentPlan({
    project: { id: 'p2', total_value: 10000000, start_date: '2026-12-03', target_end_date: '2026-12-31' },
    proposal: { total_price: 10000000, dp_percentage: 100, termin_percentage: 0, pelunasan_percentage: 0, duration_days: 28 },
    milestones: [],
    invoices: [
      { id: 'inv2', invoice_number: 'INV-2', invoice_type: 'paket', amount: 10000000, status: 'lunas', paid_at: '2026-12-04T00:00:00Z' },
    ],
  });
  assert.equal(fullPaidPlan.isFullyPaid, true);
  assert.equal(fullPaidPlan.remainingAmount, 0);
  assert.equal(fullPaidPlan.nextPayment, null);
});

test('Chatbot Website: Menjawab paket harga, pembayaran DP/Lunas, cara pesan & arahkan ke WhatsApp', () => {
  const ctx = {
    settings: { brand_name: 'KarsaKode Studio', whatsapp_number: '6281234567890', email: 'halo@karsakode.id' },
    services: [
      { title: 'Pembuatan Website', category: 'website', short_description: 'Company profile & toko online', estimated_duration: '7-30 hari', is_published: true },
    ],
    packages: [
      { slug: 'toko-online-midtrans', name: 'Toko Online + Midtrans', category: 'website', price: 12000000, estimated_duration_label: '21-30 hari', is_published: true },
    ],
    portfolios: [{ slug: 'erp-logistik', title: 'Sistem ERP 18 Cabang', industry: 'Logistik', category: 'custom_system', is_published: true }],
    clients: [{ name: 'PT Logistik Cepat', is_published: true }],
  };

  const priceRes = generateChatbotReply({ ...ctx, message: 'berapa harga toko online?' });
  assert.equal(priceRes.intent, 'pricing');
  assert.match(priceRes.reply, /Toko Online/);
  assert.equal(priceRes.items[0].to, '/pesan/toko-online-midtrans');
  assert.match(priceRes.whatsappUrl, /https:\/\/wa\.me\/6281234567890/);

  const flowRes = generateChatbotReply({ ...ctx, message: 'bagaimana cara pesan?' });
  assert.equal(flowRes.intent, 'order_flow');
  assert.match(flowRes.reply, /WhatsApp/);

  const dpRes = generateChatbotReply({ ...ctx, message: 'bisa dp dulu?' });
  assert.equal(dpRes.intent, 'payment');
  assert.match(dpRes.reply, /DP 40%/);

  const fallbackRes = generateChatbotReply({ ...ctx, message: 'integrasi alat IoT pabrik khusus' });
  assert.equal(fallbackRes.intent, 'fallback');
  assert.equal(fallbackRes.showWhatsAppCta, true);
});

test('Pembayaran Publik & Manual: Simulasi publik diblokir di produksi (403), token cacat ditolak (404), mark-paid wajib login (401)', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const app = createApp();
    const simRes = await invokeExpress(app, {
      method: 'POST',
      url: '/api/billing/public/abcdef0123456789abcdef0123456789abcd/simulate-payment',
      body: { payment_type: 'qris', outcome: 'settlement' },
    });
    assert.equal(simRes.status, 403);

    const badTokenRes = await invokeExpress(app, {
      method: 'GET',
      url: '/api/billing/public/invalid-token!',
    });
    assert.equal(badTokenRes.status, 404);

    const unauthMarkPaid = await invokeExpress(app, {
      method: 'POST',
      url: '/api/billing/admin/invoices/00000000-0000-0000-0000-000000000000/mark-paid',
      body: { payment_method: 'transfer_bank' },
    });
    assert.equal(unauthMarkPaid.status, 401);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
  }
});
