import clsx from 'clsx';
import { ChevronDown, FileDown, FileWarning } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Chip } from '../../components/ui/Chip';
import { DecisionBadge } from '../../components/ui/DecisionBadge';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { EmptyState } from '../../components/ui/States';
import { toneForDecision } from '../../components/ui/tone';
import { inr } from '../../lib/format';
import { reasonText } from '../../lib/policy';
import { useStore } from '../../lib/store';
import type { Decision, Transaction } from '../../lib/types';

type Filter = 'all' | Decision;
const FILTERS: { id: Filter; key: string }[] = [
  { id: 'all', key: 'all' },
  { id: 'ALLOW', key: 'allowed' },
  { id: 'VERIFY', key: 'verified' },
  { id: 'BLOCK', key: 'blocked' },
];

function Row({ tx }: { tx: Transaction }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'complaint' | null>(null);

  const run = async (kind: 'pdf' | 'complaint') => {
    setBusy(kind);
    try {
      const m = await import('../../lib/pdf');
      await (kind === 'pdf' ? m.downloadTransactionReport(tx) : m.downloadComplaintSummary(tx));
    } finally {
      setBusy(null);
    }
  };

  return (
    <NeonCard as="li" tone={tx.decision === 'BLOCK' ? 'danger' : 'none'} className="p-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 rounded-3xl p-4 text-left"
      >
        <div className="min-w-0">
          <p className="truncate font-semibold">{tx.receiverName}</p>
          <p className="truncate text-xs text-muted">{tx.receiverId}</p>
          <p className="mt-1 text-[11.5px] text-muted">
            {new Date(tx.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={clsx(
              'font-display text-base font-semibold',
              tx.status === 'BLOCKED' && 'text-muted line-through',
            )}
          >
            {inr(tx.amount)}
          </p>
          <div className="mt-1">
            <DecisionBadge decision={tx.decision} score={tx.riskScore} />
          </div>
          <ChevronDown
            className={clsx('ml-auto mt-1 h-4 w-4 text-muted transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </div>
      </button>
      {open && (
        <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
          <div className="flex flex-wrap gap-1.5">
            <Chip tone={toneForDecision(tx.decision)}>{t(`level.${tx.riskLevel}`)}</Chip>
            <Chip>{tx.status}</Chip>
            {tx.verifiedBy !== 'none' && (
              <Chip tone="safe">{t('history.verifiedBy', { how: tx.verifiedBy })}</Chip>
            )}
            <Chip tone="brand">{tx.engine === 'api' ? 'FastAPI engine' : 'on-device'}</Chip>
          </div>
          <ul className="space-y-1">
            {tx.reasons.slice(0, 4).map((r) => (
              <li key={r} className="flex gap-2 text-[13px] text-[#c9cff5]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                {t(`reason.${r}`, { defaultValue: reasonText(r) })}
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <NeonButton
              variant="ghost"
              size="sm"
              loading={busy === 'pdf'}
              onClick={() => void run('pdf')}
              icon={<FileDown className="h-4 w-4" aria-hidden />}
            >
              {t('history.pdf')}
            </NeonButton>
            {tx.decision === 'BLOCK' && (
              <NeonButton
                variant="ghost"
                size="sm"
                loading={busy === 'complaint'}
                onClick={() => void run('complaint')}
                icon={<FileWarning className="h-4 w-4" aria-hidden />}
              >
                {t('history.complaint')}
              </NeonButton>
            )}
          </div>
        </div>
      )}
    </NeonCard>
  );
}

export default function HistoryPage() {
  const { t } = useTranslation();
  const { state } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const list = useMemo(
    () => (filter === 'all' ? state.transactions : state.transactions.filter((x) => x.decision === filter)),
    [filter, state.transactions],
  );
  const blockedTotal = state.transactions
    .filter((x) => x.status === 'BLOCKED')
    .reduce((s, x) => s + x.amount, 0);

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-[22px] font-bold">{t('history.title')}</h1>
        <p className="text-sm text-muted">{t('history.subtitle')}</p>
      </div>
      <NeonCard tone="danger" className="flex items-center justify-between py-3">
        <p className="lbl">Money protected</p>
        <p className="font-display text-xl font-bold neon-danger">{inr(blockedTotal)}</p>
      </NeonCard>
      <div role="tablist" aria-label="Filter history" className="no-scrollbar flex gap-2 overflow-x-auto">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            type="button"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={clsx(
              'min-h-[40px] shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
              filter === f.id
                ? 'border-brand/60 bg-brand/10 text-brand'
                : 'border-line text-muted hover:text-fg',
            )}
          >
            {t(`history.${f.key}`)}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState
          title={t('history.empty')}
          body={t('history.emptyBody')}
          action={
            <Link
              to="/app/pay"
              className="block rounded-2xl bg-gradient-to-r from-brand to-insight py-3 text-center font-semibold text-ink"
            >
              {t('home.send')}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {list.map((tx) => (
            <Row key={tx.id} tx={tx} />
          ))}
        </ul>
      )}
    </div>
  );
}
