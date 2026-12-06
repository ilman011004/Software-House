import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CreditCard,
  FileText,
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

// Public Pages (tanpa perlu login — pesan langsung lanjut WhatsApp + Chatbot)
import { HomePage } from './pages/public/HomePage';
import { ServicesPage } from './pages/public/ServicesPage';
import { PricingPage } from './pages/public/PricingPage';
import { PortfolioPage } from './pages/public/PortfolioPage';
import { PortfolioDetailPage } from './pages/public/PortfolioDetailPage';
import { ClientsPage } from './pages/public/ClientsPage';
import { OrderPage } from './pages/public/OrderPage';
import { BlogPage } from './pages/public/BlogPage';
import { BlogDetailPage } from './pages/public/BlogDetailPage';
import { ProposalReviewPage } from './pages/public/ProposalReviewPage';
import { PublicInvoicePayPage } from './pages/public/PublicInvoicePayPage';
import { LegalPage } from './pages/public/LegalPage';
import { LoginPage, ResetPasswordPage } from './pages/auth/AuthPages';

// Admin Dashboard Pages (Manajemen Internal)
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
  { to: '/admin/proyek', label: 'Proyek Internal', icon: FolderKanban, roles: ['owner', 'admin', 'sales', 'pm', 'developer'] },
  { to: '/admin/tagihan', label: 'Tagihan', icon: CreditCard, roles: ['owner', 'admin', 'sales'] },
  { to: '/admin/cms', label: 'Kelola Website', icon: FileEdit, roles: ['owner', 'admin', 'sales', 'pm'] },
  { to: '/admin/keamanan', label: 'Pengaturan & Tim', icon: ShieldCheck, roles: ['owner', 'admin', 'sales', 'pm', 'developer'] },
];

function AdminShellRoute() {
  const { user } = useAuth();
  const visibleNav = ADMIN_NAV.filter((item) => !item.roles || item.roles.includes(user?.role));
  return (
    <DashboardShell
      title="Dasbor Admin"
      subtitle="Manajemen pesanan masuk, proyek internal, penawaran, tagihan, CMS website, dan tim"
      navItems={visibleNav}
      badgeLabel={user?.role ? `Tim • ${user.role.toUpperCase()}` : 'Admin Internal'}
    />
  );
}

function ProtectedRoute({ children, staffOnly = false }) {
  const { user, loading, isStaff } = useAuth();
  const location = useLocation();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#180F0A] text-sm text-stone-300">Memeriksa sesi admin...</div>;
  }
  if (!user) {
    const target = `${location.pathname}${location.search}`;
    const qs = target && target !== '/admin' && target !== '/admin/login' ? `?redirect=${encodeURIComponent(target)}` : '';
    return <Navigate to={`/admin/login${qs}`} replace />;
  }
  if (staffOnly && !isStaff) {
    return <Navigate to="/" replace />;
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
              {/* Situs Publik (Tanpa Login — Pesan Langsung Lanjut WhatsApp + Chatbot) */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/layanan" element={<ServicesPage />} />
                <Route path="/paket-harga" element={<PricingPage />} />
                <Route path="/portofolio" element={<PortfolioPage />} />
                <Route path="/portofolio/:slug" element={<PortfolioDetailPage />} />
                <Route path="/klien" element={<ClientsPage />} />

                {/* Pemesanan Langsung Tanpa Login */}
                <Route path="/pesan" element={<OrderPage />} />
                <Route path="/pesan/:slug" element={<OrderPage />} />
                <Route path="/kirim-brief" element={<OrderPage />} />
                <Route path="/checkout/:slug" element={<OrderPage />} />

                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/:slug" element={<BlogDetailPage />} />
                <Route path="/penawaran/:token" element={<ProposalReviewPage />} />
                <Route path="/bayar/:token" element={<PublicInvoicePayPage />} />
                <Route path="/legal/:docType" element={<LegalPage />} />

                {/* Redirect bersih untuk tautan lama */}
                <Route path="/masuk" element={<Navigate to="/admin/login" replace />} />
                <Route path="/reset-password" element={<Navigate to="/admin/reset-password" replace />} />
                <Route path="/kontak" element={<Navigate to="/" replace />} />
                <Route path="/daftar" element={<Navigate to="/pesan" replace />} />
                <Route path="/profil" element={<Navigate to="/" replace />} />
                <Route path="/profil/*" element={<Navigate to="/" replace />} />
                <Route path="/portal" element={<Navigate to="/" replace />} />
                <Route path="/portal/*" element={<Navigate to="/" replace />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Autentikasi Khusus Admin / Tim (Standalone — terpisah dari layout situs publik) */}
              <Route path="/admin/login" element={<LoginPage />} />
              <Route path="/admin/reset-password" element={<ResetPasswordPage />} />

              {/* Dasbor Manajemen Admin Internal */}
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
