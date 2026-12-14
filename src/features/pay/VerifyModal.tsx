import { m } from 'framer-motion';
import { CheckCircle2, Fingerprint, ShieldQuestion } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../../components/ui/Modal';
import { NeonButton } from '../../components/ui/NeonButton';
import { SimBadge } from '../../components/ui/Chip';

type Mode = 'choose' | 'otp';
type Status = 'idle' | 'scanning' | 'done';

/**
 * Simulated step-up for VERIFY decisions. Fixes v1 bugs: every timer is
 * tracked and cleared on unmount / cancel, and mode resets whenever it opens.
 * No OTP or biometric data is ever stored.
 */
export function VerifyModal({
  open,
  onVerified,
  onCancel,
}: {
  open: boolean;
  onVerified: (how: 'otp' | 'biometric') => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('choose');
  const [status, setStatus] = useState<Status>('idle');
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const timers = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const reset = useCallback(() => {
    clearTimers();
    setMode('choose');
    setStatus('idle');
    setOtp('');
    setErr('');
  }, [clearTimers]);

  useEffect(() => {
    if (open) reset();
    return clearTimers;
  }, [open, reset, clearTimers]);

  useEffect(() => clearTimers, [clearTimers]);

  const finish = (how: 'otp' | 'biometric') => {
    setStatus('done');
    later(() => onVerified(how), 650);
  };

  const startBiometric = () => {
    setStatus('scanning');
    later(() => finish('biometric'), 1200);
  };

  const confirmOtp = () => {
    if (!/^\d{6}$/.test(otp)) {
      setErr(t('verify.otpError'));
      return;
    }
    finish('otp');
  };

  const cancel = () => {
    reset();
    onCancel();
  };

  return (
    <Modal open={open} onClose={cancel} labelledBy="verify-title">
      <div className="text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-caution/15 text-caution">
          <ShieldQuestion className="h-6 w-6" aria-hidden />
        </span>
        <h2 id="verify-title" className="mt-3 text-lg font-bold">
          {t('verify.title')}
        </h2>
        <p className="mt-1 text-sm text-muted">{t('verify.body')}</p>

        <div className="mx-auto my-5 grid h-24 w-24 place-items-center rounded-full border border-line bg-panel2/80">
          {status === 'done' ? (
            <m.span
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18 }}
            >
              <CheckCircle2
                className="h-12 w-12 text-safe drop-shadow-[0_0_10px_rgb(57_255_136/0.7)]"
                aria-hidden
              />
            </m.span>
          ) : (
            <Fingerprint
              className={`h-12 w-12 text-brand ${status === 'scanning' ? 'animate-pulse drop-shadow-[0_0_12px_rgb(0_229_255/0.9)]' : ''}`}
              aria-hidden
            />
          )}
        </div>

        {status === 'done' ? (
          <p className="font-semibold text-safe" role="status">
            {t('verify.done')}
          </p>
        ) : mode === 'otp' ? (
          <div className="space-y-3 text-left">
            <label htmlFor="otp" className="block text-sm font-medium">
              {t('verify.otpLabel')}
            </label>
            <input
              id="otp"
              data-autofocus
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              aria-invalid={!!err}
              aria-describedby={err ? 'otp-err' : undefined}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                setErr('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && confirmOtp()}
              className="field text-center font-mono text-xl tracking-[0.5em]"
              placeholder="••••••"
            />
            {err && (
              <p id="otp-err" role="alert" className="text-sm text-danger">
                {err}
              </p>
            )}
            <NeonButton onClick={confirmOtp}>{t('verify.confirm')}</NeonButton>
            <NeonButton variant="ghost" onClick={() => setMode('choose')}>
              {t('verify.back')}
            </NeonButton>
          </div>
        ) : (
          <div className="space-y-2.5">
            <NeonButton onClick={startBiometric} loading={status === 'scanning'}>
              {status === 'scanning' ? t('verify.scanning') : t('verify.biometric')}
            </NeonButton>
            <NeonButton
              variant="ghost"
              onClick={() => setMode('otp')}
              disabled={status === 'scanning'}
              data-testid="use-otp"
            >
              {t('verify.otp')}
            </NeonButton>
            <NeonButton variant="ghost" onClick={cancel}>
              {t('verify.cancel')}
            </NeonButton>
          </div>
        )}
        <p className="mt-4 flex items-center justify-center gap-2 text-[11.5px] text-muted">
          <SimBadge /> {t('verify.sim')}
        </p>
      </div>
    </Modal>
  );
}
