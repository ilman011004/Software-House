import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, CreditCard, FileText, MessageSquare, Gift, ArrowRight, Copy, Check } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortalOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.get('/api/portal/summary').then(setData).catch(() => {});
  }, []);

  const copyReferral = () => {
    if (!user?.referral_code) return;
    navigator.clipboard?.writeText(user.referral_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Memuat ringkasan portal klien...</div>;
  }

  return (
    <div className="space-y-6">
      <DocumentHead title="Portal Klien" />

      {/* Welcome + KPI */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Proyek Aktif</span>
            <FolderKanban className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">{data.stats.activeProjects}</p>
          <p className="text-xs text-slate-500">dari {data.stats.totalProjects} total proyek</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Tagihan Belum Lunas</span>
            <CreditCard className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">{formatIDR(data.stats.unpaidTotal)}</p>
          <p className="text-xs text-slate-500">{data.stats.unpaidInvoicesCount} invoice menunggu</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Penawaran Menunggu</span>
            <FileText className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">{data.stats.pendingProposals}</p>
          <p className="text-xs text-slate-500">siap Anda setujui online</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Tiket Revisi / Dukungan</span>
            <MessageSquare className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-extrabold text-slate-900">{data.stats.openTickets}</p>
          <p className="text-xs text-slate-500">sedang terbuka</p>
        </div>
      </div>

      {/* Pending Proposals Alert */}
      {data.pendingProposals.length > 0 && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
          <h2 className="text-sm font-extrabold text-brand-950">Penawaran Menunggu Persetujuan Anda</h2>
          <div className="mt-3 space-y-2.5">
            {data.pendingProposals.map((p) => (
              <div key={p.id} className="flex flex-col justify-between gap-3 rounded-xl bg-white p-4 border border-brand-100 sm:flex-row sm:items-center">
                <div>
                  <p className="font-mono text-xs font-bold text-brand-700">{p.proposal_number}</p>
                  <p className="text-sm font-bold text-slate-900">{p.title}</p>
                  <p className="text-xs text-slate-500">Nilai: {formatIDR(p.total_price)} • Berlaku s/d {formatDateID(p.valid_until)}</p>
                </div>
                <Link to={`/penawaran/${p.share_token}`} className="btn-primary px-4 py-2 text-xs shrink-0">
                  Tinjau &amp; Setujui Online <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Projects */}
        <div className="card p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">Proyek Anda</h2>
            <Link to="/portal/proyek" className="text-xs font-bold text-brand-700 hover:underline">Lihat semua →</Link>
          </div>
          {data.projects.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-500">Belum ada proyek aktif. Mulai dengan mengirim brief atau memilih paket.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.projects.map((p) => (
                <Link key={p.id} to={`/portal/proyek/${p.id}`} className="block rounded-xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{p.project_code}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">{p.title}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${p.progress_percent}%` }} />
                    </div>
                    <span className="tabular-nums text-xs font-bold text-slate-700">{p.progress_percent}%</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Referral + Recent Invoices */}
        <div className="space-y-6 lg:col-span-5">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">Tagihan Terbaru</h2>
              <Link to="/portal/tagihan" className="text-xs font-bold text-brand-700 hover:underline">Kelola →</Link>
            </div>
            <div className="mt-4 space-y-2.5">
              {data.recentInvoices.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada tagihan.</p>
              ) : (
                data.recentInvoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-800">{inv.invoice_number}</p>
                      <p className="tabular-nums text-xs text-slate-600">{formatIDR(inv.amount)}</p>
                    </div>
                    <StatusBadge status={inv.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center gap-2 text-emerald-800">
              <Gift className="h-5 w-5" />
              <h3 className="text-sm font-extrabold">Kode Referral Komisi 10%</h3>
            </div>
            <p className="mt-1.5 text-xs text-emerald-900">
              Bagikan kode Anda ke rekan bisnis dan dapatkan komisi 10% dari proyek pertama mereka setelah pelunasan.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-sm font-bold text-emerald-950">
                {user?.referral_code || 'KRSA2026'}
              </code>
              <button type="button" onClick={copyReferral} className="btn-secondary px-3 py-2 text-xs">
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
