import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderKanban,
  CreditCard,
  MessageSquare,
  User,
  Plus,
  Copy,
  Check,
  ArrowRight,
  Download,
  Building2,
  Clock,
  FileText,
  Gift,
  CalendarClock,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, CATEGORY_LABELS, INVOICE_TYPE_LABELS } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PaymentScheduleCard } from '../../components/ui/PaymentScheduleCard';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';
import { PortalTickets } from '../portal/PortalTickets';
import { PortalSettings } from '../portal/PortalSettings';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

const SECTION_META = {
  pesanan: {
    eyebrow: 'Akun Saya',
    title: 'Pesanan & Progres Proyek',
    desc: 'Pantau seluruh proyek yang sedang dikerjakan serta riwayat pengajuan pesanan Anda.',
    icon: FolderKanban,
  },
  tagihan: {
    eyebrow: 'Akun Saya',
    title: 'Penawaran & Tagihan',
    desc: 'Tinjau dokumen penawaran resmi, selesaikan pembayaran via Midtrans, dan unduh kwitansi PDF.',
    icon: CreditCard,
  },
  pesan: {
    eyebrow: 'Akun Saya',
    title: 'Pesan & Revisi',
    desc: 'Kirim catatan revisi atau diskusi langsung dengan tim pengerjaan proyek Anda.',
    icon: MessageSquare,
  },
  akun: {
    eyebrow: 'Akun Saya',
    title: 'Biodata & Pengaturan Akun',
    desc: 'Kelola biodata perusahaan, kode referral, kata sandi, serta hak data pribadi UU PDP.',
    icon: User,
  },
};

const TABS = [
  { id: 'pesanan', label: 'Pesanan & Progres', icon: FolderKanban },
  { id: 'tagihan', label: 'Penawaran & Tagihan', icon: CreditCard },
  { id: 'pesan', label: 'Pesan & Revisi', icon: MessageSquare },
  { id: 'akun', label: 'Biodata & Akun', icon: User },
];

/**
 * Halaman Profil Pembeli — Bersih, fokus per menu yang dipilih dari Dropdown Profil Navbar.
 */
