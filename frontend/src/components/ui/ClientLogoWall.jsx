import { motion } from 'framer-motion';
import { EASE_PREMIUM } from '../motion/MotionPrimitives';

/**
 * Tampilan Logo Klien bersih (gaya logo wall tanpa kotak/deskripsi panjang)
 * Dipakai di Beranda (HomePage) dan Halaman Klien (/klien).
 */
export function ClientLogoWall({ clients = [] }) {
  if (!clients.length) return null;

  return (
    <div className="grid grid-cols-2 items-center justify-items-center gap-x-8 gap-y-12 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {clients.map((c, idx) => {
        const inner = c.logo_url ? (
          <img
            src={c.logo_url}
            alt={c.name}
            title={c.name}
            loading="lazy"
            className="max-h-12 max-w-[155px] object-contain transition duration-300 group-hover:scale-105 sm:max-h-14"
          />
        ) : (
          /* Fallback wordmark minimalis bila Admin belum mengunggah file gambar logo */
          <div
            title={c.name}
            className="flex min-w-0 max-w-full items-center gap-2.5 px-2 py-1 text-slate-700 opacity-80 transition duration-300 group-hover:opacity-100"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold tracking-tight text-brand-700">
              {c.name
                .split(/\s+/)
                .filter((w) => !['PT', 'CV', 'UD'].includes(w.toUpperCase()))
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase() || c.name.slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0 max-w-[135px] truncate text-sm font-extrabold tracking-tight text-slate-800">
              {c.name}
            </span>
          </div>
        );

        return (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.35), ease: EASE_PREMIUM }}
            whileHover={{ y: -3 }}
            className="group flex h-16 w-full min-w-0 items-center justify-center"
          >
            {c.website_url ? (
              <a
                href={c.website_url}
                target="_blank"
                rel="noreferrer"
                aria-label={c.name}
                className="flex min-w-0 max-w-full items-center justify-center"
              >
                {inner}
              </a>
            ) : (
              inner
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
