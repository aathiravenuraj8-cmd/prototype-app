import { AlertOctagon, Inbox, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NeonButton } from './NeonButton';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`shimmer rounded-2xl ${className}`} aria-hidden />;
}

export function ScreenSkeleton() {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 p-1" role="status" aria-label={t('state.loading')}>
      <Skeleton className="h-32" />
      <div className="grid grid-cols-3 gap-2.5">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-20" />
      <Skeleton className="h-28" />
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand/10 text-brand">
        <Inbox className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-3 font-display text-base font-semibold">{title}</p>
      {body && <p className="mt-1 text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 w-full max-w-[220px]">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-3xl border border-danger/40 px-6 py-10 text-center"
    >
      <AlertOctagon className="h-8 w-8 text-danger" aria-hidden />
      <p className="mt-3 font-display text-base font-semibold">{t('state.error')}</p>
      <p className="mt-1 text-sm text-muted">{message ?? t('state.errorBody')}</p>
      {onRetry && (
        <div className="mt-4 w-full max-w-[200px]">
          <NeonButton variant="ghost" onClick={onRetry}>
            {t('state.retry')}
          </NeonButton>
        </div>
      )}
    </div>
  );
}

export function OfflineBanner() {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="mx-4 mt-2 flex items-center gap-2 rounded-xl border border-caution/50 bg-caution/10 px-3 py-2 text-xs text-caution"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      {t('state.offline')}
    </div>
  );
}
