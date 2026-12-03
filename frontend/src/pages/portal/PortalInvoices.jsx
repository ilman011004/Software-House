import { useEffect, useState } from 'react';
import { CreditCard, Download, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortalInvoices() {
  const [invoices, setInvoices] = useState([]);
  const [payingData, setPayingData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    api.get('/api/billing/invoices').then((d) => setInvoices(d.invoices || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handlePayClick = async (invoiceId) => {
    setError('');
    try {
      const data = await api.post(`/api/billing/invoices/${invoiceId}/pay`);
      setPayingData(data);
      setModalOpen(true);
    } catch (err) {
      setError(err.message);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <DocumentHead title="Tagihan & Pembayaran Midtrans | Portal Klien" />

      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Tagihan &amp; Bukti Pembayaran</h2>
        <p className="text-sm text-slate-500">
          Seluruh pembayaran DP, termin, dan pelunasan diproses melalui Midtrans dengan verifikasi status otomatis.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        {invoices.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">Belum ada invoice diterbitkan.</div>
        ) : (
          invoices.map((inv) => {
            const payable = ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status);
            return (
              <div key={inv.id} className="card p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">{inv.invoice_number}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {INVOICE_TYPE_LABELS[inv.invoice_type] || inv.invoice_type}
                      </span>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="text-sm font-bold text-slate-900">{inv.description}</p>
                    <p className="text-xs text-slate-500">
                      Jatuh tempo: {formatDateID(inv.due_date)}
                      {inv.paid_at ? ` • Dibayar: ${formatDateID(inv.paid_at)} (${inv.midtrans_payment_type || 'Midtrans'})` : ''}
                    </p>
                    {inv.status === 'kedaluwarsa' && (
                      <p className="text-xs font-semibold text-rose-700">
                        Invoice kedaluwarsa tidak dapat dibayar. Hubungi admin untuk menerbitkan ulang invoice.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <p className="tabular-nums text-xl font-extrabold text-slate-900">{formatIDR(inv.amount)}</p>
                    {payable && (
                      <button type="button" onClick={() => handlePayClick(inv.id)} className="btn-primary px-4 py-2 text-xs">
                        <CreditCard className="h-4 w-4" /> Bayar via Midtrans
                      </button>
                    )}
                    {inv.status === 'lunas' && (
                      <a href={`/api/billing/invoices/${inv.id}/receipt`} className="btn-secondary px-3.5 py-2 text-xs">
                        <Download className="h-3.5 w-3.5" /> Unduh Kwitansi PDF
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <MidtransCheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={payingData?.invoice}
        midtrans={payingData?.midtrans}
        onPaymentSuccess={load}
      />
    </div>
  );
}
