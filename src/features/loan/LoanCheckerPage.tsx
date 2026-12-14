import { m } from 'framer-motion';
import { BadgeCheck, BadgeIndianRupee, OctagonAlert, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { EmptyState } from '../../components/ui/States';
import type { Tone } from '../../components/ui/tone';
import { LENDERS_LABEL, checkLoan, type LoanResult, type LoanVerdict } from './loanCheck';

const SAMPLES = [
  'KreditBee',
  'CashNow 5 Minute Loan: instant loan, no CIBIL check, allow contacts access',
  'Crypto 2X Club: double your money in 30 days, guaranteed returns! Join Telegram group',
];

const META: Record<LoanVerdict, { tone: Tone; title: string; Icon: typeof BadgeCheck; body: string }> = {
  REGISTERED: {
    tone: 'safe',
    title: 'Registered lender',
    Icon: BadgeCheck,
    body: 'Found in the demo RBI-registered list. Still check the app publisher and never pay fees before the loan arrives.',
  },
  CAUTION: {
    tone: 'caution',
    title: 'Not verified: be careful',
    Icon: TriangleAlert,
    body: 'We could not match this to a registered lender. Search it on sachet.rbi.org.in before sharing any documents.',
  },
  AVOID: {
    tone: 'danger',
    title: 'Avoid: likely scam',
    Icon: OctagonAlert,
    body: 'This matches known loan / investment scam patterns. Do not install, pay or share contacts. Report on sachet.rbi.org.in.',
  },
};

export default function LoanCheckerPage() {
  const [text, setText] = useState('');
  const [res, setRes] = useState<LoanResult | null>(null);
  const meta = res ? META[res.verdict] : null;

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-bold">
          <BadgeIndianRupee className="h-5 w-5 text-caution" aria-hidden /> Loan &amp; investment{' '}
          <span className="neon-caution">checker</span>
        </h1>
        <p className="text-sm text-muted">Type an app name or paste an offer you received.</p>
      </div>
      <NeonCard tone="caution">
        <label htmlFor="loan-text" className="mb-1.5 block text-sm font-medium">
          App name or offer text
        </label>
        <textarea
          id="loan-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field resize-none"
          placeholder="e.g. QuickCash Pro: loan in 5 minutes…"
        />
        <div className="mt-3">
          <NeonButton variant="caution" disabled={!text.trim()} onClick={() => setRes(checkLoan(text))}>
            Check
          </NeonButton>
        </div>
      </NeonCard>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {SAMPLES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setText(s);
              setRes(checkLoan(s));
            }}
            className="min-h-[44px] max-w-[220px] shrink-0 truncate rounded-2xl border border-line bg-panel2/70 px-3.5 text-sm hover:border-caution/50"
          >
            {s}
          </button>
        ))}
      </div>
      {res && meta ? (
        <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <NeonCard tone={meta.tone} data-testid="loan-verdict">
            <p className="flex items-center gap-2 font-display text-xl font-bold">
              <meta.Icon className="h-6 w-6" aria-hidden /> {meta.title}
            </p>
            {res.match && (
              <p className="mt-1 text-sm">
                {res.match.entity} · <span className="text-muted">{res.match.type}</span>
              </p>
            )}
            {res.flagged && <p className="mt-1 text-sm text-danger">Flagged: {res.flagged.reason}</p>}
            {res.flags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {res.flags.map((f) => (
                  <Chip key={f.id} tone="danger">
                    {f.label}
                  </Chip>
                ))}
              </div>
            )}
            <p className="mt-3 text-sm text-[#c9cff5]">{meta.body}</p>
          </NeonCard>
        </m.div>
      ) : (
        <EmptyState
          title="Is that loan app real?"
          body="Fake loan apps were the #3 worry in our survey of 71 students."
        />
      )}
      <p className="flex items-start gap-2 px-1 text-xs text-muted">
        <SimBadge /> {LENDERS_LABEL}
      </p>
    </div>
  );
}
