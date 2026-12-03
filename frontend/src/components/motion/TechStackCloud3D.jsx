import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const TECH_ITEMS = [
  { label: 'Next.js', tier: 'primary', desc: 'Framework React modern untuk website & aplikasi super cepat SEO-ready.' },
  { label: 'React', tier: 'primary', desc: 'Antarmuka interaktif & responsif berkinerja tinggi.' },
  { label: 'TypeScript', tier: 'primary', desc: 'Kode terstruktur dengan keamanan tipe data tingkat enterprise.' },
  { label: 'Laravel', tier: 'primary', desc: 'Backend PHP tangguh untuk sistem informasi & portal perusahaan.' },
  { label: 'Node.js', tier: 'primary', desc: 'Server API cepat dan skalabel untuk aplikasi real-time.' },
  { label: 'MySQL', tier: 'primary', desc: 'Basis data relasional handal untuk bisnis & e-commerce.' },
  { label: 'PostgreSQL', tier: 'secondary', desc: 'Database enterprise untuk transaksi & analitik data skala besar.' },
  { label: 'PHP', tier: 'primary', desc: 'Fondasi web server yang stabil & luas dukungannya.' },
  { label: 'JavaScript', tier: 'primary', desc: 'Bahasa inti aplikasi web & interaktivitas modern.' },
  { label: 'Tailwind', tier: 'secondary', desc: 'Sistem desain antarmuka presisi & konsisten di semua layar.' },
  { label: 'Flutter', tier: 'secondary', desc: 'Satu basis kode untuk aplikasi Android & iOS performa native.' },
  { label: 'Kotlin', tier: 'secondary', desc: 'Pengembangan aplikasi Android native berkecepatan tinggi.' },
  { label: 'Swift', tier: 'secondary', desc: 'Pengembangan aplikasi iOS native yang halus & aman.' },
  { label: 'Python', tier: 'secondary', desc: 'Otomasi backend, olah data, dan integrasi AI modern.' },
  { label: 'Redis', tier: 'secondary', desc: 'Cache memori ultra-cepat untuk menangani trafik tinggi.' },
  { label: 'Docker', tier: 'secondary', desc: 'Deployment kontainer konsisten di server cloud maupun lokal.' },
  { label: 'Firebase', tier: 'secondary', desc: 'Notifikasi push, analitik, dan sinkronisasi real-time.' },
  { label: 'Three.js', tier: 'secondary', desc: 'Visualisasi 3D interaktif langsung di dalam browser.' },
  { label: 'WhatsApp API', tier: 'secondary', desc: 'Notifikasi transaksi & otomasi layanan pelanggan otomatis.' },
  { label: 'REST API', tier: 'secondary', desc: 'Integrasi sistem internal, Midtrans, ekspedisi, & ERP.' },
  { label: 'AI Agent', tier: 'accent', desc: 'Asisten cerdas otomatis untuk alur kerja bisnis Anda.' },
  { label: 'LLM API', tier: 'accent', desc: 'Integrasi model bahasa AI untuk pencarian & layanan pelanggan.' },
  { label: 'RAG', tier: 'accent', desc: 'AI berbasis dokumen internal perusahaan yang akurat.' },
  { label: 'LangChain', tier: 'accent', desc: 'Orkestrasi alur kerja AI terhubung ke database.' },
  { label: 'Vector DB', tier: 'accent', desc: 'Pencarian semantik dokumen & katalog produk berbasis AI.' },
  { label: 'OCR', tier: 'accent', desc: 'Ekstraksi teks otomatis dari dokumen, KTP, & faktur.' },
];

/**
 * 3D Interactive Floating Tech Stack Sphere (terinspirasi Foto 4)
 * Menggunakan proyeksi bola Fibonacci 3D real-time, responsif terhadap gerakan mouse,
 * dengan atmosfer Royal Plum gelap yang selaras dengan identitas warna ungu studio.
 */
