import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Code2, LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';

export function DashboardShell({ title, subtitle, navItems, badgeLabel }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const { settings } = useSite();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/masuk');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-obsidian-950 text-slate-200">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-600 to-fuchsia-600 text-white shadow-sm shadow-brand-600/30">
              <Code2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-white">{settings.brand_name}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-300">{badgeLabel}</p>
            </div>
          </Link>
          <button type="button" onClick={() => setSidebarOpen(false)} className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-brand-600 to-fuchsia-600 text-white shadow-md shadow-brand-700/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="truncate text-xs font-bold text-white">{user?.name}</p>
          <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
          <span className="mt-1.5 inline-block rounded bg-brand-500/20 px-2 py-0.5 font-mono text-[10px] uppercase text-brand-200">
            {user?.role}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10">
            <ExternalLink className="h-3.5 w-3.5" /> Situs Publik
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950 hover:text-rose-200"
            title="Keluar"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAF9]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw]">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Buka sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">{title}</h1>
              {subtitle && <p className="hidden text-xs text-slate-500 sm:block">{subtitle}</p>}
            </div>
          </div>
          <Link to="/admin/penawaran" className="btn-primary px-3.5 py-2 text-xs">
            + Buat Penawaran
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
