import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from './format';

export const PAYMENT_METHOD_LABELS = {
  qris: 'QRIS (Midtrans)',
  bank_transfer: 'Virtual Account / Transfer Bank (Midtrans)',
  gopay: 'GoPay / E-Wallet (Midtrans)',
  credit_card: 'Kartu Kredit / Debit (Midtrans)',
  cstore: 'Gerai Retail (Midtrans)',
  transfer_bank: 'Transfer Bank (Manual)',
  qris_manual: 'QRIS (Manual)',
  ewallet_manual: 'E-Wallet (Manual)',
  tunai: 'Tunai / Cash',
};

export const MANUAL_PAYMENT_METHODS = [
  { value: 'transfer_bank', label: 'Transfer Bank (BCA / BRI / BNI / Mandiri / dll)' },
  { value: 'qris_manual', label: 'QRIS Manual' },
  { value: 'ewallet_manual', label: 'E-Wallet (GoPay / OVO / DANA / ShopeePay)' },
  { value: 'tunai', label: 'Tunai / Cash' },
];

export function normalizePhoneToWa(phone) {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function getInvoicePaymentUrl(publicToken) {
  if (!publicToken) return '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/bayar/${publicToken}`;
}

export function buildWhatsAppUrl(phone, text) {
  const digits = normalizePhoneToWa(phone);
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildInvoiceWhatsAppMessage({ brandName = 'UlinOde', invoice, clientName, paymentUrl }) {
  const typeLabel = INVOICE_TYPE_LABELS[invoice.invoice_type] || invoice.invoice_type;
  const lines = [
    `Halo *${clientName || invoice.client_name || 'Kak'}*,`,
    '',
    `Berikut rincian tagihan dari *${brandName}*:`,
    `*No. Invoice:* ${invoice.invoice_number}`,
    `*Jenis:* ${typeLabel}`,
    `*Keterangan:* ${invoice.description}`,
    `*Nominal:* ${formatIDR(invoice.amount)}`,
    `*Jatuh Tempo:* ${formatDateID(invoice.due_date)}`,
    '',
    paymentUrl
      ? `Silakan lihat rincian & bayar langsung (QRIS / Virtual Account / E-Wallet, tanpa perlu login) lewat link berikut:\n${paymentUrl}`
      : null,
    '',
    'Jika ingin bayar lewat transfer bank manual, silakan balas chat ini untuk nomor rekening & kirim bukti transfernya ya. Terima kasih!',
  ].filter((line) => line !== null);

  return lines.join('\n');
}

export function buildReceiptWhatsAppMessage({ brandName = 'UlinOde', invoice, clientName, paymentUrl }) {
  const lines = [
    `Halo *${clientName || invoice.client_name || 'Kak'}*,`,
    '',
    `Terima kasih! Pembayaran Anda untuk tagihan *${invoice.invoice_number}* (${invoice.description}) sebesar *${formatIDR(invoice.amount)}* telah kami konfirmasi *LUNAS*.`,
    '',
    paymentUrl ? `Kwitansi resmi (PDF) dapat langsung diunduh di:\n${paymentUrl}` : null,
    '',
    `Salam hangat,\n*${brandName}*`,
  ].filter((line) => line !== null);

  return lines.join('\n');
}
