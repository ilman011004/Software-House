import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Phone,
  Mail,
  MapPin,
  Globe,
  Calendar,
  Paperclip,
  FilePlus2,
  Save,
  CheckCircle2,
  ArrowRight,
  XCircle,
  MessageCircle,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../lib/api';
import { CATEGORY_LABELS, formatDateTimeID, formatIDR, PERSONA_LABELS } from '../../lib/format';
import { buildInvoiceWhatsAppMessage, buildWhatsAppUrl, getInvoicePaymentUrl } from '../../lib/invoiceActions';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

const STATUS_OPTIONS = [
  { value: 'baru', label: 'Pesanan Baru' },
  { value: 'penawaran', label: 'Penawaran Dikirim' },
  { value: 'menang', label: 'Deal / Disetujui' },
  { value: 'kalah', label: 'Dibatalkan' },
  { value: 'selesai', label: 'Pesanan Selesai' },
];

/**
 * Halaman Detail Pesanan (/admin/leads/:id) — Terpisah penuh dari daftar pesanan
 */
export function AdminLeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { settings } = useSite();
  const toast = useToast();

  const [lead, setLead] = useState(null);
  const [note, setNote] = useState('');
  const [agreedPrice, setAgreedPrice] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [copiedPayLink, setCopiedPayLink] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api
      .get(`/api/leads/admin/leads/${id}`)
      .then((d) => {
        setLead(d.lead);
        setNote(d.lead?.internal_notes || '');
        setAgreedPrice(
          d.lead?.project_value ||
            d.lead?.approved_proposal_price ||
            d.lead?.package_price ||
            ''
        );
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (status) => {
    try {
      const payload = { status };
      const needsAgreedPrice =
        status === 'menang' &&
        !lead.project_id &&
        !lead.approved_proposal_price &&
        !lead.package_price;
      if (needsAgreedPrice) {
        const amount = Number(agreedPrice);
        if (!Number.isSafeInteger(amount) || amount <= 0) {
          toast.error('Masukkan nilai final yang disepakati terlebih dahulu sebelum menyetujui pesanan.');
          return;
        }
        payload.agreed_price = amount;
      }
      setSubmittingAction(true);
      const res = await api.patch(`/api/leads/admin/leads/${id}`, payload);
      setLead((current) => ({ ...current, ...res.lead }));
      load();
      if (status === 'menang') {
        toast.success('Pesanan disetujui! Proyek, Kontrak PDF, dan Tagihan awal otomatis diterbitkan.');
      } else {
        const label = STATUS_OPTIONS.find((o) => o.value === status)?.label || status;
        toast.success(`Status pesanan diperbarui menjadi "${label}".`);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/api/leads/admin/leads/${id}`, { internal_notes: note });
      setLead(res.lead);
      toast.success('Catatan internal berhasil disimpan.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const cancelProjectOrder = async () => {
    if (!window.confirm('Batalkan pesanan dan hentikan proyek? Tagihan yang belum dibayar akan dibatalkan; proyek tetap disimpan sebagai riwayat.')) return;
    const reason = window.prompt('Tuliskan alasan pembatalan (minimal 10 karakter):');
    if (reason === null) return;
    try {
      await api.post(`/api/leads/admin/leads/${id}/cancel`, { reason });
      toast.success('Pesanan dan proyek berhasil dibatalkan.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-rose-700">{error}</p>
        <Link to="/admin/leads" className="btn-secondary mt-4 text-xs">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Pesanan
        </Link>
      </div>
    );
  }

  if (!lead) {
    return <div className="py-12 text-center text-sm text-slate-500">Memuat detail pesanan...</div>;
  }

  const waLink = `https://wa.me/${String(lead.phone || '').replace(/[^0-9]/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(
    `Halo ${lead.name}, kami telah menerima pesanan "${lead.project_title}" untuk ${lead.company_name || 'usaha Anda'}. Boleh kita diskusikan detailnya?`
  )}`;

  return (
    <div className="max-w-4xl space-y-6">
      <DocumentHead title={`Detail Pesanan ${lead.lead_code} | Dasbor Admin`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/leads" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Pesanan
        </Link>
        <span className="text-xs text-slate-500">Masuk: {formatDateTimeID(lead.created_at)}</span>
      </div>

      {/* Stepper Alur Sederhana agar posisi pesanan langsung jelas */}
      {lead.status !== 'kalah' && (
        <div className="grid grid-cols-4 gap-2 text-xs">
          {[
            { num: '1', label: 'Pesanan Masuk', done: true },
            { num: '2', label: 'Disetujui & PDF', done: Boolean(lead.project_id) || ['menang', 'selesai'].includes(lead.status) },
            { num: '3', label: 'Proyek Berjalan', done: Boolean(lead.project_id) && lead.project_status !== 'dibatalkan' },
            { num: '4', label: 'Selesai', done: lead.status === 'selesai' || lead.project_status === 'selesai' },
          ].map((s) => (
            <div
              key={s.num}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 font-bold ${
                s.done
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                  s.done ? 'bg-white text-brand-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {s.num}
              </span>
              <span className="truncate">{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Header Kartu Pesanan + Kotak Aksi Utama 1-Klik */}
      <div className="card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand-700">{lead.lead_code}</span>
              <StatusBadge
                status={lead.status}
                labelOverride={lead.status === 'selesai' ? 'Pesanan Selesai' : undefined}
              />
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {PERSONA_LABELS[lead.persona]}
              </span>
              <span className="rounded bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                {CATEGORY_LABELS[lead.service_category]}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold text-slate-900">{lead.project_title}</h1>
          </div>

          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Phone className="h-3.5 w-3.5" /> Chat WhatsApp Klien
          </a>
        </div>

        {/* Kotak Aksi Utama Kontekstual */}
        {lead.project_id ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="text-xs text-emerald-950">
                <p className="font-extrabold text-sm">
                  Pesanan Sudah Menjadi Proyek ({lead.project_code})
                </p>
                <p className="mt-0.5 text-emerald-900">
                  Nilai kontrak: <strong className="tabular-nums">{formatIDR(lead.project_value)}</strong> • Status proyek:{' '}
                  <strong className="uppercase">{String(lead.project_status || '').replace(/_/g, ' ')}</strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/admin/proyek/${lead.project_id}`} className="btn-primary px-5 py-2.5 text-xs">
                  Buka &amp; Kelola Proyek <ArrowRight className="h-4 w-4" />
                </Link>
                {lead.linked_project_count <= 1 && lead.project_status !== 'dibatalkan' && lead.status !== 'selesai' && (
                  <button
                    type="button"
                    onClick={cancelProjectOrder}
                    className="btn-secondary px-3.5 py-2.5 text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    Batalkan Proyek
                  </button>
                )}
              </div>
            </div>

            {lead.open_invoice_token && (
              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs sm:flex-row sm:items-center">
                <div>
                  <p className="font-bold text-slate-900">
                    Tagihan Aktif: <span className="font-mono text-brand-700">{lead.open_invoice_number}</span> •{' '}
                    <span className="tabular-nums">{formatIDR(lead.open_invoice_amount)}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Kirim link bayar ke WhatsApp klien agar klien bisa langsung bayar tanpa login.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <a
                    href={buildWhatsAppUrl(
                      lead.phone,
                      buildInvoiceWhatsAppMessage({
                        brandName: settings.brand_name,
                        clientName: lead.name,
                        invoice: {
                          invoice_number: lead.open_invoice_number,
                          invoice_type: lead.payment_preference === 'lunas' ? 'paket' : 'dp',
                          description: lead.open_invoice_description || lead.project_title,
                          amount: lead.open_invoice_amount,
                          due_date: lead.open_invoice_due_date,
                        },
                        paymentUrl: getInvoicePaymentUrl(lead.open_invoice_token),
                      })
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Kirim Tagihan ke WA
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(getInvoicePaymentUrl(lead.open_invoice_token));
                      setCopiedPayLink(true);
                      toast.success('Link bayar disalin!');
                      setTimeout(() => setCopiedPayLink(false), 1800);
                    }}
                    className="btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    {copiedPayLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedPayLink ? 'Tersalin' : 'Salin Link'}
                  </button>
                  <a
                    href={`/bayar/${lead.open_invoice_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary px-2.5 py-1.5 text-[11px]"
                    title="Tes halaman bayar klien"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        ) : lead.status === 'kalah' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <p className="font-semibold text-slate-600">Pesanan ini berstatus Dibatalkan.</p>
            <button type="button" onClick={() => handleStatusChange('baru')} className="btn-secondary px-4 py-2 text-xs">
              Buka Kembali Pesanan
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-brand-200 bg-[#FAF7F2] p-5 space-y-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Langkah Berikutnya (Pilih 1 Aksi)</p>
              <p className="mt-1 text-xs text-slate-600">
                Klik <strong>Setujui &amp; Mulai Proyek</strong> agar Proyek, Kontrak PDF, dan Tagihan awal ({lead.payment_preference === 'lunas' ? 'Lunas 100%' : 'DP 40%'}) langsung terbit ke akun klien. Atau kirim Penawaran dulu jika perlu rincian khusus.
              </p>
            </div>

            {!lead.approved_proposal_price && !lead.package_price && (
              <div className="max-w-sm">
                <label className="mb-1 block text-xs font-bold text-[#1F1610]">
                  Harga Kesepakatan Final (IDR) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className="input-field py-2 text-sm font-bold tabular-nums"
                  value={agreedPrice}
                  onChange={(e) => setAgreedPrice(e.target.value)}
                  placeholder={lead.estimated_min_price ? `Estimasi: ${lead.estimated_min_price}` : 'Contoh: 15000000'}
                />
                {lead.estimated_min_price && (
                  <button
                    type="button"
                    onClick={() => setAgreedPrice(String(lead.estimated_min_price))}
                    className="mt-1 text-[11px] font-bold text-brand-700 hover:underline"
                  >
                    Gunakan estimasi awal ({formatIDR(lead.estimated_min_price)})
                  </button>
                )}
              </div>
            )}

            {lead.package_price && (
              <p className="text-xs font-semibold text-slate-700">
                Nilai kontrak otomatis mengikuti paket dipilih: <strong className="tabular-nums text-brand-800">{formatIDR(lead.package_price)}</strong>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => handleStatusChange('menang')}
                className="btn-primary px-5 py-2.5 text-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submittingAction ? 'Memproses...' : 'Setujui & Mulai Proyek'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/penawaran/baru', { state: { fromLead: lead } })}
                className="btn-secondary px-4 py-2.5 text-xs"
              >
                <FilePlus2 className="h-4 w-4" /> Kirim Penawaran Dulu (Opsional)
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => {
                  if (window.confirm('Tandai pesanan ini sebagai dibatalkan?')) handleStatusChange('kalah');
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                <XCircle className="h-4 w-4" /> Tolak / Batal
              </button>
            </div>
          </div>
        )}

        {lead.linked_project_count > 1 && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            Ada beberapa proyek yang terhubung ke pesanan ini. Pembatalan otomatis diblokir sampai relasinya ditinjau.
          </div>
        )}
      </div>

      {/* 1. Biodata Perusahaan / Pemesan */}
      <div className="card p-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
          1. Biodata Pemesan &amp; Perusahaan / Usaha
        </h2>
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Building2 className="h-3.5 w-3.5 text-brand-700" /> Nama PT / Usaha</p>
            <p className="mt-1 font-bold text-slate-900">{lead.company_name || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Briefcase className="h-3.5 w-3.5 text-slate-400" /> Nama PIC &amp; Bidang</p>
            <p className="mt-1 font-bold text-slate-900">{lead.name}{lead.business_field ? ` • ${lead.business_field}` : ''}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Phone className="h-3.5 w-3.5 text-emerald-600" /> Nomor WhatsApp</p>
            <p className="mt-1 font-mono font-bold text-slate-900">{lead.phone}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Mail className="h-3.5 w-3.5 text-slate-400" /> Email</p>
            <p className="mt-1 font-semibold text-slate-900 break-all">{lead.email}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><MapPin className="h-3.5 w-3.5 text-slate-400" /> Kota / Lokasi</p>
            <p className="mt-1 font-semibold text-slate-900">{lead.city || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Globe className="h-3.5 w-3.5 text-brand-700" /> Domain Diinginkan</p>
            <p className="mt-1 font-mono font-bold text-brand-700">{lead.desired_domain || '-'}</p>
          </div>
        </div>
      </div>

      {/* 2. Spesifikasi Web & Kebutuhan */}
      <div className="card p-6 space-y-5">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
          2. Detail Website / Aplikasi yang Diinginkan
        </h2>

        <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-4">
          <div>
            <p className="text-slate-500">Paket / Layanan Dipilih</p>
            <p className="mt-1 font-bold text-slate-900">{lead.package_slug || CATEGORY_LABELS[lead.service_category]}</p>
          </div>
          <div>
            <p className="text-slate-500">Preferensi Pembayaran</p>
            <p className="mt-1">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  lead.payment_preference === 'lunas'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-brand-100 text-brand-800'
                }`}
              >
                {lead.payment_preference === 'lunas' ? 'Langsung Lunas (100%)' : 'Bayar DP Dulu (Bertahap)'}
              </span>
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-slate-500"><Calendar className="h-3.5 w-3.5" /> Target Selesai</p>
            <p className="mt-1 font-bold text-slate-900">{lead.target_deadline || 'Fleksibel'}</p>
          </div>
          <div>
            <p className="text-slate-500">Estimasi Harga / Anggaran</p>
            <p className="mt-1 tabular-nums font-extrabold text-emerald-700">
              {lead.estimated_min_price
                ? `${formatIDR(lead.estimated_min_price)} – ${formatIDR(lead.estimated_max_price)}`
                : lead.budget_range || '-'}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-slate-700">Deskripsi Kebutuhan &amp; Referensi dari Pembeli:</p>
          <div className="mt-2 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
            {lead.requirements}
          </div>
        </div>

        {Array.isArray(lead.features_selected) && lead.features_selected.length > 0 && (
          <div>
            <p className="text-xs font-bold text-slate-700">Fitur Tambahan yang Dicentang:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {lead.features_selected.map((f) => (
                <span key={f} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs text-slate-800">
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        {lead.attachment_name && (
          <div>
            <p className="text-xs font-bold text-slate-700">Lampiran File (Logo / Dokumen):</p>
            <a
              href={`/api/leads/admin/leads/${lead.id}/attachment`}
              className="mt-2 inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100"
            >
              <Paperclip className="h-4 w-4" /> Unduh Lampiran: {lead.attachment_name}
            </a>
          </div>
        )}
      </div>

      {/* 3. Catatan Internal Admin */}
      <form onSubmit={handleSaveNote} className="card p-6 space-y-3">
        <label className="text-sm font-extrabold text-slate-900">Catatan Follow-Up Internal (Khusus Admin)</label>
        <textarea
          rows={3}
          className="input-field text-sm"
          placeholder="Catat hasil diskusi WhatsApp, kesepakatan harga, atau jadwal meeting..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button type="submit" className="btn-secondary text-xs">
          <Save className="h-4 w-4" /> Simpan Catatan
        </button>
      </form>
    </div>
  );
}
