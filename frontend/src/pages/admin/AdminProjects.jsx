import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ExternalLink, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { CATEGORY_LABELS, formatDateID, formatIDR } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * Daftar Proyek Berjalan — Tabel bersih full-width.
 * Klik proyek untuk membuka halaman pengelolaan terpisah (/admin/proyek/:id).
 */
export function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/api/projects').then((d) => setProjects(d.projects || []));
  }, []);

  const filtered = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title?.toLowerCase().includes(q) ||
      p.project_code?.toLowerCase().includes(q) ||
      p.client_name?.toLowerCase().includes(q) ||
      p.client_company?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <DocumentHead title="Proyek Berjalan | Dasbor Admin" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Proyek Berjalan</h2>
          <p className="text-sm text-slate-500">
            Klik salah satu proyek untuk mengelola tahapan pengerjaan, mengirim preview ke klien, dan mengunggah file.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            placeholder="Cari proyek atau klien..."
            className="input-field py-2 pl-9 text-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">Belum ada proyek terdaftar.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 pl-5 pr-3 w-10">No</th>
                  <th className="py-3.5 px-3">Proyek</th>
                  <th className="py-3.5 px-3">Klien &amp; Usaha</th>
                  <th className="py-3.5 px-3">Nilai</th>
                  <th className="py-3.5 px-3">Progres</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3">Target</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p, idx) => (
                  <tr key={p.id} className="group transition hover:bg-brand-50/40">
                    <td className="py-3.5 pl-5 pr-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                    <td className="py-3.5 px-3">
                      <Link to={`/admin/proyek/${p.id}`} className="block">
                        <p className="font-bold text-slate-900 group-hover:text-brand-700">{p.title}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {p.project_code} • {CATEGORY_LABELS[p.category] || p.category}
                        </p>
                      </Link>
                      {p.lead_id && (
                        <Link
                          to={`/admin/leads/${p.lead_id}`}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
                        >
                          Lihat Pesanan{p.lead_code ? ` ${p.lead_code}` : ''} <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-semibold text-slate-900">{p.client_company || p.client_name}</p>
                      <p className="text-[11px] text-slate-500">{p.client_name}</p>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatIDR(p.total_value)}
                    </td>
                    <td className="py-3.5 px-3 w-32">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-600" style={{ width: `${p.progress_percent}%` }} />
                        </div>
                        <span className="tabular-nums font-bold text-slate-700">{p.progress_percent}%</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateID(p.target_end_date)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <Link
                        to={`/admin/proyek/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-700 hover:border-brand-300 hover:bg-brand-50"
                      >
                        Kelola <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
