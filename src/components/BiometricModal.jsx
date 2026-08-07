import React, { useState } from 'react';
import { Fingerprint, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

export const BiometricModal = ({ open, onCancel, onVerified, riskScore, reasons = [] }) => {
  const [status, setStatus] = useState('idle'); // 'idle' | 'scanning' | 'done'
  const [mode, setMode] = useState('choose'); // 'choose' | 'otp'
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  if (!open) return null;

  const handleStartScan = () => {
    setStatus('scanning');
    setTimeout(() => {
      setStatus('done');
      setTimeout(() => {
        setStatus('idle');
        onVerified();
      }, 800);
    }, 1400);
  };

  const handleConfirmOtp = () => {
    if (otp.length !== 6) {
      setOtpError('Enter all 6 digits.');
      return;
    }
    setStatus('done');
    setTimeout(() => {
      setStatus('idle');
      setMode('choose');
      setOtp('');
      onVerified();
    }, 800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Security verification modal"
      className="fixed inset-0 z-50 grid place-items-center bg-background/80 px-5 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="card-surface w-full max-w-sm p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-warning/15 text-warning mb-3">
          <ShieldCheck className="h-6 w-6" />
        </div>

        <h2 className="font-display text-lg font-semibold text-foreground">
          Security verification required
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {status === 'done'
            ? 'Identity confirmed'
            : 'The risk engine flagged this payment — verify with OTP or Face ID.'}
        </p>

        {typeof riskScore === 'number' && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
            <AlertTriangle className="h-3.5 w-3.5" /> Risk score {riskScore}/100
          </p>
        )}

        {reasons.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-xl border border-border bg-muted/30 p-3 text-left text-xs text-muted-foreground">
            {reasons.slice(0, 3).map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warning" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mx-auto my-6 grid h-28 w-28 place-items-center rounded-full border border-border bg-muted/40 transition-all">
          {status === 'done' ? (
            <CheckCircle2 className="h-12 w-12 text-success animate-in zoom-in-75" />
          ) : (
            <Fingerprint
              className={`h-12 w-12 text-primary ${
                status === 'scanning' ? 'animate-pulse scale-110' : ''
              }`}
            />
          )}
        </div>

        {status === 'done' ? (
          <p className="font-medium text-success text-sm">Verification successful</p>
        ) : mode === 'otp' ? (
          <div className="space-y-3">
            <label htmlFor="otp" className="block text-left text-xs font-medium text-muted-foreground">
              Enter 6-digit OTP (demo: any 6 digits)
            </label>
            <input
              id="otp"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, ''));
                setOtpError('');
              }}
              className="w-full rounded-xl border border-input bg-muted/40 px-4 py-3 text-center tracking-[0.4em] font-mono text-base outline-none focus:border-primary"
              placeholder="000000"
            />
            {otpError && <p className="text-xs text-destructive">{otpError}</p>}
            <button
              type="button"
              onClick={handleConfirmOtp}
              className="brand-gradient w-full rounded-xl py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-95"
            >
              Confirm OTP
            </button>
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="w-full rounded-xl border border-border py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Back
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleStartScan}
              disabled={status === 'scanning'}
              className="brand-gradient w-full rounded-xl py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60 transition-opacity hover:opacity-95"
            >
              {status === 'scanning' ? 'Scanning…' : 'Verify with Face ID / Fingerprint'}
            </button>
            <button
              type="button"
              onClick={() => setMode('otp')}
              disabled={status === 'scanning'}
              className="w-full rounded-xl border border-border py-2.5 text-sm font-semibold text-foreground hover:bg-muted/50 disabled:opacity-60"
            >
              Verify with OTP instead
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full rounded-xl border border-border py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        )}

        <p className="mt-4 text-[11px] text-muted-foreground">
          Simulated for the demo — no OTP or biometric data is captured or stored.
        </p>
      </div>
    </div>
  );
};
