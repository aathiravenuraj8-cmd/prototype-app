import clsx from 'clsx';
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NeonCard } from '../../components/ui/NeonCard';
import { inr, relTime } from '../../lib/format';
import { useStore } from '../../lib/store';
import { ReportActions } from './ReportActions';

export default function ReportPage() {
  const { t } = useTranslation();
  const { state } = useStore();
  const candidates = [
    ...state.transactions.filter((x) => x.status === 'BLOCKED'),
    ...state.transactions.filter((x) => x.status !== 'BLOCKED'),
  ].slice(0, 6);
  const [selected, setSelected] = useState(candidates[0]?.id ?? null);
  const tx = state.transactions.find((x) => x.id === selected) ?? null;

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-[22px] font-bold neon-danger">{t('report.title')}</h1>
        <p className="text-sm text-muted">{t('report.subtitle')}</p>
      </div>
      <NeonCard tone="caution" className="flex items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-caution" aria-hidden />
        <p className="text-sm">
          The first hour (“golden hour”) matters most. Calling 1930 early lets banks freeze the money before
          it moves on.
        </p>
      </NeonCard>

      <ReportActions tx={tx} />

      <NeonCard>
        <h2 className="lbl">{t('report.pick')}</h2>
        {candidates.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('report.none')}</p>
        ) : (
          <ul className="mt-2 space-y-1.5" role="radiogroup" aria-label={t('report.pick')}>
            {candidates.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected === c.id}
                  onClick={() => setSelected(c.id)}
                  className={clsx(
                    'flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3 text-left text-sm transition-colors',
                    selected === c.id ? 'border-danger/60 bg-danger/10' : 'border-line hover:border-brand/40',
                  )}
                >
                  <span className="min-w-0 truncate">
                    {c.receiverName} · <span className="text-muted">{relTime(c.timestamp)}</span>
                  </span>
                  <span className="shrink-0 font-semibold">{inr(c.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </NeonCard>
    </div>
  );
}
