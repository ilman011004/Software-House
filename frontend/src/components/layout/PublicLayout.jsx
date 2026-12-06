import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  ShieldCheck,
  MessageCircle,
  LayoutDashboard,
  ChevronDown,
  LogOut,
  Users,
  FileEdit,
  Bot,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { ScrollProgressBar, EASE_PREMIUM } from '../motion/MotionPrimitives';
import { BrandLogo } from '../ui/BrandLogo';
import { SiteChatbot } from '../ui/SiteChatbot';

const NAV_LINKS = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/layanan', label: 'Layanan' },
  { to: '/paket-harga', label: 'Paket & Harga' },
  { to: '/portofolio', label: 'Portofolio' },
  { to: '/klien', label: 'Klien' },
  { to: '/blog', label: 'Blog' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredPath, setHoveredPath] = useState(null);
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
    const onScroll = () => setScrolled(window.scrollY > 24);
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

  const firstName = user?.name?.split(' ')[0] || 'Admin';
  const initials = (user?.name || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const dropdownItems = [
    { to: '/admin', label: 'Dasbor Admin', icon: LayoutDashboard },
    { to: '/admin/leads', label: 'Pesanan Masuk', icon: Users },
    { to: '/admin/cms', label: 'Kelola Website', icon: FileEdit },
  ];

  const openChatbot = () => {
    setMobileOpen(false);
    window.dispatchEvent(new CustomEvent('open-site-chatbot'));
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#1F1610]">
      <ScrollProgressBar />

      {/* Airy Editorial Studio Navbar — Logo Kiri, Floating White Pill di Tengah, 1 CTA Hangat di Kanan (seperti referensi) */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#FCF8F3]/85 py-3 shadow-[0_10px_30px_-18px_rgba(31,22,16,0.16)] backdrop-blur-xl'
            : 'bg-transparent py-4'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Kiri: Logo UlinOde Polos (tanpa bingkai bulat) + Nama Brand */}
          <Link to="/" className="group flex items-center gap-2.5 shrink-0">
            <BrandLogo
              size="md"
              variant="light"
              className="group-hover:scale-105"
            />
            <div className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-tight text-[#1F1610] transition group-hover:text-brand-700">
                {settings.brand_name}
              </span>
              <span className="hidden text-[10px] font-semibold tracking-wide text-slate-500 sm:block">
                {settings.tagline}
              </span>
            </div>
          </Link>

          {/* Tengah: Floating Pure-White Rounded Pill ONLY untuk Menu Navigasi */}
          <nav
            aria-label="Navigasi utama"
            onMouseLeave={() => setHoveredPath(null)}
            className="hidden items-center gap-1 rounded-full border border-[#EFE6DA] bg-white/95 px-2 py-1.5 shadow-[0_10px_30px_-10px_rgba(31,22,16,0.12)] backdrop-blur-md lg:flex"
          >
            {NAV_LINKS.map((item) => {
              const isActive = item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
              const isHovered = hoveredPath === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onMouseEnter={() => setHoveredPath(item.to)}
                  className={`relative rounded-full px-4 py-2 text-[13.5px] transition-colors duration-200 ${
                    isActive
                      ? 'font-bold text-white'
                      : 'font-medium text-[#473B34] hover:text-[#1F1610]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="navbarActivePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#4A2814] via-[#6B4226] to-[#985B2D] shadow-sm shadow-brand-950/20"
                    />
                  )}
                  {!isActive && isHovered && (
                    <motion.span
                      layoutId="navbarHoverPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#FAF6F0]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Kanan: 1 Tombol CTA Bersih & Menonjol (atau Dropdown Admin bila staff login) */}
          <div className="hidden items-center gap-2 md:flex">
            {user && isStaff ? (
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-xs font-bold transition ${
                    profileOpen
                      ? 'border-brand-300 bg-white text-brand-800 shadow-md'
                      : 'border-[#E6D9C9] bg-white/95 text-[#1F1610] shadow-sm hover:border-brand-400'
                  }`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#452412] to-[#8C5429] text-[11px] font-extrabold text-white">
                    {initials}
                  </span>
                  <span className="max-w-[96px] truncate">{firstName}</span>
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                    Admin
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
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
                      className="absolute right-0 mt-2.5 w-64 origin-top-right overflow-hidden rounded-2xl border border-[#E5D9CA] bg-white shadow-xl shadow-brand-950/15"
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
                          Keluar dari Admin
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                to="/pesan"
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#522D16] via-[#7A4726] to-[#B06932] px-6 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(122,71,38,0.55)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(122,71,38,0.68)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                />
                <span className="relative z-10">Pesan Sekarang</span>
                <ArrowRight className="relative z-10 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#EFE6DA] bg-white text-[#1F1610] shadow-sm transition hover:border-brand-400 lg:hidden"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Floating Mobile Drawer Card */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
              className="mx-auto mt-2 max-w-6xl overflow-hidden rounded-3xl border border-[#E5D9CA] bg-white/95 p-4 shadow-2xl shadow-brand-950/15 backdrop-blur-2xl lg:hidden"
            >
              <div className="grid grid-cols-2 gap-1.5">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `rounded-2xl px-3.5 py-2.5 text-sm transition ${
                        isActive
                          ? 'bg-gradient-to-r from-[#452412] to-[#7B4926] font-bold text-white shadow-sm'
                          : 'bg-[#FAF6F0]/70 font-semibold text-[#3D281C] hover:bg-brand-50'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
                {user && isStaff ? (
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
                      Keluar dari Admin
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={openChatbot}
                      className="btn-secondary w-full py-2.5 text-xs"
                    >
                      <Bot className="h-4 w-4 text-brand-700" /> Tanya AI
                    </button>
                    <Link
                      to="/pesan"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#3D1F0E] via-[#6B4226] to-[#985B2D] px-4 py-2.5 text-xs font-bold text-white shadow-sm"
                    >
                      Pesan Sekarang <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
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
              <div className="flex items-center gap-3">
                <BrandLogo size="md" variant="dark" />
                <div>
                  <p className="text-base font-extrabold text-white">{settings.brand_name}</p>
                  <p className="text-xs text-slate-400">{settings.legal_name}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Software house profesional Indonesia untuk pemesanan website, toko online, aplikasi mobile, dan sistem custom dengan harga transparan, kontrak resmi, dan konsultasi langsung via WhatsApp.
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
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Bantuan &amp; Legal</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link to="/legal/syarat" className="hover:text-white transition">Syarat Layanan</Link></li>
                <li><Link to="/legal/privasi" className="hover:text-white transition">Kebijakan Privasi (UU PDP)</Link></li>
                <li><Link to="/legal/garansi" className="hover:text-white transition">Kebijakan Revisi &amp; Garansi</Link></li>
                <li><a href="/api/content/sitemap.xml" className="hover:text-white transition">Sitemap XML</a></li>
              </ul>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={openChatbot}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
                >
                  <Bot className="h-4 w-4" />
                  Tanya AI
                </button>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>

          <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} {settings.legal_name}. Seluruh hak cipta dilindungi.</p>
            <p>{settings.phone_display} • {settings.email}</p>
          </div>
        </div>
      </footer>

      {/* Chatbot Interaktif Mengambang (Menggantikan Halaman Kontak) */}
      <SiteChatbot />
    </div>
  );
}
