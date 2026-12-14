import {
  ArrowUpRight,
  BadgeIndianRupee,
  CircleHelp,
  LogOut,
  MessageSquareWarning,
  PhoneCall,
  QrCode,
  Send,
  UserRoundCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Chip, SimBadge } from '../../components/ui/Chip';
import { DecisionBadge } from '../../components/ui/DecisionBadge';
import { NeonCard } from '../../components/ui/NeonCard';
import { EmptyState } from '../../components/ui/States';
import { Stagger, StaggerItem } from '../../components/ui/Stagger';
import { inr, relTime } from '../../lib/format';
import { spentToday } from '../../lib/ledger';
import { safetyScore, weeklyDelta } from '../../lib/safety';
import { useStore } from '../../lib/store';

const TILES = [
  { to: '/app/pay', key: 'send', Icon: Send, color: 'text-brand bg-brand/15' },
  { to: '/app/scan', key: 'scanQr', Icon: QrCode, color: 'text-insight bg-insight/20' },
  { to: '/app/scanner', key: 'scamScan', Icon: MessageSquareWarning, color: 'text-danger bg-danger/15' },
  { to: '/app/loan', key: 'loanCheck', Icon: BadgeIndianRupee, color: 'text-caution bg-caution/15' },
  { to: '/app/quiz', key: 'quiz', Icon: CircleHelp, color: 'text-safe bg-safe/15' },
  { to: '/app/report', key: 'report', Icon: PhoneCall, color: 'text-danger bg-danger/15' },
] as const;

export default function HomePage() {
  const { t } = useTranslation();
  const { state, logout } = useStore();
  const spent = spentToday(state.transactions);
  const pct = Math.min(100, (spent / state.controls.daily_limit) * 100);
  const score = safetyScore(state.safety);
  const delta = weeklyDelta(state.safety);
  const recent = state.transactions.slice(0, 4);

  return (
    <Stagger className="space-y-3.5">
      <StaggerItem>
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">{t('home.greeting', { name: state.user?.name })}</h1>
          <button
            type="button"
            onClick={logout}
            aria-label={t('home.logout')}
            className="grid h-11 w-11 place-items-center rounded-xl border border-line text-muted hover:text-fg"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </StaggerItem>

      <StaggerItem>
        <NeonCard tone="brand">
          <div className="flex items-start justify-between">
            <p className="lbl">{t('home.balance')}</p>
            <SimBadge />
          </div>
          <p className="mt-1 font-display text-[34px] font-bold leading-tight" data-testid="balance">
            {inr(state.balance)}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand to-insight transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {t('home.spentToday', { spent: inr(spent), limit: inr(state.controls.daily_limit) })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip tone="safe">● {t('home.protection')}</Chip>
            <Link to="/app/controls" className="rounded-full">
              <Chip>{t('home.dailyLimit', { amount: inr(state.controls.daily_limit) })}</Chip>
            </Link>
          </div>
        </NeonCard>
      </StaggerItem>

      <StaggerItem>
        <ul className="grid grid-cols-3 gap-2.5">
          {TILES.map(({ to, key, Icon, color }) => (
            <li key={key}>
              <Link
                to={to}
                className="flex min-h-[86px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-panel2/70 px-1 py-3 text-center text-[12px] font-medium text-fg transition-[transform,border-color] duration-150 hover:border-brand/40 active:scale-[0.97]"
              >
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${color}`}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                {t(`home.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </StaggerItem>

      {state.guardian.enabled && (
        <StaggerItem>
          <Link to="/app/guardian" className="block rounded-3xl">
            <NeonCard tone="safe" className="flex items-center gap-3 py-3">
              <UserRoundCheck className="h-5 w-5 shrink-0 text-safe" aria-hidden />
              <p className="text-sm">
                {t('home.guardianOn', { name: state.guardian.name, amount: inr(state.guardian.threshold) })}
              </p>
            </NeonCard>
          </Link>
        </StaggerItem>
      )}

      <StaggerItem>
        <Link to="/app/quiz" className="block rounded-3xl">
          <NeonCard tone="safe" className="flex items-center justify-between">
            <div>
              <p className="lbl">{t('home.safety')}</p>
              <p
                className="font-display text-[34px] font-bold leading-tight neon-safe"
                aria-label={`${score} out of 100`}
              >
                {score}
              </p>
            </div>
            <div className="max-w-[160px] text-right text-xs text-muted">
              <p className="font-semibold text-safe">
                {t('home.safetyDelta', { sign: delta >= 0 ? '+' : '', n: delta })}
              </p>
              <p>{t('home.safetyHint')}</p>
            </div>
          </NeonCard>
        </Link>
      </StaggerItem>

      <StaggerItem>
        <NeonCard>
          <div className="flex items-center justify-between">
            <h2 className="lbl">{t('home.recent')}</h2>
            <Link
              to="/app/history"
              className="inline-flex min-h-[32px] items-center gap-1 text-xs font-medium text-brand"
            >
              {t('home.viewAll')} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="mt-3">
              <EmptyState title={t('history.empty')} body={t('home.emptyRecent')} />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-line/70">
              {recent.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{tx.receiverName}</p>
                    <p className="truncate text-xs text-muted">
                      {tx.receiverId} · {relTime(tx.timestamp)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-sm font-semibold">{inr(tx.amount)}</p>
                    <DecisionBadge decision={tx.decision} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </NeonCard>
      </StaggerItem>

      <p className="px-1 pb-2 text-[11px] leading-relaxed text-muted">{t('app.disclaimer')}</p>
    </Stagger>
  );
}
