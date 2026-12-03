import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * Latar garis kontur sutra organik super halus (gaya editorial studio modern)
 * Memberi tekstur elegan pada kanvas putih bersih tanpa kesan neon/berlebihan.
 */
export function EditorialWaveBackdrop({ className = '', opacity = 0.72 }) {
  const { scrollY } = useScroll();
  const driftY = useTransform(scrollY, [0, 800], [0, 44]);

  const lines = Array.from({ length: 22 }, (_, i) => i);

  return (
    <motion.div
      style={{ y: driftY, opacity }}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 1440 760"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id="silkStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E6D7C5" stopOpacity="0.52" />
            <stop offset="50%" stopColor="#EFE4D6" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#D6BA98" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Gugusan gelombang kiri yang mengalir lembut */}
        {lines.map((i) => {
          const offset = i * 24;
          return (
            <path
              key={`l-${i}`}
              d={`M ${-160 + offset} -60 C ${110 + offset * 0.7} 180, ${-70 + offset * 0.9} 480, ${220 + offset * 0.85} 820`}
              stroke="url(#silkStroke)"
              strokeWidth={i % 4 === 0 ? '1.25' : '0.85'}
            />
          );
        })}

        {/* Gugusan gelombang kanan melengkung menopang area visual */}
        {lines.slice(0, 18).map((i) => {
          const offset = i * 26;
          return (
            <path
              key={`r-${i}`}
              d={`M ${780 + offset} -80 C ${1040 + offset * 0.65} 210, ${850 + offset * 0.78} 510, ${1180 + offset * 0.7} 840`}
              stroke="url(#silkStroke)"
              strokeWidth={i % 3 === 0 ? '1.2' : '0.85'}
            />
          );
        })}
      </svg>

      {/* Vignette putih halus di pinggir agar menyatu mulus ke section berikutnya */}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white to-transparent" />
    </motion.div>
  );
}
