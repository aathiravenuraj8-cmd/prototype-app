import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/ui/Toast';
import { ApiError, apiCheckPayment, apiConfirmPayment, getEngineStatus } from '../../lib/api';
import { VERIFIED_DOMAINS, lookupFri, receiverKind } from '../../lib/directory';
import { newId } from '../../lib/hash';
import {
  applyDebit,
  checkDebit,
  confirmedTransfersTo,
  hasPaidBefore,
  recentPaymentCount,
  spentToday,
} from '../../lib/ledger';
import { policy } from '../../lib/policy';
import { evaluateRisk } from '../../lib/riskEngine';
import { useStore } from '../../lib/store';
import type { FriHit, PaySource, RiskResult, Transaction } from '../../lib/types';

export interface PayForm {
  receiverId: string;
  receiverName: string;
  amount: string;
  merchant: string;
  source: PaySource;
}

export interface CheckOutcome {
  result: RiskResult;
  engine: 'api' | 'on-device';
  latencyMs: number;
  serverMs?: number;
  checkId?: string;
  fri: FriHit | null;
  isNewPayee: boolean;
}

let fallbackToastShown = false;

export function usePaymentCheck() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { state, deviceId, refreshToken, record } = useStore();

  const runCheck = useCallback(
    async (form: PayForm): Promise<CheckOutcome> => {
      const t0 = performance.now();
      const id = form.receiverId.trim().toLowerCase();
      const amount = Number(form.amount);
      const kind = receiverKind(id);
      const fri = await lookupFri(id);
      const isNewPayee = kind === 'unknown' && !hasPaidBefore(state.transactions, id);
      const hour = new Date().getHours();

      // 1) Try the FastAPI engine.
      if (getEngineStatus() !== 'offline') {
        try {
          const token = state.token ?? (await refreshToken());
          if (token) {
            const r = await apiCheckPayment(
              {
                target_account: id,
                receiver_name: form.receiverName.trim(),
                amount,
                merchant: form.merchant.trim() || null,
                is_new_payee: isNewPayee,
                fri_tag: fri?.level ?? null,
                device_id: state.sim.newDevice ? `sim-new-${deviceId}` : deviceId,
                time_of_day: hour,
                source: form.source,
                dev_metadata: { vpn_detected: state.sim.vpn, is_emulator: state.sim.emulator },
              },
              token,
            );
            return {
              result: {
                score: r.risk_score,
                level: r.risk_level,
                decision: r.decision,
                reasons: r.reasons,
                forced: false,
              },
              engine: 'api',
              latencyMs: Math.round(performance.now() - t0),
              serverMs: r.processing_ms,
              checkId: r.check_id,
              fri: r.fri ?? fri,
              isNewPayee: r.is_new_payee,
            };
          }
        } catch (e) {
          // Invalid input is a real error; anything else (down, 401, 429, 5xx) falls back on-device.
          if (e instanceof ApiError && e.status === 422) throw e;
        }
      }

      // 2) On-device fallback, same shared policy.
      if (!fallbackToastShown) {
        fallbackToastShown = true;
        toast({ tone: 'caution', title: t('state.onDevice'), description: t('state.onDeviceBody') });
      }
      const completed = state.transactions.filter((x) => x.status === 'COMPLETED');
      const result = evaluateRisk(
        { receiverId: id, amount, hour, merchant: form.merchant, source: form.source },
        {
          receiverKind: kind,
          isNewPayee,
          friLevel: fri?.level ?? null,
          knownDevice: !state.sim.newDevice,
          vpn: state.sim.vpn,
          emulator: state.sim.emulator,
          muleTransfers: confirmedTransfersTo(state.transactions, id, policy.velocity.mule_window_seconds),
          recentPayments: recentPaymentCount(state.transactions, policy.velocity.burst_window_seconds),
          historyAmounts: completed.slice(0, 20).map((x) => x.amount),
          spentToday: spentToday(state.transactions),
          controls: state.controls,
        },
        VERIFIED_DOMAINS,
      );
      return {
        result,
        engine: 'on-device',
        latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        fri,
        isNewPayee,
      };
    },
    [state, deviceId, refreshToken, toast, t],
  );

  const buildTx = (form: PayForm, check: CheckOutcome, extra: Partial<Transaction>): Transaction => ({
    id: newId(),
    receiverName: form.receiverName.trim(),
    receiverId: form.receiverId.trim().toLowerCase(),
    amount: Number(form.amount),
    merchant: form.merchant.trim(),
    timestamp: Date.now(),
    riskScore: check.result.score,
    riskLevel: check.result.level,
    decision: check.result.decision,
    status: 'COMPLETED',
    verifiedBy: 'none',
    reasons: check.result.reasons.map((r) => r.id),
    engine: check.engine,
    latencyMs: check.latencyMs,
    source: form.source,
    ...extra,
  });

  /** Money moves only here. Mule-ring velocity is fed by confirmed payments, never by checks. */
  const confirm = useCallback(
    async (
      form: PayForm,
      check: CheckOutcome,
      verifiedBy: Transaction['verifiedBy'],
      guardianApiId?: string,
    ): Promise<{ ok: true; tx: Transaction; balance: number } | { ok: false; error: string }> => {
      const amount = Number(form.amount);
      if (check.engine === 'api' && check.checkId && state.token) {
        try {
          const r = await apiConfirmPayment(
            { check_id: check.checkId, verified_by: verifiedBy, guardian_request_id: guardianApiId ?? null },
            state.token,
          );
          const tx = buildTx(form, check, { id: r.transaction_id, verifiedBy });
          record(tx, r.balance);
          return { ok: true, tx, balance: r.balance };
        } catch (e) {
          if (e instanceof ApiError) {
            const known = ['insufficient_funds', 'daily_limit'].find((k) => e.detail.includes(k));
            return { ok: false, error: known ?? e.detail };
          }
          // Network dropped between check and confirm: fall through to the local ledger.
        }
      }
      const ok = checkDebit(state.balance, amount, state.transactions, state.controls);
      if (!ok.ok) return { ok: false, error: ok.error };
      const balance = applyDebit(state.balance, amount);
      const tx = buildTx(form, check, { verifiedBy });
      record(tx, balance);
      return { ok: true, tx, balance };
    },
    // buildTx is pure; listing state is enough.

    [state, record],
  );

  const recordBlocked = useCallback(
    (form: PayForm, check: CheckOutcome, extraReason?: string): Transaction => {
      const reasons = check.result.reasons.map((r) => r.id);
      const tx = buildTx(form, check, {
        status: 'BLOCKED',
        decision: 'BLOCK',
        riskLevel: extraReason ? 'HIGH' : check.result.level,
        riskScore: extraReason ? Math.max(check.result.score, 70) : check.result.score,
        reasons: extraReason ? [extraReason, ...reasons] : reasons,
      });
      record(tx);
      return tx;
    },

    [record],
  );

  return { runCheck, confirm, recordBlocked };
}
