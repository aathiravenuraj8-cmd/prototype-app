/**
 * On-device FinShield risk engine. It is a pure function of (input, context)
 * driven entirely by shared/riskPolicy.json, the same file the FastAPI engine
 * reads. shared/policy_cases.json proves both engines agree.
 */
import { DEFAULT_CONTROLS, levelForScore, policy, reasonText } from './policy';
import type { Reason, RiskContext, RiskInput, RiskResult } from './types';

export const normaliseDomain = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0];

export const classifyMerchant = (
  merchant: string,
  verifiedDomains: string[],
): 'verified' | 'suspicious' | 'unrated' | null => {
  const d = normaliseDomain(merchant);
  if (!d) return null;
  if (verifiedDomains.some((v) => d === v || d.endsWith(`.${v}`))) return 'verified';
  const m = policy.merchant;
  if (m.suspicious_tlds.some((t) => d.endsWith(t)) || m.suspicious_keywords.some((k) => d.includes(k))) {
    return 'suspicious';
  }
  return 'unrated';
};

export const isNightHour = (hour: number) => policy.time.night_hours.includes(hour);

export function evaluateRisk(input: RiskInput, ctx: RiskContext, verifiedDomains: string[] = []): RiskResult {
  const reasons: Reason[] = [];
  const controlReasons: Reason[] = [];
  const add = (id: string, points: number) => reasons.push({ id, points, text: reasonText(id) });
  const addControl = (id: string) => controlReasons.push({ id, points: 0, text: reasonText(id) });

  const amount = Math.max(0, Number(input.amount) || 0);
  let score = policy.base_score;

  // Receiver
  if (ctx.receiverKind === 'trusted_contact') add('trusted_contact', policy.receiver.trusted_contact);
  else if (ctx.receiverKind === 'verified_merchant')
    add('verified_merchant', policy.receiver.verified_merchant);
  else if (ctx.isNewPayee) add('new_payee', policy.receiver.new_payee);

  // Simulated FRI feed
  if (ctx.friLevel) add(`fri_${ctx.friLevel}`, policy.fri[ctx.friLevel]);

  // Amount
  const tier = policy.amount.tiers.find((t) => amount >= t.min);
  if (tier) add(tier.id, tier.points);
  const band = policy.amount.just_below_band;
  if (policy.amount.just_below_limits.some((lim) => amount >= lim * (1 - band) && amount < lim)) {
    add('amount_just_below', policy.amount.just_below_points);
  }
  const hist = ctx.historyAmounts ?? [];
  if (hist.length >= policy.amount.average_min_history) {
    const avg = hist.reduce((a, b) => a + b, 0) / hist.length;
    if (avg > 0 && amount > avg * policy.amount.average_multiple) {
      add('amount_vs_average', policy.amount.average_points);
    }
  }

  // Merchant / website
  if (input.merchant) {
    const kind = classifyMerchant(input.merchant, verifiedDomains);
    if (kind === 'verified') add('merchant_verified', policy.merchant.verified);
    else if (kind === 'suspicious') add('merchant_suspicious', policy.merchant.suspicious);
    else if (kind === 'unrated') add('merchant_unrated', policy.merchant.unrated);
  }

  // Time, device, network
  const night = isNightHour(input.hour);
  if (night) add('night_time', policy.time.night_points);
  if (ctx.knownDevice === false) add('unknown_device', policy.device.unknown_device);
  if (ctx.vpn) add('vpn', policy.device.vpn);
  if (ctx.emulator) add('emulator', policy.device.emulator);

  // Velocity (counts CONFIRMED payments only, never risk checks)
  if ((ctx.muleTransfers ?? 0) >= policy.velocity.mule_min_transfers)
    add('mule_ring', policy.velocity.mule_points);
  if ((ctx.recentPayments ?? 0) >= policy.velocity.burst_min_payments)
    add('rapid_burst', policy.velocity.burst_points);

  for (const r of reasons) score += r.points;

  // Payment controls (user-defined), which force a BLOCK
  const c = { ...DEFAULT_CONTROLS, ...(ctx.controls ?? {}) };
  if (amount > c.per_txn_limit) addControl('control_per_txn_limit');
  if ((ctx.spentToday ?? 0) + amount > c.daily_limit) addControl('control_daily_limit');
  if (!c.allow_qr && input.source === 'qr') addControl('control_qr_disabled');
  if (!c.allow_new_payees && ctx.isNewPayee && ctx.receiverKind === 'unknown')
    addControl('control_new_payee_disabled');
  if (!c.allow_night && night) addControl('control_night_disabled');

  let forced = false;
  score = Math.max(0, Math.min(100, Math.round(score)));
  if (ctx.friLevel === 'VERY_HIGH' && policy.fri.very_high_forces_block) {
    score = Math.max(score, policy.fri.very_high_min_score);
    forced = true;
  }
  if (controlReasons.length) {
    score = Math.max(score, policy.controls.forced_min_score);
    forced = true;
  }

  const lvl = levelForScore(score);
  const ordered = [...controlReasons, ...reasons.sort((a, b) => Math.abs(b.points) - Math.abs(a.points))];
  if (!ordered.length) ordered.push({ id: 'baseline_ok', points: 0, text: reasonText('baseline_ok') });

  return { score, level: lvl.level, decision: lvl.decision, reasons: ordered, forced };
}

export const needsPauseAndThink = (r: Pick<RiskResult, 'decision'>, amount: number, isNewPayee: boolean) =>
  r.decision === 'VERIFY' ||
  (isNewPayee && amount > policy.pause_and_think.new_payee_amount && r.decision !== 'BLOCK');
