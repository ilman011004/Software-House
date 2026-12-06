import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Upload, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { MarkdownContent } from '../../components/ui/MarkdownContent';

const TYPE_META = {
  services: { label: 'Layanan', apiSegment: 'services', backTab: 'services' },
  packages: { label: 'Paket Harga', apiSegment: 'packages', backTab: 'packages' },
  portfolios: { label: 'Portofolio', apiSegment: 'portfolios', backTab: 'portfolios' },
  clients: { label: 'Logo Klien', apiSegment: 'clients', backTab: 'clients' },
  posts: { label: 'Artikel Blog', apiSegment: 'blog', backTab: 'posts' },
};

function parseResultsText(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [metric, ...rest] = line.split('|');
      return { metric: (metric || '').trim(), label: rest.join('|').trim() || 'Pencapaian proyek' };
    })
    .filter((r) => r.metric);
}

function dateInputValue(value) {
  return value ? String(value).slice(0, 10) : '';
}

/**
 * Halaman Formulir Khusus Tambah / Edit item CMS (/admin/cms/:type/baru & /admin/cms/:type/:id/edit)
 */
export function AdminCMSEditor() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const meta = TYPE_META[type];
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [svcForm, setSvcForm] = useState({
    title: '',
    category: 'website',
    icon: 'globe',
    short_description: '',
    description: '',
    estimated_duration: '7 – 14 hari kerja',
    deliverablesText: 'Desain UI/UX Responsif\nOptimasi SEO Dasar\nGaransi Bug 30 Hari',
    techText: 'React, Node.js, PostgreSQL',
    sort_order: 0,
    is_published: true,
  });

  const [pkgForm, setPkgForm] = useState({
    name: '',
    category: 'website',
    mechanism: 'checkout',
    price: 3500000,
    price_prefix: '',
    estimated_days: 14,
    estimated_duration_label: '7 – 14 hari kerja',
    summary: '',
    ideal_for: '',
    featuresText: 'Desain Responsif Mobile-First\nOptimasi SEO Dasar\nGaransi Bug 30 Hari',
    is_featured: false,
    is_published: true,
  });

  const [pfForm, setPfForm] = useState({
    title: '',
    client_name: '',
    industry: '',
    category: 'website',
    summary: '',
    challenge: '',
    solution: '',
    duration_label: '4 minggu',
    cover_image: '',
    live_url: '',
    resultsText: '+100% | Peningkatan performa bisnis\n99.9% | Uptime server stabil',
    techText: 'React, Node.js, PostgreSQL',
    is_featured: true,
    is_published: true,
  });

  const [clientForm, setClientForm] = useState({
    name: '',
    industry: '',
    logo_url: '',
    website_url: '',
    project_summary: '',
    year: String(new Date().getFullYear()),
    is_featured: true,
    is_published: true,
    sort_order: 0,
  });

  const [postForm, setPostForm] = useState({
    title: '',
    slug: '',
    category: 'Panduan UMKM',
    excerpt: '',
    content: '',
    tagsText: '',
    cover_image: '',
    author_name: '',
    reading_minutes: 5,
    seo_title: '',
    seo_description: '',
    published_at: '',
    is_published: false,
  });

  useEffect(() => {
    if (!isEdit || !meta) return;
    api
      .get('/api/content/admin/all')
      .then((res) => {
        const list = res[type] || [];
        const item = list.find((row) => String(row.id) === String(id));
        if (!item) {
          toast.error(`${meta.label} tidak ditemukan.`);
          navigate(`/admin/cms?tab=${meta.backTab}`);
          return;
        }
        if (type === 'services') {
          setSvcForm({
            title: item.title || '',
            category: item.category || 'website',
            icon: item.icon || 'globe',
            short_description: item.short_description || '',
            description: item.description || '',
            estimated_duration: item.estimated_duration || '',
            deliverablesText: Array.isArray(item.deliverables) ? item.deliverables.join('\n') : '',
            techText: Array.isArray(item.tech_stack) ? item.tech_stack.join(', ') : '',
            sort_order: Number(item.sort_order || 0),
            is_published: Boolean(item.is_published),
          });
        } else if (type === 'packages') {
          setPkgForm({
            name: item.name || '',
            category: item.category || 'website',
            mechanism: item.mechanism || 'checkout',
            price: item.price || 0,
            price_prefix: item.price_prefix || '',
            estimated_days: item.estimated_days || 14,
            estimated_duration_label: item.estimated_duration_label || '',
            summary: item.summary || '',
            ideal_for: item.ideal_for || '',
            featuresText: Array.isArray(item.features) ? item.features.join('\n') : '',
            is_featured: Boolean(item.is_featured),
            is_published: Boolean(item.is_published),
          });
        } else if (type === 'portfolios') {
          setPfForm({
            title: item.title || '',
            client_name: item.client_name || '',
            industry: item.industry || '',
            category: item.category || 'website',
            summary: item.summary || '',
            challenge: item.challenge || '',
            solution: item.solution || '',
            duration_label: item.duration_label || '',
            cover_image: item.cover_image || '',
            live_url: item.live_url || '',
            resultsText: Array.isArray(item.results) ? item.results.map((r) => `${r.metric} | ${r.label}`).join('\n') : '',
            techText: Array.isArray(item.tech_stack) ? item.tech_stack.join(', ') : '',
            is_featured: Boolean(item.is_featured),
            is_published: Boolean(item.is_published),
          });
        } else if (type === 'clients') {
          setClientForm({
            name: item.name || '',
            industry: item.industry || '',
            logo_url: item.logo_url || '',
            website_url: item.website_url || '',
            project_summary: item.project_summary || '',
            year: item.year || '',
            is_featured: Boolean(item.is_featured),
            is_published: Boolean(item.is_published),
            sort_order: Number(item.sort_order || 0),
          });
        } else if (type === 'posts') {
          setPostForm({
            title: item.title || '',
            slug: item.slug || '',
            category: item.category || '',
            excerpt: item.excerpt || '',
            content: item.content || '',
            tagsText: Array.isArray(item.tags) ? item.tags.join(', ') : '',
            cover_image: item.cover_image || '',
            author_name: item.author_name || '',
            reading_minutes: Number(item.reading_minutes || 5),
            seo_title: item.seo_title || '',
            seo_description: item.seo_description || '',
            published_at: dateInputValue(item.published_at),
            is_published: Boolean(item.is_published),
          });
        }
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, meta, navigate, toast, type]);

  if (!meta) {
    return (
      <div className="card p-8 text-center text-sm text-slate-600">
        Halaman editor tidak dikenal.{' '}
        <Link to="/admin/cms" className="font-bold text-brand-700 underline">Kembali ke Kelola Website</Link>
      </div>
    );
  }

  const backHref = `/admin/cms?tab=${meta.backTab}`;

  const uploadImage = async (file, onUrl) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.upload('/api/content/admin/upload-media', fd);
      onUrl(res.url);
      toast.success('Gambar berhasil diunggah!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload;
      if (type === 'services') {
        payload = {
          title: svcForm.title,
          category: svcForm.category,
          icon: svcForm.icon,
          short_description: svcForm.short_description,
          description: svcForm.description,
          estimated_duration: svcForm.estimated_duration,
          deliverables: svcForm.deliverablesText.split('\n').map((s) => s.trim()).filter(Boolean),
          tech_stack: svcForm.techText.split(',').map((s) => s.trim()).filter(Boolean),
          sort_order: Number(svcForm.sort_order || 0),
          is_published: svcForm.is_published,
        };
      } else if (type === 'packages') {
        payload = {
          ...pkgForm,
          features: pkgForm.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
        };
      } else if (type === 'portfolios') {
        payload = {
          title: pfForm.title,
          client_name: pfForm.client_name,
          industry: pfForm.industry,
          category: pfForm.category,
          summary: pfForm.summary,
          challenge: pfForm.challenge,
          solution: pfForm.solution,
          duration_label: pfForm.duration_label,
          cover_image: pfForm.cover_image,
          live_url: pfForm.live_url,
          results: parseResultsText(pfForm.resultsText),
          tech_stack: pfForm.techText.split(',').map((s) => s.trim()).filter(Boolean),
          is_featured: pfForm.is_featured,
          is_published: pfForm.is_published,
        };
      } else if (type === 'clients') {
        payload = clientForm;
      } else if (type === 'posts') {
        payload = {
          ...postForm,
          tags: postForm.tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
          reading_minutes: Number(postForm.reading_minutes || 5),
        };
      }

      if (isEdit) {
        await api.put(`/api/content/admin/${meta.apiSegment}/${id}`, payload);
        toast.success(`${meta.label} berhasil diperbarui!`);
      } else {
        await api.post(`/api/content/admin/${meta.apiSegment}`, payload);
        toast.success(`${meta.label} baru berhasil ditambahkan!`);
      }
      navigate(backHref);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <DocumentHead title={`${isEdit ? 'Edit' : 'Tambah'} ${meta.label} | Dasbor Admin`} />

      <div>
        <Link to={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar {meta.label}
        </Link>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
          {isEdit ? `Edit ${meta.label}` : `Tambah ${meta.label} Baru`}
        </h2>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Memuat data...</div>
      ) : (
        <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8">
          {/* FORM LAYANAN */}
          {type === 'services' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Layanan *</label>
                  <input required placeholder="Contoh: Pembuatan Website Profesional" className="input-field" value={svcForm.title} onChange={(e) => setSvcForm({ ...svcForm, title: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="label-field">Kategori</label>
                  <select className="input-field" value={svcForm.category} onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })}>
                    <option value="website">Website</option>
                    <option value="mobile">Aplikasi Mobile</option>
                    <option value="custom_system">Sistem Custom</option>
                    <option value="uiux">Desain UI/UX</option>
                    <option value="maintenance">Pemeliharaan</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Ikon</label>
                  <select className="input-field" value={svcForm.icon} onChange={(e) => setSvcForm({ ...svcForm, icon: e.target.value })}>
                    <option value="globe">Web (Globe)</option>
                    <option value="smartphone">Mobile</option>
                    <option value="layers">Sistem/ERP</option>
                    <option value="palette">UI/UX</option>
                    <option value="shield">Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Estimasi Durasi *</label>
                  <input required placeholder="7 – 14 hari kerja" className="input-field" value={svcForm.estimated_duration} onChange={(e) => setSvcForm({ ...svcForm, estimated_duration: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Urutan Tampil</label>
                  <input type="number" min={0} className="input-field tabular-nums" value={svcForm.sort_order} onChange={(e) => setSvcForm({ ...svcForm, sort_order: Number(e.target.value) })} />
                </div>
              </div>
              <div>
                <label className="label-field">Ringkasan Singkat *</label>
                <input required placeholder="1 kalimat ringkas tentang layanan ini" className="input-field" value={svcForm.short_description} onChange={(e) => setSvcForm({ ...svcForm, short_description: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Deskripsi Lengkap *</label>
                <textarea required rows={4} className="input-field" value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Fitur / Deliverables (1 per baris)</label>
                  <textarea rows={4} className="input-field text-xs" value={svcForm.deliverablesText} onChange={(e) => setSvcForm({ ...svcForm, deliverablesText: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Teknologi (pisahkan dengan koma)</label>
                  <input className="input-field text-xs" value={svcForm.techText} onChange={(e) => setSvcForm({ ...svcForm, techText: e.target.value })} />
                  <label className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input type="checkbox" checked={svcForm.is_published} onChange={(e) => setSvcForm({ ...svcForm, is_published: e.target.checked })} />
                    Tayang di Situs Publik
                  </label>
                </div>
              </div>
            </>
          )}

          {/* FORM PAKET HARGA */}
          {type === 'packages' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Paket *</label>
                  <input required placeholder="Contoh: Website Company Profile" className="input-field" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Harga (Rupiah) *</label>
                  <input required type="number" className="input-field tabular-nums" value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-field">Kategori</label>
                  <select className="input-field" value={pkgForm.category} onChange={(e) => setPkgForm({ ...pkgForm, category: e.target.value })}>
                    <option value="website">Website</option>
                    <option value="mobile">Aplikasi Mobile</option>
                    <option value="custom_system">Sistem Custom</option>
                    <option value="uiux">Desain UI/UX</option>
                    <option value="maintenance">Pemeliharaan</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Skema Pemesanan</label>
                  <select className="input-field" value={pkgForm.mechanism} onChange={(e) => setPkgForm({ ...pkgForm, mechanism: e.target.value })}>
                    <option value="checkout">Paket Tetap</option>
                    <option value="proposal">Penawaran &amp; Milestone</option>
                    <option value="monthly">Langganan Bulanan</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Estimasi Durasi *</label>
                  <input required placeholder="7 – 14 hari kerja" className="input-field" value={pkgForm.estimated_duration_label} onChange={(e) => setPkgForm({ ...pkgForm, estimated_duration_label: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Awalan Harga (Opsional)</label>
                  <input placeholder="Contoh: Mulai dari" className="input-field" value={pkgForm.price_prefix} onChange={(e) => setPkgForm({ ...pkgForm, price_prefix: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Cocok Untuk</label>
                  <input placeholder="Contoh: UMKM berkembang, klinik, PT" className="input-field" value={pkgForm.ideal_for} onChange={(e) => setPkgForm({ ...pkgForm, ideal_for: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label-field">Ringkasan Paket *</label>
                <input required className="input-field" value={pkgForm.summary} onChange={(e) => setPkgForm({ ...pkgForm, summary: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Daftar Fitur (1 per baris)</label>
                <textarea rows={5} className="input-field text-xs" value={pkgForm.featuresText} onChange={(e) => setPkgForm({ ...pkgForm, featuresText: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={pkgForm.is_featured} onChange={(e) => setPkgForm({ ...pkgForm, is_featured: e.target.checked })} />
                  Tandai Paling Diminati (Highlight)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={pkgForm.is_published} onChange={(e) => setPkgForm({ ...pkgForm, is_published: e.target.checked })} />
                  Tayang di Situs Publik
                </label>
              </div>
            </>
          )}

          {/* FORM PORTOFOLIO */}
          {type === 'portfolios' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-field">Judul Studi Kasus *</label>
                  <input required className="input-field" value={pfForm.title} onChange={(e) => setPfForm({ ...pfForm, title: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Nama Klien / PT *</label>
                  <input required className="input-field" value={pfForm.client_name} onChange={(e) => setPfForm({ ...pfForm, client_name: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Industri *</label>
                  <input required placeholder="Logistik, F&B, Klinik" className="input-field" value={pfForm.industry} onChange={(e) => setPfForm({ ...pfForm, industry: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-field">Kategori</label>
                  <select className="input-field" value={pfForm.category} onChange={(e) => setPfForm({ ...pfForm, category: e.target.value })}>
                    <option value="website">Website</option>
                    <option value="mobile">Aplikasi Mobile</option>
                    <option value="custom_system">Sistem Custom</option>
                    <option value="uiux">Desain UI/UX</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Durasi Pengerjaan</label>
                  <input placeholder="4 minggu" className="input-field" value={pfForm.duration_label} onChange={(e) => setPfForm({ ...pfForm, duration_label: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Foto Sampul</label>
                  <div className="flex gap-2">
                    <input placeholder="URL atau Upload →" className="input-field flex-1" value={pfForm.cover_image} onChange={(e) => setPfForm({ ...pfForm, cover_image: e.target.value })} />
                    <label className="btn-secondary shrink-0 cursor-pointer px-3 py-2 text-xs">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      Upload
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], (url) => setPfForm((f) => ({ ...f, cover_image: url })))} />
                    </label>
                  </div>
                </div>
              </div>
              <div>
                <label className="label-field">Link Website Asli (Opsional)</label>
                <input
                  type="url"
                  inputMode="url"
                  pattern="https?://.+"
                  placeholder="https://contoh.com"
                  className="input-field"
                  value={pfForm.live_url}
                  onChange={(e) => setPfForm({ ...pfForm, live_url: e.target.value })}
                />
                <p className="mt-1 text-xs text-slate-500">Gunakan alamat lengkap yang diawali http:// atau https://.</p>
              </div>
              {pfForm.cover_image && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <img src={pfForm.cover_image} alt="Preview" className="h-16 w-28 rounded-lg object-cover" />
                  <span className="truncate text-xs text-slate-500">{pfForm.cover_image}</span>
                </div>
              )}
              <div>
                <label className="label-field">Ringkasan Singkat *</label>
                <input required className="input-field" value={pfForm.summary} onChange={(e) => setPfForm({ ...pfForm, summary: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Tantangan Bisnis Klien *</label>
                  <textarea required rows={3} className="input-field" value={pfForm.challenge} onChange={(e) => setPfForm({ ...pfForm, challenge: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Solusi yang Dibangun *</label>
                  <textarea required rows={3} className="input-field" value={pfForm.solution} onChange={(e) => setPfForm({ ...pfForm, solution: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Hasil / Metrik (Angka | Keterangan, 1 per baris)</label>
                  <textarea rows={3} className="input-field text-xs" value={pfForm.resultsText} onChange={(e) => setPfForm({ ...pfForm, resultsText: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Teknologi (pisahkan dengan koma)</label>
                  <input className="input-field text-xs" value={pfForm.techText} onChange={(e) => setPfForm({ ...pfForm, techText: e.target.value })} />
                  <div className="mt-4 flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={pfForm.is_featured} onChange={(e) => setPfForm({ ...pfForm, is_featured: e.target.checked })} />
                      Tampil di Beranda
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={pfForm.is_published} onChange={(e) => setPfForm({ ...pfForm, is_published: e.target.checked })} />
                      Tayang Publik
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* FORM LOGO KLIEN */}
          {type === 'clients' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Nama Perusahaan / Brand *</label>
                  <input required placeholder="Contoh: PT Maju Bersama" className="input-field" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Logo Perusahaan (PNG / JPG / WebP)</label>
                  <div className="flex gap-2">
                    <input placeholder="URL Logo atau Upload →" className="input-field flex-1" value={clientForm.logo_url} onChange={(e) => setClientForm({ ...clientForm, logo_url: e.target.value })} />
                    <label className="btn-secondary shrink-0 cursor-pointer px-3 py-2 text-xs">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      Upload Logo
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], (url) => setClientForm((f) => ({ ...f, logo_url: url })))} />
                    </label>
                  </div>
                </div>
              </div>
              {clientForm.logo_url && (
                <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">
                  <img src={clientForm.logo_url} alt="Preview logo" className="h-14 max-w-[180px] object-contain" />
                  <span className="truncate text-xs text-slate-500">{clientForm.logo_url}</span>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-field">Bidang Usaha (Opsional)</label>
                  <input placeholder="Logistik, F&B, Klinik" className="input-field" value={clientForm.industry} onChange={(e) => setClientForm({ ...clientForm, industry: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Website Klien (Opsional)</label>
                  <input placeholder="https://..." className="input-field" value={clientForm.website_url} onChange={(e) => setClientForm({ ...clientForm, website_url: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Urutan Tampil</label>
                  <input type="number" min={0} className="input-field tabular-nums" value={clientForm.sort_order} onChange={(e) => setClientForm({ ...clientForm, sort_order: Number(e.target.value) })} />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={clientForm.is_featured} onChange={(e) => setClientForm({ ...clientForm, is_featured: e.target.checked })} />
                  Tampilkan Logo di Beranda
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={clientForm.is_published} onChange={(e) => setClientForm({ ...clientForm, is_published: e.target.checked })} />
                  Tayang di Halaman Klien
                </label>
              </div>
            </>
          )}

          {/* FORM ARTIKEL BLOG */}
          {type === 'posts' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Judul Artikel *</label>
                  <input required className="input-field" value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Slug URL (Opsional)</label>
                  <input placeholder="Dibuat otomatis dari judul jika kosong" className="input-field" value={postForm.slug} onChange={(e) => setPostForm({ ...postForm, slug: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-field">Kategori *</label>
                  <input required placeholder="Panduan UMKM" className="input-field" value={postForm.category} onChange={(e) => setPostForm({ ...postForm, category: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Penulis</label>
                  <input placeholder="Nama penulis" className="input-field" value={postForm.author_name} onChange={(e) => setPostForm({ ...postForm, author_name: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Waktu Baca (menit)</label>
                  <input type="number" min={1} max={120} className="input-field" value={postForm.reading_minutes} onChange={(e) => setPostForm({ ...postForm, reading_minutes: Number(e.target.value) })} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Gambar Sampul</label>
                  <div className="flex gap-2">
                    <input placeholder="URL atau Upload →" className="input-field flex-1" value={postForm.cover_image} onChange={(e) => setPostForm({ ...postForm, cover_image: e.target.value })} />
                    <label className="btn-secondary shrink-0 cursor-pointer px-3 py-2 text-xs">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      Upload
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0], (url) => setPostForm((f) => ({ ...f, cover_image: url })))} />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="label-field">Tanggal Terbit</label>
                  <input type="date" className="input-field" value={postForm.published_at} onChange={(e) => setPostForm({ ...postForm, published_at: e.target.value })} />
                </div>
              </div>
              {postForm.cover_image && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <img src={postForm.cover_image} alt="Pratinjau sampul" className="h-16 w-28 rounded-lg object-cover" />
                  <span className="truncate text-xs text-slate-500">{postForm.cover_image}</span>
                </div>
              )}
              <div>
                <label className="label-field">Ringkasan Artikel *</label>
                <textarea required rows={2} className="input-field" value={postForm.excerpt} onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Tag (pisahkan dengan koma)</label>
                <input placeholder="UMKM, Website, Panduan" className="input-field" value={postForm.tagsText} onChange={(e) => setPostForm({ ...postForm, tagsText: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field">Meta Title (SEO)</label>
                  <input maxLength={220} className="input-field" value={postForm.seo_title} onChange={(e) => setPostForm({ ...postForm, seo_title: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Meta Description (SEO)</label>
                  <textarea rows={2} className="input-field" value={postForm.seo_description} onChange={(e) => setPostForm({ ...postForm, seo_description: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label-field">Isi Artikel (Markdown) *</label>
                <textarea required rows={14} placeholder="Gunakan ## atau ### untuk subjudul, **teks tebal**, daftar, tautan, dan tabel Markdown." className="input-field font-mono text-sm" value={postForm.content} onChange={(e) => setPostForm({ ...postForm, content: e.target.value })} />
                <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <summary className="cursor-pointer text-sm font-bold text-brand-700">Lihat pratinjau artikel</summary>
                  <div className="mt-4 rounded-lg bg-white p-5">
                    <MarkdownContent content={postForm.content} />
                  </div>
                </details>
              </div>
              <div className="flex flex-wrap gap-5 border-t border-slate-100 pt-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={postForm.is_published} onChange={(e) => setPostForm({ ...postForm, is_published: e.target.checked })} />
                  Terbitkan artikel
                </label>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
            <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-xs">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isEdit ? `Simpan Perubahan ${meta.label}` : `Simpan ${meta.label}`}
            </button>
            <Link to={backHref} className="btn-secondary px-5 py-2.5 text-xs">
              Batal
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
