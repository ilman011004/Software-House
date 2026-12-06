import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw, Download, FileText, Upload, Star, CreditCard, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, INVOICE_TYPE_LABELS } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PaymentScheduleCard } from '../../components/ui/PaymentScheduleCard';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-10, F-14, F-15, F-22: Detail Proyek Portal Klien
 * - Progres & jadwal milestone
 * - Setujui milestone atau minta revisi dengan catatan
 * - Unduh Kontrak PDF resmi & file proyek terproteksi (UU PDP)
 * - Beri rating & ulasan setelah serah terima
 */
export function PortalProjectDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isNewlyPaid = searchParams.get('baru') === '1';
  const [data, setData] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  // Post-handover rating form (F-22)
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [payingData, setPayingData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(() => {
    api
      .get(`/api/projects/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);

  const handlePayInvoice = async (invoiceId) => {
    setError('');
    try {
      const res = await api.post(`/api/billing/invoices/${invoiceId}/pay`);
      setPayingData(res);
      setModalOpen(true);
    } catch (err) {
      setError(err.message);
      load();
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const handleMilestoneDecision = async (milestoneId, decision) => {
    setError('');
    setMsg('');
    try {
      const res = await api.post(`/api/projects/${id}/milestones/${milestoneId}/review`, {
        decision,
        feedback,
      });
      setMsg(res.message);
      setReviewingId(null);
      setFeedback('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'dokumen');
      await api.upload(`/api/projects/${id}/files`, fd);
      setMsg('Berkas berhasil diunggah ke ruang proyek aman.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitTestimonial = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post(`/api/portal/projects/${id}/review`, { rating, quote });
      setMsg(res.message);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">{error || 'Memuat detail proyek...'}</div>;
  }

  const { project, milestones, files, contracts, invoices, paymentPlan, testimonial } = data;
  const awaitingApprovalMs = milestones.filter((m) => m.status === 'menunggu_persetujuan');
  const unpaidInvoice = invoices.find((inv) => ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <DocumentHead title={`${project.title} | Profil Saya`} />

      <Link to="/profil" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Kembali ke Profil &amp; Pesanan Saya
      </Link>

      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">{msg}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div>}

      {/* Kartu Tindakan Prioritas Klien (langsung jelas apa yang perlu dilakukan) */}
      {(awaitingApprovalMs.length > 0 || unpaidInvoice) && (
        <div className="rounded-2xl border border-brand-300 bg-[#FAF7F2] p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Langkah Berikutnya untuk Anda</p>
              {awaitingApprovalMs.length > 0 ? (
                <>
                  <p className="text-sm font-extrabold text-[#1F1610]">
                    {awaitingApprovalMs.length} tahap hasil pengerjaan siap Anda periksa &amp; setujui
                  </p>
                  <p className="text-xs text-slate-600">
                    Cek tahap <strong>"{awaitingApprovalMs[0].title}"</strong> di bawah, lalu klik <strong>Setujui Tahap Ini</strong> atau <strong>Minta Revisi</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-extrabold text-[#1F1610]">
                    Tagihan {INVOICE_TYPE_LABELS[unpaidInvoice.invoice_type] || unpaidInvoice.invoice_type} siap dibayar ({formatIDR(unpaidInvoice.amount)})
                  </p>
                  <p className="text-xs text-slate-600">
                    Batas pembayaran: <strong>{formatDateID(unpaidInvoice.due_date)}</strong> • Pembayaran aman via Midtrans (QRIS, VA, E-Wallet, Kartu).
                  </p>
                </>
              )}
            </div>
            {unpaidInvoice && (
              <button
                type="button"
                onClick={() => handlePayInvoice(unpaidInvoice.id)}
                className="btn-primary shrink-0 px-5 py-2.5 text-xs"
              >
                <CreditCard className="h-4 w-4" /> Bayar via Midtrans
              </button>
            )}
          </div>
        </div>
      )}

      {/* Onboarding Panduan Langkah Selanjutnya setelah Checkout / DP Lunas */}
      {(isNewlyPaid || (project.status === 'berjalan' && project.progress_percent <= 15)) && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 text-emerald-950">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div className="space-y-2 text-xs">
              <p className="text-sm font-extrabold text-emerald-950">
                Pembayaran Berhasil &amp; Proyek Anda Sudah Dimulai! Ini 3 Langkah Selanjutnya:
              </p>
              <ol className="list-decimal pl-4 space-y-1 text-emerald-900">
                <li><strong>Kirim Materi Awal:</strong> Unggah logo, foto produk, atau dokumen profil usaha lewat tombol <em>Unggah File</em> di bawah (tim kami juga akan menghubungi Anda via WhatsApp/Email).</li>
                <li><strong>Pantau Pengerjaan:</strong> Tim kami akan mengerjakan setiap tahap di daftar <em>Milestone</em> di bawah ini dan mengabari Anda saat preview website siap dicek.</li>
                <li><strong>Cek Hasil &amp; ACC / Revisi:</strong> Jika sudah sesuai, klik <em>Setujui Milestone</em>. Jika ada yang ingin diubah, klik <em>Minta Revisi</em> atau buka menu <em>Tiket Revisi</em>.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Project Header Card */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold text-brand-700">{project.project_code}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{project.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{project.description}</p>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4 text-xs">
          <div>
            <p className="text-slate-500">Nilai Proyek</p>
            <p className="mt-0.5 tabular-nums font-bold text-slate-900 text-sm">{formatIDR(project.total_value)}</p>
          </div>
          <div>
            <p className="text-slate-500">Project Manager</p>
            <p className="mt-0.5 font-bold text-slate-900">{project.pm_name || 'Tim PM UlinOde'}</p>
          </div>
          <div>
            <p className="text-slate-500">Mulai — Target Selesai</p>
            <p className="mt-0.5 font-bold text-slate-900">{formatDateID(project.start_date)} — {formatDateID(project.target_end_date)}</p>
          </div>
          <div>
            <p className="text-slate-500">Progres</p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${project.progress_percent}%` }} />
              </div>
              <span className="font-bold text-brand-700">{project.progress_percent}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tahapan Pengerjaan (F-14, F-15) */}
      <div className="card p-6">
        <h3 className="text-base font-extrabold text-slate-900">Tahapan Pengerjaan &amp; Persetujuan</h3>
        <p className="mt-1 text-xs text-slate-500">
          Periksa hasil tiap tahap yang telah dikirim tim, lalu klik Setujui jika sudah sesuai atau Minta Revisi jika ada perubahan.
        </p>

        <div className="mt-5 space-y-4">
          {milestones.map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-slate-400">TAHAP {m.order_index}</span>
                  <h4 className="text-sm font-extrabold text-slate-900">{m.title}</h4>
                  <p className="mt-1 text-xs text-slate-600">{m.description}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>

              {m.deliverables_note && (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <strong className="text-slate-900">Update dari Tim:</strong> {m.deliverables_note}
                </div>
              )}

              {m.client_feedback && (
                <div className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Catatan Revisi Anda:</strong> {m.client_feedback}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Estimasi selesai: {formatDateID(m.due_date)} • Revisi: {m.revision_count}x</span>
                {m.status === 'menunggu_persetujuan' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleMilestoneDecision(m.id, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Setujui Tahap Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewingId(reviewingId === m.id ? null : m.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Minta Revisi
                    </button>
                  </div>
                )}
              </div>

              {reviewingId === m.id && (
                <div className="mt-3 border-t border-slate-100 pt-3 space-y-2">
                  <textarea
                    rows={3}
                    className="input-field text-xs"
                    placeholder="Tuliskan poin revisi yang diperlukan secara spesifik..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleMilestoneDecision(m.id, 'request_revision')}
                      className="btn-primary px-3.5 py-1.5 text-xs"
                    >
                      Kirim Catatan Revisi
                    </button>
                    <button type="button" onClick={() => setReviewingId(null)} className="btn-secondary px-3 py-1.5 text-xs">
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Jadwal Pembayaran Proyek & Info Kapan Bayar Selanjutnya */}
      {paymentPlan && (
        <PaymentScheduleCard
          projectCode={project.project_code}
          projectTitle="Jadwal Pembayaran & Kapan Harus Bayar Selanjutnya"
          paymentPlan={paymentPlan}
          onPayInvoice={handlePayInvoice}
          compact
        />
      )}

      {/* Contracts + Files + Invoices Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Contracts & Files */}
        <div className="card p-6 space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Kontrak PDF &amp; File Proyek</h3>
            <p className="text-xs text-slate-500">Terproteksi UU PDP — hanya dapat diakses pemilik proyek &amp; tim ditugaskan.</p>
          </div>

          {contracts.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Dokumen Kontrak Resmi</p>
              {contracts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    <div>
                      <p className="font-mono text-xs font-bold text-emerald-950">{c.contract_number}</p>
                      <p className="text-[11px] text-emerald-800">Disetujui {formatDateID(c.signed_at)}</p>
                    </div>
                  </div>
                  <a href={`/api/projects/${project.id}/contracts/${c.id}/download`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Berkas &amp; Deliverables ({files.length})</p>
              <label className="cursor-pointer text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
                <Upload className="h-3.5 w-3.5" /> {uploading ? 'Mengunggah...' : 'Unggah File'}
                <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            </div>
            <div className="mt-2 space-y-2">
              {files.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada file terunggah.</p>
              ) : (
                files.map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{f.file_name}</p>
                      <p className="text-[11px] text-slate-500">{f.category} • {formatDateID(f.created_at)}</p>
                    </div>
                    <a href={`/api/projects/${project.id}/files/${f.id}/download`} className="btn-secondary px-2.5 py-1.5 text-xs shrink-0">
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Project Invoices */}
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">Tagihan Proyek</h3>
            <Link to="/profil?tab=tagihan" className="text-xs font-bold text-brand-700 hover:underline">Buka Halaman Pembayaran →</Link>
          </div>
          <div className="mt-4 space-y-3">
            {invoices.map((inv) => (
              <div key={inv.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-700">{inv.invoice_number}</span>
                  <StatusBadge status={inv.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600">{INVOICE_TYPE_LABELS[inv.invoice_type]} — {inv.description}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="tabular-nums text-sm font-extrabold text-slate-900">{formatIDR(inv.amount)}</span>
                  {['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status) ? (
                    <button
                      type="button"
                      onClick={() => handlePayInvoice(inv.id)}
                      className="btn-primary px-3.5 py-1.5 text-xs"
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Bayar Sekarang
                    </button>
                  ) : inv.status === 'lunas' ? (
                    <a
                      href={`/api/billing/invoices/${inv.id}/receipt`}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Kwitansi PDF
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* F-22: Post-handover Testimonial & Rating */}
      {['serah_terima', 'selesai'].includes(project.status) && (
        <div className="card p-6">
          <h3 className="text-base font-extrabold text-slate-900">Rating &amp; Ulasan Proyek</h3>
          {testimonial ? (
            <div className="mt-3 rounded-xl bg-amber-50/70 border border-amber-200 p-4">
              <div className="flex gap-1 text-amber-500">
                {Array.from({ length: testimonial.rating }).map((_, idx) => (
                  <Star key={idx} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-800">“{testimonial.quote}”</p>
            </div>
          ) : (
            <form onSubmit={handleSubmitTestimonial} className="mt-4 space-y-4">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`p-1 ${star <= rating ? 'text-amber-500' : 'text-slate-300'}`}
                  >
                    <Star className="h-6 w-6 fill-current" />
                  </button>
                ))}
                <span className="text-xs font-semibold text-slate-600">{rating} / 5 Bintang</span>
              </div>
              <textarea
                required
                rows={3}
                className="input-field"
                placeholder="Bagaimana pengalaman Anda bekerja sama dengan tim UlinOde?"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
              />
              <button type="submit" className="btn-primary">Kirim Ulasan</button>
            </form>
          )}
        </div>
      )}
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
