import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMidtransSignature,
  verifyMidtransSignature,
  mapMidtransStatusToInvoiceStatus,
} from '../src/utils/midtrans.js';

const TEST_SERVER_KEY = 'SB-Mid-server-UNIT-TEST-KEY-2026';

test('F-12: Verifikasi tanda tangan SHA-512 Midtrans menerima payload valid', () => {
  const payload = {
    order_id: 'KRSA-DP-2026-001',
    status_code: '200',
    gross_amount: '6000000.00',
  };
  payload.signature_key = computeMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    serverKey: TEST_SERVER_KEY,
  });

  assert.equal(verifyMidtransSignature(payload, TEST_SERVER_KEY), true);
});

test('F-12: Verifikasi tanda tangan SHA-512 menolak payload yang dimodifikasi nominal atau key salah', () => {
  const sig = computeMidtransSignature({
    orderId: 'KRSA-DP-2026-001',
    statusCode: '200',
    grossAmount: '6000000.00',
    serverKey: TEST_SERVER_KEY,
  });

  // Nominal diubah penyerang menjadi Rp 100
  const tamperedPayload = {
    order_id: 'KRSA-DP-2026-001',
    status_code: '200',
    gross_amount: '100.00',
    signature_key: sig,
  };
  assert.equal(verifyMidtransSignature(tamperedPayload, TEST_SERVER_KEY), false);

  // Server key berbeda
  assert.equal(
    verifyMidtransSignature(
      { order_id: 'KRSA-DP-2026-001', status_code: '200', gross_amount: '6000000.00', signature_key: sig },
      'WRONG-SERVER-KEY'
    ),
    false
  );
});

test('F-12: Pemetaan status transaksi Midtrans ke status invoice internal akurat', () => {
  assert.equal(mapMidtransStatusToInvoiceStatus('settlement', 'accept'), 'lunas');
  assert.equal(mapMidtransStatusToInvoiceStatus('capture', 'accept'), 'lunas');
  assert.equal(mapMidtransStatusToInvoiceStatus('capture', 'challenge'), 'menunggu_pembayaran');
  assert.equal(mapMidtransStatusToInvoiceStatus('pending', null), 'menunggu_pembayaran');
  assert.equal(mapMidtransStatusToInvoiceStatus('expire', null), 'kedaluwarsa');
  assert.equal(mapMidtransStatusToInvoiceStatus('cancel', null), 'dibatalkan');
  assert.equal(mapMidtransStatusToInvoiceStatus('deny', null), 'gagal');
});
