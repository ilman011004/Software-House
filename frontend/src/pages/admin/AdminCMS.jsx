import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2, Plus, Eye, EyeOff, Pencil, Save, Globe, ExternalLink, Building2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

const VALID_TABS = ['settings', 'services', 'packages', 'portfolios', 'clients', 'posts', 'testimonials'];

/**
 * F-19: CMS Konten & Identitas Website (Tampilan Daftar Bersih)
 * Semua aksi Tambah & Edit diarahkan ke halaman formulir khusus (/admin/cms/:type/baru & :id/edit).
 */
export function AdminCMS() {
  const { refreshSettings } = useSite();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'settings';
  const tab = VALID_TABS.includes(rawTab) ? rawTab : 'settings';
  const setTab = (nextTab) => setSearchParams({ tab: nextTab });

  const [data, setData] = useState({
    settings: null,
    services: [],
    packages: [],
    portfolios: [],
    clients: [],
    posts: [],
    testimonials: [],
  });

  const [siteForm, setSiteForm] = useState({
    brand_name: '',
    legal_name: '',
    tagline: '',
    hero_badge: '',
    hero_title: '',
    hero_subtitle: '',
    email: '',
    sales_email: '',
    whatsapp_number: '',
    phone_display: '',
    address: '',
    business_hours: '',
    referral_commission_percent: 10,
  });

  const load = () => {
    api.get('/api/content/admin/all').then((res) => {
      setData(res);
      if (res.settings) {
        setSiteForm({
          brand_name: res.settings.brand_name || '',
          legal_name: res.settings.legal_name || '',
          tagline: res.settings.tagline || '',
          hero_badge: res.settings.hero_badge || '',
          hero_title: res.settings.hero_title || '',
          hero_subtitle: res.settings.hero_subtitle || '',
          email: res.settings.email || '',
          sales_email: res.settings.sales_email || '',
          whatsapp_number: res.settings.whatsapp_number || '',
          phone_display: res.settings.phone_display || '',
          address: res.settings.address || '',
          business_hours: res.settings.business_hours || '',
          referral_commission_percent: res.settings.referral_commission_percent ?? 10,
        });
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/api/content/admin/settings', siteForm);
      await refreshSettings();
      toast.success('Identitas website & kontak berhasil diperbarui secara live!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteItem = async (endpoint, id) => {
    if (!window.confirm('Hapus item ini dari situs publik?')) return;
    try {
      await api.delete(`/api/content/admin/${endpoint}/${id}`);
      toast.info('Item berhasil dihapus.');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleTestimonial = async (t) => {
    await api.patch(`/api/content/admin/testimonials/${t.id}/publish`, { is_published: !t.is_published });
    toast.success(t.is_published ? 'Testimoni disembunyikan.' : 'Testimoni ditayangkan.');
    load();
  };

  return (
    <div className="space-y-6">
      <DocumentHead title="Kelola Website | Dasbor Admin" />

      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Kelola Website (CMS)</h2>
        <p className="text-sm text-slate-500">
          Atur identitas brand, layanan &amp; harga, paket, portofolio, logo klien, dan blog tanpa menyentuh kode.
        </p>
      </div>

      {/* Tab Navigasi */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'settings', label: 'Identitas & Kontak' },
          { id: 'services', label: `Layanan (${data.services?.length || 0})` },
          { id: 'packages', label: `Paket Harga (${data.packages?.length || 0})` },
          { id: 'portfolios', label: `Portofolio (${data.portfolios?.length || 0})` },
          { id: 'clients', label: `Klien (${data.clients?.length || 0})` },
          { id: 'posts', label: `Blog (${data.posts?.length || 0})` },
          { id: 'testimonials', label: `Testimoni (${data.testimonials?.length || 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-brand-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Identitas & Kontak */}
      {tab === 'settings' && (
        <form onSubmit={saveSettings} className="card space-y-5 p-6">
          <div className="flex items-center gap-2 text-brand-700">
            <Globe className="h-5 w-5" />
            <h3 className="text-base font-extrabold text-slate-900">Pengaturan Brand, Hero Beranda &amp; Kontak</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-field">Nama Brand / Studio *</label>
              <input required className="input-field" value={siteForm.brand_name} onChange={(e) => setSiteForm({ ...siteForm, brand_name: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Nama Badan Usaha (PT/CV) *</label>
              <input required className="input-field" value={siteForm.legal_name} onChange={(e) => setSiteForm({ ...siteForm, legal_name: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Tagline Singkat</label>
              <input required className="input-field" value={siteForm.tagline} onChange={(e) => setSiteForm({ ...siteForm, tagline: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Headline Utama Beranda</label>
              <input required className="input-field" value={siteForm.hero_title} onChange={(e) => setSiteForm({ ...siteForm, hero_title: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Komisi Referral (%)</label>
              <input type="number" min={0} max={50} className="input-field" value={siteForm.referral_commission_percent} onChange={(e) => setSiteForm({ ...siteForm, referral_commission_percent: Number(e.target.value) })} />
            </div>
          </div>

          <div>
            <label className="label-field">Deskripsi Beranda</label>
            <textarea required rows={3} className="input-field" value={siteForm.hero_subtitle} onChange={(e) => setSiteForm({ ...siteForm, hero_subtitle: e.target.value })} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label-field">Nomor WhatsApp (628xxx)</label>
              <input required className="input-field font-mono" value={siteForm.whatsapp_number} onChange={(e) => setSiteForm({ ...siteForm, whatsapp_number: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Tampilan Nomor Telepon</label>
              <input required className="input-field" value={siteForm.phone_display} onChange={(e) => setSiteForm({ ...siteForm, phone_display: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Email Utama</label>
              <input required type="email" className="input-field" value={siteForm.email} onChange={(e) => setSiteForm({ ...siteForm, email: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Email Sales</label>
              <input required type="email" className="input-field" value={siteForm.sales_email} onChange={(e) => setSiteForm({ ...siteForm, sales_email: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label-field">Alamat Kantor</label>
              <input required className="input-field" value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Jam Operasional</label>
              <input className="input-field" value={siteForm.business_hours} onChange={(e) => setSiteForm({ ...siteForm, business_hours: e.target.value })} />
            </div>
          </div>

          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Simpan Perubahan
          </button>
        </form>
      )}

      {/* Tab 2: Layanan (List Bersih + Tombol ke Halaman Baru) */}
      {tab === 'services' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Daftar Layanan</h3>
              <p className="text-xs text-slate-500">Atur jenis layanan, harga mulai, durasi, dan daftar fitur yang tampil di website.</p>
            </div>
            <Link to="/admin/cms/services/baru" className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Tambah Layanan Baru
            </Link>
          </div>

          <div className="space-y-2.5">
            {(data.services || []).map((svc) => (
              <div key={svc.id} className="card flex items-center justify-between gap-4 p-4 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">
                    {svc.title}
                    {!svc.is_published && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">Draft</span>}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Mulai <strong className="tabular-nums text-brand-700">{formatIDR(svc.starting_price)}</strong> • {svc.estimated_duration} • Urutan #{svc.sort_order}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link to={`/admin/cms/services/${svc.id}/edit`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button type="button" onClick={() => deleteItem('services', svc.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50" title="Hapus">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Paket Harga (List Bersih + Tombol ke Halaman Baru) */}
      {tab === 'packages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Daftar Paket &amp; Harga</h3>
              <p className="text-xs text-slate-500">Kelola paket yang tampil di halaman Paket &amp; Harga serta Beranda.</p>
            </div>
            <Link to="/admin/cms/packages/baru" className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Tambah Paket Baru
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(data.packages || []).map((p) => (
              <div key={p.id} className="card flex items-center justify-between gap-3 p-4 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">
                    {p.name}
                    {p.is_featured && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">Unggulan</span>}
                  </p>
                  <p className="mt-0.5 tabular-nums font-bold text-brand-700">
                    {formatIDR(p.price)} <span className="font-normal text-slate-500">• {p.estimated_duration_label}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link to={`/admin/cms/packages/${p.id}/edit`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button type="button" onClick={() => deleteItem('packages', p.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50" title="Hapus">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Portofolio (List Bersih + Tombol ke Halaman Baru) */}
      {tab === 'portfolios' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Daftar Portofolio &amp; Studi Kasus</h3>
              <p className="text-xs text-slate-500">Tambah, ubah, atau hapus karya proyek beserta foto sampul dan metrik pencapaiannya.</p>
            </div>
            <Link to="/admin/cms/portfolios/baru" className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Tambah Portofolio Baru
            </Link>
          </div>

          <div className="space-y-2.5">
            {(data.portfolios || []).map((pf) => (
              <div key={pf.id} className="card flex items-center justify-between gap-3 p-4 text-xs">
                <div className="flex min-w-0 items-center gap-3">
                  {pf.cover_image && (
                    <img src={pf.cover_image} alt={pf.title} className="h-12 w-20 shrink-0 rounded-lg border border-slate-200 object-cover" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{pf.title}</p>
                    <p className="text-slate-500">{pf.client_name} • {pf.industry}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link to={`/admin/cms/portfolios/${pf.id}/edit`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button type="button" onClick={() => deleteItem('portfolios', pf.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50" title="Hapus">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Klien / Logo Perusahaan (List Bersih + Tombol ke Halaman Baru) */}
      {tab === 'clients' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Daftar Logo Klien &amp; Mitra</h3>
              <p className="text-xs text-slate-500">Logo perusahaan yang ditampilkan bersih di Beranda dan halaman Klien.</p>
            </div>
            <Link to="/admin/cms/clients/baru" className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Tambah Logo Klien
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(data.clients || []).map((c) => (
              <div key={c.id} className="card flex items-center justify-between gap-3 p-4 text-xs">
                <div className="flex min-w-0 items-center gap-3">
                  {c.logo_url ? (
                    <img src={c.logo_url} alt={c.name} className="h-11 w-16 shrink-0 rounded-lg border border-slate-100 bg-white object-contain p-1" />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Building2 className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{c.name}</p>
                    <p className="truncate text-slate-500">{c.industry || 'Umum'}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {c.website_url && (
                    <a href={c.website_url} target="_blank" rel="noreferrer" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100" title="Website">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <Link to={`/admin/cms/clients/${c.id}/edit`} className="rounded-full p-2 text-slate-600 hover:bg-slate-100" title="Edit">
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <button type="button" onClick={() => deleteItem('clients', c.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50" title="Hapus">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 6: Blog (List Bersih + Tombol ke Halaman Baru) */}
      {tab === 'posts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Daftar Artikel Blog</h3>
              <p className="text-xs text-slate-500">Kelola artikel edukasi dan panduan SEO di halaman Blog.</p>
            </div>
            <Link to="/admin/cms/posts/baru" className="btn-primary text-xs">
              <Plus className="h-4 w-4" /> Tulis Artikel Baru
            </Link>
          </div>

          <div className="space-y-2.5">
            {(data.posts || []).map((post) => (
              <div key={post.id} className="card flex items-center justify-between gap-3 p-4 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{post.title}</p>
                  <p className="text-slate-500">{post.category} • /{post.slug}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link to={`/admin/cms/posts/${post.id}/edit`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <button type="button" onClick={() => deleteItem('blog', post.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50" title="Hapus">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 7: Testimoni */}
      {tab === 'testimonials' && (
        <div className="space-y-2.5">
          {(data.testimonials || []).map((t) => (
            <div key={t.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <div className="max-w-xl">
                <p className="font-bold text-slate-900">{t.client_name} ({t.company_name}) • ★ {t.rating}/5</p>
                <p className="mt-1 text-slate-600">“{t.quote}”</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => toggleTestimonial(t)} className="btn-secondary px-3 py-1.5 text-xs">
                  {t.is_published ? <><Eye className="h-3.5 w-3.5 text-emerald-600" /> Tayang</> : <><EyeOff className="h-3.5 w-3.5" /> Disembunyikan</>}
                </button>
                <button type="button" onClick={() => deleteItem('testimonials', t.id)} className="rounded-full p-2 text-rose-600 hover:bg-rose-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
