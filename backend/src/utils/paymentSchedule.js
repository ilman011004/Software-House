import { calculatePaymentSplit } from './pricingEstimator.js';

const DAY_MS = 86400000;

function addDays(baseDate, days) {
  const base = baseDate instanceof Date ? baseDate : new Date(baseDate || Date.now());
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  return new Date(safeBase.getTime() + Number(days || 0) * DAY_MS);
}

/**
 * Hitung jadwal pembayaran lengkap dari data penawaran (DP/Termin/Pelunasan atau Lunas 100%),
 * termasuk keterangan tahap milestone pemicu dan estimasi tanggal jatuh tempo tiap tahap.
 */
export function buildProposalPaymentSchedule({
  totalPrice,
  dpPercentage = 40,
  terminPercentage = 40,
  pelunasanPercentage = 20,
  milestonesPlan = [],
  durationDays = 30,
  baseDate = new Date(),
}) {
  const split = calculatePaymentSplit(totalPrice, dpPercentage, terminPercentage, pelunasanPercentage);
  const plan = Array.isArray(milestonesPlan) ? milestonesPlan : [];

  // Hitung hari kumulatif tiap milestone dari rencana durasi
  let runningDays = 0;
  const milestoneTimeline = plan.map((m, idx) => {
    const days = Math.max(1, Number(m?.duration_days || 7));
    runningDays += days;
    return {
      index: idx,
      title: m?.title || `Tahap ${idx + 1}`,
      durationDays: days,
      cumulativeDays: runningDays,
    };
  });

  const totalDuration = Math.max(1, runningDays || Number(durationDays || 30));
  const stages = [];

  if (split.dp.percentage >= 100) {
    stages.push({
      key: 'lunas',
      invoiceType: 'paket',
      stepNumber: 1,
      label: 'Pembayaran Penuh (Lunas 100%)',
      shortLabel: 'Lunas 100%',
      percentage: 100,
      amount: split.total,
      whenText: 'Dibayar sekali di awal (maks. 7 hari setelah penawaran disetujui)',
      detailText: 'Pengerjaan dimulai saat pesanan disetujui. Tagihan pembayaran penuh tetap harus dilunasi sesuai tenggat.',
      milestoneTitle: null,
      estimatedDaysOffset: 0,
      estimatedDate: addDays(baseDate, 7).toISOString(),
    });

    return {
      mode: 'lunas',
      isFullUpfront: true,
      split,
      stages,
      nextAfterFirst: null,
    };
  }

  // Tahap 1: DP
  stages.push({
    key: 'dp',
    invoiceType: 'dp',
    stepNumber: 1,
    label: `Uang Muka / DP (${split.dp.percentage}%)`,
    shortLabel: `DP ${split.dp.percentage}%`,
    percentage: split.dp.percentage,
    amount: split.dp.amount,
    whenText: 'Dibayar di awal (maks. 7 hari setelah penawaran disetujui)',
    detailText: 'Pengerjaan dimulai saat pesanan disetujui. DP dan tagihan berikutnya dibayar sesuai jadwal yang disepakati.',
    milestoneTitle: milestoneTimeline[0]?.title || null,
    estimatedDaysOffset: 0,
    estimatedDate: addDays(baseDate, 7).toISOString(),
  });

  // Tahap 2: Termin (jika > 0%)
  if (split.termin.percentage > 0) {
    const terminMilestone =
      milestoneTimeline.length >= 3
        ? milestoneTimeline[milestoneTimeline.length - 2]
        : milestoneTimeline.length === 2
        ? milestoneTimeline[0]
        : null;
    const terminDays = terminMilestone
      ? terminMilestone.cumulativeDays
      : Math.max(3, Math.round(totalDuration * 0.65));

    stages.push({
      key: 'termin',
      invoiceType: 'termin',
      stepNumber: stages.length + 1,
      label: `Termin Pengerjaan (${split.termin.percentage}%)`,
      shortLabel: `Termin ${split.termin.percentage}%`,
      percentage: split.termin.percentage,
      amount: split.termin.amount,
      whenText: terminMilestone
        ? `Setelah tahap "${terminMilestone.title}" selesai (estimasi hari ke-${terminDays})`
        : `Saat progres fitur inti selesai (estimasi hari ke-${terminDays})`,
      detailText: 'Invoice termin diterbitkan tim setelah hasil tahap ini Anda tinjau dan setujui (batas bayar 7 hari).',
      milestoneTitle: terminMilestone?.title || null,
      estimatedDaysOffset: terminDays,
      estimatedDate: addDays(baseDate, terminDays).toISOString(),
    });
  }

  // Tahap 3 (atau Tahap 2 jika tanpa termin): Pelunasan
  if (split.pelunasan.percentage > 0) {
    const finalMilestone = milestoneTimeline.length > 0 ? milestoneTimeline[milestoneTimeline.length - 1] : null;
    const finalDays = finalMilestone ? finalMilestone.cumulativeDays : totalDuration;

    stages.push({
      key: 'pelunasan',
      invoiceType: 'pelunasan',
      stepNumber: stages.length + 1,
      label: `Pelunasan Akhir (${split.pelunasan.percentage}%)`,
      shortLabel: `Pelunasan ${split.pelunasan.percentage}%`,
      percentage: split.pelunasan.percentage,
      amount: split.pelunasan.amount,
      whenText: finalMilestone
        ? `Saat tahap "${finalMilestone.title}" sebelum Go-Live & serah terima (estimasi hari ke-${finalDays})`
        : `Saat proyek selesai sebelum Go-Live & serah terima penuh (estimasi hari ke-${finalDays})`,
      detailText: 'Invoice pelunasan diterbitkan menjelang Go-Live. Hak akses penuh & source code diserahkan setelah pelunasan lunas.',
      milestoneTitle: finalMilestone?.title || null,
      estimatedDaysOffset: finalDays,
      estimatedDate: addDays(baseDate, finalDays).toISOString(),
    });
  }

  return {
    mode: 'dp',
    isFullUpfront: false,
    split,
    stages,
    nextAfterFirst: stages[1] || null,
  };
}

