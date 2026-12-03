import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  Code2,
  ShieldCheck,
  MessageCircle,
  LayoutDashboard,
  User,
  ChevronDown,
  FolderKanban,
  CreditCard,
  MessageSquare,
  LogOut,
  Users,
  FileEdit,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { ScrollProgressBar, EASE_PREMIUM } from '../motion/MotionPrimitives';

const NAV_LINKS = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/layanan', label: 'Layanan' },
  { to: '/paket-harga', label: 'Paket & Harga' },
  { to: '/portofolio', label: 'Portofolio' },
  { to: '/klien', label: 'Klien' },
  { to: '/blog', label: 'Blog' },
  { to: '/kontak', label: 'Kontak' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileMenuRef = useRef(null);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user, isStaff, logout } = useAuth();
  const { settings } = useSite();

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const onOutsideClick = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const waHref = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    `Halo ${settings.brand_name}, saya ingin konsultasi & pesan website/aplikasi.`
  )}`;

  const firstName = user?.name?.split(' ')[0] || 'Profil';
  const initials = (user?.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const dropdownItems = isStaff
    ? [
        { to: '/admin', label: 'Dasbor Admin', icon: LayoutDashboard },
        { to: '/admin/leads', label: 'Pesanan Masuk', icon: Users },
        { to: '/admin/cms', label: 'Kelola Website', icon: FileEdit },
      ]
    : [
        { to: '/profil?tab=pesanan', label: 'Pesanan & Progres', icon: FolderKanban },
        { to: '/profil?tab=tagihan', label: 'Penawaran & Tagihan', icon: CreditCard },
        { to: '/profil?tab=pesan', label: 'Pesan & Revisi', icon: MessageSquare },
        { to: '/profil?tab=akun', label: 'Biodata & Akun', icon: User },
      ];

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#1F1610]">
      <ScrollProgressBar />

      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b border-slate-200/80 bg-white/92 shadow-sm backdrop-blur-md'
            : 'border-b border-transparent bg-white/85 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white transition duration-200 group-hover:bg-brand-800">
              <Code2 className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-tight text-[#1F1610]">
                {settings.brand_name}
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                {settings.tagline}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-2 text-sm transition ${
                    isActive
                      ? 'font-bold text-brand-700'
                      : 'font-medium text-slate-700 hover:text-brand-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Kanan Navbar: Dropdown Profil Elegan untuk User Login, atau Masuk / Daftar */}
          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-3.5 text-sm font-semibold transition ${
                    profileOpen
                      ? 'border-brand-300 bg-[#FAF7F2] text-brand-800 shadow-sm'
                      : 'border-slate-200/90 bg-white text-[#1F1610] hover:border-brand-300 hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-extrabold text-white">
                    {initials}
                  </span>
                  <span className="max-w-[110px] truncate">{firstName}</span>
                  {isStaff && (
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                      Admin
                    </span>
                  )}
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                      profileOpen ? 'rotate-180 text-brand-700' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: EASE_PREMIUM }}
                      className="absolute right-0 mt-2.5 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-brand-950/10"
                    >
                      <div className="border-b border-slate-100 bg-[#FAF7F2] px-4 py-3.5">
                        <p className="truncate text-sm font-extrabold text-[#1F1610]">{user.name}</p>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                      </div>

                      <div className="p-1.5">
                        {dropdownItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              role="menuitem"
                              onClick={() => setProfileOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-brand-50 hover:text-brand-800"
                            >
                              <Icon className="h-4 w-4 text-brand-600" />
                              {item.label}
                            </Link>
                          );
                        })}
                      </div>

                      <div className="border-t border-slate-100 p-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Keluar dari Akun
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link
                  to="/masuk"
                  className="px-3 py-2 text-sm font-semibold text-slate-700 transition hover:text-brand-700"
                >
                  Masuk
                </Link>
                <Link to="/daftar" className="btn-primary px-5 py-2.5">
                  Daftar Gratis
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-t border-slate-200 bg-white px-4 pb-5 pt-3 text-slate-900 md:hidden"
            >
              <div className="space-y-1">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `block rounded-xl px-3 py-2.5 text-sm ${
                        isActive ? 'bg-brand-50 font-bold text-brand-700' : 'font-medium text-slate-700 hover:bg-slate-50'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-1.5 border-t border-slate-100 pt-4">
                {user ? (
                  <>
                    <div className="mb-1 flex items-center gap-2.5 px-2 py-1">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-extrabold text-white">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#1F1610]">{user.name}</p>
                        <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                      </div>
                    </div>
                    {dropdownItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-800"
                        >
                          <Icon className="h-4 w-4 text-brand-600" />
                          {item.label}
                        </Link>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Keluar dari Akun
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/masuk" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                      Masuk Akun
                    </Link>
                    <Link to="/daftar" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                      Daftar Gratis
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/80 bg-[#1C120C] text-stone-300">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                  <Code2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-base font-extrabold text-white">{settings.brand_name}</p>
                  <p className="text-xs text-slate-400">{settings.legal_name}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Software house profesional Indonesia untuk pemesanan website, toko online, aplikasi mobile, dan sistem custom dengan harga transparan, kontrak resmi, dan pembayaran Midtrans.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs text-brand-200">
                <ShieldCheck className="h-4 w-4" />
                Patuh UU PDP No. 27 Tahun 2022
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Layanan</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link to="/layanan" className="hover:text-white transition">Pembuatan Website &amp; Toko Online</Link></li>
                <li><Link to="/layanan" className="hover:text-white transition">Aplikasi Mobile Android &amp; iOS</Link></li>
                <li><Link to="/layanan" className="hover:text-white transition">Sistem Custom (ERP &amp; Internal)</Link></li>
                <li><Link to="/layanan" className="hover:text-white transition">Desain UI/UX &amp; Prototipe</Link></li>
                <li><Link to="/layanan" className="hover:text-white transition">Pemeliharaan &amp; Cloud Hosting</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Eksplorasi</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link to="/paket-harga" className="hover:text-white transition">Paket &amp; Harga</Link></li>
                <li><Link to="/pesan" className="hover:text-white transition">Form Pemesanan Website</Link></li>
                <li><Link to="/portofolio" className="hover:text-white transition">Portofolio &amp; Studi Kasus</Link></li>
                <li><Link to="/klien" className="hover:text-white transition">Daftar Klien &amp; Mitra</Link></li>
                <li><Link to="/blog" className="hover:text-white transition">Blog Edukasi</Link></li>
                <li><Link to={user ? '/profil' : '/masuk'} className="hover:text-white transition">Profil &amp; Pesanan Saya</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Legal &amp; Kontak</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link to="/legal/syarat" className="hover:text-white transition">Syarat Layanan</Link></li>
                <li><Link to="/legal/privasi" className="hover:text-white transition">Kebijakan Privasi (UU PDP)</Link></li>
                <li><Link to="/legal/garansi" className="hover:text-white transition">Kebijakan Revisi &amp; Garansi</Link></li>
                <li><a href="/api/content/sitemap.xml" className="hover:text-white transition">Sitemap XML</a></li>
              </ul>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
              >
                <MessageCircle className="h-4 w-4" />
                Konsultasi WhatsApp
              </a>
            </div>
          </div>

          <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} {settings.legal_name}. Seluruh hak cipta dilindungi.</p>
            <p>Pembayaran resmi Midtrans • {settings.email}</p>
          </div>
        </div>
      </footer>

      {/* Sleek Bottom-Right Floating Chat Pill */}
      <motion.a
        href={waHref}
        target="_blank"
        rel="noreferrer"
        whileHover={{ y: -2, scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        aria-label="Chat WhatsApp dengan tim kami"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-brand-700 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-brand-950/25 transition hover:bg-brand-800 sm:bottom-6 sm:right-6"
      >
        <MessageCircle className="h-4 w-4" />
        <span>Chat WhatsApp</span>
      </motion.a>
    </div>
  );
}
