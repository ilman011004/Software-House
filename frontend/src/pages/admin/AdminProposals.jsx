import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Copy, Check, ExternalLink, Trash2, Pencil } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * Daftar Penawaran Resmi — bersih tanpa form bertumpuk.
 * Klik "Buat Penawaran Baru" atau "Edit" masuk ke halaman formulir khusus (/admin/penawaran/baru & :id/edit).
 */
export function AdminProposals() {
  const toast = useToast();
  const [proposals, setProposals] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  const load = () => {
    api.get('/api/leads/admin/proposals').then((d) => setProposals(d.proposals || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Hapus penawaran ini?')) return;
    try {
      await api.delete(`/api/leads/admin/proposals/${id}`);
      toast.info('Penawaran berhasil dihapus.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copyLink = (p) => {
    const url = `${window.location.origin}/penawaran/${p.share_token}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(p.id);
    toast.success('Tautan penawaran disalin ke clipboard.');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <DocumentHead title="Penawaran Digital | Dasbor Admin" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Manajemen Penawaran</h2>
          <p className="text-sm text-slate-500">
            Kelola rincian harga, lingkup pekerjaan, dan tautan persetujuan penawaran resmi untuk klien.
          </p>
        </div>
        <Link to="/admin/penawaran/baru" className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> Buat Penawaran Baru
        </Link>
      </div>

      {proposals.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          Belum ada penawaran yang dibuat.
        </div>
      ) : (
        <div className="space-y-3">
          {proposals.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-brand-700">{p.proposal_number}</span>
                  <StatusBadge status={p.status} />
                  <span className="text-xs text-slate-500">Berlaku s/d {formatDateID(p.valid_until)}</span>
                </div>
                <h3 className="mt-1 text-base font-extrabold text-slate-900">{p.title}</h3>
                <p className="text-xs text-slate-600">
                  Klien: {p.client_name} ({p.client_email}) • Nilai:{' '}
                  <strong className="tabular-nums text-slate-900">{formatIDR(p.total_price)}</strong>
                </p>
                {p.client_feedback && (
                  <p className="mt-1.5 rounded bg-amber-50 px-2.5 py-1 text-xs text-amber-900">
                    Catatan Klien: {p.client_feedback}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {p.status !== 'disetujui' && (
                  <>
                    <Link to={`/admin/penawaran/${p.id}/edit`} className="btn-secondary px-3 py-2 text-xs">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="rounded-full border border-rose-200 px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                      title="Hapus penawaran"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                <button type="button" onClick={() => copyLink(p)} className="btn-secondary px-3 py-2 text-xs">
                  {copiedId === p.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === p.id ? 'Tersalin!' : 'Salin Tautan'}
                </button>
                <a href={`/penawaran/${p.share_token}`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-2 text-xs">
                  <ExternalLink className="h-3.5 w-3.5" /> Pratinjau
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
