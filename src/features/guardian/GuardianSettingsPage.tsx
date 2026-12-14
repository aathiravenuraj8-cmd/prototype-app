import { ExternalLink, UserRoundCheck } from 'lucide-react';
import { useState } from 'react';
import { SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { Toggle } from '../../components/ui/Toggle';
import { useToast } from '../../components/ui/Toast';
import { inr } from '../../lib/format';
import { useStore } from '../../lib/store';

export default function GuardianSettingsPage() {
  const { state, setGuardian } = useStore();
  const { toast } = useToast();
  const [g, setG] = useState(state.guardian);

  const save = () => {
    const clean = { ...g, name: g.name.trim() || 'Amma', threshold: Math.max(1, g.threshold) };
    setGuardian(clean);
    setG(clean);
    toast({ tone: 'safe', title: clean.enabled ? `Guardian mode on · ${clean.name}` : 'Guardian mode off' });
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="flex items-center gap-2 text-[22px] font-bold">
          <UserRoundCheck className="h-5 w-5 text-safe" aria-hidden /> Guardian mode
        </h1>
        <p className="text-sm text-muted">
          Link a family member. Big or high-risk payments wait for their approval: ideal for elders and
          first-time users.
        </p>
      </div>
      <NeonCard tone="safe" className="space-y-4">
        <Toggle
          id="g-on"
          label="Guardian approval"
          description="Ask before risky or large payments"
          checked={g.enabled}
          onChange={(v) => setG({ ...g, enabled: v })}
        />
        <div>
          <label htmlFor="g-name" className="mb-1.5 block text-sm font-medium">
            Guardian name
          </label>
          <input
            id="g-name"
            className="field"
            value={g.name}
            onChange={(e) => setG({ ...g, name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="g-th" className="mb-1.5 block text-sm font-medium">
            Approval needed above (₹)
          </label>
          <input
            id="g-th"
            inputMode="numeric"
            className="field"
            value={g.threshold || ''}
            onChange={(e) => setG({ ...g, threshold: Number(e.target.value.replace(/\D/g, '')) || 0 })}
          />
          <p className="mt-1 text-xs text-muted">
            Every HIGH-risk payment also needs approval, whatever the amount.
          </p>
        </div>
        <NeonButton variant="safe" onClick={save}>
          Save
        </NeonButton>
      </NeonCard>
      <NeonCard>
        <p className="text-sm">
          Approvals show up in the <strong>guardian view</strong>, a second demo screen. Open it in another
          tab or on another device using the same browser profile.
        </p>
        <a
          href="/guardian"
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-safe/50 font-semibold text-safe hover:bg-safe/10"
        >
          Open guardian view <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <SimBadge /> Current:{' '}
          {state.guardian.enabled ? `${state.guardian.name} above ${inr(state.guardian.threshold)}` : 'off'}
        </p>
      </NeonCard>
    </div>
  );
}
