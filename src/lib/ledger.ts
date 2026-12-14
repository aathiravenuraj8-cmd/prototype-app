import type { Controls, Transaction } from './types';

const startOfDay = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const spentToday = (txs: Transaction[], now = Date.now()) =>
  txs
    .filter((t) => t.status === 'COMPLETED' && t.timestamp >= startOfDay(now))
    .reduce((s, t) => s + t.amount, 0);

export const recentPaymentCount = (txs: Transaction[], windowSeconds: number, now = Date.now()) =>
  txs.filter((t) => t.status === 'COMPLETED' && now - t.timestamp <= windowSeconds * 1000).length;

export const confirmedTransfersTo = (
  txs: Transaction[],
  receiverId: string,
  windowSeconds: number,
  now = Date.now(),
) =>
  txs.filter(
    (t) =>
      t.status === 'COMPLETED' &&
      t.receiverId.toLowerCase() === receiverId.toLowerCase() &&
      now - t.timestamp <= windowSeconds * 1000,
  ).length;

export const hasPaidBefore = (txs: Transaction[], receiverId: string) =>
  txs.some((t) => t.status === 'COMPLETED' && t.receiverId.toLowerCase() === receiverId.trim().toLowerCase());

export type LedgerError = 'invalid_amount' | 'insufficient_funds' | 'daily_limit';

/** Ledger rule check, applied right before money moves (on top of the risk engine). */
export function checkDebit(
  balance: number,
  amount: number,
  txs: Transaction[],
  controls: Controls,
  now = Date.now(),
): { ok: true } | { ok: false; error: LedgerError } {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'invalid_amount' };
  if (amount > balance) return { ok: false, error: 'insufficient_funds' };
  if (spentToday(txs, now) + amount > controls.daily_limit) return { ok: false, error: 'daily_limit' };
  return { ok: true };
}

export const applyDebit = (balance: number, amount: number) => Math.round((balance - amount) * 100) / 100;
