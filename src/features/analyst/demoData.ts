import { VERIFIED_DOMAINS, receiverKind } from '../../lib/directory';
import { evaluateRisk } from '../../lib/riskEngine';
import type { Decision, FriLevel } from '../../lib/types';

export type NodeKind = 'victim' | 'hub' | 'layer' | 'cashout';
export interface GNode {
  id: string;
  label: string;
  kind: NodeKind;
}
export interface GLink {
  source: string;
  target: string;
  kind: 'victim' | 'layer' | 'cashout';
}

const ring = (hub: string, victims: number, layers: string[], cashout: string, prefix: string) => {
  const nodes: GNode[] = [{ id: hub, label: hub, kind: 'hub' }];
  const links: GLink[] = [];
  for (let i = 1; i <= victims; i++) {
    const v = `${prefix}-victim-${i}`;
    nodes.push({ id: v, label: `victim ${i}`, kind: 'victim' });
    links.push({ source: v, target: hub, kind: 'victim' });
  }
  for (const l of layers) {
    nodes.push({ id: l, label: l, kind: 'layer' });
    links.push({ source: hub, target: l, kind: 'layer' });
    links.push({ source: l, target: cashout, kind: 'cashout' });
  }
  nodes.push({ id: cashout, label: cashout, kind: 'cashout' });
  return { nodes, links };
};

/** Seeded demo mule rings (simulated): fan-in from victims to a hub, then layering to a cash-out. */
export function demoGraph() {
  const a = ring('98xx21@upi', 5, ['layer1.a@ybl', 'layer1.b@ibl'], 'cashout-atm-07', 'a');
  const b = ring('loanfast@ybl', 4, ['mule.kart@axl'], 'crypto-otc-3', 'b');
  return { nodes: [...a.nodes, ...b.nodes], links: [...a.links, ...b.links] };
}

export interface FeedItem {
  id: string;
  amount: number;
  target: string;
  decision: Decision;
  score: number;
  ms: number;
}

const TARGETS: { id: string; fri?: FriLevel; merchant?: string }[] = [
  { id: 'canteen@sbi' },
  { id: 'metro@paytm' },
  { id: '9876500021@upi', fri: 'VERY_HIGH' },
  { id: 'loanfast@ybl', fri: 'HIGH' },
  { id: 'newcontact@ibl' },
  { id: 'crypto2x@paytm', fri: 'HIGH', merchant: 'crypto2x.xyz' },
  { id: 'amma@oksbi' },
  { id: 'bookmart@ybl' },
];
const AMOUNTS = [120, 650, 2000, 4999, 9500, 15000, 250, 1800];

let seq = 0;
/** Runs the real on-device engine on a synthetic payment, used when the SSE stream is unavailable. */
export function simulatedDecision(): FeedItem {
  const tgt = TARGETS[Math.floor(Math.random() * TARGETS.length)];
  const amount = AMOUNTS[Math.floor(Math.random() * AMOUNTS.length)];
  const t0 = performance.now();
  const kind = receiverKind(tgt.id);
  const r = evaluateRisk(
    { receiverId: tgt.id, amount, hour: new Date().getHours(), merchant: tgt.merchant },
    { receiverKind: kind, isNewPayee: kind === 'unknown' && Math.random() > 0.4, friLevel: tgt.fri ?? null },
    VERIFIED_DOMAINS,
  );
  return {
    id: `sim-${++seq}`,
    amount,
    target: tgt.id,
    decision: r.decision,
    score: r.score,
    ms: Math.max(1, Math.round(performance.now() - t0 + 18 + Math.random() * 30)),
  };
}
