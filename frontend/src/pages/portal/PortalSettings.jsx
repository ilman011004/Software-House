import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Download, Trash2, Save, Lock } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function PortalSettings() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    company_name: user?.company_name || '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.patch('/api/auth/profile', form);
      setUser(res.user);
      toast.success('Profil akun berhasil diperbarui.');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.confirm_password) {
      toast.error('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    try {
      const res = await api.post('/api/auth/change-password', {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExportData = () => {
    window.open('/api/auth/pdp/export', '_blank');
    toast.success('Salinan data pribadi Anda (PDF) sedang diunduh.');
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Anda yakin ingin menghapus akun secara permanen? Tindakan ini tidak dapat dibatalkan.')) return;
    try {
      await api.delete('/api/auth/account');
      setUser(null);
      toast.info('Akun Anda berhasil dihapus.');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <DocumentHead title="Pengaturan & Privasi UU PDP | Portal Klien" />

      <form onSubmit={handleSave} className="card p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">Profil Akun</h2>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

        <div>
          <label className="label-field">Nama Lengkap</label>
          <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label-field">Nomor WhatsApp</label>
          <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div>
          <label className="label-field">Nama Usaha / Perusahaan</label>
          <input className="input-field" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary text-xs"><Save className="h-4 w-4" /> Simpan Perubahan</button>
      </form>

      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <div className="flex items-center gap-2 text-slate-900">
          <Lock className="h-4 w-4 text-brand-700" />
          <h3 className="text-base font-extrabold">Ubah Kata Sandi</h3>
        </div>
        <div>
          <label className="label-field">Kata Sandi Saat Ini</label>
          <input required type="password" className="input-field" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Kata Sandi Baru (min. 8 karakter)</label>
            <input required minLength={8} type="password" className="input-field" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} />
          </div>
          <div>
            <label className="label-field">Konfirmasi Kata Sandi Baru</label>
            <input required minLength={8} type="password" className="input-field" value={pwForm.confirm_password} onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })} />
          </div>
        </div>
        <button type="submit" className="btn-secondary text-xs">Perbarui Kata Sandi</button>
      </form>

      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck className="h-5 w-5" />
          <h3 className="text-base font-extrabold text-slate-900">Hak Privasi Data (UU PDP No. 27 Tahun 2022)</h3>
        </div>
        <p className="text-xs text-slate-600">
          Anda berhak mengunduh salinan seluruh data pribadi Anda atau meminta penghapusan akun kapan saja apabila tidak ada proyek berjalan.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleExportData} className="btn-secondary text-xs">
            <Download className="h-4 w-4" /> Unduh Salinan Data (PDF)
          </button>
          <button type="button" onClick={handleDeleteAccount} className="btn-danger text-xs">
            <Trash2 className="h-4 w-4" /> Hapus Akun Saya
          </button>
        </div>
      </div>
    </div>
  );
}
