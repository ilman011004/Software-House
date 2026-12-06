import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { formatIDR, formatDateID } from './formatters.js';

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * F-10: Generate Dokumen Kontrak Kerja PDF Otomatis dari Penawaran yang Disetujui
 */
export async function generateContractPdf({
  contractNumber,
  proposal,
  client,
  approvedAt,
  approvedIp,
}) {
  const contractsDir = path.join(env.storageRoot, 'contracts');
  ensureDir(contractsDir);
  const fileName = `${contractNumber.replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
  const filePath = path.join(contractsDir, fileName);

  const dpAmount = Math.round((Number(proposal.total_price) * proposal.dp_percentage) / 100);
  const terminAmount = Math.round((Number(proposal.total_price) * proposal.termin_percentage) / 100);
  const pelunasanAmount = Number(proposal.total_price) - dpAmount - terminAmount;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Header
    doc.fontSize(18).fillColor('#0F172A').text(env.companyLegalName.toUpperCase(), { align: 'left' });
    doc.fontSize(9).fillColor('#475569').text(env.companyAddress);
    doc.moveTo(50, 88).lineTo(545, 88).strokeColor('#CBD5E1').stroke();

    doc.moveDown(1.5);
    doc.fontSize(14).fillColor('#0F172A').text('PERJANJIAN KERJA SAMA PENGEMBANGAN PERANGKAT LUNAK', { align: 'center' });
    doc.fontSize(10).fillColor('#1D4ED8').text(`Nomor Kontrak: ${contractNumber}`, { align: 'center' });
    doc.moveDown(1);

    doc.fontSize(10).fillColor('#1E293B').text(
      `Pada hari ini, ${formatDateID(approvedAt)}, telah disepakati perjanjian pengerjaan perangkat lunak secara elektronik antara:`
    );
    doc.moveDown(0.5);

    doc.text(`1. PIHAK PERTAMA (Penyedia Jasa): ${env.companyLegalName} (${env.appName})`);
    doc.text(`   Alamat: ${env.companyAddress}`);
    doc.moveDown(0.3);
    doc.text(`2. PIHAK KEDUA (Klien): ${client.name}${client.company_name ? ` — ${client.company_name}` : ''}`);
    doc.text(`   Email: ${client.email}${client.phone ? ` | Telepon: ${client.phone}` : ''}`);
    doc.moveDown(1);

    // Pasal 1: Lingkup
    doc.fontSize(11).fillColor('#0F172A').text('PASAL 1 — LINGKUP PEKERJAAN');
    doc.fontSize(10).fillColor('#334155').text(`Judul Proyek: ${proposal.title}`);
    if (proposal.proposal_number) {
      doc.text(`Referensi Penawaran: ${proposal.proposal_number}`);
    } else if (proposal.reference_code) {
      doc.text(`Referensi Pesanan: ${proposal.reference_code}`);
    }
    doc.text(`Estimasi Durasi: ${proposal.duration_days || 30} hari kalender sejak pesanan disetujui.`);
    doc.moveDown(0.4);
    doc.text(`Ringkasan Lingkup: ${proposal.scope_summary || 'Sesuai spesifikasi pesanan dan tahapan pengerjaan yang disepakati.'}`);
    doc.moveDown(0.4);

    const deliverables = Array.isArray(proposal.deliverables) ? proposal.deliverables : [];
    if (deliverables.length > 0) {
      doc.text('Deliverables Utama:');
      deliverables.forEach((item, idx) => {
        doc.text(`   ${idx + 1}. ${typeof item === 'string' ? item : item.title || JSON.stringify(item)}`);
      });
    }
    doc.moveDown(0.8);

    // Pasal 2: Milestone
    doc.fontSize(11).fillColor('#0F172A').text('PASAL 2 — JADWAL MILESTONE');
    const milestones = Array.isArray(proposal.milestones_plan) ? proposal.milestones_plan : [];
    doc.fontSize(10).fillColor('#334155');
    milestones.forEach((m, idx) => {
      doc.text(`${idx + 1}. ${m.title} (${m.duration_days || '-'} hari) — ${m.description || ''}`);
    });
    doc.moveDown(0.8);

    // Pasal 3: Nilai & Pembayaran
    doc.fontSize(11).fillColor('#0F172A').text('PASAL 3 — NILAI PROYEK & SKEMA PEMBAYARAN');
    doc.fontSize(10).fillColor('#334155');
    doc.text(`Total Nilai Proyek: ${formatIDR(proposal.total_price)} (belum termasuk PPN/biaya Midtrans bila berlaku).`);
    if (Number(proposal.dp_percentage) >= 100) {
      doc.text(`• Pembayaran Penuh (Lunas 100%): ${formatIDR(proposal.total_price)} (ditagihkan di awal sesuai tenggat — tanpa tagihan lanjutan). Pengerjaan dimulai setelah pesanan disetujui.`);
    } else {
      doc.text(`• Tahap 1 — Uang Muka (DP ${proposal.dp_percentage}%): ${formatIDR(dpAmount)} (dibayar sesuai tenggat; pengerjaan dimulai setelah pesanan disetujui)`);
      if (Number(proposal.termin_percentage) > 0) {
        doc.text(`• Tahap 2 — Termin (${proposal.termin_percentage}%): ${formatIDR(terminAmount)} (saat milestone pengembangan inti disetujui klien)`);
      }
      if (Number(proposal.pelunasan_percentage) > 0) {
        const finalStep = Number(proposal.termin_percentage) > 0 ? 'Tahap 3' : 'Tahap 2';
        doc.text(`• ${finalStep} — Pelunasan (${proposal.pelunasan_percentage}%): ${formatIDR(pelunasanAmount)} (saat serah terima akhir sebelum Go-Live)`);
      }
    }
    doc.text('Seluruh pembayaran diproses secara resmi melalui gerbang pembayaran Midtrans.');
    doc.moveDown(0.8);

    // Pasal 4: Revisi, HKI & Privasi UU PDP
    doc.fontSize(11).fillColor('#0F172A').text('PASAL 4 — REVISI, GARANSI & PERLINDUNGAN DATA (UU PDP)');
    doc.fontSize(10).fillColor('#334155');
    doc.text('1. Revisi wajar sesuai lingkup dicatat melalui Portal Klien. Penambahan fitur di luar lingkup akan dituangkan dalam adendum.');
    doc.text('2. Hak kekayaan intelektual atas kode sumber diserahkan kepada PIHAK KEDUA setelah pelunasan 100% diterima.');
    doc.text('3. Kedua pihak menjaga kerahasiaan data sesuai UU Perlindungan Data Pribadi (UU No. 27 Tahun 2022).');
    doc.text('4. Garansi perbaikan bug berlaku selama 30 hari kalender setelah berita acara serah terima.');
    doc.moveDown(1.2);

    // Electronic Approval Audit Box
    doc.rect(50, doc.y, 495, 76).fillAndStroke('#F8FAFC', '#CBD5E1');
    const boxY = doc.y + 10;
    doc.fillColor('#0F172A').fontSize(10).text('JEJAK PERSETUJUAN ELEKTRONIK (ELECTRONIC APPROVAL RECORD)', 62, boxY);
    doc.fillColor('#334155').fontSize(9);
    doc.text(`Disetujui secara online oleh: ${client.name} (${client.email})`, 62, boxY + 18);
    doc.text(`Waktu Persetujuan: ${new Date(approvedAt).toISOString()} (WIB: ${formatDateID(approvedAt)})`, 62, boxY + 32);
    doc.text(`Alamat IP Verifikasi: ${approvedIp || 'recorded'} | Status: SAH & TERCATAT DI PORTAL`, 62, boxY + 46);

    doc.end();
    stream.on('finish', () => resolve({ filePath, relativePath: `contracts/${fileName}` }));
    stream.on('error', reject);
  });
}

const PAYMENT_METHOD_LABELS = {
  qris: 'QRIS (Midtrans)',
  bank_transfer: 'Virtual Account / Transfer Bank (Midtrans)',
  gopay: 'GoPay / E-Wallet (Midtrans)',
  credit_card: 'Kartu Kredit / Debit (Midtrans)',
  cstore: 'Gerai Retail (Midtrans)',
  transfer_bank: 'Transfer Bank (Konfirmasi Admin)',
  qris_manual: 'QRIS (Konfirmasi Admin)',
  ewallet_manual: 'E-Wallet (Konfirmasi Admin)',
  tunai: 'Tunai / Cash (Konfirmasi Admin)',
};

/**
 * Generate Bukti Pembayaran / Invoice PDF
 */
export async function generateReceiptPdf({ invoice, client, project }) {
  const receiptsDir = path.join(env.storageRoot, 'receipts');
  ensureDir(receiptsDir);
  const fileName = `KWITANSI-${invoice.invoice_number.replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
  const filePath = path.join(receiptsDir, fileName);

  const isManual = invoice.midtrans_transaction_status === 'manual_settlement';
  const methodLabel =
    PAYMENT_METHOD_LABELS[invoice.midtrans_payment_type] ||
    invoice.midtrans_payment_type ||
    (isManual ? 'Transfer Bank (Manual)' : 'Midtrans');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(18).fillColor('#0F172A').text(env.companyLegalName);
    doc.fontSize(9).fillColor('#64748B').text(env.companyAddress);
    doc.moveDown(1);

    doc.fontSize(15).fillColor('#059669').text('BUKTI PEMBAYARAN RESMI (LUNAS)');
    doc.fontSize(10).fillColor('#334155').text(`Nomor Invoice: ${invoice.invoice_number}`);
    doc.text(`${isManual ? 'Referensi Pembayaran' : 'Order ID Midtrans'}: ${isManual ? (invoice.midtrans_transaction_id || invoice.order_id) : invoice.order_id}`);
    doc.text(`Tanggal Bayar: ${formatDateID(invoice.paid_at || new Date())}`);
    doc.moveDown(1);

    doc.fontSize(11).fillColor('#0F172A').text('Ditagihkan Kepada:');
    doc.fontSize(10).fillColor('#334155').text(`${client.name}${client.company_name ? ` — ${client.company_name}` : ''}`);
    if (client.email && !String(client.email).endsWith('@order.local')) {
      doc.text(`Email: ${client.email}`);
    }
    if (project) {
      doc.text(`Proyek: ${project.title} (${project.project_code})`);
    }
    doc.moveDown(1);

    doc.rect(50, doc.y, 495, 70).fillAndStroke('#F8FAFC', '#E2E8F0');
    const y = doc.y + 12;
    doc.fillColor('#0F172A').fontSize(10).text(`Keterangan: ${invoice.description}`, 64, y, { width: 265 });
    doc.text(`Jenis Tagihan: ${String(invoice.invoice_type).toUpperCase()}`, 64, y + 18);
    doc.text(`Metode Pembayaran: ${methodLabel}`, 64, y + 36);
    doc.fontSize(13).fillColor('#1D4ED8').text(`TOTAL DIBAYAR: ${formatIDR(invoice.amount)}`, 330, y + 18, { align: 'right', width: 200 });

    doc.moveDown(4);
    doc.fontSize(9).fillColor('#64748B').text(
      isManual
        ? 'Dokumen ini diterbitkan secara resmi oleh sistem penagihan UlinOde setelah pembayaran dikonfirmasi oleh admin dan sah tanpa tanda tangan basah.'
        : 'Dokumen ini diterbitkan secara otomatis oleh sistem penagihan UlinOde setelah verifikasi webhook Midtrans dan sah tanpa tanda tangan basah.'
    );

    doc.end();
    stream.on('finish', () => resolve({ filePath, relativePath: `receipts/${fileName}` }));
    stream.on('error', reject);
  });
}

