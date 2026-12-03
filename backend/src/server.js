import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseHealth, pool } from './config/db.js';
import { logger } from './utils/logger.js';
import { runDueInvoiceReminders } from './modules/notifications/service.js';
import { runRecurringMaintenanceBilling } from './modules/billing/recurringService.js';

const app = createApp();

let reminderTimer = null;
let initialSchedulerTimer = null;

async function start() {
  try {
    const health = await checkDatabaseHealth();
    logger.info('PostgreSQL connected', { serverTime: health.server_time });
  } catch (err) {
    logger.warn('PostgreSQL belum terhubung saat startup — pastikan layanan PostgreSQL aktif dan jalankan db:setup', {
      error: err.message,
    });
  }

  const server = app.listen(env.port, () => {
    logger.info(`${env.appName} Backend API aktif di http://localhost:${env.port}`, {
      env: env.nodeEnv,
      midtransMode: env.midtrans.isSimulationMode ? 'simulation' : env.midtrans.isProduction ? 'production' : 'sandbox',
      adminRequire2FA: env.adminRequire2FA,
    });
    if (env.isProd && (!env.midtrans.serverKey || !env.midtrans.serverKey.trim())) {
      logger.warn('PERINGATAN PRODUKSI: MIDTRANS_SERVER_KEY masih kosong. Pembayaran Midtrans tidak akan aktif sampai kunci diisi.');
    }
  });

  // Penjadwal otomatis setiap 6 jam: pengingat jatuh tempo (F-13) + penagihan pemeliharaan bulanan berulang
  const runScheduledJobs = async () => {
    await runDueInvoiceReminders();
    await runRecurringMaintenanceBilling();
  };

  initialSchedulerTimer = setTimeout(() => {
    runScheduledJobs();
  }, 30 * 1000);
  if (initialSchedulerTimer.unref) initialSchedulerTimer.unref();

  reminderTimer = setInterval(() => {
    runScheduledJobs();
  }, 6 * 60 * 60 * 1000);
  if (reminderTimer.unref) reminderTimer.unref();

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    if (initialSchedulerTimer) clearTimeout(initialSchedulerTimer);
    if (reminderTimer) clearInterval(reminderTimer);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();
