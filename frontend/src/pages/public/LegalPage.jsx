import { useParams, Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { DocumentHead } from '../../components/seo/DocumentHead';

const DOCS = {
  privasi: {
    title: 'Kebijakan Privasi (UU PDP No. 27 Tahun 2022)',
    updated: 'Berlaku sejak 2026',
    sections: [
      {
        h: '1. Dasar Hukum & Persetujuan Eksplisit',
        p: 'PT KarsaKode Teknologi Nusantara mematuhi Undang-Undang Perlindungan Data Pribadi (UU No. 27 Tahun 2022). Pengumpulan data nama, email, nomor WhatsApp, dan lampiran brief dilakukan berdasarkan persetujuan eksplisit pengguna yang dicatat dengan stempel waktu.',
      },
      {
        h: '2. Pembatasan Akses File Proyek',
        p: 'Seluruh dokumen kontrak PDF, desain, dan deliverables proyek disimpan terisolasi dan hanya dapat diunduh oleh pemilik proyek yang terautentikasi atau staf internal yang ditugaskan.',
      },
      {
        h: '3. Keamanan Pembayaran Midtrans',
        p: 'Website ini tidak pernah memproses atau menyimpan nomor kartu kredit/debit maupun kredensial perbankan Anda. Seluruh pembayaran dilakukan di halaman terenkripsi Midtrans dan diverifikasi melalui tanda tangan webhook SHA-512.',
      },
      {
        h: '4. Hak Ekspor & Hapus Akun',
        p: 'Klien memiliki hak penuh untuk mengunduh salinan data pribadi maupun mengajukan penghapusan/anonimisasi akun kapan saja melalui menu Pengaturan di Portal Klien.',
      },
    ],
  },
  syarat: {
    title: 'Syarat Layanan & Ketentuan Kontrak',
    updated: 'Versi 1.0 — 2026',
    sections: [
      {
        h: '1. Mekanisme Pemesanan',
        p: 'Pesanan dimulai dari brief. Sebelum disetujui, klien dan tim menyepakati lingkup, nilai final, dan jadwal pembayaran. Penawaran resmi bersifat opsional dan dapat dibuat bila diperlukan. Tagihan diterbitkan melalui Portal Klien.',
      },
      {
        h: '2. Awal Pengerjaan & Milestone',
        p: 'Pengerjaan dimulai setelah pesanan disetujui dan tahap pertama dibuat di Portal Klien. Pembayaran DP atau pembayaran penuh tetap wajib dilakukan sesuai nilai dan jadwal yang disepakati. Setiap milestone harus ditinjau dan disetujui klien melalui Portal Klien sebelum lanjut ke tahap berikutnya.',
      },
      {
        h: '3. Kepemilikan Kode Sumber (HKI)',
        p: 'Seluruh hak cipta kode sumber dan aset desain hasil proyek beralih sepenuhnya kepada Klien setelah pembayaran pelunasan 100% diterima.',
      },
      {
        h: '4. Komisi Referral',
        p: 'Pemberi referensi memperoleh komisi 10% dari nilai proyek pertama klien yang dirujuk, dicairkan setelah invoice pelunasan proyek tersebut berstatus lunas.',
      },
    ],
  },
  garansi: {
    title: 'Kebijakan Revisi, Garansi & Pemeliharaan',
    updated: 'Versi 1.0 — 2026',
    sections: [
      {
        h: '1. Revisi Tercatat di Portal Klien',
        p: 'Setiap permintaan revisi wajib dicatat melalui fitur Persetujuan Milestone atau Tiket Revisi di Portal Klien agar perubahan lingkup terdokumentasi transparan bagi klien maupun developer.',
      },
      {
        h: '2. Perubahan di Luar Lingkup (Change Request)',
        p: 'Penambahan fitur baru di luar dokumen penawaran yang disetujui akan diberikan estimasi biaya dan waktu tambahan terlebih dahulu sebelum dikerjakan.',
      },
      {
        h: '3. Garansi Bug 30 Hari',
        p: 'Setiap proyek yang diserahterimakan dilengkapi garansi perbaikan bug fungsional selama 30 hari kalender tanpa biaya tambahan. Setelah masa garansi, klien dapat melanjutkan dengan layanan Pemeliharaan & Hosting Rp 750.000/bulan.',
      },
    ],
  },
};

export function LegalPage() {
  const { docType = 'privasi' } = useParams();
  const doc = DOCS[docType] || DOCS.privasi;

  return (
    <>
      <DocumentHead title={doc.title} description={doc.title} />
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap gap-2 mb-6">
          <Link to="/legal/privasi" className={`rounded-full px-4 py-1.5 text-xs font-semibold ${docType === 'privasi' ? 'bg-brand-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>Kebijakan Privasi (UU PDP)</Link>
          <Link to="/legal/syarat" className={`rounded-full px-4 py-1.5 text-xs font-semibold ${docType === 'syarat' ? 'bg-brand-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>Syarat Layanan</Link>
          <Link to="/legal/garansi" className={`rounded-full px-4 py-1.5 text-xs font-semibold ${docType === 'garansi' ? 'bg-brand-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>Revisi &amp; Garansi</Link>
        </div>

        <div className="card p-6 sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
            <ShieldCheck className="h-4 w-4" /> Dokumen Kepatuhan Resmi
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">{doc.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{doc.updated} • PT KarsaKode Teknologi Nusantara</p>

          <div className="mt-8 space-y-6">
            {doc.sections.map((s) => (
              <div key={s.h}>
                <h2 className="text-base font-bold text-slate-900">{s.h}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