/**
 * Generate Salinan Data Pribadi PDF (ramah orang awam — UU PDP No. 27/2022)
 */
export function streamPersonalDataPdf(res, { profile, leads = [], projects = [], invoices = [] }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="Salinan-Data-Pribadi.pdf"');
  doc.pipe(res);

  doc.fontSize(16).fillColor('#0F172A').text(env.companyLegalName.toUpperCase());
  doc.fontSize(9).fillColor('#64748B').text('Dokumen Salinan Data Pribadi Pengguna (UU PDP No. 27 Tahun 2022)');
  doc.text(`Dicetak pada: ${formatDateID(new Date())}`);
  doc.moveTo(50, 96).lineTo(545, 96).strokeColor('#CBD5E1').stroke();
  doc.moveDown(1.5);

  // 1. Biodata Akun
  doc.fontSize(12).fillColor('#1D4ED8').text('1. Biodata & Informasi Akun');
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#1E293B');
  doc.text(`Nama Lengkap       : ${profile?.name || '-'}`);
  doc.text(`Email              : ${profile?.email || '-'}`);
  doc.text(`Nomor WhatsApp     : ${profile?.phone || '-'}`);
  doc.text(`Nama PT / Usaha    : ${profile?.company_name || '-'}`);
  doc.text(`Terdaftar Sejak    : ${formatDateID(profile?.created_at)}`);
  doc.text(`Persetujuan Privasi: ${formatDateID(profile?.pdp_consent_at)}`);
  doc.moveDown(1);

  // 2. Riwayat Pesanan / Pengajuan
  doc.fontSize(12).fillColor('#1D4ED8').text(`2. Riwayat Pesanan (${leads.length})`);
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#334155');
  if (leads.length === 0) {
    doc.text('Belum ada riwayat pengajuan pesanan.');
  } else {
    leads.forEach((l, i) => {
      doc.text(`${i + 1}. [${l.lead_code}] ${l.project_title} — Status: ${l.status} (${formatDateID(l.created_at)})`);
    });
  }
  doc.moveDown(1);

  // 3. Proyek
  doc.fontSize(12).fillColor('#1D4ED8').text(`3. Daftar Proyek (${projects.length})`);
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#334155');
  if (projects.length === 0) {
    doc.text('Belum ada proyek terdaftar.');
  } else {
    projects.forEach((p, i) => {
      doc.text(`${i + 1}. [${p.project_code}] ${p.title} — Nilai: ${formatIDR(p.total_value)} — Status: ${p.status}`);
    });
  }
  doc.moveDown(1);

  // 4. Riwayat Tagihan & Pembayaran
  doc.fontSize(12).fillColor('#1D4ED8').text(`4. Riwayat Tagihan & Pembayaran (${invoices.length})`);
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#334155');
  if (invoices.length === 0) {
    doc.text('Belum ada tagihan tercatat.');
  } else {
    invoices.forEach((inv, i) => {
      doc.text(
        `${i + 1}. [${inv.invoice_number}] ${formatIDR(inv.amount)} — Status: ${String(inv.status).toUpperCase()}${
          inv.paid_at ? ` (Lunas ${formatDateID(inv.paid_at)})` : ''
        }`
      );
    });
  }

  doc.moveDown(1.5);
  doc.fontSize(8.5).fillColor('#64748B').text(
    'Dokumen ini disediakan secara otomatis sebagai bentuk pemenuhan hak akses dan portabilitas data pribadi Anda berdasarkan UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.'
  );

  doc.end();
}
