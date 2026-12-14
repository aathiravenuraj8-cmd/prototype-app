import { AlertTriangle, Camera, CameraOff, ImageUp, QrCode, ScanLine } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { inr } from '../../lib/format';
import { useStore } from '../../lib/store';
import { DEMO_QR_CODES, parseUpi, type UpiIntent } from '../../lib/upi';

type ScannerLike = {
  start: (...a: unknown[]) => Promise<unknown>;
  stop: () => Promise<void>;
  clear: () => void;
  isScanning: boolean;
  scanFile: (f: File, show: boolean) => Promise<string>;
};

/** Real camera QR scan (html5-qrcode, loaded on demand) with an image-upload fallback. */
export default function QrScanPage() {
  const navigate = useNavigate();
  const { state } = useStore();
  const regionId = `qr-region-${useId().replace(/:/g, '')}`;
  const scanner = useRef<ScannerLike | null>(null);
  const [camState, setCamState] = useState<'idle' | 'starting' | 'live' | 'unavailable'>('idle');
  const [intent, setIntent] = useState<UpiIntent | null>(null);
  const [error, setError] = useState('');

  const getScanner = async () => {
    if (scanner.current) return scanner.current;
    const { Html5Qrcode } = await import('html5-qrcode');
    scanner.current = new Html5Qrcode(regionId, { verbose: false }) as unknown as ScannerLike;
    return scanner.current;
  };

  const handleDecoded = (text: string) => {
    const parsed = parseUpi(text);
    if (!parsed) {
      setError('That QR is not a UPI payment code. Never scan unknown QR codes to “receive” money.');
      return;
    }
    setError('');
    setIntent(parsed);
    void stop();
  };

  const start = async () => {
    setError('');
    setIntent(null);
    setCamState('starting');
    try {
      const s = await getScanner();
      await s.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        handleDecoded,
        () => {},
      );
      setCamState('live');
    } catch {
      setCamState('unavailable');
      setError('No camera available (or permission denied). Upload a QR image instead.');
    }
  };

  const stop = async () => {
    const s = scanner.current;
    if (s?.isScanning) {
      try {
        await s.stop();
        s.clear();
      } catch {
        /* already stopped */
      }
    }
    setCamState((c) => (c === 'unavailable' ? c : 'idle'));
  };

  useEffect(
    () => () => {
      void stop();
    },

    [],
  );

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      await stop();
      const s = await getScanner();
      handleDecoded(await s.scanFile(f, false));
    } catch {
      setError('Could not find a QR code in that image.');
    }
  };

  const goPay = () => {
    if (!intent) return;
    navigate('/app/pay', {
      state: {
        receiverId: intent.pa,
        receiverName: intent.pn ?? '',
        amount: intent.am ? String(intent.am) : '',
        source: 'qr',
      },
    });
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-[22px] font-bold">
          Scan &amp; <span className="neon-insight">Pay</span>
        </h1>
        <p className="text-sm text-muted">Scan any UPI QR. FinShield checks it before you pay.</p>
      </div>

      {!state.controls.allow_qr && (
        <NeonCard tone="caution" className="text-sm">
          QR payments are turned off in your Payment Controls. Scanned payments will be blocked.
        </NeonCard>
      )}

      <NeonCard tone="insight" className="p-3">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#060818]">
          <div
            id={regionId}
            className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
          />
          {camState !== 'live' && (
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                {camState === 'unavailable' ? (
                  <CameraOff className="mx-auto h-10 w-10 text-muted" aria-hidden />
                ) : (
                  <QrCode
                    className="mx-auto h-12 w-12 text-insight drop-shadow-[0_0_12px_rgb(162_89_255/0.8)]"
                    aria-hidden
                  />
                )}
                <p className="mt-2 text-sm text-muted">
                  {camState === 'starting' ? 'Starting camera…' : 'Point the camera at a UPI QR'}
                </p>
              </div>
            </div>
          )}
          {/* neon corner brackets */}
          {[
            'left-3 top-3 border-l-2 border-t-2',
            'right-3 top-3 border-r-2 border-t-2',
            'bottom-3 left-3 border-b-2 border-l-2',
            'bottom-3 right-3 border-b-2 border-r-2',
          ].map((c) => (
            <span
              key={c}
              aria-hidden
              className={`pointer-events-none absolute h-8 w-8 rounded-sm border-insight ${c}`}
            />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {camState === 'live' ? (
            <NeonButton
              variant="ghost"
              onClick={() => void stop()}
              icon={<CameraOff className="h-4 w-4" aria-hidden />}
            >
              Stop
            </NeonButton>
          ) : (
            <NeonButton
              onClick={() => void start()}
              loading={camState === 'starting'}
              icon={<Camera className="h-4 w-4" aria-hidden />}
            >
              Camera
            </NeonButton>
          )}
          <label className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line bg-panel/40 px-4 text-[15px] font-semibold text-muted focus-within:outline focus-within:outline-2 focus-within:outline-brand hover:text-fg">
            <ImageUp className="h-4 w-4" aria-hidden /> Upload
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e)} />
          </label>
        </div>
      </NeonCard>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-caution/50 bg-caution/10 px-3 py-2 text-sm text-caution"
        >
          {error}
        </p>
      )}

      {intent && (
        <NeonCard tone="danger" role="alert">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-danger" aria-hidden />
            <p className="font-display text-[17px] font-bold leading-snug">
              You are <span className="neon-danger">SENDING</span> {intent.am ? inr(intent.am) : 'money'}.
              Scanning a QR never <span className="neon-safe">RECEIVES</span> money.
            </p>
          </div>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">To</dt>
              <dd className="font-medium">{intent.pn ?? 'Unknown name'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">UPI ID</dt>
              <dd className="font-mono">{intent.pa}</dd>
            </div>
          </dl>
          <div className="mt-3 space-y-2">
            <NeonButton onClick={goPay} icon={<ScanLine className="h-4 w-4" aria-hidden />}>
              Check this payment
            </NeonButton>
            <NeonButton variant="ghost" onClick={() => setIntent(null)}>
              Scan again
            </NeonButton>
          </div>
        </NeonCard>
      )}

      <div>
        <p className="lbl mb-2 flex items-center gap-2 px-1">
          Demo QR codes <SimBadge />
        </p>
        <div className="flex flex-wrap gap-2">
          {DEMO_QR_CODES.map((q) => (
            <button
              key={q.value}
              type="button"
              onClick={() => handleDecoded(q.value)}
              className="min-h-[44px] rounded-2xl border border-line bg-panel2/70 px-3.5 text-sm hover:border-insight/60"
            >
              {q.label}
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-xs text-muted">
          <Chip tone="insight">Tip</Chip> A UPI QR always <em>pays</em> the person who made it.
        </p>
      </div>
    </div>
  );
}
