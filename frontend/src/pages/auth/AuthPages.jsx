import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Mail, ShieldCheck, KeyRound, Loader2, UserPlus, CheckCircle2, ShoppingBag, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { EASE_PREMIUM } from '../../components/motion/MotionPrimitives';

function getSafeRedirect(raw) {
  if (!raw || typeof raw !== 'string') return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

function buildAuthSwitchUrl(basePath, redirect, reason) {
  const params = new URLSearchParams();
  if (redirect) params.set('redirect', redirect);
  if (reason) params.set('reason', reason);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();
  const { isProduction } = useSite();
  const redirect = getSafeRedirect(searchParams.get('redirect'));
  const reason = searchParams.get('reason') || '';
  const isOrderGate = reason === 'order' || Boolean(redirect?.startsWith('/pesan'));
  const registerHref = buildAuthSwitchUrl('/daftar', redirect, reason);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const finishLogin = (user) => {
    setUser(user);
    if (redirect) {
      navigate(redirect, { replace: true });
    } else if (['sales', 'pm', 'developer', 'owner', 'admin'].includes(user.role)) {
      navigate('/admin', { replace: true });
    } else {
      navigate('/profil', { replace: true });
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
        finishLogin(data.user);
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
      finishLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/api/auth/google', {
        email: email || 'klien.google@umkmjaya.id',
        name: 'Pengguna Google Demo',
      });
      finishLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <DocumentHead title="Masuk ke Akun Anda" />
      <section className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: EASE_PREMIUM }}
          className="card overflow-hidden p-6 sm:p-8 border-brand-200/80 shadow-xl shadow-brand-900/5"
        >
          {isOrderGate && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mb-5 rounded-2xl border border-brand-200 bg-[#FAF7F2] p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div className="text-xs">
                  <p className="font-extrabold text-[#1F1610]">Masuk Dulu untuk Memilih Paket</p>
                  <p className="mt-1 leading-relaxed text-slate-600">
                    Silakan masuk agar pesanan, penawaran resmi, dan progres pengerjaan otomatis tersimpan di akun Anda.
                  </p>
                  <Link
                    to={registerHref}
                    className="mt-2.5 inline-flex items-center gap-1 font-bold text-brand-700 hover:text-brand-900"
                  >
                    Belum punya akun? Daftar gratis dulu <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke Akun Anda</h1>
          <p className="mt-1 text-sm text-slate-600">Pantau pesanan, penawaran resmi, progres proyek, dan pembayaran Anda.</p>

          {challengeToken ? (
            <form onSubmit={handleVerify2FA} className="mt-6 space-y-4">
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-xs text-brand-900 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-brand-700" />
                <span>Autentikasi dua langkah (2FA) aktif. Masukkan kode 6 digit dari Google Authenticator Anda.</span>
              </div>
              <div>
                <label className="label-field">Kode 6 Digit 2FA</label>
                <input
                  required
                  maxLength={6}
                  className="input-field font-mono text-center text-lg tracking-[0.4em]"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              {error && <p className="text-sm text-rose-700">{error}</p>}
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                Verifikasi 2FA &amp; Masuk
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="label-field">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input required type="email" className="input-field pl-10" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@perusahaan.id" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="label-field mb-0">Kata Sandi</label>
                  <Link to="/reset-password" className="text-xs font-semibold text-brand-700 hover:underline">Lupa kata sandi?</Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input required type="password" className="input-field pl-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                </div>
              </div>

              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Masuk'}
              </button>

              {!isProduction && (
                <>
                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
                    <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-slate-400">atau (mode pengembangan)</span></div>
                  </div>

                  <button type="button" onClick={handleGoogleDemo} disabled={loading} className="btn-secondary w-full">
                    Masuk dengan Google (Demo Lokal)
                  </button>

                  {/* Quick Demo Account Switcher — otomatis tersembunyi saat NODE_ENV=production */}
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <p className="font-bold text-slate-800">Akun Demo Cepat (Hanya di Mode Dev):</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => { setEmail('klien@umkmjaya.id'); setPassword('Klien123!'); }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-left hover:border-brand-400"
                      >
                        <p className="font-bold text-slate-900">Klien UMKM</p>
                        <p className="text-[11px] text-slate-500 truncate">klien@umkmjaya.id</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEmail('admin@karsakode.id'); setPassword('Admin123!'); }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-left hover:border-brand-400"
                      >
                        <p className="font-bold text-brand-700">Owner / Admin</p>
                        <p className="text-[11px] text-slate-500 truncate">admin@karsakode.id</p>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-600">
            Belum punya akun?{' '}
            <Link to={registerHref} className="font-bold text-brand-700 hover:underline">Daftar Gratis</Link>
          </p>
        </motion.div>
      </section>
    </>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();
  const redirect = getSafeRedirect(searchParams.get('redirect'));
  const reason = searchParams.get('reason') || '';
  const isOrderGate = reason === 'order' || Boolean(redirect?.startsWith('/pesan'));
  const loginHref = buildAuthSwitchUrl('/masuk', redirect, reason);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company_name: '',
    persona: 'umkm',
    password: '',
    referral_code: searchParams.get('ref') || '',
    pdp_consent: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.post('/api/auth/register', form);
      setUser(data.user);
      navigate(redirect || '/profil', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <DocumentHead title="Daftar Akun Baru" />
      <section className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: EASE_PREMIUM }}
          className="card p-6 sm:p-8 border-brand-200/80 shadow-xl shadow-brand-900/5"
        >
          {isOrderGate && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mb-5 flex items-start gap-3 rounded-2xl border border-brand-200 bg-[#FAF7F2] p-4 text-xs"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
                <UserPlus className="h-4 w-4" />
              </span>
              <div>
                <p className="font-extrabold text-[#1F1610]">Daftar Akun untuk Melanjutkan Pemesanan Paket</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Isi data singkat di bawah ini — setelah mendaftar, Anda langsung diarahkan kembali ke formulir paket yang tadi dipilih.
                </p>
              </div>
            </motion.div>
          )}

          <h1 className="text-2xl font-extrabold text-slate-900">Daftar Akun Baru</h1>
          <p className="mt-1 text-sm text-slate-600">Buat akun untuk memesan layanan dan memantau progres proyek di halaman Profil Anda.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Nama Lengkap *</label>
                <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Nomor WhatsApp</label>
                <input className="input-field" placeholder="0812xxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label-field">Email Aktif *</label>
              <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Nama Usaha / Perusahaan</label>
                <input className="input-field" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Kategori Klien</label>
                <select className="input-field" value={form.persona} onChange={(e) => setForm({ ...form, persona: e.target.value })}>
                  <option value="umkm">Pemilik UMKM</option>
                  <option value="startup">Founder Startup</option>
                  <option value="enterprise">Perusahaan / Instansi</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Kata Sandi (min. 8 karakter) *</label>
                <input required minLength={8} type="password" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Kode Referral (Opsional)</label>
                <input className="input-field" placeholder="Contoh: BUDI2026" value={form.referral_code} onChange={(e) => setForm({ ...form, referral_code: e.target.value })} />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={form.pdp_consent}
                onChange={(e) => setForm({ ...form, pdp_consent: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700"
              />
              <span>
                Saya memberikan persetujuan eksplisit atas pemrosesan data pribadi sesuai{' '}
                <Link to="/legal/privasi" className="font-semibold text-brand-700 underline">Kebijakan Privasi (UU PDP No. 27/2022)</Link>.
              </span>
            </label>

            {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Daftar Sekarang
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Sudah memiliki akun? <Link to={loginHref} className="font-bold text-brand-700 hover:underline">Masuk di sini</Link>
          </p>
        </motion.div>
      </section>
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
    <section className="mx-auto max-w-md px-4 py-14">
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-extrabold text-slate-900">Reset Kata Sandi</h1>
        {message && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}
        {error && <p className="mt-4 text-xs text-rose-700">{error}</p>}

        {!token ? (
          <form onSubmit={handleRequest} className="mt-5 space-y-4">
            <div>
              <label className="label-field">Email Terdaftar</label>
              <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary w-full">Kirim Tautan Reset</button>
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
            <button type="submit" className="btn-primary w-full">Simpan Kata Sandi Baru</button>
          </form>
        )}
        <p className="mt-5 text-center text-xs"><Link to="/masuk" className="font-bold text-brand-700 hover:underline">Kembali ke Masuk</Link></p>
      </div>
    </section>
  );
}
