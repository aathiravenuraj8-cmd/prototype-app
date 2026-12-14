import { AnimatePresence, m } from 'framer-motion';
import { Check, ShieldAlert, UserRoundCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/layout/Logo';
import { PhoneFrame } from '../../components/layout/PhoneFrame';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonButton } from '../../components/ui/NeonButton';
import { NeonCard } from '../../components/ui/NeonCard';
import { EmptyState } from '../../components/ui/States';
import { toneForLevel } from '../../components/ui/tone';
import { apiGuardianDecide, apiLogin } from '../../lib/api';
import { inr, relTime } from '../../lib/format';
import { reasonText } from '../../lib/policy';
import { getDeviceId } from '../../lib/store';
import { decideRequest, useGuardianRequests, type GuardianRequest } from './guardianStore';

async function decide(r: GuardianRequest, approve: boolean) {
  decideRequest(r.id, approve);
  if (!r.apiId) return;
  try {
    const login = await apiLogin(r.guardian, 'guardian', getDeviceId());
    await apiGuardianDecide(r.apiId, approve, login.access_token);
  } catch {
    /* local decision already applied */
  }
}

export default function GuardianViewPage() {
  const requests = useGuardianRequests();
  const pending = requests.filter((r) => r.status === 'PENDING');
  const done = requests.filter((r) => r.status !== 'PENDING').slice(0, 6);

  return (
    <PhoneFrame>
      <header className="flex items-center justify-between px-4 pb-2 pt-5 md:pt-8">
        <Logo />
        <Chip tone="safe" icon={<UserRoundCheck className="h-3.5 w-3.5" aria-hidden />}>
          Guardian view
        </Chip>
      </header>
      <main className="thin-scroll flex-1 space-y-3.5 overflow-y-auto px-4 pb-8 pt-2">
        <div>
          <h1 className="text-[22px] font-bold">
            Approval <span className="neon-safe">requests</span>
          </h1>
          <p className="flex items-center gap-2 text-sm text-muted">
            Live from the payer’s app <SimBadge />
          </p>
        </div>

        {pending.length === 0 && (
          <EmptyState
            title="No requests right now"
            body="When a linked family member makes a big or risky payment, it shows up here for your OK."
          />
        )}

        <AnimatePresence initial={false}>
          {pending.map((r) => (
            <m.div
              key={r.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            >
              <NeonCard tone={toneForLevel(r.level)} data-testid="guardian-request">
                <p className="lbl">{r.user} wants to pay</p>
                <div className="mt-1 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{r.receiverName}</p>
                    <p className="truncate text-xs text-muted">{r.receiverId}</p>
                  </div>
                  <p className="font-display text-2xl font-bold">{inr(r.amount)}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Chip
                    tone={toneForLevel(r.level)}
                    icon={<ShieldAlert className="h-3.5 w-3.5" aria-hidden />}
                  >
                    Risk {r.score}/100 · {r.level}
                  </Chip>
                  <Chip>{relTime(r.createdAt)}</Chip>
                </div>
                <ul className="mt-2 space-y-1 text-[13px] text-[#c9cff5]">
                  {r.reasons.slice(0, 3).map((x) => (
                    <li key={x}>• {reasonText(x)}</li>
                  ))}
                </ul>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <NeonButton
                    variant="danger"
                    onClick={() => void decide(r, false)}
                    icon={<X className="h-4 w-4" aria-hidden />}
                  >
                    Deny
                  </NeonButton>
                  <NeonButton
                    variant="safe"
                    onClick={() => void decide(r, true)}
                    icon={<Check className="h-4 w-4" aria-hidden />}
                  >
                    Approve
                  </NeonButton>
                </div>
              </NeonCard>
            </m.div>
          ))}
        </AnimatePresence>

        {done.length > 0 && (
          <NeonCard>
            <h2 className="lbl">Recent decisions</h2>
            <ul className="mt-2 divide-y divide-line/70">
              {done.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate">
                    {r.receiverName} · {inr(r.amount)}
                  </span>
                  <Chip tone={r.status === 'APPROVED' ? 'safe' : 'danger'}>{r.status}</Chip>
                </li>
              ))}
            </ul>
          </NeonCard>
        )}
        <Link to="/app" className="block py-2 text-center text-sm text-brand">
          ← Back to payer app
        </Link>
      </main>
    </PhoneFrame>
  );
}
