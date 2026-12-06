import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, AlertCircle, Users, Wallet, Gift, CheckCircle2, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-20: Dasbor Owner & Admin — Laporan pendapatan, invoice tertunggak, konversi leads & komisi referral 10%
 */
export function AdminOverview() {
  const [report, setReport] = useState(null);
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get('/api/notifications/admin/reports').then(setReport).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handlePayReferral = async (id) => {
    await api.patch(`/api/notifications/admin/referrals/${id}/pay`);
    setMsg('Komisi referral 10% telah ditandai dibayar.');
    load();
  };

  if (!report) {
    return <div className="py-12 text-center text-sm text-slate-500">Memuat laporan operasional...</div>;
  }

  const maxMonthly = Math.max(1, ...report.monthlyRevenue.map((m) => Number(m.revenue)));

  return (
    <div className="space-y-6">
      <DocumentHead title="Laporan & Ringkasan | Dasbor Admin" />

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{msg}</div>}

      {/* Panel Aksi Cepat "Perlu Tindakan Hari Ini" */}
      {((report.leadFunnel?.baru || 0) > 0 || (report.revenue?.overdue_count || 0) > 0) && (
        <div className="rounded-2xl border border-brand-200 bg-[#FAF7F2] p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Perlu Tindakan Sekarang</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(report.leadFunnel?.baru || 0) > 0 && (
              <Link
                to="/admin/leads"
                className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-white p-4 transition hover:border-brand-400 hover:shadow-sm"
              >
                <div>
                  <p className="text-sm font-extrabold text-[#1F1610]">
                    {report.leadFunnel.baru} Pesanan Baru Menunggu Konfirmasi
                  </p>
                  <p className="text-xs text-slate-500">Klik untuk melihat detail &amp; setujui dalam 1 klik.</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-brand-700" />
              </Link>
            )}
            {(report.revenue?.overdue_count || 0) > 0 && (
              <Link
                to="/admin/tagihan"
                className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white p-4 transition hover:border-rose-400 hover:shadow-sm"
              >
                <div>
                  <p className="text-sm font-extrabold text-rose-800">
                    {report.revenue.overdue_count} Tagihan Lewat Jatuh Tempo
                  </p>
                  <p className="text-xs text-slate-500">Kirim pengingat atau terbitkan ulang invoice klien.</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-rose-700" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Owner KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Pendapatan Lunas</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">
            {formatIDR(report.revenue.total_revenue)}
          </p>
          <p className="text-xs text-slate-500">{report.revenue.paid_invoices_count} invoice terverifikasi Midtrans</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Piutang Menunggu</span>
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">
            {formatIDR(report.revenue.pending_receivables)}
          </p>
          <p className="text-xs text-rose-600 font-semibold">{report.revenue.overdue_count} invoice lewat jatuh tempo</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Konversi Leads</span>
            <TrendingUp className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-brand-700">{report.conversionRate}%</p>
          <p className="text-xs text-slate-500">{report.leadFunnel.menang} deal dari {report.totalLeads} total pesanan</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Invoice Kedaluwarsa</span>
            <Users className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">
            {formatIDR(report.revenue.expired_amount)}
          </p>
          <Link to="/admin/tagihan" className="text-xs font-bold text-brand-700 hover:underline">Terbitkan ulang →</Link>
        </div>
      </div>

      {/* Funnel + Monthly Revenue */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">Ringkasan Status Pesanan</h2>
            <Link to="/admin/leads" className="text-xs font-bold text-brand-700 hover:underline">Buka Daftar Pesanan →</Link>
          </div>
          <div className="mt-5 space-y-3">
            {[
              { key: 'baru', label: 'Pesanan Baru', color: 'bg-blue-600' },
              { key: 'penawaran', label: 'Penawaran Dikirim', color: 'bg-indigo-600' },
              { key: 'menang', label: 'Deal / Disetujui', color: 'bg-emerald-600' },
              { key: 'kalah', label: 'Dibatalkan', color: 'bg-slate-400' },
              { key: 'selesai', label: 'Pesanan Selesai', color: 'bg-emerald-800' },
            ].map((stage) => {
              const count = report.leadFunnel[stage.key] || 0;
              const pct = report.totalLeads > 0 ? Math.round((count / report.totalLeads) * 100) : 0;
              return (
                <div key={stage.key}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>{stage.label}</span>
                    <span className="tabular-nums">{count} ({pct}%)</span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${stage.color}`} style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-6 lg:col-span-6">
          <h2 className="text-base font-extrabold text-slate-900">Pendapatan Bulanan (Lunas)</h2>
          {report.monthlyRevenue.length === 0 ? (
            <p className="mt-8 text-center text-sm text-slate-500">Belum ada transaksi lunas tercatat.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {report.monthlyRevenue.map((m) => {
                const width = Math.max(8, Math.round((Number(m.revenue) / maxMonthly) * 100));
                return (
                  <div key={m.month}>
                    <div className="flex justify-between text-xs">
                      <span className="font-mono font-bold text-slate-700">{m.month}</span>
                      <span className="tabular-nums font-bold text-slate-900">{formatIDR(m.revenue)} ({m.tx_count} trx)</span>
                    </div>
                    <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${width}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Overdue & Unpaid Invoices */}
      <div className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">Invoice Belum Lunas &amp; Kedaluwarsa</h2>
          <Link to="/admin/tagihan" className="text-xs font-bold text-brand-700 hover:underline">Buka Penagihan →</Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Invoice</th>
                <th className="py-2 pr-4">Klien</th>
                <th className="py-2 pr-4">Nominal</th>
                <th className="py-2 pr-4">Jatuh Tempo</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.unpaidAndOverdue.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-slate-500">Semua invoice saat ini sudah lunas.</td></tr>
              ) : (
                report.unpaidAndOverdue.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-slate-900">{inv.invoice_number}</td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-800">{inv.client_name}</p>
                      <p className="text-[11px] text-slate-500">{inv.description}</p>
                    </td>
                    <td className="py-3 pr-4 tabular-nums font-bold text-slate-900">{formatIDR(inv.amount)}</td>
                    <td className="py-3 pr-4 text-slate-600">{formatDateID(inv.due_date)}</td>
                    <td className="py-3"><StatusBadge status={inv.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Referral 10% Commission Tracker */}
      <div className="card p-6">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-extrabold text-slate-900">Komisi Referral (10% Setelah Pelunasan)</h2>
        </div>
        {report.referrals.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Belum ada transaksi referral tercatat.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {report.referrals.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    Pemberi Referensi: {r.referrer_name} (<code className="font-mono">{r.referral_code}</code>)
                  </p>
                  <p className="text-slate-600">
                    Klien Rujukan: {r.referred_client_name} • Proyek: {r.project_title} ({formatIDR(r.project_value)})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-sm font-extrabold text-emerald-700">{formatIDR(r.commission_amount)}</span>
                  <StatusBadge status={r.status} />
                  {r.status === 'siap_dibayar' && (
                    <button type="button" onClick={() => handlePayReferral(r.id)} className="btn-primary px-3 py-1.5 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Tandai Dibayar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
