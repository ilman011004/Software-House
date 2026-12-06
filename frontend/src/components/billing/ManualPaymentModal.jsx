import { useState } from 'react';
import { CheckCircle2, Loader2, X, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { MANUAL_PAYMENT_METHODS } from '../../lib/invoiceActions';

/**
 * Modal Konfirmasi Lunas Manual untuk Admin (Transfer Bank / QRIS Manual / E-Wallet / Tunai via WA)
 */
export function ManualPaymentModal({ invoice, onClose, onConfirmed }) {
  const [paymentMethod, setPaymentMethod] = useState('transfer_bank');
  const [referenceNote, setReferenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!invoice) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/api/billing/admin/invoices/${invoice.id}/mark-paid`, {
        payment_method: paymentMethod,
        reference_note: referenceNote,
      });
      onConfirmed?.(res);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="card w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between bg-[#1F1610] px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-sm font-extrabold">Konfirmasi Pembayaran Lunas</p>
              <p className="font-mono text-[11px] text-stone-300">{invoice.invoice_number}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-300 hover:bg-white/10 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-xl border border-slate-200 bg-[#FAF7F2] p-3.5 text-xs">
            <p className="font-semibold text-slate-700">{invoice.description}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-slate-500">Nominal Diterima</span>
              <span className="tabular-nums text-base font-extrabold text-brand-700">
                {formatIDR(invoice.amount)}
              </span>
            </div>
          </div>

          <div>
            <label className="label-field">Metode Pembayaran yang Diterima</label>
            <select
              className="input-field text-xs"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {MANUAL_PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-field">Catatan / Referensi Bukti Transfer (Opsional)</label>
            <input
              className="input-field text-xs"
              placeholder="Contoh: Transfer BCA a.n. Budi — bukti dikirim di WA"
              maxLength={250}
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
            />
          </div>

          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[11px] leading-relaxed text-emerald-900">
            Status invoice akan berubah menjadi <strong>Lunas</strong>, <strong>Kwitansi PDF</strong> otomatis terbit, dan jika seluruh tahap proyek sudah ACC &amp; bayar 100%, proyek otomatis berstatus <strong>Selesai</strong>.
          </p>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs">
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Konfirmasi Lunas Sekarang
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
