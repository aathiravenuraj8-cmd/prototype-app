import { m, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Download, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { SimBadge } from '../../components/ui/Chip';
import { inr } from '../../lib/format';
import type { Transaction } from '../../lib/types';
import { ReportActions } from '../report/ReportActions';

const BURST = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);

function CheckBurst() {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto grid h-24 w-24 place-items-center">
      {!reduce &&
        BURST.map((a, i) => (
          <m.span
            key={i}
            aria-hidden
            className="absolute h-2 w-2 rounded-full bg-safe shadow-[0_0_8px_rgb(57_255_136)]"
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * 52, y: Math.sin(a) * 52, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.15 }}
          />
        ))}
      <m.span
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 16 }}
      >
        <CheckCircle2
          className="h-20 w-20 text-safe drop-shadow-[0_0_16px_rgb(57_255_136/0.8)]"
          aria-hidden
        />
      </m.span>
    </div>
  );
}

export function OutcomeView({
  tx,
  balance,
  onAgain,
  tips,
}: {
  tx: Transaction;
  balance: number;
  onAgain: () => void;
  tips?: { title: string; body: string; items: string[] } | null;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const ok = tx.status === 'COMPLETED';

  const pdf = async () => {
    setBusy(true);
    try {
      const { downloadTransactionReport } = await import('../../lib/pdf');
      await downloadTransactionReport(tx);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3.5" data-testid="outcome" data-status={tx.status}>
      <NeonCard tone={ok ? 'safe' : 'danger'} className="text-center">
        {ok ? (
          <CheckBurst />
        ) : (
          <m.span
            className="mx-auto grid h-24 w-24 place-items-center"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 14 }}
          >
            <ShieldAlert
              className="h-20 w-20 text-danger drop-shadow-[0_0_16px_rgb(255_46_136/0.8)]"
              aria-hidden
            />
          </m.span>
        )}
        <h1 className={`mt-2 text-2xl font-bold ${ok ? 'neon-safe' : 'neon-danger'}`} role="status">
          {ok ? t('pay.success') : t('pay.blocked')}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {ok
            ? t('pay.successBody', { amount: inr(tx.amount), name: tx.receiverName })
            : t('pay.blockedBody')}
        </p>
        {ok && (
          <p className="mt-2 text-sm font-semibold" data-testid="new-balance">
            {t('pay.newBalance', { amount: inr(balance) })}
          </p>
        )}
        <div className="mt-2 flex justify-center">
          <SimBadge />
        </div>
      </NeonCard>

      {tips && (
        <NeonCard tone="caution">
          <p className="font-display font-bold text-caution">{tips.title}</p>
          <p className="mt-1 text-sm text-muted">{tips.body}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {tips.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </NeonCard>
      )}

      <NeonCard>
        <dl className="space-y-1.5 text-sm">
          {[
            ['ID', tx.id.slice(0, 8)],
            [t('history.score', { n: tx.riskScore }), t(`level.${tx.riskLevel}`)],
            ['Decision', t(`decision.${tx.decision}`)],
            ['Verified', tx.verifiedBy === 'none' ? '—' : `${tx.verifiedBy} (demo)`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </NeonCard>

      {!ok && <ReportActions tx={tx} />}

      <NeonButton
        variant="ghost"
        onClick={() => void pdf()}
        loading={busy}
        icon={<Download className="h-4 w-4" aria-hidden />}
      >
        {t('pay.downloadPdf')}
      </NeonButton>
      <NeonButton onClick={onAgain}>{t('pay.another')}</NeonButton>
    </div>
  );
}
