import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, CheckCircle2, Search, ChevronRight } from 'lucide-react';
import { api } from '../../lib/api';
import { CATEGORY_LABELS, formatDateID, formatDateTimeID, formatIDR } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

const STAGE_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'baru', label: 'Pesanan Baru' },
  { key: 'penawaran', label: 'Penawaran Dikirim' },
  { key: 'menang', label: 'Deal / Disetujui' },
  { key: 'kalah', label: 'Dibatalkan' },
  { key: 'selesai', label: 'Pesanan Selesai' },
];

/**
 * Daftar Pesanan Masuk — Tampilan tabel/daftar bersih full-width.
 * Klik pesanan mana saja untuk membuka halaman detail terpisah (/admin/leads/:id).
 */
export function AdminLeads() {
  const toast = useToast();

  const [view, setView] = useState('leads');
  const [leads, setLeads] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = () => {
    api.get('/api/leads/admin/leads').then((d) => setLeads(d.leads || []));
    api.get('/api/portal/admin/contact-messages').then((d) => setContacts(d.messages || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const stageCounts = useMemo(() => {
    const map = { all: leads.length, baru: 0, penawaran: 0, menang: 0, kalah: 0, selesai: 0 };
    for (const l of leads) {
      const status = l.status === 'dihubungi' ? 'baru' : l.status;
      if (map[status] !== undefined) map[status] += 1;
    }
    return map;
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      const status = l.status === 'dihubungi' ? 'baru' : l.status;
      if (filter !== 'all' && status !== filter) return false;
      if (!q) return true;
      return (
        l.project_title?.toLowerCase().includes(q) ||
        l.name?.toLowerCase().includes(q) ||
        l.company_name?.toLowerCase().includes(q) ||
        l.lead_code?.toLowerCase().includes(q)
      );
    });
  }, [leads, filter, search]);

  const updateContactStatus = async (id, status) => {
    await api.patch(`/api/portal/admin/contact-messages/${id}`, { status });
    toast.success('Status pesan kontak diperbarui.');
    load();
  };

  return (
    <div className="space-y-5">
      <DocumentHead title="Daftar Pesanan Masuk | Dasbor Admin" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Daftar Pesanan Masuk</h2>
          <p className="text-sm text-slate-500">
            Klik salah satu pesanan untuk membuka halaman detail biodata PT/usaha dan spesifikasi website yang diinginkan.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setView('leads')}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              view === 'leads' ? 'bg-brand-700 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Pesanan Jasa ({leads.length})
          </button>
          <button
            type="button"
            onClick={() => setView('contacts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              view === 'contacts' ? 'bg-brand-700 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" /> Pesan Kontak ({contacts.length})
          </button>
        </div>
      </div>

      {view === 'leads' ? (
        <>
          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {STAGE_TABS.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setFilter(st.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === st.key
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold ${
                      filter === st.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {stageCounts[st.key]}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Cari pesanan / PT / nama..."
                className="input-field py-2 pl-9 text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Tabel Daftar Pesanan Ringkas Full-Width */}
          <div className="card overflow-hidden">
            {filteredLeads.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">Belum ada pesanan pada kategori ini.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 pl-5 pr-3 w-10">No</th>
                      <th className="py-3.5 px-3">Pesanan</th>
                      <th className="py-3.5 px-3">Pemesan &amp; PT / Usaha</th>
                      <th className="py-3.5 px-3">Kategori</th>
                      <th className="py-3.5 px-3">Estimasi</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3">Tanggal</th>
                      <th className="py-3.5 pl-3 pr-5 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLeads.map((lead, idx) => (
                      <tr key={lead.id} className="group transition hover:bg-brand-50/40">
                        <td className="py-3.5 pl-5 pr-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-3.5 px-3">
                          <Link to={`/admin/leads/${lead.id}`} className="block">
                            <p className="font-bold text-slate-900 group-hover:text-brand-700">{lead.project_title}</p>
                            <p className="font-mono text-[11px] text-slate-400">{lead.lead_code}</p>
                          </Link>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-slate-900">{lead.company_name || '-'}</p>
                          <p className="text-[11px] text-slate-500">{lead.name}</p>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {CATEGORY_LABELS[lead.service_category] || lead.service_category}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                          {lead.estimated_min_price ? formatIDR(lead.estimated_min_price) : '-'}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <StatusBadge
                            status={lead.status}
                            labelOverride={lead.status === 'selesai' ? 'Pesanan Selesai' : undefined}
                          />
                        </td>
                        <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">
                          {formatDateID(lead.created_at)}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <Link
                            to={`/admin/leads/${lead.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:border-brand-300 hover:bg-brand-50"
                          >
                            Lihat Detail <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {contacts.length === 0 ? (
            <div className="card p-10 text-center text-sm text-slate-500">Belum ada pesan masuk dari halaman Kontak.</div>
          ) : (
            contacts.map((c) => (
              <div key={c.id} className="card p-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">{c.subject}</span>
                    <StatusBadge status={c.status === 'dibalas' ? 'diproses' : c.status} labelOverride={c.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {c.name} ({c.email}{c.phone ? ` • ${c.phone}` : ''}) • {formatDateTimeID(c.created_at)}
                  </p>
                  <p className="pt-1 text-xs leading-relaxed text-slate-700 whitespace-pre-line">{c.message}</p>
                </div>
                {c.status !== 'selesai' && (
                  <button type="button" onClick={() => updateContactStatus(c.id, 'selesai')} className="btn-secondary px-3 py-1.5 text-xs shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Tandai Selesai
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
