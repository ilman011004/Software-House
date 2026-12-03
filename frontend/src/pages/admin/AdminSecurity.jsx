import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShieldCheck, KeyRound, Mail, MessageCircle, Activity, Lock, Users, UserPlus, Power, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeID } from '../../lib/format';
import { DocumentHead } from '../../components/seo/DocumentHead';

/**
 * NFR Keamanan & Operasional:
 * - Ganti Kata Sandi Admin
 * - Pengaturan 2FA TOTP untuk akun admin (mendukung kebijakan wajib ADMIN_REQUIRE_2FA)
 * - Kelola Tim Internal & Akun Klien (khusus Owner/Admin)
 * - Log Notifikasi Email & WhatsApp + Audit Log Keamanan (khusus Owner/Admin)
 */
export function AdminSecurity() {
  const { user, refreshUser } = useAuth();
  const { adminRequire2FA } = useSite();
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const isOwnerOrAdmin = ['owner', 'admin'].includes(user?.role);
  const mustSetup2FA = !user?.totp_enabled && (adminRequire2FA || searchParams.get('setup2fa') === '1');

  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState('');
  const [notifLogs, setNotifLogs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

  const loadAll = () => {
    if (!isOwnerOrAdmin) return;
    api.get('/api/notifications/admin/logs').then((d) => setNotifLogs(d.logs || [])).catch(() => {});
    api.get('/api/notifications/admin/audit-logs').then((d) => setAuditLogs(d.logs || [])).catch(() => {});
    api.get('/api/auth/admin/users').then((d) => setUsersList(d.users || [])).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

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

  const start2FA = async () => {
    try {
      const data = await api.post('/api/auth/2fa/setup');
      setSetupData(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const verify2FA = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/auth/2fa/verify', { code });
      toast.success(res.message);
      setSetupData(null);
      setCode('');
      refreshUser();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const disable2FA = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/auth/2fa/disable', { code });
      toast.info(res.message);
      setCode('');
      refreshUser();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleUser = async (id) => {
    try {
      await api.patch(`/api/auth/admin/users/${id}/toggle`);
      toast.success('Status akun pengguna diperbarui.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <DocumentHead title="Keamanan, Tim & Audit Log | Dasbor Admin" />

      {mustSetup2FA && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-extrabold">Wajib Aktifkan 2FA TOTP Terlebih Dahulu</p>
            <p className="mt-0.5">
              Kebijakan keamanan server (<code>ADMIN_REQUIRE_2FA=true</code>) mewajibkan seluruh akun tim mengaktifkan autentikasi dua langkah (2FA) sebelum membuka menu dasbor lainnya.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 2FA Card */}
        <div className="card p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-brand-700" />
            <h2 className="text-base font-extrabold text-slate-900">Autentikasi Dua Langkah (2FA TOTP)</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Wajib diaktifkan sebelum rilis produksi untuk melindungi dasbor owner &amp; tim internal.
          </p>

          {user?.totp_enabled ? (
            <form onSubmit={disable2FA} className="mt-4 space-y-3">
              <p className="text-xs font-bold text-emerald-700">Status 2FA: AKTIF pada akun Anda.</p>
              <div className="flex gap-2">
                <input required maxLength={6} placeholder="Kode 6 digit untuk nonaktifkan" className="input-field font-mono text-xs" value={code} onChange={(e) => setCode(e.target.value)} />
                <button type="submit" className="btn-danger text-xs shrink-0">Nonaktifkan</button>
              </div>
            </form>
          ) : setupData ? (
            <form onSubmit={verify2FA} className="mt-4 space-y-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
              <p className="text-xs font-bold text-brand-900">{setupData.instructions}</p>
              <div className="rounded-lg bg-white p-3 border border-brand-200">
                <p className="text-[11px] text-slate-500">Secret Key (Base32):</p>
                <code className="font-mono text-sm font-bold text-slate-900 break-all">{setupData.secret}</code>
              </div>
              <div className="flex gap-2">
                <input required maxLength={6} placeholder="Masukkan kode 6 digit" className="input-field font-mono" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                <button type="submit" className="btn-primary text-xs shrink-0">Aktifkan 2FA</button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={start2FA} className="btn-primary mt-4 text-xs">
              <KeyRound className="h-4 w-4" /> Aktifkan 2FA TOTP Sekarang
            </button>
          )}
        </div>

        {/* Change Admin Password */}
        <form onSubmit={handleChangePassword} className="card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-brand-700" />
            <h2 className="text-base font-extrabold text-slate-900">Ganti Kata Sandi Akun Anda</h2>
          </div>
          <p className="text-xs text-slate-500">Segera ganti kata sandi bawaan sebelum website dipublikasikan ke internet.</p>
          <input required type="password" placeholder="Kata sandi saat ini" className="input-field text-xs" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <input required minLength={8} type="password" placeholder="Kata sandi baru (min. 8)" className="input-field text-xs" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} />
            <input required minLength={8} type="password" placeholder="Ulangi kata sandi baru" className="input-field text-xs" value={pwForm.confirm_password} onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })} />
          </div>
          <button type="submit" className="btn-secondary text-xs">Perbarui Kata Sandi</button>
        </form>
      </div>

      {/* Team, Notification Logs & Security Audit Logs — khusus Owner & Admin */}
      {isOwnerOrAdmin && (
        <>
          <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-brand-700" />
            <h3 className="text-base font-extrabold text-slate-900">Manajemen Tim Internal &amp; Akun Klien ({usersList.length})</h3>
          </div>
          {['owner', 'admin'].includes(user?.role) && (
            <Link to="/admin/keamanan/tambah-tim" className="btn-primary text-xs">
              <UserPlus className="h-4 w-4" /> Tambah Staf / Klien
            </Link>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Nama &amp; Email</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2 pr-3">2FA</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersList.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-slate-900">{u.name}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono uppercase text-brand-700 font-semibold">{u.role}</td>
                  <td className="py-2.5 pr-3">{u.totp_enabled ? 'Aktif' : 'Nonaktif'}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="py-2.5">
                    {u.id !== user?.id && ['owner', 'admin'].includes(user?.role) && (
                      <button type="button" onClick={() => handleToggleUser(u.id)} className="btn-secondary px-2.5 py-1 text-[11px]">
                        <Power className="h-3 w-3" /> {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Notification Logs */}
      <div className="card p-6">
        <h3 className="text-base font-extrabold text-slate-900">Riwayat Notifikasi Email &amp; WhatsApp</h3>
        <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
          {notifLogs.map((n) => (
            <div key={n.id} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                  {n.channel === 'email' ? <Mail className="h-3.5 w-3.5 text-brand-700" /> : <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />}
                  {n.recipient} ({n.event_type})
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] uppercase">{n.status} • {formatDateTimeID(n.created_at)}</span>
              </div>
              {n.subject && <p className="mt-1 font-semibold text-slate-800">{n.subject}</p>}
              <p className="mt-0.5 text-slate-600 line-clamp-2">{n.message}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Security Audit Logs */}
      <div className="card p-6">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-600" />
          <h3 className="text-base font-extrabold text-slate-900">Audit Log Keamanan &amp; Aktivitas</h3>
        </div>
        <div className="mt-3 overflow-x-auto max-h-72">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Waktu</th>
                <th className="py-2 pr-3">Aksi</th>
                <th className="py-2 pr-3">Pengguna</th>
                <th className="py-2">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3 text-slate-500">{formatDateTimeID(a.created_at)}</td>
                  <td className="py-2 pr-3 font-mono font-semibold text-slate-900">{a.action}</td>
                  <td className="py-2 pr-3">{a.user_email || 'publik/webhook'}</td>
                  <td className="py-2 font-mono text-slate-500">{a.ip_address || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
