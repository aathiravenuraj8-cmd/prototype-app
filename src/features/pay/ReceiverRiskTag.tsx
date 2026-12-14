import { AlertTriangle, BadgeCheck, Loader2, ShieldCheck, UserPlus, UserRoundCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui/Chip';
import { knownName, lookupFri, receiverKind } from '../../lib/directory';
import { hasPaidBefore } from '../../lib/ledger';
import type { FriHit, ReceiverKind, Transaction } from '../../lib/types';

export interface ReceiverInfo {
  kind: ReceiverKind;
  fri: FriHit | null;
  isNew: boolean;
  name?: string;
}

/**
 * Shows Medium / High / Very High for a UPI id or phone number, looked up in
 * the simulated FRI feed (by SHA-256), plus trusted / verified / new-payee status.
 */
export function ReceiverRiskTag({
  receiverId,
  transactions,
  onInfo,
}: {
  receiverId: string;
  transactions: Transaction[];
  onInfo?: (i: ReceiverInfo | null) => void;
}) {
  const { t } = useTranslation();
  const [info, setInfo] = useState<ReceiverInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const id = receiverId.trim().toLowerCase();
  const valid = /^[\w.-]{2,}@[\w.-]{2,}$/.test(id) || /^(\+?91)?[6-9]\d{9}$/.test(id.replace(/[\s-]/g, ''));

  useEffect(() => {
    if (!valid) {
      setInfo(null);
      onInfo?.(null);
      return;
    }
    let live = true;
    setBusy(true);
    const handle = window.setTimeout(async () => {
      const kind = receiverKind(id);
      const fri = await lookupFri(id);
      if (!live) return;
      const next: ReceiverInfo = {
        kind,
        fri,
        isNew: kind === 'unknown' && !hasPaidBefore(transactions, id),
        name: knownName(id),
      };
      setInfo(next);
      onInfo?.(next);
      setBusy(false);
    }, 220);
    return () => {
      live = false;
      window.clearTimeout(handle);
    };
    // onInfo is a stable setter from the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, valid, transactions]);

  if (!valid) return null;
  if (busy && !info)
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {t('risktag.checking')}
      </p>
    );
  if (!info) return null;

  const friTone = info.fri ? (info.fri.level === 'MEDIUM' ? 'caution' : 'danger') : null;
  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-1.5"
      aria-live="polite"
      data-testid="receiver-risk-tag"
    >
      {info.fri && friTone && (
        <Chip
          tone={friTone}
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
          className="font-semibold"
        >
          {t('risktag.fri', { level: t(`fri.${info.fri.level}`), n: info.fri.reports })}
        </Chip>
      )}
      {info.kind === 'trusted_contact' && (
        <Chip tone="safe" icon={<UserRoundCheck className="h-3.5 w-3.5" aria-hidden />}>
          {t('risktag.trusted')}
        </Chip>
      )}
      {info.kind === 'verified_merchant' && (
        <Chip tone="safe" icon={<BadgeCheck className="h-3.5 w-3.5" aria-hidden />}>
          {t('risktag.verified')}
        </Chip>
      )}
      {info.isNew && (
        <Chip tone="caution" icon={<UserPlus className="h-3.5 w-3.5" aria-hidden />}>
          {t('risktag.newPayee')}
        </Chip>
      )}
      {!info.fri && (
        <Chip icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden />}>{t('risktag.clean')}</Chip>
      )}
      <span className="text-[10.5px] uppercase tracking-wider text-muted">· {t('risktag.source')}</span>
    </div>
  );
}
