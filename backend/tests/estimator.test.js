import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateProjectPricing, calculatePaymentSplit } from '../src/utils/pricingEstimator.js';
import { generateTotpSecret, generateTotpCode, verifyTotpCode, buildOtpAuthUri } from '../src/utils/totp.js';

test('F-05: Estimasi landing page UMKM tanpa fitur tambahan merekomendasikan checkout langsung', () => {
  const est = estimateProjectPricing({
    serviceCategory: 'website',
    subType: 'landing_page',
    features: [],
    urgency: 'standar',
    persona: 'umkm',
  });
  assert.equal(est.minPrice, 2500000);
  assert.equal(est.maxPrice, 4000000);
  assert.match(est.recommendedMechanism, /Checkout langsung/i);
});

test('F-05: Estimasi proyek mobile enterprise dengan fitur tambahan & urgensi cepat meningkat proporsional', () => {
  const est = estimateProjectPricing({
    serviceCategory: 'mobile',
    subType: 'android_ios',
    features: ['payment_gateway', 'audit_security'],
    urgency: 'cepat',
    persona: 'enterprise',
  });
  assert.ok(est.minPrice > 75000000);
  assert.ok(est.maxPrice > est.minPrice);
  assert.match(est.recommendedMechanism, /DP 40%/i);
});

test('Skema pembayaran 40% DP, 40% Termin, 20% Pelunasan selalu tepat sama dengan total proyek', () => {
  const split = calculatePaymentSplit(45333333, 40, 40, 20);
  assert.equal(split.dp.amount + split.termin.amount + split.pelunasan.amount, 45333333);
  assert.equal(split.dp.percentage, 40);
  assert.equal(split.termin.percentage, 40);
  assert.equal(split.pelunasan.percentage, 20);
});

test('NFR Keamanan: RFC 6238 TOTP 2FA untuk akun admin menghasilkan & memverifikasi kode 6 digit', () => {
  const secret = generateTotpSecret();
  const code = generateTotpCode(secret);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code), true);
  assert.equal(verifyTotpCode(secret, '000000'), false);
  const uri = buildOtpAuthUri({ issuer: 'KarsaKode Studio', accountName: 'admin@karsakode.id', secret });
  assert.ok(uri.startsWith('otpauth://totp/'));
});
