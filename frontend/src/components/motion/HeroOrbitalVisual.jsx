import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Code2, ShieldCheck, Layers, Cpu, Sparkles, CheckCircle2 } from 'lucide-react';

/**
 * Animasi visual 3D Orbital & Floating Glass Cards bertenaga Framer Motion
 * - Cincin orbit berputar terus-menerus
 * - Efek 3D mouse-parallax (gerakkan kursor untuk memiringkan stage)
 * - Bilah kode & indikator status bergerak real-time
 * (Menggantikan kotak statis "Pemesanan Instan" sesuai permintaan pengguna)
 */
export function HeroOrbitalVisual() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-180, 180], [10, -10]), { stiffness: 160, damping: 22 });
  const rotateY = useSpring(useTransform(mouseX, [-180, 180], [-12, 12]), { stiffness: 160, damping: 22 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - (rect.left + rect.width / 2));
    mouseY.set(e.clientY - (rect.top + rect.height / 2));
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: 1000 }}
      className="relative mx-auto flex h-[340px] w-full max-w-[460px] items-center justify-center sm:h-[420px]"
    >
      {/* Pulsing Multi-Layer Core Aura */}
      <motion.div
        animate={{ scale: [1, 1.22, 1], opacity: [0.45, 0.8, 0.45], rotate: [0, 90, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-tr from-brand-600/55 via-fuchsia-500/45 to-cyan-400/45 blur-[72px]"
      />

      {/* Outer Rotating Dashed Orbital Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute h-[295px] w-[295px] rounded-full border border-dashed border-brand-400/40 sm:h-[360px] sm:w-[360px]"
      >
        <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_22px_#22d3ee]" />
        <span className="absolute -bottom-1.5 left-1/4 h-3 w-3 rounded-full bg-fuchsia-400 shadow-[0_0_18px_#e879f9]" />
      </motion.div>

      {/* Inner Counter-Rotating Glowing Ring */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute h-[215px] w-[215px] rounded-full border border-brand-300/30 sm:h-[262px] sm:w-[262px]"
      >
        <span className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 translate-x-1/2 rounded-full bg-brand-400 shadow-[0_0_18px_#a78bfa]" />
        <span className="absolute left-0 top-1/3 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_14px_#22d3ee]" />
      </motion.div>

      {/* 3D Tiltable Center Floating Glass Stage */}
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        animate={{ y: [-9, 9, -9] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        className="glass-dark relative z-10 w-[250px] overflow-hidden border-brand-400/40 p-5 shadow-2xl shadow-brand-950/90 sm:w-[295px]"
      >
        {/* Subtle Animated Shimmer Sweep */}
        <motion.div
          animate={{ x: ['-130%', '230%'] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.5 }}
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
        />

        {/* Window Top Dots + Live Pulse */}
        <div className="relative flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-300" />
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-cyan-300">
            <motion.span
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
              className="h-1.5 w-1.5 rounded-full bg-emerald-400"
            />
            LIVE STUDIO
          </span>
        </div>

        {/* Animated Code & Pipeline Bars */}
        <div className="relative mt-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 shrink-0 text-brand-300" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                animate={{ width: ['38%', '92%', '62%', '92%'] }}
                transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                className="h-full rounded-full bg-gradient-to-r from-brand-400 to-fuchsia-400"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 shrink-0 text-cyan-300" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                animate={{ width: ['76%', '44%', '88%', '76%'] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }}
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-brand-400"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 shrink-0 text-fuchsia-300" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                animate={{ width: ['52%', '95%', '52%'] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.7 }}
                className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-cyan-300"
              />
            </div>
          </div>
        </div>

        {/* Animated Equalizer Bars */}
        <div className="relative mt-4 flex h-8 items-end justify-between gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
          {[0.4, 0.9, 0.55, 1, 0.65, 0.85, 0.5, 0.95, 0.7].map((peak, i) => (
            <motion.span
              key={i}
              animate={{ scaleY: [0.25, peak, 0.35, Math.min(1, peak + 0.1), 0.25] }}
              transition={{ duration: 1.8 + (i % 3) * 0.45, repeat: Infinity, ease: 'easeInOut', delay: i * 0.1 }}
              style={{ originY: 1 }}
              className="h-full flex-1 rounded-full bg-gradient-to-t from-brand-500 via-fuchsia-400 to-cyan-300"
            />
          ))}
        </div>

        {/* Live Animated Metric Footer */}
        <div className="relative mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5">
            <p className="text-[10px] text-slate-400">Performa</p>
            <p className="mt-0.5 font-mono text-sm font-extrabold text-cyan-300">99.8%</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5">
            <p className="text-[10px] text-slate-400">Keamanan</p>
            <p className="mt-0.5 font-mono text-sm font-extrabold text-brand-300">UU PDP</p>
          </div>
        </div>
      </motion.div>

      {/* Floating Satellite Pill Top-Left */}
      <motion.div
        animate={{ y: [7, -11, 7], x: [-4, 4, -4] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        whileHover={{ scale: 1.08 }}
        className="glass-dark absolute left-1 top-6 z-20 flex items-center gap-2 rounded-xl border-cyan-400/35 px-3 py-2 text-xs font-bold text-white shadow-lg sm:left-0"
      >
        <ShieldCheck className="h-4 w-4 text-cyan-300" />
        <span>Midtrans Verified</span>
      </motion.div>

      {/* Floating Satellite Pill Bottom-Right */}
      <motion.div
        animate={{ y: [-9, 9, -9], x: [4, -4, 4] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        whileHover={{ scale: 1.08 }}
        className="glass-dark absolute bottom-6 right-1 z-20 flex items-center gap-2 rounded-xl border-fuchsia-400/35 px-3 py-2 text-xs font-bold text-white shadow-lg sm:right-0"
      >
        <CheckCircle2 className="h-4 w-4 text-fuchsia-300" />
        <span>100% Source Code</span>
      </motion.div>

      {/* Floating Sparkle Pill Top-Right */}
      <motion.div
        animate={{ y: [6, -8, 6], scale: [1, 1.06, 1] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
        whileHover={{ scale: 1.08 }}
        className="glass-dark absolute right-2 top-14 z-20 hidden items-center gap-1.5 rounded-full border-brand-400/35 px-3 py-1.5 text-[11px] font-semibold text-brand-200 sm:flex"
      >
        <Sparkles className="h-3.5 w-3.5 text-brand-300" />
        Fullstack Engineering
      </motion.div>
    </div>
  );
}
