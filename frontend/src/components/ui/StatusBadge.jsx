import { STATUS_META } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { CheckCircle2 } from 'lucide-react';

const TONE_CLASSES = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

const USER_PERSPECTIVE_LABELS = {
  menunggu_review: 'Perlu Review Anda',
  menunggu_persetujuan: 'Perlu Persetujuan Anda',
  menunggu_klien: 'Menunggu Balasan Anda',
  terkirim: 'Siap Anda Tinjau',
};

const ADMIN_PERSPECTIVE_LABELS = {
  menunggu_review: 'Menunggu Review Klien',
  menunggu_persetujuan: 'Menunggu Persetujuan Klien',
  menunggu_klien: 'Menunggu Balasan Klien',
  terkirim: 'Terkirim ke Klien',
};

export function StatusBadge({ status, labelOverride }) {
  const { isStaff } = useAuth();
  const meta = STATUS_META[status] || { label: status || '-', tone: 'slate' };
  const classes = TONE_CLASSES[meta.tone] || TONE_CLASSES.slate;
  const contextualLabel = isStaff
    ? ADMIN_PERSPECTIVE_LABELS[status]
    : USER_PERSPECTIVE_LABELS[status];

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
      {status === 'selesai' && <CheckCircle2 aria-hidden="true" className="mr-1 h-3.5 w-3.5" />}
      {labelOverride || contextualLabel || meta.label}
    </span>
  );
}