export function UserProfilePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'pesanan';
  const activeTab = SECTION_META[rawTab] ? rawTab : 'pesanan';
  const meta = SECTION_META[activeTab];

  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  // Midtrans payment modal state
  const [payingData, setPayingData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(() => {
    api.get('/api/portal/summary').then(setData).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  const handlePayClick = async (invoiceId) => {
    try {
      const res = await api.post(`/api/billing/invoices/${invoiceId}/pay`);
      setPayingData(res);
      setModalOpen(true);
    } catch (err) {
      toast.error(err.message);
      load();
    }
  };

  const copyReferral = () => {
    if (!user?.referral_code) return;
    navigator.clipboard?.writeText(user.referral_code);
    setCopied(true);
    toast.success('Kode referral berhasil disalin!');
    setTimeout(() => setCopied(false), 1800);
  };

  const initials = (user?.name || 'U')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <DocumentHead title={`${meta.title} | Akun Saya`} />

      {/* Header Ringkas & Bersih sesuai menu yang dipilih dari Dropdown */}
      <section className="border-b border-slate-200/80 bg-[#FAF7F2]">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-700">{meta.eyebrow}</p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1F1610] sm:text-3xl">
                {meta.title}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{meta.desc}</p>
            </div>
            <Link to="/paket-harga" className="btn-primary shrink-0 px-5 py-2.5 text-xs">
              <Plus className="h-4 w-4" /> Pesan Jasa Baru
            </Link>
          </div>

          {/* Navigasi Sub-Tab Ringkas (selaras dengan item Dropdown Profil) */}
          <div className="mt-6 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              const badgeCount =
                t.id === 'tagihan'
                  ? (data?.stats?.unpaidInvoicesCount || 0) + (data?.stats?.pendingProposals || 0)
                  : t.id === 'pesan'
                  ? data?.stats?.openTickets || 0
                  : 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active ? 'text-white' : 'text-slate-600 hover:bg-white hover:text-brand-700'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="profileSectionPill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-brand-700"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{t.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {!data ? (
          <div className="card p-12 text-center text-sm text-slate-500">Memuat data akun Anda...</div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE_PREMIUM }}
            >
              {/* TAB 1: PESANAN & PROGRES PROYEK */}
              {activeTab === 'pesanan' && (() => {
                const pendingProposal = data.pendingProposals?.[0] || null;
                const unpaidInvoice = (data.invoices || []).find((i) => ['belum_dibayar', 'menunggu_pembayaran'].includes(i.status)) || null;
                const reviewProject = (data.projects || []).find((p) => p.status === 'menunggu_review') || null;
                const waitingOrders = (data.orders || []).filter((o) => o.status === 'baru');
                const otherOrders = (data.orders || []).filter((o) => o.status !== 'baru');

                return (
                <div className="space-y-8">
                  {/* Kartu Panduan "Langkah Anda Saat Ini" — 1 klik langsung ke tindakan penting */}
                  {pendingProposal ? (
                    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-300 bg-[#FAF7F2] p-5 sm:flex-row sm:items-center shadow-sm">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Perlu Persetujuan Anda</p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#1F1610]">
                          Penawaran "{pendingProposal.title}" ({formatIDR(pendingProposal.total_price)}) siap ditinjau
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Pilih pembayaran DP atau Lunas 100%, lalu setujui untuk menerbitkan Kontrak PDF otomatis.
                        </p>
                      </div>
                      <Link to={`/penawaran/${pendingProposal.share_token}`} className="btn-primary shrink-0 px-5 py-2.5 text-xs">
                        Tinjau &amp; Setujui <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : unpaidInvoice ? (
                    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50/80 p-5 sm:flex-row sm:items-center shadow-sm">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Tagihan Menunggu Pembayaran</p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#1F1610]">
                          {unpaidInvoice.description} — <span className="tabular-nums text-brand-700">{formatIDR(unpaidInvoice.amount)}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-amber-900">
                          Batas bayar: <strong>{formatDateID(unpaidInvoice.due_date)}</strong> • Bisa langsung bayar lewat Midtrans dari sini.
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button type="button" onClick={() => handlePayClick(unpaidInvoice.id)} className="btn-primary px-5 py-2.5 text-xs">
                          <CreditCard className="h-3.5 w-3.5" /> Bayar Sekarang
                        </button>
                        <button type="button" onClick={() => setTab('tagihan')} className="btn-secondary px-4 py-2.5 text-xs">
                          Lihat Semua Tagihan
                        </button>
                      </div>
                    </div>
                  ) : reviewProject ? (
                    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-300 bg-[#FAF7F2] p-5 sm:flex-row sm:items-center shadow-sm">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Hasil Pengerjaan Siap Dicek</p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#1F1610]">
                          Proyek "{reviewProject.title}" menunggu persetujuan Anda
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Periksa hasil tahap terbaru, lalu klik Setujui atau kirim catatan revisi.
                        </p>
                      </div>
                      <Link to={`/profil/proyek/${reviewProject.id}`} className="btn-primary shrink-0 px-5 py-2.5 text-xs">
                        Periksa &amp; ACC Hasil <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : waitingOrders.length > 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-[#FAF7F2] p-4 text-xs text-slate-700">
                      <p className="font-extrabold text-[#1F1610]">
                        {waitingOrders.length} pesanan baru Anda sedang ditinjau tim kami
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        Setelah tim menyetujui pesanan Anda, proyek, dokumen Kontrak PDF, dan tagihan pembayaran akan otomatis muncul di halaman ini.
                      </p>
                    </div>
                  ) : null}

                  {/* Proyek Aktif / Berjalan */}
                  <div>
                    <h2 className="text-base font-extrabold text-[#1F1610]">
                      Proyek Anda ({data.projects.length})
                    </h2>
                    {data.projects.length === 0 ? (
                      <div className="card mt-3 p-10 text-center">
                        <p className="text-sm text-slate-600">
                          Belum ada proyek yang sedang dikerjakan. Pilih paket terlebih dahulu untuk memulai pesanan baru.
                        </p>
                        <Link to="/paket-harga" className="btn-primary mt-4 text-xs">
                          Lihat Paket &amp; Harga
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        {data.projects.map((p) => {
                          const projUnpaidInv = (data.invoices || []).find(
                            (inv) => inv.project_id === p.id && ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status)
                          );
                          return (
                          <div
                            key={p.id}
                            className="card flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
                          >
                            <Link to={`/profil/proyek/${p.id}`} className="block">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-bold text-brand-700">{p.project_code}</span>
                                <StatusBadge status={p.status} />
                              </div>
                              <h3 className="mt-2 text-base font-extrabold text-[#1F1610] hover:text-brand-700">{p.title}</h3>
                              <p className="mt-1 text-xs text-slate-500">
                                {CATEGORY_LABELS[p.category] || p.category} • Nilai:{' '}
                                <strong className="tabular-nums text-slate-800">{formatIDR(p.total_value)}</strong>
                              </p>
                              <div className="mt-4">
                                <div className="flex justify-between text-xs font-semibold text-slate-700">
                                  <span>Progres Pengerjaan</span>
                                  <span className="tabular-nums">{p.progress_percent}%</span>
                                </div>
                                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                                  <div className="h-full rounded-full bg-brand-700" style={{ width: `${p.progress_percent}%` }} />
                                </div>
                              </div>
                              {p.paymentPlan && (
                                <div
                                  className={`mt-3 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[11px] ${
                                    p.paymentPlan.isFullyPaid
                                      ? 'bg-emerald-50 text-emerald-800'
                                      : 'bg-[#FAF7F2] text-[#1F1610] border border-brand-200/70'
                                  }`}
                                >
                                  {p.paymentPlan.isFullyPaid ? (
                                    <span className="font-bold">Pembayaran Lunas 100%</span>
                                  ) : p.paymentPlan.nextPayment ? (
                                    <span className="truncate">
                                      <strong className="text-brand-700">Bayar selanjutnya:</strong>{' '}
                                      {p.paymentPlan.nextPayment.shortLabel} ({formatIDR(p.paymentPlan.nextPayment.amount)})
                                      {(p.paymentPlan.nextPayment.dueDate || p.paymentPlan.nextPayment.estimatedDate)
                                        ? ` • ${formatDateID(p.paymentPlan.nextPayment.dueDate || p.paymentPlan.nextPayment.estimatedDate)}`
                                        : ''}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                            </Link>
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />Target: {formatDateID(p.target_end_date)}
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                {projUnpaidInv && (
                                  <button
                                    type="button"
                                    onClick={() => handlePayClick(projUnpaidInv.id)}
                                    className="inline-flex items-center gap-1 rounded-full bg-brand-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-brand-800"
                                  >
                                    <CreditCard className="h-3 w-3" /> Bayar
                                  </button>
                                )}
                                {p.contract && (
                                  <a
                                    href={`/api/projects/${p.id}/contracts/${p.contract.id}/download`}
                                    className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                                  >
                                    <Download className="h-3 w-3" /> Kontrak PDF
                                  </a>
                                )}
                                <Link to={`/profil/proyek/${p.id}`} className="font-bold text-brand-700 hover:underline">
                                  Pantau →
                                </Link>
                              </div>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Pesanan Menunggu Konfirmasi Tim */}
                  {waitingOrders.length > 0 && (
                    <div>
                      <h2 className="text-base font-extrabold text-[#1F1610]">
                        Pesanan Menunggu Konfirmasi ({waitingOrders.length})
                      </h2>
                      <div className="mt-3 space-y-3">
                        {waitingOrders.map((ord) => (
                          <div key={ord.id} className="card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-brand-700">{ord.lead_code}</span>
                                <StatusBadge status={ord.status} labelOverride="Menunggu Konfirmasi Tim" />
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    ord.payment_preference === 'lunas'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-[#FAF7F2] text-brand-700 border border-brand-200/70'
                                  }`}
                                >
                                  {ord.payment_preference === 'lunas' ? 'Lunas 100%' : 'Skema DP'}
                                </span>
                                <span className="text-xs text-slate-400">{formatDateID(ord.created_at)}</span>
                              </div>
                              <p className="mt-1 text-sm font-extrabold text-[#1F1610]">{ord.project_title}</p>
                              <p className="text-xs text-slate-600">
                                {ord.company_name}
                                {ord.business_field ? ` • ${ord.business_field}` : ''}
                                {ord.desired_domain ? ` • Domain: ${ord.desired_domain}` : ''}
                              </p>
                            </div>
                            {ord.estimated_min_price && (
                              <div className="shrink-0 text-left sm:text-right">
                                <p className="text-[11px] text-slate-500">Estimasi Awal</p>
                                <p className="tabular-nums text-sm font-extrabold text-[#1F1610]">
                                  {formatIDR(ord.estimated_min_price)}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Riwayat Pesanan Lainnya dilipat rapi agar tidak menduplikasi kartu Proyek di atas */}
                  {otherOrders.length > 0 && (
                    <details className="rounded-2xl border border-slate-200 bg-white p-4">
                      <summary className="cursor-pointer text-xs font-bold text-slate-600 hover:text-[#1F1610]">
                        Lihat riwayat pengajuan pesanan sebelumnya ({otherOrders.length})
                      </summary>
                      <div className="mt-3 space-y-2.5">
                        {otherOrders.map((ord) => (
                          <div key={ord.id} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-brand-700">{ord.lead_code}</span>
                                <StatusBadge
                                  status={ord.status}
                                  labelOverride={
                                    ord.status === 'penawaran'
                                      ? 'Penawaran Siap Ditinjau'
                                      : ord.status === 'menang'
                                      ? 'Masuk Pengerjaan'
                                      : ord.status === 'selesai'
                                      ? 'Pesanan Selesai'
                                      : ord.status === 'kalah'
                                      ? 'Dibatalkan'
                                      : 'Pesanan'
                                  }
                                />
                                <span className="text-xs text-slate-400">{formatDateID(ord.created_at)}</span>
                              </div>
                              <p className="mt-1 text-sm font-bold text-[#1F1610]">{ord.project_title}</p>
                            </div>
                            {ord.estimated_min_price && (
                              <p className="tabular-nums text-xs font-bold text-slate-700">{formatIDR(ord.estimated_min_price)}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
                );
              })()}

              {/* TAB 2: PENAWARAN & TAGIHAN MIDTRANS */}
              {activeTab === 'tagihan' && (
                <div className="space-y-8">
                  {/* 1. Tagihan & Pembayaran paling atas agar langsung ketemu */}
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1F1610]">
                      <CreditCard className="h-4 w-4 text-brand-700" /> Tagihan &amp; Pembayaran ({data.invoices?.length || 0})
                    </h2>
                    {!data.invoices || data.invoices.length === 0 ? (
                      <div className="card mt-3 p-6 text-center text-xs text-slate-500">Belum ada tagihan diterbitkan.</div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {data.invoices.map((inv) => {
                          const payable = ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status);
                          return (
                            <div
                              key={inv.id}
                              className={`card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
                                payable ? 'border-amber-300 bg-amber-50/30' : ''
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-brand-700">{inv.invoice_number}</span>
                                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                    {INVOICE_TYPE_LABELS[inv.invoice_type] || inv.invoice_type}
                                  </span>
                                  <StatusBadge status={inv.status} />
                                </div>
                                <p className="text-sm font-bold text-[#1F1610]">{inv.description}</p>
                                <p className="text-xs text-slate-500">
                                  Jatuh tempo: {formatDateID(inv.due_date)}
                                  {inv.paid_at ? ` • Lunas pada ${formatDateID(inv.paid_at)}` : ''}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                                <p className="tabular-nums text-lg font-extrabold text-[#1F1610]">{formatIDR(inv.amount)}</p>
                                {payable && (
                                  <button type="button" onClick={() => handlePayClick(inv.id)} className="btn-primary px-4 py-2 text-xs">
                                    <CreditCard className="h-3.5 w-3.5" /> Bayar via Midtrans
                                  </button>
                                )}
                                {inv.status === 'lunas' && (
                                  <a href={`/api/billing/invoices/${inv.id}/receipt`} className="btn-secondary px-3.5 py-2 text-xs">
                                    <Download className="h-3.5 w-3.5" /> Kwitansi PDF
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Penawaran Resmi (hanya tampil bila memang ada penawaran) */}
                  {data.proposals && data.proposals.length > 0 && (
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1F1610]">
                        <FileText className="h-4 w-4 text-brand-700" /> Penawaran Resmi ({data.proposals.length})
                      </h2>
                      <div className="mt-3 space-y-3">
                        {data.proposals.map((p) => (
                          <div key={p.id} className="card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-brand-700">{p.proposal_number}</span>
                                <StatusBadge status={p.status} />
                              </div>
                              <p className="mt-1 text-sm font-extrabold text-[#1F1610]">{p.title}</p>
                              <p className="text-xs text-slate-500">
                                Nilai: <strong className="tabular-nums text-slate-900">{formatIDR(p.total_price)}</strong> • Berlaku s/d {formatDateID(p.valid_until)}
                              </p>
                            </div>
                            <Link to={`/penawaran/${p.share_token}`} className="btn-primary shrink-0 px-4 py-2 text-xs">
                              {p.status === 'terkirim' ? 'Tinjau & Setujui' : 'Lihat Dokumen'} <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. Jadwal Pembayaran Proyek & Info Kapan Harus Bayar Selanjutnya */}
                  {data.projects?.some((p) => p.paymentPlan) && (
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1F1610]">
                        <CalendarClock className="h-4 w-4 text-brand-700" /> Jadwal Pembayaran Proyek
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Ringkasan progres pembayaran (DP bertahap vs Lunas 100%) dan kapan tahap pembayaran berikutnya dijadwalkan.
                      </p>
                      <div className="mt-3 space-y-4">
                        {data.projects
                          .filter((p) => p.paymentPlan)
                          .map((p) => (
                            <PaymentScheduleCard
                              key={p.id}
                              projectCode={p.project_code}
                              projectTitle={p.title}
                              paymentPlan={p.paymentPlan}
                              onPayInvoice={handlePayClick}
                            />
                          ))}
                      </div>
                    </div>
                  )}

                  {/* 4. Dokumen Kontrak Resmi (PDF) */}
                  {data.contracts && data.contracts.length > 0 && (
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1F1610]">
                        <FileText className="h-4 w-4 text-emerald-700" /> Dokumen Kontrak Resmi ({data.contracts.length})
                      </h2>
                      <div className="mt-3 space-y-3">
                        {data.contracts.map((c) => (
                          <div
                            key={c.id}
                            className="card flex flex-col justify-between gap-3 border-emerald-200/80 bg-emerald-50/40 p-5 sm:flex-row sm:items-center"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold text-emerald-800">{c.contract_number}</span>
                                {c.project_code && (
                                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 border border-slate-200">
                                    {c.project_code}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-sm font-extrabold text-[#1F1610]">
                                {c.project_title || 'Kontrak Kerja Sama Proyek'}
                              </p>
                              <p className="text-xs text-slate-600">
                                Disetujui pada {formatDateID(c.signed_at)}
                                {c.total_value ? ` • Nilai Kontrak: ${formatIDR(c.total_value)}` : ''}
                              </p>
                            </div>
                            <a
                              href={`/api/projects/${c.project_id}/contracts/${c.id}/download`}
                              className="btn-primary shrink-0 px-4 py-2 text-xs"
                            >
                              <Download className="h-3.5 w-3.5" /> Unduh Kontrak PDF
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PESAN & REVISI */}
              {activeTab === 'pesan' && <PortalTickets />}

              {/* TAB 4: BIODATA & AKUN (Ringkasan identitas & referral rapi di sini saja) */}
              {activeTab === 'akun' && (
                <div className="space-y-6">
                  <div className="card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-lg font-extrabold text-white">
                        {initials}
                      </div>
                      <div>
                        <p className="text-lg font-extrabold text-[#1F1610]">{user?.name}</p>
                        <p className="text-xs text-slate-500">
                          {user?.email}{user?.phone ? ` • ${user.phone}` : ''}
                        </p>
                        {user?.company_name && (
                          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200/80">
                            <Building2 className="h-3.5 w-3.5 text-brand-700" />
                            {user.company_name}
                          </p>
                        )}
                      </div>
                    </div>

                    {user?.referral_code && (
                      <button
                        type="button"
                        onClick={copyReferral}
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        title="Salin kode referral komisi 10%"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Referral: <span className="font-mono">{user.referral_code}</span>
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>

                  <PortalSettings />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      <MidtransCheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={payingData?.invoice}
        midtrans={payingData?.midtrans}
        onPaymentSuccess={load}
      />
    </>
  );
}