/**
 * Bangun status & jadwal pembayaran live untuk proyek yang sedang berjalan,
 * menggabungkan skema proposal, due_date milestone nyata, dan invoice yang sudah terbit/lunas.
 */
export function buildProjectPaymentPlan({ project, proposal = null, milestones = [], invoices = [] }) {
  const totalValue = Number(project?.total_value || proposal?.total_price || 0);
  const projectInvoices = Array.isArray(invoices) ? invoices : [];
  const projectMilestones = Array.isArray(milestones)
    ? [...milestones].sort((a, b) => Number(a.order_index || 0) - Number(b.order_index || 0))
    : [];

  // Jangan hitung invoice pemeliharaan bulanan ke dalam total nilai pembangunan proyek utama
  const coreInvoices = projectInvoices.filter((inv) => inv.invoice_type !== 'pemeliharaan');
  const paidTotal = coreInvoices
    .filter((inv) => inv.status === 'lunas')
    .reduce((acc, inv) => acc + Number(inv.amount || 0), 0);
  const remainingAmount = Math.max(0, totalValue - paidTotal);
  const isFullyPaid = totalValue > 0 && remainingAmount === 0;

  // Tentukan skema persentase dari proposal (atau deteksi dari invoice)
  const hasFullPackageInvoice = coreInvoices.some((inv) => inv.invoice_type === 'paket');
  const dpPct = proposal ? Number(proposal.dp_percentage ?? 40) : hasFullPackageInvoice ? 100 : 40;
  const terminPct = proposal ? Number(proposal.termin_percentage ?? 40) : hasFullPackageInvoice ? 0 : 40;
  const pelunasanPct = proposal ? Number(proposal.pelunasan_percentage ?? 20) : hasFullPackageInvoice ? 0 : 20;

  const isFullUpfront = dpPct >= 100 || (hasFullPackageInvoice && !proposal);
  const baseDate = project?.start_date || project?.created_at || new Date();

  const rawSchedule = buildProposalPaymentSchedule({
    totalPrice: totalValue,
    dpPercentage: isFullUpfront ? 100 : dpPct,
    terminPercentage: isFullUpfront ? 0 : terminPct,
    pelunasanPercentage: isFullUpfront ? 0 : pelunasanPct,
    milestonesPlan:
      projectMilestones.length > 0
        ? projectMilestones.map((m) => ({ title: m.title, duration_days: 7 }))
        : proposal?.milestones_plan || [],
    durationDays: proposal?.duration_days || 30,
    baseDate,
  });

  // Cocokkan tiap tahap dengan invoice & tanggal target milestone nyata dari database
  const stages = rawSchedule.stages.map((stage) => {
    const matchingInvoices = coreInvoices.filter((inv) => {
      if (stage.key === 'lunas') return ['paket', 'dp'].includes(inv.invoice_type);
      return inv.invoice_type === stage.invoiceType;
    });

    const paidInvoice = matchingInvoices.find((inv) => inv.status === 'lunas');
    const activeInvoice = matchingInvoices.find((inv) => ['belum_dibayar', 'menunggu_pembayaran'].includes(inv.status));

    // Gunakan due_date milestone nyata jika tersedia
    let estimatedDate = stage.estimatedDate;
    let milestoneTitle = stage.milestoneTitle;

    if (stage.key === 'termin' && projectMilestones.length > 0) {
      const m =
        projectMilestones.length >= 3
          ? projectMilestones[projectMilestones.length - 2]
          : projectMilestones[0];
      if (m?.due_date) estimatedDate = new Date(m.due_date).toISOString();
      if (m?.title) milestoneTitle = m.title;
    } else if (stage.key === 'pelunasan') {
      const lastM = projectMilestones[projectMilestones.length - 1];
      if (lastM?.due_date) {
        estimatedDate = new Date(lastM.due_date).toISOString();
      } else if (project?.target_end_date) {
        estimatedDate = new Date(project.target_end_date).toISOString();
      }
      if (lastM?.title) milestoneTitle = lastM.title;
    } else if ((stage.key === 'dp' || stage.key === 'lunas') && activeInvoice?.due_date) {
      estimatedDate = new Date(activeInvoice.due_date).toISOString();
    }

    let status = 'terjadwal';
    if (paidInvoice || isFullyPaid) {
      status = 'lunas';
    } else if (activeInvoice) {
      status = 'tagihan_terbit';
    }

    let whenText = stage.whenText;
    if (status === 'lunas') {
      whenText = 'Sudah dibayar lunas';
    } else if (status === 'tagihan_terbit') {
      whenText = 'Tagihan sudah terbit — silakan selesaikan sebelum tanggal jatuh tempo';
    } else if (stage.key === 'termin') {
      whenText = milestoneTitle
        ? `Dibayar setelah tahap "${milestoneTitle}" selesai & disetujui`
        : 'Dibayar setelah tahap pengembangan inti selesai & disetujui';
    } else if (stage.key === 'pelunasan') {
      whenText = milestoneTitle
        ? `Dibayar saat tahap "${milestoneTitle}" sebelum Go-Live & serah terima`
        : 'Dibayar saat proyek selesai sebelum Go-Live & serah terima';
    }

    return {
      ...stage,
      status,
      milestoneTitle,
      estimatedDate,
      whenText,
      invoiceId: activeInvoice?.id || paidInvoice?.id || null,
      invoiceNumber: activeInvoice?.invoice_number || paidInvoice?.invoice_number || null,
      dueDate: activeInvoice?.due_date || null,
      paidAt: paidInvoice?.paid_at || null,
      amount: Number(activeInvoice?.amount || paidInvoice?.amount || stage.amount),
    };
  });

  const nextPayment = isFullyPaid
    ? null
    : stages.find((s) => s.status === 'tagihan_terbit') || stages.find((s) => s.status === 'terjadwal') || null;

  return {
    mode: isFullUpfront ? 'lunas' : 'dp',
    isFullUpfront,
    totalValue,
    paidTotal,
    remainingAmount,
    isFullyPaid,
    dpPercentage: isFullUpfront ? 100 : dpPct,
    terminPercentage: isFullUpfront ? 0 : terminPct,
    pelunasanPercentage: isFullUpfront ? 0 : pelunasanPct,
    stages,
    nextPayment,
  };
}
