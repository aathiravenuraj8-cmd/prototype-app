import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { Toggle } from '../../components/ui/Toggle';
import { useToast } from '../../components/ui/Toast';
import { inr } from '../../lib/format';
import { spentToday } from '../../lib/ledger';
import { DEFAULT_CONTROLS } from '../../lib/policy';
import { useStore } from '../../lib/store';
import type { Controls } from '../../lib/types';

export default function ControlsPage() {
  const { state, setControls } = useStore();
  const { toast } = useToast();
  const [c, setC] = useState<Controls>(state.controls);
  const [err, setErr] = useState('');
  const spent = spentToday(state.transactions);
  const dirty = JSON.stringify(c) !== JSON.stringify(state.controls);

  const save = () => {
    if (!(c.daily_limit > 0) || !(c.per_txn_limit > 0)) return setErr('Limits must be greater than ₹0.');
    if (c.per_txn_limit > c.daily_limit)
      return setErr('Per-payment limit cannot be higher than the daily limit.');
    setErr('');
    setControls(c);
    toast({
      tone: 'safe',
      title: 'Payment controls saved',
      description: 'Every payment is now checked against them.',
    });
  };

  const num = (k: 'daily_limit' | 'per_txn_limit') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setC((x) => ({ ...x, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 }));

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-bold">
          <SlidersHorizontal className="h-5 w-5 text-brand" aria-hidden /> Payment controls
        </h1>
        <p className="text-sm text-muted">
          Your own rules. The risk engine blocks anything that breaks them.
        </p>
      </div>

      <NeonCard tone="brand" className="space-y-4">
        <div>
          <label htmlFor="daily" className="mb-1.5 block text-sm font-medium">
            Daily limit (₹)
          </label>
          <input
            id="daily"
            inputMode="numeric"
            className="field"
            value={c.daily_limit || ''}
            onChange={num('daily_limit')}
          />
          <p className="mt-1 text-xs text-muted">Spent today: {inr(spent)}</p>
        </div>
        <div>
          <label htmlFor="pertxn" className="mb-1.5 block text-sm font-medium">
            Per-payment limit (₹)
          </label>
          <input
            id="pertxn"
            inputMode="numeric"
            className="field"
            value={c.per_txn_limit || ''}
            onChange={num('per_txn_limit')}
          />
        </div>
        <div className="divide-y divide-line/70">
          <Toggle
            id="t-qr"
            label="QR payments"
            description="Allow paying by scanning a QR"
            checked={c.allow_qr}
            onChange={(v) => setC({ ...c, allow_qr: v })}
          />
          <Toggle
            id="t-new"
            label="New payees"
            description="Allow paying people you never paid before"
            checked={c.allow_new_payees}
            onChange={(v) => setC({ ...c, allow_new_payees: v })}
          />
          <Toggle
            id="t-night"
            label="Night-time payments"
            description="Allow payments from 12 AM to 5 AM"
            checked={c.allow_night}
            onChange={(v) => setC({ ...c, allow_night: v })}
          />
        </div>
        {err && (
          <p role="alert" className="text-sm text-danger">
            {err}
          </p>
        )}
        <NeonButton onClick={save} disabled={!dirty}>
          Save controls
        </NeonButton>
        <NeonButton variant="ghost" onClick={() => setC({ ...DEFAULT_CONTROLS })}>
          Reset to defaults
        </NeonButton>
      </NeonCard>
      <p className="flex items-center gap-2 px-1 text-xs text-muted">
        <SimBadge /> Enforced by both the on-device and the FastAPI engine.
      </p>
    </div>
  );
}
