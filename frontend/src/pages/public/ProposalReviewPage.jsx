import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, FileText, CreditCard, MessageSquareWarning, Download, ShieldCheck, Loader2, CalendarClock, Wallet, MessageCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-09 & F-10: Halaman Tautan Penawaran Digital.
 * Klien melihat lingkup, milestone, harga 40/40/20, lalu menyetujui online (otomatis terbit Kontrak PDF + Invoice DP) atau meminta penyesuaian.
 */
export function ProposalReviewPage() {
  const { token } = useParams();
  const { refreshUser } = useAuth();
  const { settings } = useSite();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [signerName, setSignerName] = useState('');
  const [paymentMode, setPaymentMode] = useState('dp');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [revisionText, setRevisionText] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [payingData, setPayingData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const handlePayDirect = async (invoice) => {
    setError('');
    try {
      const endpoint = invoice?.public_token
        ? `/api/billing/public/${invoice.public_token}/pay`
        : `/api/billing/invoices/${invoice.id}/pay`;
      const res = await api.post(endpoint);
      setPayingData({ ...res, publicToken: invoice?.public_token || null });
      setModalOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const loadProposal = () => {
    api
      .get(`/api/leads/proposals/view/${token}`)
      .then((res) => {
        setData(res);
        setSignerName((prev) => prev || res.proposal.client_name || '');
        setPaymentMode(Number(res.proposal.dp_percentage) >= 100 ? 'lunas' : 'dp');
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
        payment_mode: paymentMode,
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

  const { proposal, paymentSplit, activeSchedule, dpSchedule, lunasSchedule, project, contract, dpInvoice } = data;
  const canRespond = ['terkirim', 'revisi_diminta'].includes(proposal.status);
  const selectedSchedule = canRespond
    ? paymentMode === 'lunas'
      ? lunasSchedule || activeSchedule
      : dpSchedule || activeSchedule
    : activeSchedule;
  const displayedSplit = selectedSchedule?.split || paymentSplit;
  const isChosenLunas = selectedSchedule?.mode === 'lunas' || displayedSplit.dp.percentage >= 100;
  const dpFirstAmount = dpSchedule?.stages?.[0]?.amount ?? paymentSplit.dp.amount;
  const dpFirstPct = dpSchedule?.stages?.[0]?.percentage ?? paymentSplit.dp.percentage;
  const nextAfterDp = selectedSchedule?.nextAfterFirst || null;

  return (
    <>
      <DocumentHead title={`Penawaran ${proposal.proposal_number}`} description={`Penawaran resmi UlinOde: ${proposal.title}`} />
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

            {/* Investment & Payment Mode Selector (DP vs Langsung Lunas 100%) */}
            <div className="rounded-2xl border border-brand-200 bg-[#FAF7F2] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-800">Total Investasi Proyek</p>
                  <p className="mt-1 tabular-nums text-3xl font-extrabold text-[#1F1610]">{formatIDR(proposal.total_price)}</p>
                </div>
                <p className="text-xs text-slate-600 max-w-xs">
                  Pengerjaan dimulai setelah penawaran disetujui. Tagihan awal tetap harus dibayar sesuai tenggat melalui Midtrans.
                </p>
              </div>

              {canRespond && (
                <div className="space-y-2.5 border-t border-brand-200/70 pt-4">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1F1610]">
                    <Wallet className="h-4 w-4 text-brand-700" /> Pilih Cara Pembayaran Anda:
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('dp')}
                      className={`rounded-xl border p-4 text-left transition ${
                        paymentMode === 'dp'
                          ? 'border-brand-700 bg-white ring-2 ring-brand-200 shadow-sm'
                          : 'border-slate-200 bg-white/70 hover:border-brand-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1F1610]">Bayar DP Dulu (Bertahap)</span>
                        <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                          DP {dpFirstPct}%
                        </span>
                      </div>
                      <p className="mt-1.5 tabular-nums text-lg font-extrabold text-brand-700">
                        {formatIDR(dpFirstAmount)}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Proyek dimulai setelah penawaran disetujui; DP dan pembayaran berikutnya tetap mengikuti jadwal milestone.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMode('lunas')}
                      className={`rounded-xl border p-4 text-left transition ${
                        paymentMode === 'lunas'
                          ? 'border-emerald-700 bg-white ring-2 ring-emerald-200 shadow-sm'
                          : 'border-slate-200 bg-white/70 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1F1610]">Bayar Langsung Lunas</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          100% Sekaligus
                        </span>
                      </div>
                      <p className="mt-1.5 tabular-nums text-lg font-extrabold text-emerald-700">
                        {formatIDR(proposal.total_price)}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        1x pembayaran penuh lewat Midtrans — langsung lunas tanpa tagihan termin atau pelunasan lagi.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {/* Rincian & Jadwal Kapan Harus Bayar Selanjutnya */}
              <div className="space-y-3 border-t border-brand-200/70 pt-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#1F1610]">
                  <CalendarClock className="h-4 w-4 text-brand-700" />
                  {isChosenLunas
                    ? 'Rincian Pembayaran Penuh (Lunas 100%)'
                    : 'Jadwal Pembayaran & Kapan Harus Bayar Selanjutnya'}
                </p>

                <div className="space-y-2.5">
                  {(selectedSchedule?.stages || []).map((st) => (
                    <div
                      key={st.key}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-800">
                            TAHAP {st.stepNumber}
                          </span>
                          <p className="text-sm font-extrabold text-[#1F1610]">{st.label}</p>
                        </div>
                        <p className="text-xs font-semibold text-slate-700">
                          Kapan bayar: {st.whenText}
                          {st.estimatedDate && (
                            <span className="text-brand-700"> (Estimasi: {formatDateID(st.estimatedDate)})</span>
                          )}
                        </p>
                        {st.detailText && <p className="text-[11px] text-slate-500">{st.detailText}</p>}
                      </div>
                      <div className="shrink-0 text-left sm:text-right">
                        <p className="tabular-nums text-base font-extrabold text-brand-700">{formatIDR(st.amount)}</p>
                        <p className="text-[11px] font-semibold text-slate-500">{st.percentage}% dari total</p>
                      </div>
                    </div>
                  ))}
                </div>

                {!isChosenLunas && nextAfterDp && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
                    <strong>Info Bayar Selanjutnya setelah DP:</strong> Setelah DP ({formatIDR(displayedSplit.dp.amount)}) lunas dan proyek berjalan, pembayaran berikutnya yaitu{' '}
                    <strong>{nextAfterDp.label} sebesar {formatIDR(nextAfterDp.amount)}</strong> dijadwalkan{' '}
                    <strong>{nextAfterDp.whenText}</strong> (perkiraan tanggal <strong>{formatDateID(nextAfterDp.estimatedDate)}</strong>).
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
                      Disetujui secara online pada {formatDateID(proposal.approved_at)} dengan skema{' '}
                      <strong>{isChosenLunas ? 'Langsung Lunas (100%)' : `DP ${proposal.dp_percentage}% (Bertahap)`}</strong>.
                      Unduh Kontrak PDF di bawah ini atau selesaikan pembayaran langsung lewat Midtrans / WhatsApp tim kami.
                    </p>
                    {!isChosenLunas && nextAfterDp && (
                      <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs text-emerald-950 border border-emerald-200">
                        <strong>Jadwal bayar berikutnya setelah DP:</strong> {nextAfterDp.label} ({formatIDR(nextAfterDp.amount)}) — {nextAfterDp.whenText} (estimasi {formatDateID(nextAfterDp.estimatedDate)}).
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3">
                      {project && contract && (
                        <a
                          href={`/api/projects/${project.id}/contracts/${contract.id}/download`}
                          className="btn-secondary border-emerald-300 text-emerald-900 text-xs"
                        >
                          <Download className="h-4 w-4" /> Unduh Kontrak PDF ({contract.contract_number})
                        </a>
                      )}
                      {dpInvoice && ['belum_dibayar', 'menunggu_pembayaran'].includes(dpInvoice.status) && (
                        <button type="button" onClick={() => handlePayDirect(dpInvoice)} className="btn-primary text-xs">
                          <CreditCard className="h-4 w-4" />{' '}
                          {isChosenLunas || dpInvoice.invoice_type === 'paket'
                            ? `Bayar Lunas via Midtrans (${formatIDR(dpInvoice.amount)})`
                            : `Bayar DP via Midtrans (${formatIDR(dpInvoice.amount)})`}
                        </button>
                      )}
                      <a
                        href={`https://wa.me/${String(settings.whatsapp_number || '6285349994825').replace(/[^0-9]/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(
                          `Halo ${settings.brand_name}, saya sudah menyetujui penawaran ${proposal.proposal_number} (${proposal.title}). Mohon koordinasi selanjutnya ya.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" /> Konfirmasi via WhatsApp
                      </a>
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
                        {isChosenLunas
                          ? 'Setujui & Terbitkan Tagihan Lunas (100%)'
                          : `Setujui & Terbitkan Tagihan DP (${displayedSplit.dp.percentage}%)`}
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
      <MidtransCheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={payingData?.invoice}
        midtrans={payingData?.midtrans}
        simulateEndpoint={
          payingData?.publicToken
            ? `/api/billing/public/${payingData.publicToken}/simulate-payment`
            : '/api/billing/simulate-midtrans-payment'
        }
        onPaymentSuccess={loadProposal}
      />
    </>
  );
}
