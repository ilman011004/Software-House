import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw, Bell, ShieldCheck, ShieldAlert, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatDateID, formatDateTimeID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-11, F-12, F-13: Admin daftar invoice, terbit ulang invoice kedaluwarsa, pengingat jatuh tempo, tagihan berulang & log webhook Midtrans
 */
export function AdminInvoices() {
  const { user } = useAuth();
  const isOwnerOrAdmin = ['owner', 'admin'].includes(user?.role);
  const [invoices, setInvoices] = useState([]);
  const [webhookLogs, setWebhookLogs] = useState([]);
  const [msg, setMsg] = useState('');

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
    const res = await api.post(`/api/billing/admin/invoices/${id}/reissue`, { due_days: 7 });
    setMsg(res.message);
    load();
  };

  const handleRemind = async (id) => {
    const res = await api.post(`/api/billing/admin/invoices/${id}/remind`);
    setMsg(res.message);
    load();
  };

  const handleRunBatchReminders = async () => {
    const res = await api.post('/api/billing/admin/run-reminders');
    setMsg(`Job pengingat jatuh tempo selesai. Total dikirim: ${res.remindedCount}.`);
    load();
  };

  const handleRunRecurringBilling = async () => {
    const res = await api.post('/api/billing/admin/run-recurring-billing');
    setMsg(`Penagihan pemeliharaan bulanan selesai. Tagihan baru diterbitkan: ${res.generatedCount}.`);
    load();
  };

  return (
    <div className="space-y-6">
      <DocumentHead title="Invoice & Midtrans | Dasbor Admin" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Invoice &amp; Verifikasi Midtrans</h2>
          <p className="text-sm text-slate-500">Terbitkan invoice DP/Termin/Pelunasan, jalankan tagihan pemeliharaan bulanan otomatis, dan pantau webhook SHA-512.</p>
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

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{msg}</div>}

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
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 pr-4">
                  <p className="font-mono font-bold text-slate-900">{inv.invoice_number}</p>
                  <p className="text-[10px] text-slate-400">{INVOICE_TYPE_LABELS[inv.invoice_type]}</p>
                </td>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-900">{inv.client_name}</p>
                  <p className="text-[11px] text-slate-500">{inv.description}</p>
                </td>
                <td className="py-3 pr-4 tabular-nums font-bold text-slate-900">{formatIDR(inv.amount)}</td>
                <td className="py-3 pr-4 text-slate-600">{formatDateID(inv.due_date)}</td>
                <td className="py-3 pr-4"><StatusBadge status={inv.status} /></td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status) && (
                      <button type="button" onClick={() => handleRemind(inv.id)} className="btn-secondary px-2.5 py-1 text-[11px]">
                        <Bell className="h-3 w-3" /> Ingatkan ({inv.reminder_count})
                      </button>
                    )}
                    {['kedaluwarsa', 'gagal', 'dibatalkan'].includes(inv.status) && (
                      <button type="button" onClick={() => handleReissue(inv.id)} className="btn-primary px-2.5 py-1 text-[11px]">
                        <RefreshCw className="h-3 w-3" /> Terbitkan Ulang
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Midtrans Webhook Audit Trail (F-12) */}
      <div className="card p-5">
        <h3 className="text-sm font-extrabold text-slate-900">Audit Log Webhook Midtrans (Verifikasi SHA-512 &amp; Idempotensi)</h3>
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
                <tr><td colSpan={5} className="py-5 text-center text-slate-500">Belum ada webhook masuk. Coba lakukan pembayaran di Portal Klien.</td></tr>
              ) : (
                webhookLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 text-slate-600">{formatDateTimeID(l.processed_at)}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">{l.order_id}</td>
                    <td className="py-2.5 pr-3 font-mono">{l.transaction_status}</td>
                    <td className="py-2.5 pr-3">{l.payment_type || '-'}</td>
                    <td className="py-2.5">
                      {l.signature_valid ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Valid</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700"><ShieldAlert className="h-3.5 w-3.5" /> Ditolak</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
