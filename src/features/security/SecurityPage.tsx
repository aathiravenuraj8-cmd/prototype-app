import {
  ChevronRight,
  Cpu,
  FlaskConical,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { Stagger, StaggerItem } from '../../components/ui/Stagger';
import { Toggle } from '../../components/ui/Toggle';
import { useToast } from '../../components/ui/Toast';
import { useEngineStatus } from '../../lib/api';
import { FRI_LABEL, TRUSTED_CONTACTS, VERIFIED_MERCHANTS } from '../../lib/directory';
import { inr } from '../../lib/format';
import { policy } from '../../lib/policy';
import { useStore } from '../../lib/store';

const RULES = [
  [
    'Receiver',
    `Trusted contact ${policy.receiver.trusted_contact}, verified merchant ${policy.receiver.verified_merchant}, new payee +${policy.receiver.new_payee}`,
  ],
  [
    'Fraud-risk list (simulated FRI)',
    `Medium +${policy.fri.MEDIUM}, High +${policy.fri.HIGH}, Very High → always BLOCK`,
  ],
  [
    'Amount',
    `₹2k+ +10, ₹10k+ +20, ₹50k+ +35; just under a limit +${policy.amount.just_below_points}; ${policy.amount.average_multiple}× your average +${policy.amount.average_points}`,
  ],
  [
    'Website',
    `Verified ${policy.merchant.verified}, suspicious +${policy.merchant.suspicious}, unrated +${policy.merchant.unrated}`,
  ],
  [
    'Device & network',
    `New device +${policy.device.unknown_device}, VPN +${policy.device.vpn}, emulator +${policy.device.emulator}`,
  ],
  ['Time', `12 AM–5 AM +${policy.time.night_points}`],
  [
    'Mule ring',
    `≥${policy.velocity.mule_min_transfers} confirmed transfers to one account in 10 min +${policy.velocity.mule_points}`,
  ],
  ['Your controls', 'Break a limit or toggle → BLOCK'],
];

export default function SecurityPage() {
  const engine = useEngineStatus();
  const { state, setSim, resetDemo } = useStore();
  const { toast } = useToast();

  return (
    <Stagger className="space-y-3.5">
      <StaggerItem>
        <NeonCard tone="safe" className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-safe/15">
            <ShieldCheck className="h-6 w-6 text-safe" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-bold">Protection active</h1>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              {engine === 'online' ? (
                <Server className="h-4 w-4 text-brand" aria-hidden />
              ) : (
                <Cpu className="h-4 w-4 text-caution" aria-hidden />
              )}
              {engine === 'online' ? 'FastAPI engine connected' : 'On-device engine (same policy)'}
            </p>
          </div>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <div className="grid grid-cols-2 gap-2.5">
          <Link to="/app/controls" className="rounded-3xl">
            <NeonCard className="h-full hover:border-brand/50">
              <SlidersHorizontal className="h-5 w-5 text-brand" aria-hidden />
              <p className="mt-2 text-sm font-semibold">Payment controls</p>
              <p className="text-xs text-muted">Daily {inr(state.controls.daily_limit)}</p>
            </NeonCard>
          </Link>
          <Link to="/app/guardian" className="rounded-3xl">
            <NeonCard className="h-full hover:border-safe/50">
              <UserRoundCheck className="h-5 w-5 text-safe" aria-hidden />
              <p className="mt-2 text-sm font-semibold">Guardian mode</p>
              <p className="text-xs text-muted">
                {state.guardian.enabled ? `On · ${state.guardian.name}` : 'Off'}
              </p>
            </NeonCard>
          </Link>
        </div>
      </StaggerItem>

      <StaggerItem>
        <NeonCard>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">How a payment is scored</h2>
            <Chip tone="brand">policy v{policy.version}</Chip>
          </div>
          <ul className="mt-3 space-y-2.5">
            {RULES.map(([k, v]) => (
              <li key={k} className="text-sm">
                <p className="font-medium">{k}</p>
                <p className="text-xs text-muted">{v}</p>
              </li>
            ))}
          </ul>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <NeonCard>
          <h2 className="font-display text-base font-semibold">Score bands</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {policy.levels.map((l) => (
              <li key={l.level} className="flex justify-between border-b border-line/60 pb-1.5 last:border-0">
                <span className="font-mono text-muted">
                  {l.min}–{l.max} · {l.level}
                </span>
                <span
                  className={
                    l.decision === 'ALLOW'
                      ? 'neon-safe'
                      : l.decision === 'VERIFY'
                        ? 'neon-caution'
                        : 'neon-danger'
                  }
                >
                  {l.decision}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            One policy file (shared/riskPolicy.json) drives both engines.
          </p>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <NeonCard tone="insight">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <FlaskConical className="h-4 w-4 text-insight" aria-hidden /> Demo lab <SimBadge />
          </h2>
          <p className="text-xs text-muted">Simulate risky device signals to see the engine react.</p>
          <div className="mt-1 divide-y divide-line/70">
            <Toggle
              id="sim-vpn"
              label="Simulate VPN / proxy"
              checked={state.sim.vpn}
              onChange={(v) => setSim({ ...state.sim, vpn: v })}
            />
            <Toggle
              id="sim-emu"
              label="Simulate emulator"
              checked={state.sim.emulator}
              onChange={(v) => setSim({ ...state.sim, emulator: v })}
            />
            <Toggle
              id="sim-dev"
              label="Simulate new device"
              checked={state.sim.newDevice}
              onChange={(v) => setSim({ ...state.sim, newDevice: v })}
            />
          </div>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <NeonCard>
          <h2 className="font-display text-base font-semibold">Demo lists</h2>
          <p className="mt-2 text-xs font-medium">Trusted contacts</p>
          <p className="font-mono text-xs text-muted">{TRUSTED_CONTACTS.map((c) => c.upi).join(', ')}</p>
          <p className="mt-2 text-xs font-medium">Verified merchants</p>
          <p className="font-mono text-xs text-muted">{VERIFIED_MERCHANTS.map((c) => c.upi).join(', ')}</p>
          <p className="mt-2 text-xs text-muted">{FRI_LABEL}</p>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <NeonCard>
          <h2 className="font-display text-base font-semibold">Data we never store</h2>
          <p className="mt-1 text-sm text-muted">
            No passwords, OTPs, UPI PINs, card numbers or biometric data. UPI IDs and phone numbers are
            SHA-256 hashed before any lookup, and every engine decision is written to an HMAC-signed audit
            log.
          </p>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <NeonButton
          variant="ghost"
          onClick={() => {
            resetDemo();
            toast({ tone: 'brand', title: 'Demo data reset' });
          }}
        >
          Reset demo data
        </NeonButton>
        <Link
          to="/analyst"
          className="mt-2 flex min-h-[44px] items-center justify-center gap-1 text-sm text-insight"
        >
          Open analyst dashboard <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </StaggerItem>
    </Stagger>
  );
}
