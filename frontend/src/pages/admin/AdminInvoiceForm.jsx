import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * Halaman Formulir Khusus Terbitkan Invoice (/admin/tagihan/baru)
 */
export function AdminInvoiceForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    project_id: '',
    invoice_type: 'termin',
    description: '',
    amount: 5000000,
    due_days: 7,
  });

  useEffect(() => {
    api.get('/api/projects').then((d) => {
      const list = d.projects || [];
      setProjects(list);
      if (list[0]) setForm((f) => ({ ...f, project_id: list[0].id }));
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/api/billing/admin/invoices', form);
      toast.success('Invoice baru berhasil diterbitkan & notifikasi dikirim ke klien.');
      navigate('/admin/tagihan');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <DocumentHead title="Terbitkan Invoice Baru | Dasbor Admin" />

      <div>
        <Link to="/admin/tagihan" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Tagihan
        </Link>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Terbitkan Invoice Proyek Baru</h2>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Pilih Proyek *</label>
            <select required className="input-field" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.project_code} — {p.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Jenis Tagihan</label>
            <select className="input-field" value={form.invoice_type} onChange={(e) => setForm({ ...form, invoice_type: e.target.value })}>
              <option value="dp">DP</option>
              <option value="termin">Termin</option>
              <option value="pelunasan">Pelunasan</option>
              <option value="pemeliharaan">Pemeliharaan Bulanan</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label-field">Deskripsi Tagihan *</label>
            <input required className="input-field" placeholder="Contoh: Termin 40% — Milestone 2 Disetujui" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="label-field">Nominal (IDR) *</label>
            <input required type="number" className="input-field tabular-nums" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          </div>
        </div>

        <div className="w-44">
          <label className="label-field">Jatuh Tempo (Hari)</label>
          <input type="number" min={1} className="input-field" value={form.due_days} onChange={(e) => setForm({ ...form, due_days: Number(e.target.value) })} />
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <button type="submit" disabled={saving || !form.project_id} className="btn-primary px-6 py-2.5 text-xs">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Terbitkan &amp; Kirim ke Klien
          </button>
          <Link to="/admin/tagihan" className="btn-secondary px-5 py-2.5 text-xs">Batal</Link>
        </div>
      </form>
    </div>
  );
}