export function TechStackCloud3D() {
  const stageRef = useRef(null);
  const angleRef = useRef({ x: 0.18, y: 0.4 });
  const targetVelRef = useRef({ vx: 0.0012, vy: 0.0042 });
  const hoveredRef = useRef(false);

  const [hoveredItem, setHoveredItem] = useState(null);
  const [projected, setProjected] = useState([]);

  // Sebar titik merata di permukaan bola 3D (Fibonacci Sphere)
  const basePoints = useMemo(() => {
    const n = TECH_ITEMS.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    return TECH_ITEMS.map((item, i) => {
      const y = 1 - (i / (n - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      return { ...item, bx: x, by: y, bz: z };
    });
  }, []);

  useEffect(() => {
    let rafId;
    const renderFrame = () => {
      const damping = hoveredRef.current ? 0.22 : 1;
      angleRef.current.y += targetVelRef.current.vy * damping;
      angleRef.current.x += targetVelRef.current.vx * damping;

      const cosY = Math.cos(angleRef.current.y);
      const sinY = Math.sin(angleRef.current.y);
      const cosX = Math.cos(angleRef.current.x);
      const sinX = Math.sin(angleRef.current.x);

      const next = basePoints.map((p) => {
        // Rotasi sumbu Y lalu X
        const x1 = p.bx * cosY - p.bz * sinY;
        const z1 = p.bx * sinY + p.bz * cosY;
        const y2 = p.by * cosX - z1 * sinX;
        const z2 = p.by * sinX + z1 * cosX;

        // Perspektif 3D
        const depth = (z2 + 1.55) / 2.55; // ~0.21 (belakang) -> 1.0 (depan)
        const scale = 0.68 + depth * 0.46;
        const opacity = 0.26 + depth * 0.74;

        return {
          ...p,
          px: x1,
          py: y2,
          pz: z2,
          scale,
          opacity,
          zIndex: Math.round((z2 + 2) * 20),
        };
      });

      setProjected(next);
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [basePoints]);

  const handleMouseMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    targetVelRef.current = {
      vy: nx * 0.011,
      vx: -ny * 0.008,
    };
  };

  const handleMouseLeave = () => {
    hoveredRef.current = false;
    setHoveredItem(null);
    targetVelRef.current = { vx: 0.0012, vy: 0.0042 };
  };

  return (
    <section className="bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          ref={stageRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative overflow-hidden rounded-[2rem] bg-[#140B29] px-6 py-14 text-white shadow-2xl shadow-brand-950/20 sm:px-12 lg:py-16"
        >
          {/* Atmosfer radial plum & indigo lembut di tengah bola (seperti Foto 4, nuansa Ungu Studio) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600/30 blur-[110px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/3 top-1/3 h-64 w-64 rounded-full bg-indigo-500/20 blur-[90px]"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-12">
            {/* Kiri: Penjelasan Editorial Singkat */}
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-300">
                Teknologi &amp; Ekosistem
              </p>
              <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                Dibangun dengan Stack Modern yang Stabil &amp; Siap Tumbuh.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Dari website bisnis berkecepatan tinggi, aplikasi Android &amp; iOS, hingga otomasi AI &amp; sistem ERP — kami memilih teknologi terbaik yang mudah dirawat jangka panjang.
              </p>

              {/* Info dinamis saat kursor menyentuh salah satu pil teknologi */}
              <div className="mt-7 min-h-[76px] rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur">
                <AnimatePresence mode="wait">
                  {hoveredItem ? (
                    <motion.div
                      key={hoveredItem.label}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      <p className="text-xs font-extrabold text-brand-300">{hoveredItem.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200">{hoveredItem.desc}</p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="hint"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <p className="text-xs font-bold text-slate-300">Interaktif 3D Cloud</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        Gerakkan kursor pada awan teknologi di samping untuk memutar bola 3D dan melihat fungsi tiap teknologi.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Kanan: 3D Floating Tech Sphere Canvas */}
            <div className="relative mx-auto h-[370px] w-full max-w-[540px] select-none sm:h-[430px] lg:col-span-7">
              {projected.map((item) => {
                const isHovered = hoveredItem?.label === item.label;
                const isPrimary = item.tier === 'primary';
                const isAccent = item.tier === 'accent';

                // Radius responsif (% agar pas di semua lebar layar)
                const leftPct = 50 + item.px * 38;
                const topPct = 50 + item.py * 41;

                const pillStyle = isAccent
                  ? 'border-indigo-400/35 bg-gradient-to-r from-brand-500/40 to-indigo-500/40 text-brand-100 px-3 py-1 text-[11px] font-semibold'
                  : isPrimary
                  ? 'border-white/15 bg-white/[0.06] text-white px-5 py-2.5 text-sm sm:text-base font-bold'
                  : 'border-white/12 bg-white/[0.04] text-slate-200 px-4 py-1.5 text-xs sm:text-sm font-semibold';

                return (
                  <button
                    key={item.label}
                    type="button"
                    onMouseEnter={() => {
                      hoveredRef.current = true;
                      setHoveredItem(item);
                    }}
                    onMouseLeave={() => {
                      hoveredRef.current = false;
                      setHoveredItem(null);
                    }}
                    onFocus={() => {
                      hoveredRef.current = true;
                      setHoveredItem(item);
                    }}
                    onBlur={() => {
                      hoveredRef.current = false;
                      setHoveredItem(null);
                    }}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      zIndex: isHovered ? 100 : item.zIndex,
                      opacity: isHovered ? 1 : item.opacity,
                      transform: `translate(-50%, -50%) scale(${isHovered ? 1.18 : item.scale})`,
                      filter: !isHovered && item.pz < -0.45 ? 'blur(0.7px)' : 'none',
                    }}
                    className={`absolute whitespace-nowrap rounded-full border backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ${pillStyle} ${
                      isHovered
                        ? 'border-brand-300 bg-brand-600/80 text-white shadow-[0_0_28px_rgba(139,92,246,0.55)]'
                        : ''
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
