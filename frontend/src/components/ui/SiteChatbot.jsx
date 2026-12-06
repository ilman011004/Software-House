import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ArrowUp,
  ArrowUpRight,
  MessageCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSite } from '../../context/SiteContext';
import { EASE_PREMIUM } from '../motion/MotionPrimitives';

const STARTER_CARDS = [
  {
    featured: true,
    title: 'Bantu saya menemukan paket yang cocok',
    desc: 'Ceritakan website atau aplikasi yang ingin dibuat, saya akan rekomendasikan paket beserta estimasi harganya.',
    prompt: 'Daftar Paket & Harga',
  },
  {
    featured: false,
    title: 'Bagaimana cara pesan & pilihan bayar (DP / Lunas)?',
    desc: 'Lihat alur pemesanan tanpa login, jadwal DP bertahap, atau pembayaran langsung lunas.',
    prompt: 'Cara pesan dan apakah bisa DP atau langsung lunas?',
  },
  {
    featured: false,
    title: 'Lihat layanan, portofolio & klien kami',
    desc: 'Jelajahi layanan Website, Aplikasi Mobile, Sistem Custom, serta proyek yang pernah dikerjakan.',
    prompt: 'Layanan apa saja yang tersedia dan contoh portofolionya?',
  },
];

function renderFormattedText(text) {
  return String(text || '')
    .split('\n')
    .map((line, lineIdx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={lineIdx} className={line ? 'leading-relaxed' : 'h-2'}>
          {parts.map((part, idx) =>
            part.startsWith('**') && part.endsWith('**') ? (
              <strong key={idx} className="font-bold text-[#1F1610]">
                {part.slice(2, -2)}
              </strong>
            ) : (
              <span key={idx}>{part}</span>
            )
          )}
        </p>
      );
    });
}

/**
 * Widget Chatbot bergaya modern Hostinger Agent (bersih, putih minimalis, prompt cards,
 * floating pill input dengan tombol panah atas) & tombol mengambang "Tanya AI" bergaris gradasi bercahaya.
 */
