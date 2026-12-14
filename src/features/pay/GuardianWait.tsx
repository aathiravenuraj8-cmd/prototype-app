import { ExternalLink, Loader2, UserRoundCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../../components/ui/Modal';
import { NeonButton } from '../../components/ui/NeonButton';
import { SimBadge } from '../../components/ui/Chip';
import { useGuardianRequests } from '../guardian/guardianStore';

export function GuardianWait({
  requestId,
  guardianName,
  onApproved,
  onDenied,
  onCancel,
}: {
  requestId: string | null;
  guardianName: string;
  onApproved: () => void;
  onDenied: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const requests = useGuardianRequests();
  const req = requests.find((r) => r.id === requestId);
  const done = useRef(false);

  useEffect(() => {
    done.current = false;
  }, [requestId]);

  useEffect(() => {
    if (!req || done.current) return;
    if (req.status === 'APPROVED') {
      done.current = true;
      onApproved();
    } else if (req.status === 'DENIED') {
      done.current = true;
      onDenied();
    }
  }, [req, onApproved, onDenied]);

  return (
    <Modal open={!!requestId} onClose={onCancel} labelledBy="guardian-title">
      <div className="text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-safe/15 text-safe">
          <UserRoundCheck className="h-6 w-6" aria-hidden />
        </span>
        <h2 id="guardian-title" className="mt-3 text-lg font-bold">
          {t('guardian.title')}
        </h2>
        <p className="mt-3 flex items-center justify-center gap-2 font-semibold text-safe" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />{' '}
          {t('guardian.waiting', { name: guardianName })}
        </p>
        <p className="mt-2 text-sm text-muted">{t('guardian.waitingBody', { name: guardianName })}</p>
        <div className="mt-5 space-y-2.5">
          <a
            href="/guardian"
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-safe px-5 font-semibold text-ink shadow-[0_0_20px_rgb(57_255_136/0.4)]"
          >
            {t('guardian.openView')} <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          <NeonButton variant="ghost" onClick={onCancel}>
            {t('pay.cancel')}
          </NeonButton>
        </div>
        <div className="mt-4">
          <SimBadge />
        </div>
      </div>
    </Modal>
  );
}
