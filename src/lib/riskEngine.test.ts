import cases from '../../shared/policy_cases.json';
import { evaluateRisk, classifyMerchant, needsPauseAndThink } from './riskEngine';
import { levelForScore, policy } from './policy';
import { VERIFIED_DOMAINS, lookupFri, receiverKind } from './directory';
import type { FriLevel, ReceiverKind, RiskContext } from './types';

type Ctx = (typeof cases.risk_cases)[number]['context'] & Record<string, unknown>;

const toContext = (c: Ctx): RiskContext => ({
  receiverKind: c.receiver_kind as ReceiverKind,
  isNewPayee: Boolean(c.is_new_payee),
  friLevel: (c.fri_level as FriLevel | undefined) ?? null,
  knownDevice: c.known_device === undefined ? true : Boolean(c.known_device),
  vpn: Boolean(c.vpn),
  emulator: Boolean(c.emulator),
  muleTransfers: (c.mule_transfers as number | undefined) ?? 0,
  recentPayments: (c.recent_payments as number | undefined) ?? 0,
  historyAmounts: (c.history_amounts as number[] | undefined) ?? [],
  spentToday: (c.spent_today as number | undefined) ?? 0,
  controls: (c.controls as RiskContext['controls']) ?? {},
});

describe('shared policy cases (also run by pytest)', () => {
  for (const tc of cases.risk_cases) {
    it(tc.name, () => {
      const input = tc.input as {
        receiver_id: string;
        amount: number;
        hour: number;
        merchant?: string;
        source?: 'qr';
      };
      const r = evaluateRisk(
        {
          receiverId: input.receiver_id,
          amount: input.amount,
          hour: input.hour,
          merchant: input.merchant,
          source: input.source,
        },
        toContext(tc.context as Ctx),
        VERIFIED_DOMAINS,
      );
      expect(r.score).toBe(tc.expect.score);
      expect(r.level).toBe(tc.expect.level);
      expect(r.decision).toBe(tc.expect.decision);
      expect(r.reasons.map((x) => x.id).sort()).toEqual([...tc.expect.reasons].sort());
    });
  }
});

describe('policy thresholds', () => {
  it('maps boundaries to the right level and decision', () => {
    expect(levelForScore(0).decision).toBe('ALLOW');
    expect(levelForScore(39).decision).toBe('ALLOW');
    expect(levelForScore(40).decision).toBe('VERIFY');
    expect(levelForScore(69).decision).toBe('VERIFY');
    expect(levelForScore(70).decision).toBe('BLOCK');
    expect(levelForScore(100).level).toBe('HIGH');
  });

  it('decision and level always agree (no red "fraud" text with a Verify button)', () => {
    for (let s = 0; s <= 100; s++) {
      const l = levelForScore(s);
      const expected = l.level === 'LOW' ? 'ALLOW' : l.level === 'MEDIUM' ? 'VERIFY' : 'BLOCK';
      expect(l.decision).toBe(expected);
    }
  });

  it('levels cover 0..100 with no gaps', () => {
    const covered = policy.levels.flatMap((l) =>
      Array.from({ length: l.max - l.min + 1 }, (_, i) => l.min + i),
    );
    expect(covered).toEqual(Array.from({ length: 101 }, (_, i) => i));
  });
});

describe('risk engine details', () => {
  it('classifies merchants', () => {
    expect(classifyMerchant('https://www.campuscanteen.in/menu', VERIFIED_DOMAINS)).toBe('verified');
    expect(classifyMerchant('sbi-kyc-update.top', VERIFIED_DOMAINS)).toBe('suspicious');
    expect(classifyMerchant('fast-crypto-deals.com', VERIFIED_DOMAINS)).toBe('suspicious');
    expect(classifyMerchant('newshop.in', VERIFIED_DOMAINS)).toBe('unrated');
    expect(classifyMerchant('', VERIFIED_DOMAINS)).toBeNull();
  });

  it('Very High FRI always blocks even for tiny amounts', () => {
    const r = evaluateRisk(
      { receiverId: '9876500021@upi', amount: 1, hour: 12 },
      { receiverKind: 'unknown', isNewPayee: false, friLevel: 'VERY_HIGH' },
    );
    expect(r.decision).toBe('BLOCK');
    expect(r.score).toBeGreaterThanOrEqual(policy.fri.very_high_min_score);
  });

  it('Pause & Think triggers for VERIFY and for big first payments', () => {
    expect(needsPauseAndThink({ decision: 'VERIFY' }, 100, false)).toBe(true);
    expect(needsPauseAndThink({ decision: 'ALLOW' }, 6000, true)).toBe(true);
    expect(needsPauseAndThink({ decision: 'ALLOW' }, 5000, true)).toBe(false);
    expect(needsPauseAndThink({ decision: 'BLOCK' }, 9000, true)).toBe(false);
  });

  it('looks up the simulated FRI list by UPI id or phone via SHA-256', async () => {
    expect((await lookupFri('9876500021@upi'))?.level).toBe('VERY_HIGH');
    expect((await lookupFri(' 9876500021@ybl '))?.reports).toBe(37);
    expect((await lookupFri('+91 91234 00088'))?.level).toBe('HIGH');
    expect(await lookupFri('canteen@sbi')).toBeNull();
  });

  it('recognises trusted contacts and verified merchants', () => {
    expect(receiverKind('Canteen@SBI')).toBe('verified_merchant');
    expect(receiverKind('amma@oksbi')).toBe('trusted_contact');
    expect(receiverKind('stranger@okaxis')).toBe('unknown');
  });
});
