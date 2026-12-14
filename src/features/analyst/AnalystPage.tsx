import { AnimatePresence, m } from 'framer-motion';
import { Activity, ArrowLeft, Radio } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/layout/Logo';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { NeonCard } from '../../components/ui/NeonCard';
import { analystStreamUrl, apiAnalystSummary, apiLogin, type AnalystSummary } from '../../lib/api';
import { getDeviceId } from '../../lib/store';
import { demoGraph, simulatedDecision, type FeedItem } from './demoData';
import { MuleGraph } from './MuleGraph';

const fmtLakh = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)} L` : `₹${n.toLocaleString('en-IN')}`;

export default function AnalystPage() {
  const [summary, setSummary] = useState<AnalystSummary | null>(null);
  const [mode, setMode] = useState<'connecting' | 'live' | 'simulated'>('connecting');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [kpi, setKpi] = useState({ screened: 12480, blocked: 3860000, ms: 41, rings: 7 });
  const msWindow = useRef<number[]>([]);

  const push = (f: FeedItem) => {
    setFeed((xs) => [f, ...xs].slice(0, 7));
    msWindow.current = [f.ms, ...msWindow.current].slice(0, 30);
    setKpi((k) => ({
      screened: k.screened + 1,
      blocked: k.blocked + (f.decision === 'BLOCK' ? f.amount : 0),
      ms: Math.round(msWindow.current.reduce((a, b) => a + b, 0) / msWindow.current.length),
      rings: k.rings,
    }));
  };

  useEffect(() => {
    let es: EventSource | null = null;
    let timer: number | undefined;
    let alive = true;
    const simulate = () => {
      setMode('simulated');
      push(simulatedDecision());
      timer = window.setInterval(() => push(simulatedDecision()), 1600);
    };
    (async () => {
      try {
        const login = await apiLogin('Analyst', 'analyst', getDeviceId());
        const s = await apiAnalystSummary(login.access_token);
        if (!alive) return;
        setSummary(s);
        setKpi({
          screened: s.kpis.screened,
          blocked: s.kpis.blocked_amount,
          ms: s.kpis.avg_ms,
          rings: s.kpis.rings,
        });
        es = new EventSource(analystStreamUrl(login.access_token));
        es.onmessage = (e) => {
          const d = JSON.parse(e.data);
          push({
            id: d.id,
            amount: d.amount,
            target: d.target,
            decision: d.decision,
            score: d.score,
            ms: d.processing_ms,
          });
          setMode('live');
        };
        es.onerror = () => {
          es?.close();
          if (alive && !timer) simulate();
        };
      } catch {
        if (alive) simulate();
      }
    })();
    return () => {
      alive = false;
      es?.close();
      if (timer) window.clearInterval(timer);
    };
  }, []);

  const graph = useMemo(() => summary?.graph ?? demoGraph(), [summary]);
  const alert =
    summary?.alert ??
    'Account 98xx21@upi received 5 transfers from 5 new senders in 10 min. Auto-hold + analyst review.';

  const KPIS = [
    { label: 'Payments screened', value: kpi.screened.toLocaleString('en-IN'), cls: 'neon-brand' },
    { label: 'Fraud blocked', value: fmtLakh(kpi.blocked), cls: 'neon-danger' },
    { label: 'Avg decision time', value: `${kpi.ms} ms`, cls: 'neon-safe' },
    { label: 'Mule rings found', value: String(kpi.rings), cls: 'neon-caution' },
  ];

  return (
    <div className="thin-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/app"
              aria-label="Back to app"
              className="grid h-11 w-11 place-items-center rounded-xl border border-line text-muted hover:text-fg"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </Link>
            <Logo />
            <span className="font-display text-lg text-muted">/ Analyst</span>
          </div>
          <div className="flex items-center gap-2">
            <Chip
              tone={mode === 'live' ? 'safe' : 'insight'}
              icon={<Radio className="h-3.5 w-3.5" aria-hidden />}
            >
              {mode === 'live'
                ? 'Live SSE stream'
                : mode === 'simulated'
                  ? 'Simulated stream (on-device)'
                  : 'Connecting…'}
            </Chip>
            <SimBadge />
          </div>
        </header>

        <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {KPIS.map((k) => (
            <li key={k.label}>
              <NeonCard className="py-3">
                <p className="lbl">{k.label}</p>
                <p className={`mt-1 font-display text-2xl font-bold md:text-[28px] ${k.cls}`}>{k.value}</p>
              </NeonCard>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <NeonCard tone="insight" className="relative overflow-hidden bg-[#080b1f] p-2">
            <p className="lbl absolute left-4 top-3 z-10">Mule-ring network · live</p>
            <div className="pt-6">
              <MuleGraph nodes={graph.nodes} links={graph.links} />
            </div>
            <div className="flex flex-wrap gap-3 px-3 pb-2 text-xs text-muted">
              {[
                ['#00e5ff', 'victim'],
                ['#ff2e88', 'mule hub'],
                ['#ffc53d', 'layer account'],
                ['#a259ff', 'cash-out'],
              ].map(([c, l]) => (
                <span key={l} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: c, boxShadow: `0 0 8px ${c}` }}
                    aria-hidden
                  />{' '}
                  {l}
                </span>
              ))}
            </div>
          </NeonCard>

          <div className="space-y-3">
            <p className="lbl flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand" aria-hidden /> Live decision feed
            </p>
            <ul className="space-y-2" aria-live="polite" aria-relevant="additions">
              <AnimatePresence initial={false}>
                {feed.map((f) => (
                  <m.li
                    key={f.id}
                    layout
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="flex items-center justify-between rounded-xl border border-line bg-panel px-3 py-2.5 text-sm"
                  >
                    <span className="truncate">
                      ₹{f.amount.toLocaleString('en-IN')} → {f.target}
                    </span>
                    <span
                      className={`shrink-0 font-bold ${f.decision === 'BLOCK' ? 'neon-danger' : f.decision === 'VERIFY' ? 'neon-caution' : 'neon-safe'}`}
                    >
                      {f.decision} {f.score}
                    </span>
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>
            <NeonCard tone="danger" className="text-sm leading-relaxed">
              <b className="neon-danger">Alert:</b> {alert}
            </NeonCard>
          </div>
        </div>
      </div>
    </div>
  );
}
