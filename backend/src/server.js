import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseHealth, pool } from './config/db.js';
import { logger } from './utils/logger.js';
import { runDueInvoiceReminders } from './modules/notifications/service.js';

const app = createApp();

let reminderTimer = null;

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
    });
  });

  // F-13: Periodic invoice expiry & reminder check every 6 hours
  reminderTimer = setInterval(() => {
    runDueInvoiceReminders();
  }, 6 * 60 * 60 * 1000);

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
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
