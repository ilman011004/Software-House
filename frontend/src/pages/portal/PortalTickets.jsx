import { useEffect, useState } from 'react';
import { Plus, Send, MessageSquare } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateTimeID } from '../../lib/format';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * F-16: Tiket dukungan & revisi dengan riwayat percakapan
 */
export function PortalTickets({ isAdminView = false }) {
  const [tickets, setTickets] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newTicket, setNewTicket] = useState({ project_id: '', subject: '', category: 'revisi', priority: 'sedang', message: '' });
  const [error, setError] = useState('');

  const loadTickets = () => {
    api.get('/api/portal/tickets').then((d) => setTickets(d.tickets || []));
  };

  const openTicket = (id) => {
    api.get(`/api/portal/tickets/${id}`).then((d) => {
      setSelected(d.ticket);
      setMessages(d.messages || []);
    });
  };

  useEffect(() => {
    loadTickets();
    api.get('/api/projects').then((d) => {
      const list = d.projects || [];
      setProjects(list);
      if (list[0]) setNewTicket((t) => ({ ...t, project_id: list[0].id }));
    });
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/api/portal/tickets', newTicket);
      setShowCreate(false);
      setNewTicket((t) => ({ ...t, subject: '', message: '' }));
      loadTickets();
      openTicket(res.ticket.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    await api.post(`/api/portal/tickets/${selected.id}/messages`, { message: reply });
    setReply('');
    openTicket(selected.id);
    loadTickets();
  };

  const handleStatusChange = async (status) => {
    if (!selected) return;
    await api.patch(`/api/portal/tickets/${selected.id}/status`, { status });
    openTicket(selected.id);
    loadTickets();
  };

  return (
    <div className="space-y-6">
      <DocumentHead title={isAdminView ? 'Pesan & Revisi Klien | Dasbor Admin' : 'Pesan & Revisi | Profil Saya'} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Pesan &amp; Permintaan Revisi</h2>
          <p className="text-sm text-slate-500">
            {isAdminView
              ? 'Kelola pertanyaan dan catatan revisi dari klien agar semua perubahan terdokumentasi rapi.'
              : 'Kirim pertanyaan atau catatan revisi proyek langsung ke tim kami.'}
          </p>
        </div>
        {!isAdminView && projects.length > 0 && (
          <button type="button" onClick={() => setShowCreate((v) => !v)} className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Kirim Pesan / Revisi Baru
          </button>
        )}
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="card p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">Kirim Pesan atau Catatan Revisi</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-field">Proyek</label>
              <select className="input-field" value={newTicket.project_id} onChange={(e) => setNewTicket({ ...newTicket, project_id: e.target.value })}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Kategori</label>
              <select className="input-field" value={newTicket.category} onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}>
                <option value="revisi">Revisi</option>
                <option value="bug">Laporan Bug</option>
                <option value="dukungan">Dukungan Teknis</option>
                <option value="pertanyaan">Pertanyaan</option>
              </select>
            </div>
            <div>
              <label className="label-field">Prioritas</label>
              <select className="input-field" value={newTicket.priority} onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}>
                <option value="rendah">Rendah</option>
                <option value="sedang">Sedang</option>
                <option value="tinggi">Tinggi</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label-field">Subjek *</label>
            <input required className="input-field" value={newTicket.subject} onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })} placeholder="Contoh: Perbaikan ukuran tombol di layar HP" />
          </div>
          <div>
            <label className="label-field">Detail Permintaan *</label>
            <textarea required rows={3} className="input-field" value={newTicket.message} onChange={(e) => setNewTicket({ ...newTicket, message: e.target.value })} />
          </div>
          {error && <p className="text-xs text-rose-700">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs">Kirim Tiket</button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary text-xs">Batal</button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Ticket List */}
        <div className="space-y-2.5 lg:col-span-5">
          {tickets.length === 0 ? (
            <div className="card p-8 text-center text-sm text-slate-500">Belum ada percakapan atau permintaan revisi.</div>
          ) : (
            tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTicket(t.id)}
                className={`card w-full p-4 text-left transition ${
                  selected?.id === t.id ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-200' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-brand-700">{t.ticket_code}</span>
                  <StatusBadge status={t.status} />
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">{t.subject}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {t.project_title} {isAdminView ? `• ${t.client_name}` : ''}
                </p>
              </button>
            ))
          )}
        </div>

        {/* Conversation Thread */}
        <div className="card flex flex-col lg:col-span-7 min-h-[420px]">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-slate-400">
              <MessageSquare className="h-10 w-10" />
              <p className="mt-2 text-sm">Pilih percakapan di sebelah kiri untuk membaca &amp; membalas pesan.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
                <div>
                  <p className="font-mono text-xs font-bold text-brand-700">{selected.ticket_code} • {selected.category.toUpperCase()}</p>
                  <h3 className="text-sm font-extrabold text-slate-900">{selected.subject}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selected.status} />
                  {selected.status !== 'selesai' && (
                    <button type="button" onClick={() => handleStatusChange('selesai')} className="btn-secondary px-2.5 py-1 text-xs">
                      Tandai Selesai
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[360px]">
                {messages.map((m) => {
                  const isTeam = m.sender_role !== 'client';
                  return (
                    <div key={m.id} className={`rounded-xl p-3.5 text-sm ${isTeam ? 'bg-brand-50/70 border border-brand-100' : 'bg-slate-50 border border-slate-200'}`}>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-bold text-slate-900">
                          {m.sender_name} {isTeam ? '(Tim Kami)' : isAdminView ? '(Pembeli)' : '(Anda)'}
                        </span>
                        <span>{formatDateTimeID(m.created_at)}</span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-slate-700">{m.message}</p>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleReply} className="flex gap-2 border-t border-slate-200 p-4">
                <input
                  className="input-field flex-1"
                  placeholder="Tulis balasan percakapan..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
                <button type="submit" className="btn-primary px-4">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
