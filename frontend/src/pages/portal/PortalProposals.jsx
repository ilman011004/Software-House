import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateID, formatIDR } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortalProposals() {
  const [proposals, setProposals] = useState([]);

  useEffect(() => {
    api.get('/api/leads/my-proposals').then((d) => setProposals(d.proposals || []));
  }, []);

  return (
    <div className="space-y-6">
      <DocumentHead title="Penawaran Digital | Portal Klien" />
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Dokumen Penawaran</h2>
        <p className="text-sm text-slate-500">Tinjau lingkup pekerjaan, jadwal milestone, dan setujui penawaran secara online.</p>
      </div>

      <div className="space-y-4">
        {proposals.length === 0 ? (
          <div className="card p-10 text-center text-sm text-slate-500">Belum ada penawaran yang dikirim ke akun Anda.</div>
        ) : (
          proposals.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-brand-700">{p.proposal_number}</span>
                  <StatusBadge status={p.status} />
                </div>
                <h3 className="mt-1 text-base font-extrabold text-slate-900">{p.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Nilai: <strong className="text-slate-900">{formatIDR(p.total_price)}</strong> • Durasi: {p.duration_days} hari • Berlaku s/d {formatDateID(p.valid_until)}
                </p>
              </div>
              <Link to={`/penawaran/${p.share_token}`} className="btn-primary px-4 py-2 text-xs shrink-0">
                Buka Penawaran <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
