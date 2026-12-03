import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { DocumentHead } from '../../components/seo/DocumentHead';
import { MidtransCheckoutModal } from '../../components/midtrans/MidtransCheckoutModal';

export function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [pkg, setPkg] = useState(null);
  const [businessName, setBusinessName] = useState(user?.company_name || '');
  const [projectNotes, setProjectNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [checkoutData, setCheckoutData] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    api
      .get(`/api/content/packages/${slug}`)
      .then((d) => setPkg(d.pkg))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate(`/masuk?redirect=/checkout/${slug}`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await api.post('/api/billing/checkout-package', {
        package_slug: slug,
        business_name: businessName,
        project_notes: projectNotes,
      });
      setCheckoutData(data);
      setModalOpen(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-slate-500">Memuat detail paket...</div>;
  }

  if (!pkg) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="text-slate-700">{error || 'Paket tidak ditemukan.'}</p>
        <Link to="/paket-harga" className="btn-secondary mt-4">Lihat Daftar Paket</Link>
      </div>
    );
  }

  return (
    <>
      <DocumentHead title={`Checkout ${pkg.name}`} description={`Pesan paket ${pkg.name} dengan pembayaran aman via Midtrans.`} />

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Link to="/paket-harga" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Paket Harga
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <form onSubmit={handleCheckout} className="card p-6 sm:p-8 lg:col-span-7">
            <h1 className="text-2xl font-extrabold text-slate-900">Checkout Paket Siap Beli</h1>
            <p className="mt-1 text-sm text-slate-600">
              Setelah pembayaran terverifikasi otomatis oleh Midtrans, proyek langsung aktif di Portal Klien Anda.
            </p>

            {!user && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-bold">Masuk atau Daftar Akun Klien Terlebih Dahulu</p>
                <p className="mt-1 text-xs">Akun klien digunakan agar Anda dapat memantau progres, file, dan bukti pembayaran di Portal Klien.</p>
                <div className="mt-3 flex gap-2">
                  <Link to={`/masuk?redirect=/checkout/${slug}`} className="btn-primary px-4 py-2 text-xs">Masuk</Link>
                  <Link to={`/daftar?redirect=/checkout/${slug}`} className="btn-secondary px-4 py-2 text-xs">Daftar Baru</Link>
                </div>
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label className="label-field">Nama Bisnis / Brand untuk Website *</label>
                <input
                  required
                  className="input-field"
                  placeholder="Contoh: Kopi Nusantara / PT Maju Bersama"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>
              <div>
                <label className="label-field">Catatan Awal (Domain, Referensi Warna, atau Kebutuhan Khusus)</label>
                <textarea
                  rows={4}
                  className="input-field"
                  placeholder="Tuliskan nama domain yang diinginkan, link sosial media, atau catatan singkat untuk tim desain..."
                  value={projectNotes}
                  onChange={(e) => setProjectNotes(e.target.value)}
                />
              </div>
            </div>

            {error && <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

            <button type="submit" disabled={submitting} className="btn-primary mt-6 w-full py-3.5 text-base">
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <CreditCard className="h-5 w-5" />}
              Lanjut Bayar via Midtrans ({formatIDR(pkg.price)})
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <Lock className="h-3.5 w-3.5" />
              Pembayaran diproses aman di halaman Midtrans. Website tidak menyimpan data kartu.
            </p>
          </form>

          <aside className="card p-6 lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Ringkasan Pesanan</p>
            <h2 className="mt-2 text-xl font-extrabold text-slate-900">{pkg.name}</h2>
            <p className="mt-1 text-xs text-slate-500">Estimasi pengerjaan: {pkg.estimated_duration_label}</p>

            <div className="mt-5 border-y border-slate-100 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Harga Paket</span>
                <span className="tabular-nums font-bold text-slate-900">{formatIDR(pkg.price)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-base font-extrabold">
                <span className="text-slate-900">Total Pembayaran</span>
                <span className="tabular-nums text-brand-700">{formatIDR(pkg.price)}</span>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-xs text-slate-700">
              {(pkg.features || []).map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-xl bg-emerald-50 p-4 text-xs text-emerald-950 space-y-2">
              <p className="font-bold flex items-center gap-1.5 text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Apa yang terjadi setelah Anda bayar?
              </p>
              <ol className="list-decimal pl-4 space-y-1 text-emerald-900">
                <li>Pembayaran lunas otomatis diverifikasi Midtrans &amp; Kwitansi PDF terbit.</li>
                <li>Halaman <strong>Proyek Anda</strong> langsung terbuka di Portal Klien — Anda bisa unggah logo/materi atau tunggu tim kami menghubungi.</li>
                <li>Tim mengerjakan website per tahap (milestone); Anda bisa pantau progres, minta revisi, dan ACC sampai website online.</li>
              </ol>
            </div>
          </aside>
        </div>
      </section>

      <MidtransCheckoutModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={checkoutData?.invoice}
        midtrans={checkoutData?.midtrans}
        onPaymentSuccess={() =>
          navigate(checkoutData?.project?.id ? `/portal/proyek/${checkoutData.project.id}?baru=1` : '/portal/proyek')
        }
      />
    </>
  );
}
