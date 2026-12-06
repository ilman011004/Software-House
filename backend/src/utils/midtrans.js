import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/**
 * Verifikasi tanda tangan webhook Midtrans (SHA-512):
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 * Memenuhi F-12 & NFR Keamanan Pembayaran.
 */
export function computeMidtransSignature({ orderId, statusCode, grossAmount, serverKey }) {
  const effectiveKey =
    serverKey !== undefined
      ? serverKey
      : env.midtrans.serverKey || (env.isProd ? '' : 'SIMULATION_SERVER_KEY');
  if (!effectiveKey) {
    return null;
  }
  const raw = `${orderId}${statusCode}${grossAmount}${effectiveKey}`;
  return crypto.createHash('sha512').update(raw).digest('hex');
}

export function verifyMidtransSignature(payload, serverKey) {
  const { order_id, status_code, gross_amount, signature_key } = payload || {};
  if (!order_id || !status_code || !gross_amount || !signature_key) {
    return false;
  }
  const expected = computeMidtransSignature({
    orderId: String(order_id),
    statusCode: String(status_code),
    grossAmount: String(gross_amount),
    serverKey,
  });
  if (!expected) {
    return false;
  }

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature_key), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Buat transaksi Midtrans Snap.
 * Mode simulasi hanya aktif di luar produksi (NODE_ENV !== 'production') bila MIDTRANS_SERVER_KEY kosong.
 */
export async function createSnapTransaction({
  orderId,
  amount,
  customer,
  itemName,
  expiresAt,
  finishUrl,
}) {
  const grossAmount = Math.round(Number(amount));

  if (env.isProd && (!env.midtrans.serverKey || !env.midtrans.serverKey.trim())) {
    const err = new Error('Konfigurasi MIDTRANS_SERVER_KEY wajib diisi di lingkungan produksi.');
    err.statusCode = 503;
    throw err;
  }

  if (env.midtrans.isSimulationMode) {
    const simToken = `SIM-SNAP-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
    logger.info('Midtrans running in local sandbox simulation mode', { orderId, grossAmount });
    return {
      mode: 'simulation',
      token: simToken,
      redirect_url: finishUrl || `${env.frontendUrl}/checkout/simulasi/${orderId}`,
      clientKey: 'SB-Mid-client-SIMULATION',
      snapJsUrl: null,
    };
  }

  const authHeader = Buffer.from(`${env.midtrans.serverKey}:`).toString('base64');
  const expiryMinutes = expiresAt
    ? Math.max(15, Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000))
    : 1440;

  const body = {
    transaction_details: {
      order_id: orderId,
      gross_amount: grossAmount,
    },
    item_details: [
      {
        id: orderId.slice(0, 48),
        price: grossAmount,
        quantity: 1,
        name: String(itemName || 'Layanan UlinOde').slice(0, 50),
      },
    ],
    customer_details: {
      first_name: customer?.name || 'Klien',
      email: customer?.email || '',
      phone: customer?.phone || '',
    },
    expiry: {
      unit: 'minute',
      duration: Math.min(expiryMinutes, 10080),
    },
    callbacks: {
      finish: finishUrl || `${env.frontendUrl}/`,
    },
  };

  const response = await fetch(env.midtrans.snapApiUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok) {
    await logger.alertPaymentFailure('Gagal membuat transaksi Midtrans Snap', {
      orderId,
      status: response.status,
      data,
    });
    throw new Error(data?.error_messages?.join(', ') || 'Gagal menghubungi Midtrans Snap API');
  }

  return {
    mode: env.midtrans.isProduction ? 'production' : 'sandbox',
    token: data.token,
    redirect_url: data.redirect_url,
    clientKey: env.midtrans.clientKey,
    snapJsUrl: env.midtrans.snapJsUrl,
  };
}

export async function cancelMidtransTransaction(orderId) {
  if (env.midtrans.isSimulationMode) {
    return { cancelled: true, mode: 'simulation' };
  }
  if (!env.midtrans.serverKey) {
    const err = new Error('MIDTRANS_SERVER_KEY tidak tersedia untuk membatalkan transaksi.');
    err.statusCode = 503;
    throw err;
  }

  const response = await fetch(`${env.midtrans.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Basic ${Buffer.from(`${env.midtrans.serverKey}:`).toString('base64')}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (
    response.ok &&
    (data.transaction_status === 'settlement' ||
      (data.transaction_status === 'capture' && data.fraud_status !== 'challenge'))
  ) {
    const err = new Error('Transaksi sudah dibayar di Midtrans. Periksa kembali status invoice sebelum melanjutkan pembatalan.');
    err.statusCode = 409;
    throw err;
  }
  if (response.ok && !['cancel', 'expire', 'deny', 'failure'].includes(data.transaction_status)) {
    const err = new Error('Status pembatalan transaksi Midtrans belum dapat dipastikan.');
    err.statusCode = 502;
    throw err;
  }
  if (!response.ok) {
    const statusResponse = await fetch(`${env.midtrans.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${Buffer.from(`${env.midtrans.serverKey}:`).toString('base64')}`,
      },
    });
    const transaction = await statusResponse.json().catch(() => ({}));
    if (statusResponse.ok && ['cancel', 'expire', 'deny', 'failure'].includes(transaction.transaction_status)) {
      return { cancelled: true, mode: env.midtrans.isProduction ? 'production' : 'sandbox', data: transaction };
    }
    if (
      statusResponse.ok &&
      (transaction.transaction_status === 'settlement' ||
        (transaction.transaction_status === 'capture' && transaction.fraud_status !== 'challenge'))
    ) {
      const err = new Error('Transaksi sudah dibayar di Midtrans. Periksa kembali status invoice sebelum melanjutkan pembatalan.');
      err.statusCode = 409;
      throw err;
    }
    const err = new Error(data?.status_message || 'Midtrans menolak pembatalan transaksi. Periksa status invoice di dashboard Midtrans.');
    err.statusCode = response.status >= 500 ? 502 : 409;
    throw err;
  }
  return { cancelled: true, mode: env.midtrans.isProduction ? 'production' : 'sandbox', data };
}

/**
 * Mapping status transaksi Midtrans -> status invoice internal
 */
export function mapMidtransStatusToInvoiceStatus(transactionStatus, fraudStatus) {
  if (transactionStatus === 'capture') {
    if (fraudStatus === 'challenge') return 'menunggu_pembayaran';
    if (fraudStatus === 'accept' || !fraudStatus) return 'lunas';
    return 'gagal';
  }
  if (transactionStatus === 'settlement') return 'lunas';
  if (transactionStatus === 'pending') return 'menunggu_pembayaran';
  if (transactionStatus === 'expire') return 'kedaluwarsa';
  if (transactionStatus === 'cancel') return 'dibatalkan';
  if (transactionStatus === 'deny' || transactionStatus === 'failure') return 'gagal';
  return 'menunggu_pembayaran';
}
