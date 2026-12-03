import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, FileText, CreditCard, MessageSquareWarning, Download, ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-09 & F-10: Halaman Tautan Penawaran Digital.
 * Klien melihat lingkup, milestone, harga 40/40/20, lalu menyetujui online (otomatis terbit Kontrak PDF + Invoice DP) atau meminta penyesuaian.
 */
export function ProposalReviewPage() {
  const { token } = useParams();
  const { refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [signerName, setSignerName] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [revisionText, setRevisionText] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  const loadProposal = () => {
    api
      .get(`/api/leads/proposals/view/${token}`)
      .then((res) => {
        setData(res);
        setSignerName((prev) => prev || res.proposal.client_name || '');
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadProposal();
  }, [token]);

  const handleApprove = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/api/leads/proposals/${token}/approve`, {
        signer_name: signerName,
        agree_terms: agreeTerms,
      });
      setActionMessage(res.message);
      if (res.autoLoggedIn) {
        await refreshUser();
      }
      loadProposal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevision = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/api/leads/proposals/${token}/request-revision`, { feedback: revisionText });
      setActionMessage(res.message);
      setShowRevisionForm(false);
      loadProposal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (error && !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="text-slate-700">{error}</p>
        <Link to="/" className="btn-secondary mt-4">Ke Beranda</Link>
      </div>
    );
  }

  if (!data) {
    return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-500">Memuat dokumen penawaran...</div>;
  }

  const { proposal, paymentSplit, project, contract, dpInvoice } = data;
  const canRespond = ['terkirim', 'revisi_diminta'].includes(proposal.status);

  return (
    <>
      <DocumentHead title={`Penawaran ${proposal.proposal_number}`} description={`Penawaran resmi KarsaKode Studio: ${proposal.title}`} />
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-900 px-6 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-brand-300">DOKUMEN PENAWARAN RESMI • {proposal.proposal_number}</p>
                <h1 className="mt-1 text-2xl font-extrabold">{proposal.title}</h1>
              </div>
              <StatusBadge status={proposal.status} />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-300">
              <span>Kepada: <strong className="text-white">{proposal.client_name}</strong> ({proposal.client_company || proposal.client_email})</span>
              <span>Estimasi Durasi: <strong className="text-white">{proposal.duration_days} hari kerja</strong></span>
              <span>Berlaku hingga: <strong className="text-white">{formatDateID(proposal.valid_until)}</strong></span>
            </div>
          </div>

          <div className="space-y-8 p-6 sm:p-8">
            {actionMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
                {actionMessage}
              </div>
            )}

            {/* Lingkup */}
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Ringkasan Lingkup Pekerjaan</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{proposal.scope_summary}</p>
            </div>

            {/* Deliverables */}
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Deliverables Utama</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {(proposal.deliverables || []).map((item) => (
                  <li key={item} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Milestones */}
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Jadwal Milestone</h2>
              <div className="mt-3 space-y-2.5">
                {(proposal.milestones_plan || []).map((m, idx) => (
                  <div key={idx} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Milestone {idx + 1}: {m.title}</p>
                      <p className="text-xs text-slate-600">{m.description}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
                      {m.duration_days} hari
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Investment & Split */}
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-800">Total Investasi Proyek</p>
                  <p className="mt-1 tabular-nums text-3xl font-extrabold text-slate-900">{formatIDR(proposal.total_price)}</p>
                </div>
                <p className="text-xs text-slate-600 max-w-xs">
                  Pembayaran resmi via Midtrans. Pengerjaan dimulai segera setelah DP terbayar.
                </p>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500">
                    {paymentSplit.dp.percentage === 100 ? 'Pembayaran Penuh (100%)' : `1. DP (${paymentSplit.dp.percentage}%)`}
                  </p>
                  <p className="mt-1 tabular-nums text-base font-extrabold text-brand-700">{formatIDR(paymentSplit.dp.amount)}</p>
                </div>
                {paymentSplit.termin.percentage > 0 && (
                  <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500">2. Termin ({paymentSplit.termin.percentage}%)</p>
                    <p className="mt-1 tabular-nums text-base font-extrabold text-slate-900">{formatIDR(paymentSplit.termin.amount)}</p>
                  </div>
                )}
                {paymentSplit.pelunasan.percentage > 0 && (
                  <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-500">
                      {paymentSplit.termin.percentage > 0 ? '3.' : '2.'} Pelunasan ({paymentSplit.pelunasan.percentage}%)
                    </p>
                    <p className="mt-1 tabular-nums text-base font-extrabold text-slate-900">{formatIDR(paymentSplit.pelunasan.amount)}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Already Approved View */}
            {proposal.status === 'disetujui' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="h-6 w-6 text-emerald-700 shrink-0" />
                  <div className="flex-1">
                    <h3 className="text-base font-extrabold text-emerald-950">Penawaran Telah Disetujui &amp; Kontrak Resmi Terbit</h3>
                    <p className="mt-1 text-xs text-emerald-800">
                      Disetujui secara online pada {formatDateID(proposal.approved_at)}. Kontrak PDF dan Invoice DP telah masuk ke Portal Klien.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      {project && contract && (
                        <a
                          href={`/api/projects/${project.id}/contracts/${contract.id}/download`}
                          className="btn-secondary border-emerald-300 text-emerald-900 text-xs"
                        >
                          <Download className="h-4 w-4" /> Unduh Kontrak PDF ({contract.contract_number})
                        </a>
                      )}
                      {dpInvoice && (
                        <Link to="/profil?tab=tagihan" className="btn-primary text-xs">
                          <CreditCard className="h-4 w-4" /> Bayar DP via Midtrans ({formatIDR(dpInvoice.amount)})
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Approval / Revision Action Form */}
            {canRespond && (
              <div className="border-t border-slate-200 pt-6">
                {!showRevisionForm ? (
                  <form onSubmit={handleApprove} className="space-y-4">
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <FileText className="h-5 w-5 text-brand-700" />
                      Persetujuan Penawaran Online (Penerbitan Kontrak PDF Otomatis)
                    </h3>
                    <div>
                      <label className="label-field">Nama Lengkap Penyetuju (akan tercantum di Kontrak PDF) *</label>
                      <input required className="input-field" value={signerName} onChange={(e) => setSignerName(e.target.value)} />
                    </div>
                    <label className="flex items-start gap-2.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700"
                      />
                      <span>
                        Saya menyetujui lingkup pekerjaan, jadwal milestone, skema pembayaran DP/Termin/Pelunasan, serta{' '}
                        <Link to="/legal/syarat" className="font-semibold text-brand-700 underline">Syarat Layanan &amp; Kebijakan Revisi</Link>. Persetujuan ini dicatat bersama stempel waktu sebagai dasar kontrak resmi.
                      </span>
                    </label>
                    {error && <p className="text-sm text-rose-700">{error}</p>}
                    <div className="flex flex-wrap gap-3">
                      <button type="submit" disabled={submitting || !agreeTerms} className="btn-primary">
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        Setujui Penawaran &amp; Terbitkan Kontrak PDF
                      </button>
                      <button type="button" onClick={() => setShowRevisionForm(true)} className="btn-secondary">
                        <MessageSquareWarning className="h-4 w-4" /> Minta Perubahan Penawaran
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleRevision} className="space-y-4">
                    <h3 className="text-base font-extrabold text-slate-900">Minta Penyesuaian Penawaran</h3>
                    <textarea
                      required
                      rows={4}
                      className="input-field"
                      placeholder="Jelaskan bagian lingkup, harga, atau milestone yang ingin disesuaikan..."
                      value={revisionText}
                      onChange={(e) => setRevisionText(e.target.value)}
                    />
                    {error && <p className="text-sm text-rose-700">{error}</p>}
                    <div className="flex gap-3">
                      <button type="submit" disabled={submitting} className="btn-primary">Kirim Catatan Revisi</button>
                      <button type="button" onClick={() => setShowRevisionForm(false)} className="btn-secondary">Batal</button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
