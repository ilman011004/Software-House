import path from 'path';
import { fileURLToPath } from 'url';
import { pool, withTransaction } from '../config/db.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);

/**
 * Membersihkan seluruh data dummy / uji coba sebelum website dipublikasikan (Go-Live).
 * TETAP MEMPERTAHANKAN:
 * - Akun Owner/Admin (`admin@karsakode.id` & staf internal)
 * - Pengaturan identitas situs (`site_settings`)
 * - 5 Layanan (`services`), 8 Paket Harga (`packages`), Portofolio, dan Blog
 *
 * MENGHAPUS:
 * - Pesanan/leads uji coba, penawaran, proyek dummy, kontrak, milestone, file, invoice, log webhook,
 *   tiket/pesan, komisi referral, pesan kontak, log notifikasi, dan akun klien demo.
 */
export async function cleanDemoData() {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM ticket_messages');
    await client.query('DELETE FROM tickets');
    await client.query('DELETE FROM payment_transactions');
    await client.query('DELETE FROM invoices');
    await client.query('DELETE FROM project_files');
    await client.query('DELETE FROM milestones');
    await client.query('DELETE FROM contracts');
    await client.query('DELETE FROM referrals');
    await client.query('DELETE FROM projects');
    await client.query('DELETE FROM proposals');
    await client.query('DELETE FROM leads');
    await client.query('DELETE FROM contact_messages');
    await client.query('DELETE FROM notification_logs');
    await client.query('DELETE FROM audit_logs');
    await client.query("DELETE FROM users WHERE role = 'client'");
  });

  logger.info('Data demo & uji coba berhasil dibersihkan. Database kini bersih dan siap untuk produksi (Go-Live)!');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  cleanDemoData()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error('Gagal membersihkan data demo', { error: err.message });
      await pool.end();
      process.exit(1);
    });
}
