import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Mail, ShieldCheck, KeyRound, Loader2, CheckCircle2, ArrowLeft } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

const STAFF_ROLES = ['sales', 'pm', 'developer', 'owner', 'admin'];

function getSafeAdminRedirect(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (!raw.startsWith('/admin') || raw.startsWith('//')) return null;
  return raw;
}

function AdminAuthShell({ children }) {
  const { settings } = useSite();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#180F0A] px-4 py-12">
      {/* Subtle Espresso ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 0%, rgba(154, 102, 66, 0.24) 0%, rgba(24, 15, 10, 0) 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="inline-flex items-center gap-3 text-white transition hover:opacity-95">
            <BrandLogo size="lg" variant="dark" />
            <div className="text-left leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">
                {settings.brand_name}
              </span>
              <span className="block text-[11px] font-medium text-stone-400">
                Panel Manajemen Internal
              </span>
            </div>
          </Link>
        </div>

        {children}

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Situs Publik
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isStaff, setUser, logout } = useAuth();
  const redirect = getSafeAdminRedirect(searchParams.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Jika admin sudah login, langsung arahkan ke dasbor admin
  useEffect(() => {
    if (user && isStaff) {
      const target = redirect || (['owner', 'admin'].includes(user.role) ? '/admin' : '/admin/proyek');
      navigate(target, { replace: true });
    }
  }, [user, isStaff, redirect, navigate]);

  const finishLogin = async (loggedInUser, { requiresTwoFactorSetup = false } = {}) => {
    if (!STAFF_ROLES.includes(loggedInUser?.role)) {
      await logout();
      setError('Halaman ini khusus untuk akun Admin / Tim Internal.');
      return;
    }
    setUser(loggedInUser);
    if (requiresTwoFactorSetup) {
      navigate('/admin/keamanan?setup2fa=1', { replace: true });
    } else if (redirect) {
      navigate(redirect, { replace: true });
    } else {
      navigate(['owner', 'admin'].includes(loggedInUser.role) ? '/admin' : '/admin/proyek', { replace: true });
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/api/auth/login', { email, password });
      if (data.requiresTwoFactor) {
        setChallengeToken(data.challengeToken);
      } else {
        await finishLogin(data.user, { requiresTwoFactorSetup: Boolean(data.requiresTwoFactorSetup) });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/api/auth/login/2fa', { challengeToken, code: totpCode });
      await finishLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <DocumentHead title="Login Admin | Panel Manajemen" />
      <AdminAuthShell>
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: EASE_PREMIUM }}
          className="rounded-3xl border border-white/10 bg-white p-6 shadow-2xl shadow-black/40 sm:p-8"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold text-brand-800">
            <ShieldCheck className="h-3.5 w-3.5" /> Akses Khusus Admin &amp; Tim
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-[#1F1610]">Masuk ke Dasbor Admin</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Kelola pesanan masuk, proyek internal, penawaran, tagihan, dan konten website.
          </p>

          {challengeToken ? (
            <form onSubmit={handleVerify2FA} className="mt-6 space-y-4">
              <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                <span>Autentikasi dua langkah (2FA) aktif. Masukkan kode 6 digit dari Google Authenticator Anda.</span>
              </div>
              <div>
                <label className="label-field">Kode 6 Digit 2FA</label>
                <input
                  required
                  maxLength={6}
                  className="input-field text-center font-mono text-lg tracking-[0.4em]"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                Verifikasi 2FA &amp; Masuk
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="label-field">Email Admin</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    required
                    type="email"
                    autoComplete="username"
                    className="input-field pl-10"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@karsakode.id"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="label-field mb-0">Kata Sandi</label>
                  <Link to="/admin/reset-password" className="text-xs font-semibold text-brand-700 hover:underline">
                    Lupa kata sandi?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    className="input-field pl-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Masuk Dasbor Admin'}
              </button>
            </form>
          )}
        </motion.div>
      </AdminAuthShell>
    </>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') || '';
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(tokenParam);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/api/auth/forgot-password', { email });
      setMessage(res.message);
      if (res.devResetToken) setToken(res.devResetToken);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/api/auth/reset-password', { token, password });
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <DocumentHead title="Reset Kata Sandi Admin" />
      <AdminAuthShell>
        <div className="rounded-3xl border border-white/10 bg-white p-6 shadow-2xl shadow-black/40 sm:p-8">
          <h1 className="text-xl font-extrabold text-[#1F1610]">Reset Kata Sandi Admin</h1>
          {message && (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}
          {error && <p className="mt-4 text-xs text-rose-700">{error}</p>}

          {!token ? (
            <form onSubmit={handleRequest} className="mt-5 space-y-4">
              <div>
                <label className="label-field">Email Admin Terdaftar</label>
                <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary w-full py-2.5">Kirim Tautan Reset</button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <div>
                <label className="label-field">Token Reset</label>
                <input required className="input-field font-mono text-xs" value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <div>
                <label className="label-field">Kata Sandi Baru (min. 8 karakter)</label>
                <input required minLength={8} type="password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary w-full py-2.5">Simpan Kata Sandi Baru</button>
            </form>
          )}
          <p className="mt-5 text-center text-xs">
            <Link to="/admin/login" className="font-bold text-brand-700 hover:underline">
              Kembali ke Login Admin
            </Link>
          </p>
        </div>
      </AdminAuthShell>
    </>
  );
}
