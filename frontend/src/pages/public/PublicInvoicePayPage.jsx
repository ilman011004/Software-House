import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Download,
  MessageCircle,
  ShieldCheck,
  Clock,
  AlertTriangle,
  CalendarClock,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import { buildWhatsAppUrl, PAYMENT_METHOD_LABELS } from '../../lib/invoiceActions';
import { useSite } from '../../context/SiteContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * Halaman Pembayaran & Kwitansi Publik Tanpa Login (/bayar/:token)
 * Link ini dikirim oleh Admin ke WhatsApp klien agar klien bisa langsung melihat tagihan,
 * membayar via Midtrans (QRIS/VA/E-Wallet) atau konfirmasi transfer via WA, dan mengunduh Kwitansi PDF.
 */
export function PublicInvoicePayPage() {
  const { token } = useParams();
  const { settings } = useSite();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payError, setPayError] = useState('');
  const [openingPay, setOpeningPay] = useState(false);
  const [payingData, setPayingData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const loadInvoice = useCallback(() => {
    setError('');
    return api
      .get(`/api/billing/public/${token}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  const handlePayOnline = async () => {
    setPayError('');
    setOpeningPay(true);
    try {
      const res = await api.post(`/api/billing/public/${token}/pay`, {});
      setPayingData(res);
      setModalOpen(true);
    } catch (err) {
      setPayError(err.message);
      loadInvoice();
    } finally {
      setOpeningPay(false);
    }
  };

  if (loading) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-20 text-center text-sm text-slate-500">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-brand-700" />
        <p className="mt-3">Memuat rincian tagihan...</p>
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="card p-8 space-y-4">
          <AlertTriangle className="mx-auto h-12 w-12 text-amber-600" />
          <h1 className="text-xl font-extrabold text-slate-900">Tautan Tagihan Tidak Ditemukan</h1>
          <p className="text-sm text-slate-600">{error}</p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/" className="btn-secondary text-xs">
              <ArrowLeft className="h-4 w-4" /> Ke Beranda
            </Link>
            <a
              href={buildWhatsAppUrl(
                settings.whatsapp_number,
                `Halo ${settings.brand_name}, saya mengalami kendala saat membuka tautan tagihan.`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" /> Hubungi WhatsApp Admin
            </a>
          </div>
        </div>
      </section>
    );
  }

  const { invoice, paymentPlan, midtransMode } = data;
  const isPayable = ['belum_dibayar', 'menunggu_pembayaran'].includes(invoice.status);
  const isPaid = invoice.status === 'lunas';
  const isExpired = invoice.status === 'kedaluwarsa';
  const isCancelled = ['dibatalkan', 'gagal'].includes(invoice.status);

  const methodLabel =
    PAYMENT_METHOD_LABELS[invoice.midtrans_payment_type] || invoice.midtrans_payment_type || 'Midtrans';

  const waTransferLink = buildWhatsAppUrl(
    settings.whatsapp_number,
    `Halo ${settings.brand_name}, saya ingin konfirmasi pembayaran untuk tagihan *${invoice.invoice_number}* (${invoice.description}) sebesar *${formatIDR(invoice.amount)}*. Mohon info nomor rekening / statusnya ya.`
  );

  const waReissueLink = buildWhatsAppUrl(
    settings.whatsapp_number,
    `Halo ${settings.brand_name}, tagihan *${invoice.invoice_number}* (${formatIDR(invoice.amount)}) sudah kedaluwarsa. Mohon bantu terbitkan ulang tagihannya ya.`
  );

  const waConfirmPaidLink = buildWhatsAppUrl(
    settings.whatsapp_number,
    `Halo ${settings.brand_name}, saya sudah melunasi tagihan *${invoice.invoice_number}* (${formatIDR(invoice.amount)}). Terima kasih!`
  );

  return (
    <>
      <DocumentHead
        title={`Tagihan ${invoice.invoice_number} | ${settings.brand_name}`}
        description={`Halaman pembayaran resmi ${invoice.invoice_number} — ${invoice.description}`}
      />

      <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="card overflow-hidden shadow-lg">
          {/* Header */}
          <div className="bg-[#1F1610] px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-brand-300">
                  TAGIHAN RESMI • {settings.brand_name.toUpperCase()}
                </p>
                <h1 className="mt-1 font-mono text-xl font-extrabold tracking-tight sm:text-2xl">
                  {invoice.invoice_number}
                </h1>
                <p className="mt-1 text-xs text-stone-300">
                  {INVOICE_TYPE_LABELS[invoice.invoice_type] || invoice.invoice_type}
                </p>
              </div>
              <StatusBadge status={invoice.status} />
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            {/* Total Tagihan Card */}
            <div className="rounded-2xl border border-brand-200 bg-[#FAF7F2] p-5 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isPaid ? 'Total Telah Dibayar' : 'Total yang Harus Dibayar'}
              </p>
              <p className="mt-1 tabular-nums text-3xl font-extrabold text-[#1F1610] sm:text-4xl">
                {formatIDR(invoice.amount)}
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-600">
                <Clock className="h-3.5 w-3.5 text-brand-700" />
                {isPaid
                  ? `Dibayar pada ${formatDateID(invoice.paid_at)} (${methodLabel})`
                  : `Batas pembayaran: ${formatDateID(invoice.due_date)}`}
              </p>
            </div>

            {/* Rincian Tagihan */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-3">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Ditagihkan Kepada</span>
                <span className="text-right font-bold text-slate-900">
                  {invoice.client_name}
                  {invoice.client_company ? ` (${invoice.client_company})` : ''}
                </span>
              </div>
              {invoice.project_title && (
                <div className="flex justify-between gap-4 border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500">Proyek</span>
                  <span className="text-right font-semibold text-slate-900">
                    {invoice.project_title}
                    {invoice.project_code ? ` (${invoice.project_code})` : ''}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4 border-t border-slate-100 pt-2.5">
                <span className="text-slate-500">Keterangan</span>
                <span className="text-right font-semibold text-slate-900">{invoice.description}</span>
              </div>
              <div className="flex justify-between gap-4 border-t border-slate-100 pt-2.5">
                <span className="text-slate-500">Order ID</span>
                <span className="font-mono text-slate-700">{invoice.order_id}</span>
              </div>
            </div>

            {payError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            {/* Status-based Actions */}
            {isPayable && (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={openingPay}
                  onClick={handlePayOnline}
                  className="btn-primary w-full py-3.5 text-sm shadow-md"
                >
                  {openingPay ? <Loader2 className="h-5 w-5 animate-spin" /> : <CreditCard className="h-5 w-5" />}
                  Bayar Online Sekarang via Midtrans ({formatIDR(invoice.amount)})
                </button>
                <p className="text-center text-[11px] text-slate-500">
                  Mendukung QRIS, Virtual Account (BCA/BRI/BNI/Mandiri), GoPay, dan Kartu Kredit — verifikasi otomatis
                  {midtransMode === 'simulation' ? ' (Mode Simulasi Lokal Aktif).' : '.'}
                </p>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-white px-3 text-[11px] font-semibold text-slate-400">
                      atau transfer manual via WhatsApp
                    </span>
                  </div>
                </div>

                <a
                  href={waTransferLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  Transfer Bank Manual / Kirim Bukti di WhatsApp
                </a>
              </div>
            )}

            {isPaid && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h2 className="text-base font-extrabold text-emerald-950">Pembayaran Terverifikasi Lunas!</h2>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      Terima kasih, pembayaran Anda sudah tercatat lunas. Silakan unduh Kwitansi Resmi (PDF) di bawah ini sebagai bukti transaksi sah.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={`/api/billing/public/${invoice.public_token}/receipt`}
                    className="btn-primary px-5 py-2.5 text-xs"
                  >
                    <Download className="h-4 w-4" /> Unduh Kwitansi Resmi (PDF)
                  </a>
                  <a
                    href={waConfirmPaidLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" /> Chat WhatsApp Tim Kami
                  </a>
                </div>
              </div>
            )}

            {isExpired && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
                  <div className="text-xs text-rose-900">
                    <p className="text-sm font-extrabold">Tagihan Ini Sudah Kedaluwarsa</p>
                    <p className="mt-1">
                      Batas pembayaran telah lewat sehingga tagihan ini tidak dapat dibayar lagi. Hubungi admin kami melalui WhatsApp agar tagihan baru segera diterbitkan ulang.
                    </p>
                  </div>
                </div>
                <a
                  href={waReissueLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" /> Minta Terbitkan Ulang via WhatsApp
                </a>
              </div>
            )}

            {isCancelled && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700 space-y-2">
                <p className="text-sm font-extrabold text-slate-900">Tagihan Tidak Aktif ({invoice.status})</p>
                <p>Tagihan ini sudah dibatalkan atau gagal diproses. Hubungi admin kami melalui WhatsApp bila Anda memerlukan bantuan.</p>
              </div>
            )}

            {/* Progres Pembayaran Kontrak (jika terhubung ke proyek) */}
            {paymentPlan && invoice.project_total_value > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs space-y-2">
                <p className="flex items-center gap-1.5 font-extrabold text-slate-900">
                  <CalendarClock className="h-4 w-4 text-brand-700" />
                  Ringkasan Pembayaran Proyek
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                  <span>
                    Terbayar:{' '}
                    <strong className="tabular-nums text-emerald-700">{formatIDR(paymentPlan.paidTotal)}</strong> dari{' '}
                    <strong className="tabular-nums text-slate-900">{formatIDR(invoice.project_total_value)}</strong>
                  </span>
                  {paymentPlan.isFullyPaid ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      Lunas 100%
                    </span>
                  ) : (
                    <span className="tabular-nums font-semibold text-amber-800">
                      Sisa: {formatIDR(paymentPlan.remainingAmount)}
                    </span>
                  )}
                </div>
                {!paymentPlan.isFullyPaid && paymentPlan.nextPayment && (
                  <p className="text-[11px] text-slate-500">
                    Tahap berikutnya: <strong>{paymentPlan.nextPayment.label}</strong> (
                    {formatIDR(paymentPlan.nextPayment.amount)}) — {paymentPlan.nextPayment.whenText}.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Halaman tagihan resmi {settings.legal_name}. Pembayaran aman tanpa perlu membuat akun.</span>
            </div>
          </div>
        </div>
      </section>

      <MidtransCheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={payingData?.invoice || invoice}
        midtrans={payingData?.midtrans}
        simulateEndpoint={`/api/billing/public/${token}/simulate-payment`}
        onPaymentSuccess={loadInvoice}
      />
    </>
  );
}
