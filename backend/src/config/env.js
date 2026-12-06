import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get isProd() {
    return process.env.NODE_ENV === 'production';
  },
  port: Number(process.env.PORT || 4000),
  appName: process.env.APP_NAME || 'KarsaKode Studio',
  companyLegalName: process.env.COMPANY_LEGAL_NAME || 'PT KarsaKode Teknologi Nusantara',
  companyAddress: process.env.COMPANY_ADDRESS || 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan 12190',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  publicApiUrl: process.env.PUBLIC_API_URL || 'http://localhost:4000',

  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://karsakode:karsakode_dev_2026@localhost:5432/karsakode_db',
  dbSsl: process.env.DB_SSL === 'true',

  jwtSecret:
    process.env.JWT_SECRET ||
    'karsakode_dev_only_jwt_secret_please_change_in_production_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  get adminRequire2FA() {
    return process.env.ADMIN_REQUIRE_2FA === 'true';
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  get allowDemoGoogleAuth() {
    return process.env.NODE_ENV === 'development' && process.env.ALLOW_DEMO_GOOGLE_AUTH === 'true';
  },

  midtrans: {
    get isProduction() {
      return process.env.MIDTRANS_IS_PRODUCTION === 'true';
    },
    get serverKey() {
      return process.env.MIDTRANS_SERVER_KEY || '';
    },
    get clientKey() {
      return process.env.MIDTRANS_CLIENT_KEY || '';
    },
    merchantId: process.env.MIDTRANS_MERCHANT_ID || '',
    get isSimulationMode() {
      if (process.env.NODE_ENV === 'production') return false;
      return !this.serverKey || this.serverKey.trim() === '';
    },
    get snapApiUrl() {
      return this.isProduction
        ? 'https://app.midtrans.com/snap/v1/transactions'
        : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    },
    get apiBaseUrl() {
      return this.isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
    },
    get snapJsUrl() {
      return this.isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js';
    },
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'KarsaKode Studio <halo@karsakode.id>',
  },

  whatsapp: {
    apiUrl: process.env.WHATSAPP_API_URL || '',
    apiToken: process.env.WHATSAPP_API_TOKEN || '',
    adminPhone: process.env.WHATSAPP_ADMIN_PHONE || '6281234567890',
  },

  alertWebhookUrl: process.env.ALERT_WEBHOOK_URL || '',
  storageRoot: path.join(backendRoot, 'storage'),
};
