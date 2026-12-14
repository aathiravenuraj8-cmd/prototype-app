import { m } from 'framer-motion';
import {
  ArrowRight,
  BadgeIndianRupee,
  Brain,
  Gauge,
  Languages,
  MessageSquareWarning,
  Network,
  PhoneCall,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  UserRoundCheck,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/layout/Logo';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { RiskRing } from '../../components/ui/RiskRing';
import { toneForDecision, toneText } from '../../components/ui/tone';
import { VERIFIED_DOMAINS, receiverKind } from '../../lib/directory';
import { evaluateRisk } from '../../lib/riskEngine';
import type { FriLevel } from '../../lib/types';

const RECEIVERS: { id: string; label: string; fri: FriLevel | null; isNew: boolean }[] = [
  { id: 'canteen@sbi', label: 'Campus Canteen (verified)', fri: null, isNew: false },
  { id: 'rahul.k@okaxis', label: 'New contact', fri: null, isNew: true },
  { id: 'loanfast@ybl', label: 'LoanFast (FRI High)', fri: 'HIGH', isNew: true },
  { id: '9876500021@upi', label: '“KYC Support Desk” (FRI Very High)', fri: 'VERY_HIGH', isNew: true },
];

const FEATURES = [
  {
    Icon: Gauge,
    title: 'Real-time risk score',
    body: 'Every payment scored 0–100 in milliseconds, with plain-language reasons.',
    c: 'text-brand',
  },
  {
    Icon: MessageSquareWarning,
    title: 'Scam message scanner',
    body: 'ML + red-flag rules highlight fake KYC, OTP and lottery bait inline.',
    c: 'text-danger',
  },
  {
    Icon: Timer,
    title: 'Pause & Think',
    body: 'A 10-second cool-down and one question that breaks “on-call” scams.',
    c: 'text-caution',
  },
  {
    Icon: Network,
    title: 'Mule-ring detection',
    body: 'Spots fan-in to hub accounts from confirmed payments, not just checks.',
    c: 'text-insight',
  },
  {
    Icon: QrCode,
    title: 'Safe QR pay',
    body: 'Real camera scan with a bold “you are SENDING money” warning.',
    c: 'text-insight',
  },
  {
    Icon: UserRoundCheck,
    title: 'Guardian mode',
    body: 'Big or risky payments wait for a family member’s OK.',
    c: 'text-safe',
  },
  {
    Icon: BadgeIndianRupee,
    title: 'Loan app checker',
    body: 'Checks lenders against an RBI-style list and loan-scam red flags.',
    c: 'text-caution',
  },
  {
    Icon: Languages,
    title: 'Tamil · Hindi · English',
    body: 'Alerts in your language, and read aloud with one tap.',
    c: 'text-brand',
  },
  {
    Icon: SlidersHorizontal,
    title: 'Payment controls',
    body: 'Daily and per-payment limits, plus QR / new-payee / night toggles.',
    c: 'text-brand',
  },
  {
    Icon: PhoneCall,
    title: 'Report & recover',
    body: 'One-tap 1930 and an auto-filled complaint PDF.',
    c: 'text-danger',
  },
];

// From our survey: "FinTech Security & Consumer Scam Awareness", n = 71, Dec 2026.
const STATS = [
  { v: '80%', l: 'think online financial scams are increasing', c: 'neon-danger' },
  { v: '92%', l: 'use UPI apps every week (65% every day)', c: 'neon-brand' },
  { v: '75%', l: 'have seen investment ads on Instagram, WhatsApp or Telegram', c: 'neon-caution' },
  { v: '#1', l: 'worry: UPI fraud, then SMS / WhatsApp scams and fake loan apps', c: 'neon-insight' },
];

function LiveDemo() {
  const [rid, setRid] = useState(RECEIVERS[1].id);
  const [amount, setAmount] = useState(4999);
  const r = RECEIVERS.find((x) => x.id === rid)!;
  const result = useMemo(
    () =>
      evaluateRisk(
        { receiverId: r.id, amount, hour: 14 },
        { receiverKind: receiverKind(r.id), isNewPayee: r.isNew, friLevel: r.fri },
        VERIFIED_DOMAINS,
      ),
    [r, amount],
  );
  const tone = toneForDecision(result.decision);
  return (
    <div className="surface p-5 shadow-glow-brand md:p-6" aria-label="Live demo of the FinShield risk engine">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-bold">Try the engine</p>
        <SimBadge />
      </div>
      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="demo-recv" className="mb-1.5 block text-sm font-medium">
            Paying
          </label>
          <select
            id="demo-recv"
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            className="field appearance-none"
          >
            {RECEIVERS.map((x) => (
              <option key={x.id} value={x.id} className="bg-panel">
                {x.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="demo-amt" className="mb-1.5 flex justify-between text-sm font-medium">
            <span>Amount</span>
            <span className="font-display">₹{amount.toLocaleString('en-IN')}</span>
          </label>
          <input
            id="demo-amt"
            type="range"
            min={50}
            max={60000}
            step={50}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full accent-[#00e5ff]"
          />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-5">
        <RiskRing score={result.score} level={result.level} decision={result.decision} size={128} />
        <div className="min-w-0">
          <p className={`font-display text-xl font-bold tracking-wide ${toneText[tone]}`}>
            {result.decision}
          </p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted">
            {result.reasons.slice(0, 3).map((x) => (
              <li key={x.id}>• {x.text}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <a
        href="#main-landing"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-panel focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Logo />
        <nav aria-label="Site" className="flex items-center gap-2">
          <Link
            to="/analyst"
            className="hidden min-h-[44px] items-center rounded-xl px-3 text-sm text-muted hover:text-fg sm:inline-flex"
          >
            Analyst view
          </Link>
          <Link
            to="/app"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-insight px-4 text-sm font-semibold text-ink shadow-[0_0_20px_rgb(0_229_255/0.45)]"
          >
            Launch app <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </nav>
      </header>

      <main id="main-landing" className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
        <section className="grid items-center gap-10 py-8 md:py-14 lg:grid-cols-[1.15fr_1fr]">
          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <Chip tone="brand" icon={<Zap className="h-3 w-3" aria-hidden />}>
              HACKZ 2026 · FinTech, Fraud &amp; Financial Security
            </Chip>
            <h1 className="mt-5 text-[40px] font-bold leading-[1.05] md:text-[60px]">
              Stop UPI fraud <span className="neon-brand">before</span> the money moves.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              FinShield scores every payment in milliseconds, explains why, and steps in with Pause &amp;
              Think, guardian approval and one-tap 1930 reporting, in Tamil, Hindi and English.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/app"
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-insight px-6 font-semibold text-ink shadow-[0_0_26px_rgb(0_229_255/0.5)] transition-transform active:scale-[0.98]"
              >
                <ShieldCheck className="h-5 w-5" aria-hidden /> Launch app
              </Link>
              <Link
                to="/app/pay?demo=c"
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border border-danger/60 px-6 font-semibold text-fg hover:bg-danger/10"
              >
                See a scam get blocked
              </Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-muted">
              <SimBadge /> All payments, balances and fraud lists are simulated. No real money or personal
              data.
            </p>
          </m.div>
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <LiveDemo />
          </m.div>
        </section>

        <section aria-labelledby="survey-h" className="py-10">
          <h2 id="survey-h" className="text-2xl font-bold md:text-3xl">
            Why it matters: our survey of <span className="neon-insight">71</span> people
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s) => (
              <li key={s.l} className="surface p-5">
                <p className={`font-display text-4xl font-bold ${s.c}`}>{s.v}</p>
                <p className="mt-2 text-sm text-muted">{s.l}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Source: FinShield team survey, “FinTech Security &amp; Consumer Scam Awareness”, n = 71 (mostly
            18–25).
          </p>
        </section>

        <section aria-labelledby="features-h" className="py-10">
          <h2 id="features-h" className="text-2xl font-bold md:text-3xl">
            Ten layers of <span className="neon-brand">protection</span>
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, title, body, c }) => (
              <li key={title} className="surface p-5 transition-colors hover:border-brand/40">
                <Icon className={`h-6 w-6 ${c}`} aria-hidden />
                <p className="mt-3 font-display text-lg font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="py-10">
          <div className="surface flex flex-col items-start justify-between gap-5 p-7 shadow-glow-insight md:flex-row md:items-center">
            <div>
              <p className="flex items-center gap-2 font-display text-2xl font-bold">
                <Brain className="h-6 w-6 text-insight" aria-hidden /> One policy. Two engines. Zero drift.
              </p>
              <p className="mt-2 max-w-2xl text-muted">
                The React app and the FastAPI service read the same risk policy file, and the same test
                vectors run in vitest and pytest. If the API is down, protection keeps working on-device.
              </p>
            </div>
            <Link
              to="/app"
              className="inline-flex min-h-[52px] shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-insight px-6 font-semibold text-ink"
            >
              Launch app <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        FinShield · HACKZ 2026 demo · Lost money to fraud? Call{' '}
        <a href="tel:1930" className="text-danger underline">
          1930
        </a>{' '}
        or visit{' '}
        <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-brand underline">
          cybercrime.gov.in
        </a>
      </footer>
    </div>
  );
}
