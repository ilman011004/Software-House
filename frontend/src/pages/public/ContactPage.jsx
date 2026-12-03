import { useState } from 'react';
import { Mail, Phone, MapPin, MessageCircle, CheckCircle2, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { useSite } from '../../context/SiteContext';
import { DocumentHead } from '../../components/seo/DocumentHead';

export function ContactPage() {
  const { settings } = useSite();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/api/content/contact', form);
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <DocumentHead title="Hubungi Kami" description="Hubungi tim KarsaKode Studio melalui formulir kontak, email, atau WhatsApp untuk konsultasi pembuatan web dan aplikasi." />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Kontak Resmi</p>
              <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Mari Diskusikan Proyek Digital Anda</h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Punya pertanyaan seputar paket harga, pengadaan perusahaan, atau konsultasi awal? Tim sales &amp; Project Manager kami siap merespons maksimal 1 hari kerja.
              </p>
            </div>

            <div className="card p-5 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Kantor Pusat</p>
                  <p className="text-slate-600">{settings.legal_name}<br />{settings.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Email Resmi</p>
                  <p className="text-slate-600">{settings.email} • {settings.sales_email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">WhatsApp Bisnis ({settings.business_hours})</p>
                  <p className="text-slate-600">{settings.phone_display}</p>
                </div>
              </div>
            </div>

            <a
              href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(`Halo ${settings.brand_name}, saya ingin konsultasi proyek.`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-5 w-5" /> Chat Langsung via WhatsApp
            </a>
          </div>

          <div className="card p-6 sm:p-8 lg:col-span-7">
            {sent ? (
              <div className="py-12 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="mt-3 text-xl font-extrabold text-slate-900">Pesan Berhasil Terkirim</h2>
                <p className="mt-2 text-sm text-slate-600">Terima kasih! Tim kami akan segera menghubungi Anda kembali.</p>
                <button type="button" onClick={() => setSent(false)} className="btn-secondary mt-5">Kirim Pesan Lain</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-lg font-extrabold text-slate-900">Kirim Pesan Cepat</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Nama Lengkap *</label>
                    <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-field">Email *</label>
                    <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Nomor WhatsApp</label>
                    <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-field">Subjek *</label>
                    <input required className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="label-field">Pesan *</label>
                  <textarea required rows={5} className="input-field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                </div>
                {error && <p className="text-sm text-rose-700">{error}</p>}
                <button type="submit" disabled={loading} className="btn-primary w-full">
                  <Send className="h-4 w-4" /> {loading ? 'Mengirim...' : 'Kirim Pesan'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
