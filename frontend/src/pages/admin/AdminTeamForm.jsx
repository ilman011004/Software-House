import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * Halaman Formulir Khusus Tambah Anggota Tim / Akun Klien (/admin/keamanan/tambah-tim)
 */
export function AdminTeamForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'sales', password: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/api/auth/admin/users', form);
      toast.success(`Akun ${form.email} (${form.role}) berhasil ditambahkan.`);
      navigate('/admin/keamanan');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <DocumentHead title="Tambah Staf / Akun | Dasbor Admin" />

      <div>
        <Link to="/admin/keamanan" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Pengaturan &amp; Tim
        </Link>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-900">Tambah Staf Internal / Akun Klien</h2>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Nama Lengkap *</label>
            <input required placeholder="Nama lengkap" className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label-field">Email *</label>
            <input required type="email" placeholder="nama@perusahaan.id" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label-field">No. WhatsApp</label>
            <input placeholder="0812xxxx" className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="label-field">Peran / Hak Akses</label>
            <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="sales">Sales &amp; Admin</option>
              <option value="pm">Project Manager</option>
              <option value="developer">Developer</option>
              <option value="admin">Admin</option>
              <option value="client">Klien</option>
            </select>
          </div>
          <div>
            <label className="label-field">Kata Sandi Awal (min. 8) *</label>
            <input required minLength={8} type="password" placeholder="••••••••" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-xs">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            Simpan Akun Baru
          </button>
          <Link to="/admin/keamanan" className="btn-secondary px-5 py-2.5 text-xs">Batal</Link>
        </div>
      </form>
    </div>
  );
}
