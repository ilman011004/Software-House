import { useEffect } from 'react';
import { useSite } from '../../context/SiteContext';

export function DocumentHead({ title, description }) {
  const { settings } = useSite();
  const brand = settings?.brand_name || 'KarsaKode Studio';

  useEffect(() => {
    document.title = title ? `${title} | ${brand}` : `${brand} — Jasa Pembuatan Web & Aplikasi Indonesia`;

    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
  }, [title, description, brand]);

  return null;
}
