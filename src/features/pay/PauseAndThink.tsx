import { m, useReducedMotion } from 'framer-motion';
import { PhoneOff, UserRoundCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { inr } from '../../lib/format';
import { policy } from '../../lib/policy';

const R = 62;
const C = 2 * Math.PI * R;

/**
 * 10-second cool-down plus the one question that breaks most social-engineering
 * scams. "Yes" blocks the payment; "No" unlocks when the countdown ends.
 */
export function PauseAndThink({
  onYes,
  onNo,
  onCancel,
  guardian,
}: {
  onYes: () => void;
  onNo: () => void;
  onCancel: () => void;
  guardian?: { name: string; threshold: number } | null;
}) {
  const { t } = useTranslation();
  const total = policy.pause_and_think.seconds;
  const [left, setLeft] = useState(total);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  return (
    <m.div
      className="absolute inset-0 z-40 flex flex-col overflow-y-auto bg-bg/95 px-5 pb-6 pt-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <p id="pause-title" className="lbl text-center">
        {t('pause.title')}
      </p>
      <div className="relative mx-auto mt-4 grid h-[170px] w-[170px] place-items-center rounded-full shadow-[0_0_34px_rgb(255_197_61/0.4)]">
        <svg viewBox="0 0 160 160" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
          <circle cx="80" cy="80" r={R} fill="#090c22" stroke="rgb(26 31 69)" strokeWidth="12" />
          <circle
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke="rgb(var(--caution))"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - left / total)}
            style={{ transition: reduce ? 'none' : 'stroke-dashoffset 1s linear' }}
          />
        </svg>
        <div className="relative text-center" aria-live="polite">
          <span className="font-display text-[52px] font-bold leading-none neon-caution">{left}</span>
          <span className="lbl block">{t('pause.seconds')}</span>
        </div>
      </div>

      <NeonCard tone="caution" className="mt-6 text-center">
        <p className="font-display text-lg font-bold leading-snug">{t('pause.question')}</p>
        <p className="mt-1.5 text-sm text-muted">{t('pause.hint')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <NeonButton variant="danger" onClick={onYes} icon={<PhoneOff className="h-4 w-4" aria-hidden />}>
            {t('pause.yes')}
          </NeonButton>
          <NeonButton variant="ghost" onClick={onNo} disabled={left > 0} data-testid="pause-no">
            {left > 0 ? t('pause.wait', { n: left }) : t('pause.no')}
          </NeonButton>
        </div>
      </NeonCard>

      {guardian && (
        <NeonCard tone="safe" className="mt-3 flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-safe/15 text-safe">
            <UserRoundCheck className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-sm">
            {t('pause.guardianNote', { amount: inr(guardian.threshold), name: guardian.name })}
          </p>
        </NeonCard>
      )}

      <div className="mt-3">
        <NeonButton variant="ghost" onClick={onCancel}>
          {t('pause.cancel')}
        </NeonButton>
      </div>
    </m.div>
  );
}
