import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR, CATEGORY_LABELS } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortalProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/projects')
      .then((d) => setProjects(d.projects || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <DocumentHead title="Daftar Proyek | Portal Klien" />
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Proyek Anda</h2>
          <p className="text-sm text-slate-500">Pantau progres, persetujuan milestone, kontrak PDF, dan file serah terima.</p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Memuat proyek...</p>
      ) : projects.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-slate-600">Anda belum memiliki proyek terdaftar.</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/kirim-brief" className="btn-primary">Kirim Brief Proyek</Link>
            <Link to="/paket-harga" className="btn-secondary">Lihat Paket Harga</Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} to={`/portal/proyek/${p.id}`} className="card p-6 transition hover:border-brand-300 hover:shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-brand-700">{p.project_code}</span>
                <StatusBadge status={p.status} />
              </div>
              <h3 className="mt-2 text-lg font-extrabold text-slate-900">{p.title}</h3>
              <p className="mt-1 text-xs text-slate-500">{CATEGORY_LABELS[p.category]} • Nilai: {formatIDR(p.total_value)}</p>

              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Progres Pengerjaan</span>
                  <span className="tabular-nums">{p.progress_percent}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${p.progress_percent}%` }} />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {p.milestone_approved}/{p.milestone_total} milestone disetujui
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Target: {formatDateID(p.target_end_date)}
                </span>
              </div>
              <p className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-700">
                Buka detail proyek <ArrowRight className="h-3.5 w-3.5" />
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
