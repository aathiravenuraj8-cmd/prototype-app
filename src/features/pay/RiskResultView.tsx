import { m, useReducedMotion } from 'framer-motion';
import { AlertTriangle, ShieldAlert, ShieldCheck, ShieldQuestion, Volume2, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { RiskRing } from '../../components/ui/RiskRing';
import { toneForDecision, toneText } from '../../components/ui/tone';
import { inr } from '../../lib/format';
import { speak, speechSupported } from '../../lib/speech';
import type { CheckOutcome, PayForm } from './usePaymentCheck';

interface Props {
  form: PayForm;
  check: CheckOutcome;
  busy: boolean;
  error: string;
  canAskGuardian: boolean;
  onProceed: () => void;
  onBlock: () => void;
  onAskGuardian: () => void;
  onCancel: () => void;
}

export function RiskResultView({
  form,
  check,
  busy,
  error,
  canAskGuardian,
  onProceed,
  onBlock,
  onAskGuardian,
  onCancel,
}: Props) {
  const { t, i18n } = useTranslation();
  const reduce = useReducedMotion();
  const { result } = check;
  const tone = toneForDecision(result.decision);
  const Icon =
    result.decision === 'ALLOW' ? ShieldCheck : result.decision === 'VERIFY' ? ShieldQuestion : ShieldAlert;
  const amount = inr(Number(form.amount));
  const isBlock = result.decision === 'BLOCK';
  const reasonLabel = (id: string, text: string) => t(`reason.${id}`, { defaultValue: text });

  const readAloud = () => {
    const lines = [
      t(`pay.result.${result.decision}`),
      ...result.reasons.slice(0, 3).map((r) => reasonLabel(r.id, r.text)),
    ];
    speak(lines.join('. '), i18n.resolvedLanguage ?? 'en');
  };

  return (
    <m.div
      className="relative space-y-3.5"
      animate={isBlock && !reduce ? { x: [0, -9, 9, -7, 7, -3, 3, 0] } : undefined}
      transition={{ duration: 0.5, delay: 0.9 }}
      data-testid="risk-result"
      data-decision={result.decision}
      data-score={result.score}
    >
      {isBlock && !reduce && (
        <m.div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-24 mx-auto h-[172px] w-[172px] rounded-full border-2 border-danger"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: [0.9, 1.6], opacity: [0.7, 0] }}
          transition={{ duration: 0.9, delay: 1, repeat: 1 }}
        />
      )}

      <NeonCard tone={tone}>
        <p className="lbl">{t('pay.paying')}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold">“{form.receiverName}”</p>
            <p className="truncate text-xs text-muted">{form.receiverId}</p>
          </div>
          <p className="shrink-0 font-display text-[28px] font-bold leading-none">{amount}</p>
        </div>
        {check.fri && (
          <div className="mt-2.5">
            <Chip
              tone={check.fri.level === 'MEDIUM' ? 'caution' : 'danger'}
              icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
              className="font-semibold"
            >
              {t('risktag.fri', { level: t(`fri.${check.fri.level}`), n: check.fri.reports })}
            </Chip>
          </div>
        )}
      </NeonCard>

      <div className="pt-1">
        <RiskRing score={result.score} level={result.level} decision={result.decision} />
      </div>

      <div className="text-center">
        <p
          className={`flex items-center justify-center gap-2 font-display text-[15px] font-bold tracking-[0.12em] ${toneText[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden />
          {t(`pay.result.${result.decision}`)}
        </p>
        <div className="mt-2 flex justify-center">
          <Chip tone="brand" icon={<Zap className="h-3 w-3" aria-hidden />}>
            <span data-testid="latency">
              {t('pay.latency', { ms: check.latencyMs })}
              <span className="opacity-75">
                {' '}
                · {check.engine === 'api' ? t('pay.server', { ms: check.serverMs ?? 0 }) : t('pay.onDevice')}
              </span>
            </span>
          </Chip>
        </div>
      </div>

      <NeonCard>
        <h2 className="lbl">{t(`pay.why.${result.decision}`)}</h2>
        <ul className="mt-2 space-y-1.5">
          {result.reasons.map((r) => {
            const dot =
              r.points > 0 || r.id.startsWith('control')
                ? 'bg-danger shadow-[0_0_8px_rgb(255_46_136)]'
                : 'bg-safe shadow-[0_0_8px_rgb(57_255_136)]';
            return (
              <li key={r.id} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-[#c9cff5]">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />
                <span className="flex-1">{reasonLabel(r.id, r.text)}</span>
                {r.points !== 0 && (
                  <span className={`text-xs font-semibold ${r.points > 0 ? 'text-danger' : 'text-safe'}`}>
                    {r.points > 0 ? `+${r.points}` : r.points}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {speechSupported() && result.decision !== 'ALLOW' && (
          <button
            type="button"
            onClick={readAloud}
            className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-brand hover:bg-brand/10"
          >
            <Volume2 className="h-4 w-4" aria-hidden /> {t('pay.readAloud')}
          </button>
        )}
      </NeonCard>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {t(`pay.errors.${error}`, { defaultValue: error })}
        </p>
      )}

      <div className="space-y-2.5 pb-2">
        {result.decision === 'ALLOW' && (
          <NeonButton variant="safe" onClick={onProceed} loading={busy} data-testid="proceed">
            {t('pay.continuePay', { amount })}
          </NeonButton>
        )}
        {result.decision === 'VERIFY' && (
          <NeonButton variant="caution" onClick={onProceed} loading={busy} data-testid="proceed">
            {t('pay.verifyMe')}
          </NeonButton>
        )}
        {isBlock && (
          <NeonButton variant="danger" onClick={onBlock} loading={busy} data-testid="block-report">
            {t('pay.blockReport')}
          </NeonButton>
        )}
        {isBlock && canAskGuardian && (
          <NeonButton variant="ghost" onClick={onAskGuardian}>
            {t('pay.askGuardian')}
          </NeonButton>
        )}
        <NeonButton variant="ghost" onClick={onCancel}>
          {t('pay.cancel')}
        </NeonButton>
      </div>
    </m.div>
  );
}
