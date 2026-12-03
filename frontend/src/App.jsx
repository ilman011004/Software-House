import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CreditCard,
  FileText,
  MessageSquare,
  Users,
  FileEdit,
  ShieldCheck,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import { ToastProvider } from './context/ToastContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardShell } from './components/layout/DashboardShell';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { NotFoundPage } from './pages/public/NotFoundPage';

// Public & User Pages
import { HomePage } from './pages/public/HomePage';
import { ServicesPage } from './pages/public/ServicesPage';
import { PricingPage } from './pages/public/PricingPage';
import { PortfolioPage } from './pages/public/PortfolioPage';
import { PortfolioDetailPage } from './pages/public/PortfolioDetailPage';
import { ClientsPage } from './pages/public/ClientsPage';
import { OrderPage } from './pages/public/OrderPage';
import { BlogPage } from './pages/public/BlogPage';
import { BlogDetailPage } from './pages/public/BlogDetailPage';
import { ContactPage } from './pages/public/ContactPage';
import { ProposalReviewPage } from './pages/public/ProposalReviewPage';
import { LegalPage } from './pages/public/LegalPage';
import { LoginPage, RegisterPage, ResetPasswordPage } from './pages/auth/AuthPages';

// Clean User Profile Pages (tanpa dashboard sidebar — 2 usecase bersih: User & Admin)
import { UserProfilePage } from './pages/profile/UserProfilePage';
import { PortalProjectDetail } from './pages/portal/PortalProjectDetail';
import { PortalTickets } from './pages/portal/PortalTickets';

// Admin Dashboard Pages
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminLeads } from './pages/admin/AdminLeads';
import { AdminLeadDetail } from './pages/admin/AdminLeadDetail';
import { AdminProposals } from './pages/admin/AdminProposals';
import { AdminProposalForm } from './pages/admin/AdminProposalForm';
import { AdminProjects } from './pages/admin/AdminProjects';
import { AdminProjectDetail } from './pages/admin/AdminProjectDetail';
import { AdminInvoices } from './pages/admin/AdminInvoices';
import { AdminInvoiceForm } from './pages/admin/AdminInvoiceForm';
import { AdminCMS } from './pages/admin/AdminCMS';
import { AdminCMSEditor } from './pages/admin/AdminCMSEditor';
import { AdminSecurity } from './pages/admin/AdminSecurity';
import { AdminTeamForm } from './pages/admin/AdminTeamForm';

const ADMIN_NAV = [
  { to: '/admin', label: 'Ringkasan', icon: LayoutDashboard, end: true, roles: ['owner', 'admin'] },
  { to: '/admin/leads', label: 'Pesanan Masuk', icon: Users, roles: ['owner', 'admin', 'sales', 'pm'] },
  { to: '/admin/penawaran', label: 'Penawaran', icon: FileText, roles: ['owner', 'admin', 'sales', 'pm'] },
  { to: '/admin/proyek', label: 'Proyek Berjalan', icon: FolderKanban, roles: ['owner', 'admin', 'sales', 'pm', 'developer'] },
  { to: '/admin/tagihan', label: 'Tagihan', icon: CreditCard, roles: ['owner', 'admin', 'sales'] },
  { to: '/admin/tiket', label: 'Pesan & Revisi', icon: MessageSquare, roles: ['owner', 'admin', 'sales', 'pm', 'developer'] },
  { to: '/admin/cms', label: 'Kelola Website', icon: FileEdit, roles: ['owner', 'admin', 'sales', 'pm'] },
  { to: '/admin/keamanan', label: 'Pengaturan & Tim', icon: ShieldCheck, roles: ['owner', 'admin', 'sales', 'pm', 'developer'] },
];

function AdminShellRoute() {
  const { user } = useAuth();
  const visibleNav = ADMIN_NAV.filter((item) => !item.roles || item.roles.includes(user?.role));
  return (
    <DashboardShell
      title="Dasbor Admin"
      subtitle="Kelola pesanan masuk, penawaran, proyek, invoice Midtrans, CMS, tim, dan laporan"
      navItems={visibleNav}
      badgeLabel={user?.role ? `Tim • ${user.role.toUpperCase()}` : 'Admin Internal'}
    />
  );
}

