import { ArrowUpRight, Network, Play, UserRoundCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SimBadge } from '../components/ui/Chip';
import { useEngineStatus } from '../lib/api';

const JOURNEYS = [
  { id: 'a', title: '₹120 → canteen@sbi', expect: 'ALLOW', tone: 'text-safe' },
  { id: 'b', title: '₹4,999 → new payee', expect: 'VERIFY → OTP', tone: 'text-caution' },
  { id: 'c', title: '₹15,000 → FRI Very High', expect: 'BLOCK → 1930', tone: 'text-danger' },
];

/** Desktop-only side panel so judges can run the demo script in one click. */
export function DemoConsole() {
  const engine = useEngineStatus();
  return (
    <aside aria-label="Demo console" className="surface p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-bold">Judge console</p>
        <SimBadge />
      </div>
      <p className="mt-1 text-sm text-muted">Run the three demo journeys, then open the other views.</p>
      <ul className="mt-4 space-y-2">
        {JOURNEYS.map((j) => (
          <li key={j.id}>
            <Link
              to={`/app/pay?demo=${j.id}`}
              className="flex items-center gap-3 rounded-2xl border border-line bg-panel2/60 px-3 py-2.5 transition-colors hover:border-brand/50"
            >
              <Play className="h-4 w-4 text-brand" aria-hidden />
              <span className="flex-1">
                <span className="block text-sm font-semibold">{j.title}</span>
                <span className={`text-xs font-semibold ${j.tone}`}>{j.expect}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
        <a
          href="/guardian"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 text-fg hover:text-brand"
        >
          <UserRoundCheck className="h-4 w-4 text-safe" aria-hidden /> Guardian view (new tab)
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
        <Link to="/analyst" className="flex items-center gap-2 text-fg hover:text-brand">
          <Network className="h-4 w-4 text-insight" aria-hidden /> Analyst · mule-ring graph
        </Link>
        <Link to="/" className="flex items-center gap-2 text-muted hover:text-brand">
          ← Landing page
        </Link>
      </div>
      <p className="mt-4 text-xs text-muted">
        Engine:{' '}
        <span className={engine === 'offline' ? 'text-caution' : 'text-brand'}>
          {engine === 'online'
            ? 'FastAPI connected'
            : engine === 'offline'
              ? 'on-device fallback'
              : 'checking…'}
        </span>
      </p>
    </aside>
  );
}
