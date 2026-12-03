import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform, useScroll, AnimatePresence } from 'framer-motion';
import { Settings, Code2, Smartphone, Globe } from 'lucide-react';
import { EASE_PREMIUM } from './MotionPrimitives';

/**
 * Tile Heksagon 3D Keramik Matte (Gaya Studio Editorial)
 * Terinspirasi estetika bersih CodeLabs, dipadukan warna Ungu Royal & animasi organik Framer Motion.
 */
function CeramicHexTile({
  tileId,
  icon: Icon,
  label,
  to,
  className = '',
  tilt = 0,
  floatRange = 8,
  floatDuration = 6.2,
  floatDelay = 0,
  enterDelay = 0,
  scrollParallax,
  onHoverChange,
}) {
  return (
    <motion.div
      style={{ y: scrollParallax }}
      initial={{ opacity: 0, y: 28, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.75, delay: enterDelay, ease: EASE_PREMIUM }}
      className={`absolute ${className}`}
    >
      <motion.div
        animate={{ y: [0, -floatRange, 0] }}
        transition={{ duration: floatDuration, repeat: Infinity, ease: 'easeInOut', delay: floatDelay }}
        whileHover={{ y: -12, scale: 1.05, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
        whileTap={{ scale: 0.97 }}
        onHoverStart={() => onHoverChange(label)}
        onHoverEnd={() => onHoverChange(null)}
      >
        <Link
          to={to}
          aria-label={label}
          className="group relative block h-[132px] w-[132px] sm:h-[154px] sm:w-[154px]"
          style={{ transform: `rotate(${tilt}deg)` }}
        >
          {/* SVG Heksagon Keramik dengan ketebalan bevel 3D + bayangan studio hangat */}
          <svg
            viewBox="0 0 180 180"
            className="h-full w-full overflow-visible drop-shadow-[0_22px_28px_rgba(82,48,26,0.13)] transition duration-300 group-hover:drop-shadow-[0_30px_36px_rgba(107,66,38,0.22)]"
          >
            <defs>
              <linearGradient id={`hexTop-${tileId}`} x1="15%" y1="5%" x2="85%" y2="95%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#FDFBF8" />
                <stop offset="100%" stopColor="#F4ECE2" />
              </linearGradient>
              <linearGradient id={`hexRim-${tileId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EBE0D2" />
                <stop offset="100%" stopColor="#DAC7B0" />
              </linearGradient>
            </defs>

            {/* Lapisan ketebalan 3D bawah (efek blok keramik fisik) */}
            <path
              d="M 79.6 20 Q 90 14 100.4 20 L 145.4 46 Q 155.8 52 155.8 64 L 155.8 116 Q 155.8 128 145.4 134 L 100.4 160 Q 90 166 79.6 160 L 34.6 134 Q 24.2 128 24.2 116 L 24.2 64 Q 24.2 52 34.6 46 Z"
              transform="translate(0, 9)"
              fill={`url(#hexRim-${tileId})`}
              opacity="0.92"
            />

            {/* Permukaan utama heksagon porselen simetris */}
            <path
              d="M 79.6 20 Q 90 14 100.4 20 L 145.4 46 Q 155.8 52 155.8 64 L 155.8 116 Q 155.8 128 145.4 134 L 100.4 160 Q 90 166 79.6 160 L 34.6 134 Q 24.2 128 24.2 116 L 24.2 64 Q 24.2 52 34.6 46 Z"
              fill={`url(#hexTop-${tileId})`}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </svg>

          {/* Ikon Ungu Royal di tengah heksagon */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-1">
            <Icon
              className="h-11 w-11 text-brand-700 transition duration-300 group-hover:scale-110 group-hover:text-brand-800 sm:h-12 sm:w-12"
              strokeWidth={1.75}
            />
          </div>
        </Link>
      </motion.div>
    </motion.div>
  );
}

export function HeroSculptedVisual() {
  const [hoveredLabel, setHoveredLabel] = useState(null);
  const { scrollY } = useScroll();

  // Parallax lembut berbeda kecepatan tiap tile saat halaman di-scroll ke bawah
  const pSlow = useTransform(scrollY, [0, 700], [0, -28]);
  const pMed = useTransform(scrollY, [0, 700], [0, -52]);
  const pFast = useTransform(scrollY, [0, 700], [0, -72]);

  // Respons kursor 3D yang halus & natural
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const shiftX = useSpring(useTransform(mouseX, [-200, 200], [-10, 10]), { stiffness: 120, damping: 24 });
  const shiftY = useSpring(useTransform(mouseY, [-200, 200], [-8, 8]), { stiffness: 120, damping: 24 });

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - (rect.left + rect.width / 2));
    mouseY.set(e.clientY - (rect.top + rect.height / 2));
  };

  const handleLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="relative mx-auto h-[370px] w-full max-w-[430px] sm:h-[440px] sm:max-w-[470px]"
    >
      {/* Cahaya studio pastel ungu amat lembut di belakang gugusan heksagon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-200/45 blur-[64px]"
      />

      <motion.div style={{ x: shiftX, y: shiftY }} className="relative h-full w-full">
        {/* 1. Kiri Atas: Sistem & Otomasi */}
        <CeramicHexTile
          tileId="sys"
          icon={Settings}
          label="Sistem Custom & ERP"
          to="/layanan"
          className="left-[10%] top-[6%] sm:left-[12%]"
          tilt={-7}
          floatRange={7}
          floatDuration={6.4}
          floatDelay={0}
          enterDelay={0.12}
          scrollParallax={pSlow}
          onHoverChange={setHoveredLabel}
        />

        {/* 2. Kanan Atas-Tengah: Engineering & Kode */}
        <CeramicHexTile
          tileId="code"
          icon={Code2}
          label="Fullstack Engineering"
          to="/layanan"
          className="right-[4%] top-[22%] sm:right-[5%]"
          tilt={9}
          floatRange={9}
          floatDuration={5.8}
          floatDelay={0.6}
          enterDelay={0.24}
          scrollParallax={pMed}
          onHoverChange={setHoveredLabel}
        />

        {/* 3. Kiri Bawah-Tengah: Aplikasi Mobile */}
        <CeramicHexTile
          tileId="mob"
          icon={Smartphone}
          label="Aplikasi Mobile Android & iOS"
          to="/paket-harga"
          className="bottom-[16%] left-[12%] sm:left-[14%]"
          tilt={-5}
          floatRange={8}
          floatDuration={6.8}
          floatDelay={1.1}
          enterDelay={0.34}
          scrollParallax={pFast}
          onHoverChange={setHoveredLabel}
        />

        {/* 4. Kanan Bawah: Website & E-Commerce */}
        <CeramicHexTile
          tileId="web"
          icon={Globe}
          label="Website & Toko Online"
          to="/paket-harga"
          className="bottom-[2%] right-[8%] sm:right-[9%]"
          tilt={7}
          floatRange={7}
          floatDuration={6.1}
          floatDelay={0.3}
          enterDelay={0.44}
          scrollParallax={pMed}
          onHoverChange={setHoveredLabel}
        />
      </motion.div>

      {/* Caption elegan muncul halus saat tile disentuh kursor */}
      <div className="pointer-events-none absolute -bottom-3 left-1/2 z-20 -translate-x-1/2">
        <AnimatePresence mode="wait">
          {hoveredLabel && (
            <motion.div
              key={hoveredLabel}
              initial={{ opacity: 0, y: 6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="whitespace-nowrap rounded-full border border-brand-200 bg-white/95 px-4 py-1.5 text-xs font-semibold text-brand-800 shadow-md shadow-brand-950/10 backdrop-blur"
            >
              {hoveredLabel}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