function ProtectedRoute({ children, staffOnly = false, reason = '' }) {
  const { user, loading, isStaff } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Memeriksa sesi...</div>;
  }
  if (!user) {
    const target = `${location.pathname}${location.search}`;
    const params = new URLSearchParams();
    if (target && target !== '/masuk' && target !== '/daftar') {
      params.set('redirect', target);
    }
    if (reason) {
      params.set('reason', reason);
    }
    const qs = params.toString();
    return <Navigate to={qs ? `/masuk?${qs}` : '/masuk'} replace />;
  }
  if (staffOnly && !isStaff) {
    return <Navigate to="/profil" replace />;
  }
  return children;
}

export default function App() {
  return (
    <SiteProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Situs Publik + Halaman Profil Pembeli (User) */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/layanan" element={<ServicesPage />} />
                <Route path="/paket-harga" element={<PricingPage />} />
                <Route path="/portofolio" element={<PortfolioPage />} />
                <Route path="/portofolio/:slug" element={<PortfolioDetailPage />} />
                <Route path="/klien" element={<ClientsPage />} />

                {/* Form Pemesanan & Biodata PT/Usaha — WAJIB Login / Daftar terlebih dahulu */}
                <Route
                  path="/pesan"
                  element={
                    <ProtectedRoute reason="order">
                      <OrderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/pesan/:slug"
                  element={
                    <ProtectedRoute reason="order">
                      <OrderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/kirim-brief"
                  element={
                    <ProtectedRoute reason="order">
                      <OrderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/checkout/:slug"
                  element={
                    <ProtectedRoute reason="order">
                      <OrderPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/:slug" element={<BlogDetailPage />} />
                <Route path="/kontak" element={<ContactPage />} />
                <Route path="/penawaran/:token" element={<ProposalReviewPage />} />
                <Route path="/legal/:docType" element={<LegalPage />} />
                <Route path="/masuk" element={<LoginPage />} />
                <Route path="/daftar" element={<RegisterPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Halaman Profil User (tanpa dashboard sidebar) */}
                <Route
                  path="/profil"
                  element={
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profil/proyek/:id"
                  element={
                    <ProtectedRoute>
                      <PortalProjectDetail />
                    </ProtectedRoute>
                  }
                />

                {/* Redirect kompatibilitas untuk tautan /portal lama */}
                <Route path="/portal" element={<Navigate to="/profil" replace />} />
                <Route path="/portal/proyek" element={<Navigate to="/profil?tab=pesanan" replace />} />
                <Route path="/portal/proyek/:id" element={<ProtectedRoute><PortalProjectDetail /></ProtectedRoute>} />
                <Route path="/portal/penawaran" element={<Navigate to="/profil?tab=tagihan" replace />} />
                <Route path="/portal/tagihan" element={<Navigate to="/profil?tab=tagihan" replace />} />
                <Route path="/portal/tiket" element={<Navigate to="/profil?tab=pesan" replace />} />
                <Route path="/portal/pengaturan" element={<Navigate to="/profil?tab=akun" replace />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Dasbor Admin Internal (Hanya untuk Pemilik / Tim) */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute staffOnly>
                    <AdminShellRoute />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverview />} />
                <Route path="leads" element={<AdminLeads />} />
                <Route path="leads/:id" element={<AdminLeadDetail />} />
                <Route path="penawaran" element={<AdminProposals />} />
                <Route path="penawaran/baru" element={<AdminProposalForm />} />
                <Route path="penawaran/:id/edit" element={<AdminProposalForm />} />
                <Route path="proyek" element={<AdminProjects />} />
                <Route path="proyek/:id" element={<AdminProjectDetail />} />
                <Route path="tagihan" element={<AdminInvoices />} />
                <Route path="tagihan/baru" element={<AdminInvoiceForm />} />
                <Route path="tiket" element={<PortalTickets isAdminView />} />
                <Route path="cms" element={<AdminCMS />} />
                <Route path="cms/:type/baru" element={<AdminCMSEditor />} />
                <Route path="cms/:type/:id/edit" element={<AdminCMSEditor />} />
                <Route path="keamanan" element={<AdminSecurity />} />
                <Route path="keamanan/tambah-tim" element={<AdminTeamForm />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </SiteProvider>
  );
}
