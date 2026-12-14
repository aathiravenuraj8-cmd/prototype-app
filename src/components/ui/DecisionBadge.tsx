import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Decision } from '../../lib/types';
import { Chip } from './Chip';
import { toneForDecision } from './tone';

/** Decision is never shown by colour alone: icon + label + colour. */
export function DecisionBadge({ decision, score }: { decision: Decision; score?: number }) {
  const { t } = useTranslation();
  const Icon = decision === 'ALLOW' ? ShieldCheck : decision === 'VERIFY' ? ShieldQuestion : ShieldAlert;
  return (
    <Chip tone={toneForDecision(decision)} icon={<Icon className="h-3.5 w-3.5" aria-hidden />}>
      {t(`decision.${decision}`)}
      {score !== undefined && <span className="opacity-80">· {score}</span>}
    </Chip>
  );
}
