import { CalendarClock, CheckCircle2, Clock, CreditCard, Wallet } from 'lucide-react';
import { formatDateID, formatIDR } from '../../lib/format';

/**
 * Kartu Jadwal Pembayaran Proyek — menampilkan skema DP vs Lunas 100%,
 * status tiap tahap, dan secara jelas memberi tahu KAPAN klien harus membayar selanjutnya.
 */
export function PaymentScheduleCard({ projectTitle, projectCode, paymentPlan, onPayInvoice, compact = false }) {
  if (!paymentPlan) return null;

  const {
    isFullUpfront,
    totalValue,
    paidTotal,
    remainingAmount,
    isFullyPaid,
    stages = [],
    nextPayment,
  } = paymentPlan;

  const paidPercent = totalValue > 0 ? Math.min(100, Math.round((paidTotal / totalValue) * 100)) : 0;

  return (
    <div className="card overflow-hidden border-brand-200/80">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#FAF7F2] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {projectCode && <span className="font-mono text-xs font-bold text-brand-700">{projectCode}</span>}
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isFullUpfront
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-brand-100 text-brand-800'
              }`}
            >
              {isFullUpfront ? 'Skema Langsung Lunas (100%)' : 'Skema DP / Bertahap'}
            </span>
          </div>
          {projectTitle && <h3 className="mt-1 text-sm font-extrabold text-[#1F1610]">{projectTitle}</h3>}
        </div>

        <div className="text-left sm:text-right text-xs">
          <p className="text-slate-500">
            Sudah Dibayar:{' '}
            <strong className="tabular-nums text-emerald-700">{formatIDR(paidTotal)}</strong>
            <span className="text-slate-400"> / {formatIDR(totalValue)}</span>
          </p>
          {!isFullyPaid && (
            <p className="mt-0.5 text-slate-600">
              Sisa Pembayaran: <strong className="tabular-nums text-[#1F1610]">{formatIDR(remainingAmount)}</strong>
            </p>
          )}
        </div>
      </div>

      <div className={`space-y-4 ${compact ? 'p-4' : 'p-5'}`}>
        {/* Progress Bar Pembayaran */}
        <div>
          <div className="flex justify-between text-[11px] font-semibold text-slate-600">
            <span>Progres Pembayaran</span>
            <span className="tabular-nums font-bold text-brand-700">{paidPercent}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${isFullyPaid ? 'bg-emerald-600' : 'bg-brand-700'}`}
              style={{ width: `${paidPercent}%` }}
            />
          </div>
        </div>

        {/* Highlight Info: Lunas 100% ATAU Kapan Harus Bayar Selanjutnya */}
        {isFullyPaid ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-extrabold">Pembayaran Proyek Sudah Lunas 100%</p>
              <p className="mt-0.5 text-emerald-800">
                Tidak ada tagihan termin atau pelunasan lanjutan untuk proyek ini.
              </p>
            </div>
          </div>
        ) : nextPayment ? (
          <div
            className={`rounded-xl border p-4 text-xs ${
              nextPayment.status === 'tagihan_terbit'
                ? 'border-amber-300 bg-amber-50/80 text-amber-950'
                : 'border-brand-200 bg-[#FAF7F2] text-[#1F1610]'
            }`}
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <CalendarClock
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    nextPayment.status === 'tagihan_terbit' ? 'text-amber-700' : 'text-brand-700'
                  }`}
                />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                    {nextPayment.status === 'tagihan_terbit'
                      ? 'Tagihan Aktif — Siap Dibayar Sekarang'
                      : 'Kapan Harus Bayar Selanjutnya'}
                  </p>
                  <p className="text-sm font-extrabold text-[#1F1610]">
                    {nextPayment.label} —{' '}
                    <span className="tabular-nums text-brand-700">{formatIDR(nextPayment.amount)}</span>
                  </p>
                  <p className="leading-relaxed text-slate-700">
                    {nextPayment.whenText}
                    {(nextPayment.dueDate || nextPayment.estimatedDate) && (
                      <>
                        {' '}
                        <strong className="text-[#1F1610]">
                          ({nextPayment.status === 'tagihan_terbit' ? 'Batas bayar: ' : 'Estimasi tanggal: '}
                          {formatDateID(nextPayment.dueDate || nextPayment.estimatedDate)})
                        </strong>
                      </>
                    )}
                  </p>
                  {nextPayment.status === 'terjadwal' && (
                    <p className="text-[11px] text-slate-500">
                      Invoice akan diterbitkan &amp; dikirim ke email/WhatsApp Anda saat tahap tersebut tercapai (masa jatuh tempo 7 hari).
                    </p>
                  )}
                </div>
              </div>

              {nextPayment.status === 'tagihan_terbit' && nextPayment.invoiceId && onPayInvoice && (
                <button
                  type="button"
                  onClick={() => onPayInvoice(nextPayment.invoiceId)}
                  className="btn-primary shrink-0 px-4 py-2 text-xs"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Bayar Sekarang
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* Rincian Semua Tahap Pembayaran */}
        {stages.length > 0 && (
          <div className="grid gap-2.5 sm:grid-cols-3">
            {stages.map((st) => {
              const isPaid = st.status === 'lunas';
              const isIssued = st.status === 'tagihan_terbit';
              return (
                <div
                  key={st.key}
                  className={`rounded-xl border p-3 text-xs ${
                    isPaid
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : isIssued
                      ? 'border-amber-300 bg-amber-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-800">{st.shortLabel}</span>
                    {isPaid ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Lunas
                      </span>
                    ) : isIssued ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <Wallet className="h-3 w-3" /> Tagihan Terbit
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        <Clock className="h-3 w-3" /> Terjadwal
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 tabular-nums text-sm font-extrabold text-[#1F1610]">{formatIDR(st.amount)}</p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">
                    {isPaid && st.paidAt
                      ? `Dibayar ${formatDateID(st.paidAt)}`
                      : isIssued && st.dueDate
                      ? `Jatuh tempo ${formatDateID(st.dueDate)}`
                      : st.estimatedDate
                      ? `Estimasi: ${formatDateID(st.estimatedDate)}`
                      : st.whenText}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
