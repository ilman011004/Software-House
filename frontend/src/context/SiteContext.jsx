import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api';

const DEFAULT_SETTINGS = {
  brand_name: 'KarsaKode Studio',
  legal_name: 'PT KarsaKode Teknologi Nusantara',
  tagline: 'Software House Indonesia',
  hero_badge: 'Software House Resmi Indonesia • Pembayaran Terverifikasi Midtrans',
  hero_title: 'Bangun Website & Aplikasi Bisnis dengan Harga Jelas dan Milestone Terukur.',
  hero_subtitle:
    'Dari landing page UMKM hingga aplikasi mobile dan sistem ERP perusahaan — dikerjakan langsung oleh tim internal kami dengan harga transparan, kontrak PDF resmi, dan progres yang mudah dipantau langsung di akun Anda.',
  email: 'halo@karsakode.id',
  sales_email: 'sales@karsakode.id',
  whatsapp_number: '6281234567890',
  phone_display: '+62 812-3456-7890',
  address: 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan 12190',
  business_hours: 'Senin–Jumat, 09.00–18.00 WIB',
  referral_commission_percent: 10,
};

const SiteContext = createContext({
  settings: DEFAULT_SETTINGS,
  isProduction: false,
  allowDemoGoogleAuth: false,
  adminRequire2FA: false,
  midtransMode: 'simulation',
  refreshSettings: async () => {},
});

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isProduction, setIsProduction] = useState(false);
  const [allowDemoGoogleAuth, setAllowDemoGoogleAuth] = useState(false);
  const [adminRequire2FA, setAdminRequire2FA] = useState(false);
  const [midtransMode, setMidtransMode] = useState('simulation');

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.get('/api/content/settings');
      if (data?.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      setIsProduction(Boolean(data?.isProduction));
      setAllowDemoGoogleAuth(Boolean(data?.allowDemoGoogleAuth));
      setAdminRequire2FA(Boolean(data?.adminRequire2FA));
      if (data?.midtransMode) setMidtransMode(data.midtransMode);
    } catch {
      // keep safe defaults
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SiteContext.Provider value={{ settings, isProduction, allowDemoGoogleAuth, adminRequire2FA, midtransMode, refreshSettings }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  return useContext(SiteContext);
}