export function SiteChatbot() {
  const { settings } = useSite();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onOpenEvent = () => setOpen(true);
    window.addEventListener('open-site-chatbot', onOpenEvent);
    return () => window.removeEventListener('open-site-chatbot', onOpenEvent);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
        inputRef.current?.focus();
      }, 90);
    }
  }, [open, messages.length, sending]);

  const digits = String(settings.whatsapp_number || '6285349994825')
    .replace(/[^0-9]/g, '')
    .replace(/^0/, '62');
  const directWaHref = `https://wa.me/${digits}?text=${encodeURIComponent(
    `Halo ${settings.brand_name}, saya ingin konsultasi & pesan jasa pembuatan website/aplikasi.`
  )}`;

  const sendMessage = async (rawText) => {
    const text = String(rawText ?? input).trim();
    if (!text || sending) return;

    const userMsg = { id: `u-${Date.now()}`, sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const data = await api.post('/api/content/chat', { message: text });
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: data.reply,
          items: data.items || [],
          quickReplies: data.quickReplies || [],
          whatsappUrl: data.whatsappUrl || directWaHref,
          whatsappLabel: data.whatsappLabel || 'Lanjut ke WhatsApp',
          showWhatsAppCta: Boolean(data.showWhatsAppCta),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'bot',
          text: 'Maaf, koneksi sedang terganggu. Anda bisa langsung menghubungi tim kami melalui WhatsApp di bawah ini.',
          items: [],
          quickReplies: ['Daftar Paket & Harga', 'Cara Pesan & Alur'],
          whatsappUrl: directWaHref,
          whatsappLabel: 'Chat WhatsApp Tim Kami',
          showWhatsAppCta: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const resetChat = () => {
    setMessages([]);
    setInput('');
  };

  const hasConversation = messages.length > 0;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label={`${settings.brand_name} Agent`}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.24, ease: EASE_PREMIUM }}
            className="fixed bottom-20 right-4 z-50 flex h-[600px] max-h-[82vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[28px] border border-[#EAE0D5] bg-white shadow-[0_24px_70px_-15px_rgba(24,15,10,0.28)] sm:bottom-24 sm:right-6 sm:w-[410px]"
          >
            {/* Minimal Clean White Top Bar (Hostinger Agent Style) */}
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/logo-mark.png" alt="UlinOde" className="h-7 w-7 shrink-0 object-contain" />
                <span className="truncate text-[15px] font-extrabold tracking-tight text-[#1F1610]">
                  {settings.brand_name} Agent
                </span>
              </div>

              <div className="flex items-center gap-1">
                {hasConversation && (
                  <button
                    type="button"
                    onClick={resetChat}
                    title="Mulai percakapan baru"
                    className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#1F1610]"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Perkecil asisten"
                  className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#1F1610]"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body: Welcome Screen (Hero Emblem + Prompt Cards) ATAU Conversation Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pb-4">
              {!hasConversation ? (
                <div className="flex flex-col items-center pt-3">
                  {/* Sculpted Floating Brand Emblem */}
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative flex h-20 w-20 items-center justify-center rounded-[26px] border border-[#E9DCCB] bg-gradient-to-b from-white via-[#FCF8F0] to-[#F3E8D8] p-3.5 shadow-[0_14px_30px_-10px_rgba(107,66,38,0.25),inset_0_2px_4px_rgba(255,255,255,0.9)]"
                  >
                    <img
                      src="/logo-mark.png"
                      alt={settings.brand_name}
                      className="h-full w-full object-contain drop-shadow-sm"
                    />
                  </motion.div>

                  <h2 className="mt-5 text-center text-[23px] font-extrabold leading-snug tracking-tight text-[#1F1610]">
                    Bagaimana saya bisa membantu Anda hari ini?
                  </h2>

                  {/* Featured + Secondary Prompt Cards (Coffee/Espresso Palette) */}
                  <div className="mt-6 w-full space-y-2.5">
                    {STARTER_CARDS.map((card) => (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => sendMessage(card.prompt)}
                        className={`group w-full rounded-2xl p-4 text-left transition duration-200 ${
                          card.featured
                            ? 'bg-gradient-to-br from-[#522D16] via-[#7A4726] to-[#A96432] text-white shadow-lg shadow-brand-950/20 hover:-translate-y-0.5 hover:shadow-xl'
                            : 'border border-[#EBE1D5] bg-[#FAF7F2] text-[#1F1610] hover:border-brand-300 hover:bg-[#F5EFE7]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <ArrowUpRight
                            className={`mt-0.5 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                              card.featured ? 'text-amber-200' : 'text-brand-700'
                            }`}
                          />
                          <div>
                            <p className={`text-[13px] font-extrabold leading-snug ${card.featured ? 'text-white' : 'text-[#1F1610]'}`}>
                              {card.title}
                            </p>
                            <p
                              className={`mt-1 text-xs leading-relaxed ${
                                card.featured ? 'text-amber-50/90' : 'text-slate-600'
                              }`}
                            >
                              {card.desc}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}

                    <a
                      href={directWaHref}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100/80"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                        Langsung konsultasi dengan tim di WhatsApp
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-emerald-700" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5 pt-1">
                  {messages.map((msg, idx) => {
                    const isBot = msg.sender === 'bot';
                    const isLast = idx === messages.length - 1;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isBot ? 'items-start' : 'items-end'}`}>
                        <div
                          className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs ${
                            isBot
                              ? 'rounded-tl-sm border border-[#EDE4D8] bg-[#FAF7F2] text-slate-700 space-y-1'
                              : 'rounded-tr-sm bg-gradient-to-r from-[#452412] to-[#7A4726] text-white shadow-sm'
                          }`}
                        >
                          {isBot ? renderFormattedText(msg.text) : <p className="leading-relaxed font-medium">{msg.text}</p>}

                          {isBot && Array.isArray(msg.items) && msg.items.length > 0 && (
                            <div className="mt-2.5 space-y-1.5 border-t border-[#E6DACB] pt-2.5">
                              {msg.items.map((item) => (
                                <Link
                                  key={`${item.to}-${item.title}`}
                                  to={item.to}
                                  onClick={() => setOpen(false)}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E5D7C6] bg-white px-3 py-2 transition hover:border-brand-500 hover:shadow-sm"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-bold text-[#1F1610]">{item.title}</p>
                                    {item.subtitle && (
                                      <p className="truncate text-[10px] text-slate-500">{item.subtitle}</p>
                                    )}
                                  </div>
                                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                                </Link>
                              ))}
                            </div>
                          )}

                          {isBot && msg.showWhatsAppCta && msg.whatsappUrl && (
                            <div className="pt-2">
                              <a
                                href={msg.whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                {msg.whatsappLabel || 'Lanjut ke WhatsApp'}
                              </a>
                            </div>
                          )}
                        </div>

                        {isBot && isLast && Array.isArray(msg.quickReplies) && msg.quickReplies.length > 0 && !sending && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.quickReplies.map((qr) => (
                              <button
                                key={qr}
                                type="button"
                                onClick={() => sendMessage(qr)}
                                className="rounded-full border border-[#E5D8C8] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#4A2814] transition hover:border-brand-500 hover:bg-[#FAF7F2]"
                              >
                                {qr}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {sending && (
                    <div className="flex items-start">
                      <div className="rounded-2xl rounded-tl-sm border border-[#EDE4D8] bg-[#FAF7F2] px-4 py-2.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 animate-pulse text-brand-700" />
                          Menyiapkan jawaban...
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Floating Pill Input (Hostinger Agent Style) */}
            <div className="bg-gradient-to-t from-white via-white to-white/80 px-4 pb-3 pt-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-2 rounded-full border border-[#E2D6C8] bg-white py-1.5 pl-4 pr-1.5 shadow-[0_8px_24px_-8px_rgba(31,22,16,0.14)] transition focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-200/70"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Tanyakan apa saja tentang ${settings.brand_name}...`}
                  className="flex-1 bg-transparent text-xs text-[#1F1610] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Kirim pesan"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#522D16] to-[#9E5E2D] text-white shadow-sm transition hover:scale-105 disabled:opacity-35 disabled:hover:scale-100"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </form>
              <p className="mt-2 text-center text-[10px] text-slate-400">
                Asisten berbasis data resmi • Butuh bantuan cepat?{' '}
                <a href={directWaHref} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 hover:underline">
                  Chat WhatsApp
                </a>
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Tombol Mengambang "Tanya AI" — Dark Pill dengan Luminous Gradient Border (seperti referensi) */}
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        whileHover={{ y: -2, scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        aria-label={open ? 'Tutup asisten AI' : 'Buka Tanya AI'}
        className="group fixed bottom-5 right-4 z-50 rounded-full p-[1.75px] shadow-[0_12px_30px_-8px_rgba(24,15,10,0.45)] sm:bottom-6 sm:right-6"
        style={{
          background:
            'linear-gradient(110deg, #D99B66 0%, #8C4E23 38%, #F4D2A8 70%, #B87333 100%)',
        }}
      >
        <span className="flex items-center gap-2.5 rounded-full bg-[#160D08] px-4 py-2.5 text-xs font-extrabold tracking-tight text-white transition group-hover:bg-[#1F130C]">
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#FCF8EE] p-0.5">
            <img src="/logo-mark.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span>{open ? 'Tutup' : 'Tanya AI'}</span>
        </span>
      </motion.button>
    </>
  );
}
