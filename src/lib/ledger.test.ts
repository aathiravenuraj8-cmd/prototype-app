import { applyDebit, checkDebit, confirmedTransfersTo, hasPaidBefore, spentToday } from './ledger';
import { DEFAULT_CONTROLS } from './policy';
import { parseUpi } from './upi';
import type { Transaction } from './types';

const now = new Date('2026-12-15T12:00:00').getTime();
const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'x',
  receiverName: 'X',
  receiverId: 'x@ok',
  amount: 100,
  merchant: '',
  timestamp: now - 60_000,
  riskScore: 5,
  riskLevel: 'LOW',
  decision: 'ALLOW',
  status: 'COMPLETED',
  verifiedBy: 'none',
  reasons: [],
  engine: 'on-device',
  ...over,
});

describe('ledger', () => {
  it('debits the balance', () => {
    expect(applyDebit(24500, 120)).toBe(24380);
    expect(applyDebit(100, 0.1)).toBe(99.9);
  });

  it('rejects amounts above the balance', () => {
    expect(checkDebit(1000, 1500, [], DEFAULT_CONTROLS, now)).toEqual({
      ok: false,
      error: 'insufficient_funds',
    });
  });

  it('rejects invalid amounts', () => {
    expect(checkDebit(1000, 0, [], DEFAULT_CONTROLS, now)).toEqual({ ok: false, error: 'invalid_amount' });
    expect(checkDebit(1000, Number.NaN, [], DEFAULT_CONTROLS, now)).toEqual({
      ok: false,
      error: 'invalid_amount',
    });
  });

  it('enforces the daily limit using only completed payments from today', () => {
    const txs = [
      tx({ amount: 4000 }),
      tx({ amount: 9000, status: 'BLOCKED' }),
      tx({ amount: 3000, timestamp: now - 2 * 86_400_000 }),
    ];
    const controls = { ...DEFAULT_CONTROLS, daily_limit: 5000 };
    expect(spentToday(txs, now)).toBe(4000);
    expect(checkDebit(20000, 1000, txs, controls, now)).toEqual({ ok: true });
    expect(checkDebit(20000, 1001, txs, controls, now)).toEqual({ ok: false, error: 'daily_limit' });
  });

  it('counts confirmed transfers only (blocked attempts do not feed the mule counter)', () => {
    const txs = [
      tx({ receiverId: 'hub@ok' }),
      tx({ receiverId: 'HUB@ok' }),
      tx({ receiverId: 'hub@ok', status: 'BLOCKED' }),
      tx({ receiverId: 'hub@ok', timestamp: now - 11 * 60_000 }),
    ];
    expect(confirmedTransfersTo(txs, 'hub@ok', 600, now)).toBe(2);
    expect(hasPaidBefore(txs, 'hub@ok')).toBe(true);
    expect(hasPaidBefore(txs, 'other@ok')).toBe(false);
  });
});

describe('UPI QR parser', () => {
  it('parses a full intent', () => {
    expect(parseUpi('upi://pay?pa=canteen@sbi&pn=Campus%20Canteen&am=120&cu=INR')).toEqual({
      pa: 'canteen@sbi',
      pn: 'Campus Canteen',
      am: 120,
      tn: undefined,
    });
  });

  it('rejects non-UPI or malformed codes', () => {
    expect(parseUpi('https://evil.example')).toBeNull();
    expect(parseUpi('upi://pay?pn=NoAddress')).toBeNull();
    expect(parseUpi('upi://pay?pa=bad')).toBeNull();
  });

  it('ignores invalid amounts', () => {
    expect(parseUpi('upi://pay?pa=a.b@ybl&am=-5')?.am).toBeUndefined();
    expect(parseUpi('upi://pay?pa=a.b@ybl&am=abc')?.am).toBeUndefined();
  });
});
