import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  Bell,
  ShieldCheck,
  ShieldAlert,
  CalendarClock,
  MessageCircle,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Download,
  Info,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { formatDateID, formatDateTimeID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import {
  buildInvoiceWhatsAppMessage,
  buildReceiptWhatsAppMessage,
  buildWhatsAppUrl,
  getInvoicePaymentUrl,
  PAYMENT_METHOD_LABELS,
} from '../../lib/invoiceActions';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ManualPaymentModal } from '../../components/billing/ManualPaymentModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-11, F-12, F-13: Admin daftar invoice, kirim link bayar ke WA, konfirmasi lunas manual,
 * unduh kwitansi PDF, terbit ulang invoice kedaluwarsa, pengingat jatuh tempo & log webhook Midtrans
 */
export function AdminInvoices() {
  const { user } = useAuth();
  const { settings } = useSite();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const newlyCreatedId = searchParams.get('baru') || '';

  const isOwnerOrAdmin = ['owner', 'admin'].includes(user?.role);
  const [invoices, setInvoices] = useState([]);
  const [webhookLogs, setWebhookLogs] = useState([]);
  const [msg, setMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [confirmingInvoice, setConfirmingInvoice] = useState(null);

  const load = () => {
    api.get('/api/billing/invoices').then((d) => setInvoices(d.invoices || []));
    if (isOwnerOrAdmin) {
      api.get('/api/billing/admin/webhook-logs').then((d) => setWebhookLogs(d.logs || [])).catch(() => {});
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReissue = async (id) => {
    try {
      const res = await api.post(`/api/billing/admin/invoices/${id}/reissue`, { due_days: 7 });
      setMsg(res.message);
      toast.success('Invoice baru berhasil diterbitkan ulang! Klik "Kirim WA" untuk mengirim ke klien.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRemind = async (id) => {
    try {
      const res = await api.post(`/api/billing/admin/invoices/${id}/remind`);
      setMsg(res.message);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRunBatchReminders = async () => {
    try {
      const res = await api.post('/api/billing/admin/run-reminders');
      setMsg(`Job pengingat jatuh tempo selesai. Total diproses: ${res.remindedCount}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRunRecurringBilling = async () => {
    try {
      const res = await api.post('/api/billing/admin/run-recurring-billing');
      setMsg(`Penagihan pemeliharaan bulanan selesai. Tagihan baru diterbitkan: ${res.generatedCount}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copyPayLink = (inv) => {
    const url = getInvoicePaymentUrl(inv.public_token);
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setCopiedId(inv.id);
    toast.success('Link pembayaran publik disalin! Tempel ke WA klien atau buka di tab baru untuk tes.');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const getWaSendUrl = (inv) => {
    const paymentUrl = getInvoicePaymentUrl(inv.public_token);
    const text =
      inv.status === 'lunas'
        ? buildReceiptWhatsAppMessage({ brandName: settings.brand_name, invoice: inv, paymentUrl })
        : buildInvoiceWhatsAppMessage({ brandName: settings.brand_name, invoice: inv, paymentUrl });
    return buildWhatsAppUrl(inv.client_phone, text);
  };

  const newlyCreatedInvoice = newlyCreatedId ? invoices.find((i) => i.id === newlyCreatedId) : null;

  return (
    <div className="space-y-6">
      <DocumentHead title="Invoice & Midtrans | Dasbor Admin" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Invoice &amp; Pembayaran</h2>
          <p className="text-sm text-slate-500">
            Kirim tautan bayar langsung ke WhatsApp klien (tanpa login), konfirmasi transfer manual, atau verifikasi otomatis via Midtrans.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwnerOrAdmin && (
            <button type="button" onClick={handleRunRecurringBilling} className="btn-secondary text-xs">
              <CalendarClock className="h-4 w-4" /> Jalankan Tagihan Bulanan
            </button>
          )}
          <button type="button" onClick={handleRunBatchReminders} className="btn-secondary text-xs">
            <Bell className="h-4 w-4" /> Pengingat Jatuh Tempo
          </button>
          <Link to="/admin/tagihan/baru" className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Terbitkan Invoice
          </Link>
        </div>
      </div>

      {/* Panduan Singkat Alur Pembayaran via WA */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-[#FAF7F2] px-4 py-3.5 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
        <p className="leading-relaxed">
          <strong className="text-[#1F1610]">Cara kirim tagihan &amp; proses bayar:</strong> Klik{' '}
          <strong className="text-emerald-700">Kirim WA</strong> untuk langsung membuka WhatsApp klien dengan link bayar tanpa login.
          Klien bisa bayar online via <strong>Midtrans</strong> (status lunas otomatis) <em>atau</em> transfer bank manual lewat WA lalu Anda klik{' '}
          <strong className="text-emerald-700">Tandai Lunas</strong> agar Kwitansi PDF terbit.
        </p>
      </div>

      {/* Highlight Banner jika baru saja menerbitkan invoice */}
      {newlyCreatedInvoice && ['belum_dibayar', 'menunggu_pembayaran'].includes(newlyCreatedInvoice.status) && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-extrabold">
                Invoice {newlyCreatedInvoice.invoice_number} ({formatIDR(newlyCreatedInvoice.amount)}) Siap Dikirim!
              </p>
              <p className="mt-0.5 text-emerald-900">
                Kirim link bayar ini ke WhatsApp <strong>{newlyCreatedInvoice.client_name}</strong> atau buka link untuk mengetes halaman pembayaran klien.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={getWaSendUrl(newlyCreatedInvoice)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Kirim ke WA Klien
              </a>
              <button
                type="button"
                onClick={() => copyPayLink(newlyCreatedInvoice)}
                className="btn-secondary px-3 py-2 text-xs"
              >
                {copiedId === newlyCreatedInvoice.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                Salin Link
              </button>
              <a
                href={`/bayar/${newlyCreatedInvoice.public_token}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary px-3 py-2 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Tes Halaman Bayar
              </a>
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="text-[11px] font-semibold text-emerald-700 underline ml-1"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          {msg}
        </div>
      )}

      {/* Invoices Table */}
      <div className="card overflow-x-auto p-5">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-4">No. Invoice</th>
              <th className="py-2 pr-4">Klien &amp; Keterangan</th>
              <th className="py-2 pr-4">Nominal</th>
              <th className="py-2 pr-4">Jatuh Tempo</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  Belum ada tagihan yang diterbitkan.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => {
                const isUnpaid = ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status);
                const isPaid = inv.status === 'lunas';
                const canReissue = ['kedaluwarsa', 'gagal', 'dibatalkan'].includes(inv.status);
                const methodLabel =
                  PAYMENT_METHOD_LABELS[inv.midtrans_payment_type] || inv.midtrans_payment_type;

                return (
                  <tr
                    key={inv.id}
                    className={newlyCreatedId === inv.id ? 'bg-emerald-50/40' : undefined}
                  >
                    <td className="py-3 pr-4 align-top">
                      <p className="font-mono font-bold text-slate-900">{inv.invoice_number}</p>
                      <p className="text-[10px] text-slate-400">{INVOICE_TYPE_LABELS[inv.invoice_type]}</p>
                    </td>
                    <td className="py-3 pr-4 align-top">
                      <p className="font-semibold text-slate-900">
                        {inv.client_name}
                        {inv.client_phone && (
                          <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-500">
                            ({inv.client_phone})
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">{inv.description}</p>
                    </td>
                    <td className="py-3 pr-4 align-top tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatIDR(inv.amount)}
                    </td>
                    <td className="py-3 pr-4 align-top text-slate-600 whitespace-nowrap">
                      {formatDateID(inv.due_date)}
                    </td>
                    <td className="py-3 pr-4 align-top">
                      <StatusBadge status={inv.status} />
                      {isPaid && methodLabel && (
                        <p className="mt-1 text-[10px] text-slate-500">{methodLabel}</p>
                      )}
                    </td>
                    <td className="py-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {isUnpaid && (
                          <>
                            <a
                              href={getWaSendUrl(inv)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                              title="Buka WhatsApp klien dengan rincian tagihan & link bayar"
                            >
                              <MessageCircle className="h-3 w-3" /> Kirim WA
                            </a>
                            {inv.public_token && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => copyPayLink(inv)}
                                  className="btn-secondary px-2.5 py-1 text-[11px]"
                                  title="Salin link halaman pembayaran publik"
                                >
                                  {copiedId === inv.id ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  {copiedId === inv.id ? 'Tersalin' : 'Salin Link'}
                                </button>
                                <a
                                  href={`/bayar/${inv.public_token}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn-secondary px-2 py-1 text-[11px]"
                                  title="Buka halaman pembayaran publik (untuk tes)"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmingInvoice(inv)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                              title="Konfirmasi jika klien sudah transfer manual via WA"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Tandai Lunas
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemind(inv.id)}
                              className="btn-secondary px-2 py-1 text-[11px] text-slate-500"
                              title="Catat/kirim pengingat otomatis via WA Gateway & Email (bila terkonfigurasi)"
                            >
                              <Bell className="h-3 w-3" /> ({inv.reminder_count})
                            </button>
                          </>
                        )}

                        {isPaid && (
                          <>
                            <a
                              href={`/api/billing/invoices/${inv.id}/receipt`}
                              className="btn-secondary px-2.5 py-1 text-[11px]"
                            >
                              <Download className="h-3 w-3" /> Kwitansi PDF
                            </a>
                            <a
                              href={getWaSendUrl(inv)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                              title="Kirim info lunas & link kwitansi ke WA klien"
                            >
                              <MessageCircle className="h-3 w-3" /> Kirim Kwitansi WA
                            </a>
                            {inv.public_token && (
                              <a
                                href={`/bayar/${inv.public_token}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary px-2 py-1 text-[11px]"
                                title="Buka halaman kwitansi publik"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </>
                        )}

                        {canReissue && (
                          <button
                            type="button"
                            onClick={() => handleReissue(inv.id)}
                            className="btn-primary px-2.5 py-1 text-[11px]"
                          >
                            <RefreshCw className="h-3 w-3" /> Terbitkan Ulang
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Midtrans Webhook Audit Trail (F-12) */}
      <div className="card p-5">
        <h3 className="text-sm font-extrabold text-slate-900">
          Audit Log Webhook Midtrans (Verifikasi SHA-512 &amp; Idempotensi)
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Waktu</th>
                <th className="py-2 pr-3">Order ID</th>
                <th className="py-2 pr-3">Status Midtrans</th>
                <th className="py-2 pr-3">Metode</th>
                <th className="py-2">Signature SHA-512</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {webhookLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-5 text-center text-slate-500">
                    Belum ada webhook Midtrans masuk. Buka link bayar klien lalu tes pembayaran Midtrans.
                  </td>
                </tr>
              ) : (
                webhookLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 text-slate-600">{formatDateTimeID(l.processed_at)}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">{l.order_id}</td>
                    <td className="py-2.5 pr-3 font-mono">{l.transaction_status}</td>
                    <td className="py-2.5 pr-3">{l.payment_type || '-'}</td>
                    <td className="py-2.5">
                      {l.signature_valid ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" /> Valid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                          <ShieldAlert className="h-3.5 w-3.5" /> Ditolak
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ManualPaymentModal
        invoice={confirmingInvoice}
        onClose={() => setConfirmingInvoice(null)}
        onConfirmed={(res) => {
          toast.success(res.message);
          setMsg(res.message);
          load();
        }}
      />
    </div>
  );
}
