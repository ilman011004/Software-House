import { useEffect, useState } from 'react';
import { ShieldCheck, QrCode, Building2, Smartphone, CreditCard, CheckCircle2, X, AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatIDR } from '../../lib/format';

const PAYMENT_METHODS = [
  { id: 'qris', label: 'QRIS (Instan Semua Bank & E-Wallet)', icon: QrCode },
  { id: 'bank_transfer', label: 'Virtual Account (BCA / BNI / BRI / Mandiri)', icon: Building2 },
  { id: 'gopay', label: 'GoPay / ShopeePay / Dana', icon: Smartphone },
  { id: 'credit_card', label: 'Kartu Kredit / Debit (Visa & Mastercard)', icon: CreditCard },
];

/**
 * Modal pembayaran Midtrans Snap:
 * - Jika MIDTRANS_SERVER_KEY & CLIENT_KEY dikonfigurasi -> memanggil window.snap.pay(token) resmi Midtrans.
 * - Jika belum dikonfigurasi -> menampilkan Simulasi Midtrans Sandbox yang menembak webhook SHA-512 asli ke backend.
 */
export function MidtransCheckoutModal({
  isOpen,
  onClose,
  invoice,
  midtrans,
  onPaymentSuccess,
  simulateEndpoint = '/api/billing/simulate-midtrans-payment',
}) {
  const [selectedMethod, setSelectedMethod] = useState('qris');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paidDone, setPaidDone] = useState(false);

  useEffect(() => {
    if (!isOpen || !midtrans || midtrans.mode === 'simulation' || !midtrans.snapJsUrl) return;

    const launchSnap = () => {
      if (window.snap && midtrans.token) {
        window.snap.pay(midtrans.token, {
          onSuccess: () => {
            onPaymentSuccess?.();
            onClose();
          },
          onPending: () => {
            onPaymentSuccess?.();
            onClose();
          },
          onError: () => setError('Pembayaran Midtrans gagal diproses.'),
          onClose: () => onClose(),
        });
      }
    };

    if (window.snap) {
      launchSnap();
      return;
    }

    const script = document.createElement('script');
    script.src = midtrans.snapJsUrl;
    script.setAttribute('data-client-key', midtrans.clientKey);
    script.onload = launchSnap;
    document.body.appendChild(script);
  }, [isOpen, midtrans, onClose, onPaymentSuccess]);

  if (!isOpen || !invoice || !midtrans) return null;

  if (midtrans.mode !== 'simulation') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
        <div className="card max-w-md w-full p-6 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-700" />
          <h3 className="mt-3 text-lg font-bold text-slate-900">Membuka Halaman Pembayaran Midtrans</h3>
          <p className="mt-1 text-sm text-slate-600">
            Data kartu Anda sepenuhnya diproses di halaman resmi Midtrans.
          </p>
          {midtrans.redirect_url && (
            <a href={midtrans.redirect_url} target="_blank" rel="noreferrer" className="btn-primary mt-4 w-full">
              Buka Tautan Midtrans Snap
            </a>
          )}
          <button type="button" onClick={onClose} className="btn-secondary mt-2 w-full">
            Tutup
          </button>
        </div>
      </div>
    );
  }

  const handleSimulate = async (outcome) => {
    setProcessing(true);
    setError('');
    try {
      await api.post(simulateEndpoint, {
        order_id: invoice.order_id,
        payment_type: selectedMethod,
        outcome,
      });
      if (outcome === 'settlement') {
        setPaidDone(true);
        setTimeout(() => {
          setPaidDone(false);
          onPaymentSuccess?.();
          onClose();
        }, 1200);
      } else {
        onPaymentSuccess?.();
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="card w-full max-w-lg overflow-hidden">
        {/* Midtrans-style Secure Header */}
        <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="text-sm font-bold tracking-tight">Midtrans Snap Payment</p>
              <p className="text-xs text-slate-300">Mode Simulasi Sandbox • Webhook SHA-512 Aktif</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {paidDone ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
              <h3 className="mt-3 text-xl font-bold text-slate-900">Pembayaran Terverifikasi Lunas!</h3>
              <p className="mt-1 text-sm text-slate-600">
                Webhook Midtrans bertanda tangan SHA-512 telah memperbarui invoice &amp; menerbitkan kwitansi PDF otomatis.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-500">{invoice.invoice_number} • {invoice.order_id}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{invoice.description}</p>
                  </div>
                  <p className="tabular-nums text-lg font-extrabold text-brand-700 whitespace-nowrap">
                    {formatIDR(invoice.amount)}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pilih Metode Pembayaran</p>
                <div className="mt-2.5 space-y-2">
                  {PAYMENT_METHODS.map((m) => {
                    const Icon = m.icon;
                    const active = selectedMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMethod(m.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                          active
                            ? 'border-brand-600 bg-brand-50/70 font-semibold text-brand-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-brand-700' : 'text-slate-400'}`} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleSimulate('settlement')}
                  className="btn-primary w-full py-3"
                >
                  {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Bayar Sekarang &amp; Verifikasi Lunas ({formatIDR(invoice.amount)})
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleSimulate('pending')}
                    className="btn-secondary text-xs py-2"
                  >
                    Simulasi Menunggu (Pending)
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handleSimulate('expire')}
                    className="btn-secondary text-xs py-2 text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    Simulasi Kedaluwarsa (Expire)
                  </button>
                </div>
              </div>

              <p className="mt-4 text-center text-xs text-slate-500">
                Website tidak pernah menyimpan data kartu. Untuk produksi, isi <code className="font-mono">MIDTRANS_SERVER_KEY</code> &amp; <code className="font-mono">MIDTRANS_CLIENT_KEY</code> di <code className="font-mono">backend/.env</code>.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
