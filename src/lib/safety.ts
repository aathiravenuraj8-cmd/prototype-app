export type SafetyKind =
  | 'quiz'
  | 'scan'
  | 'blocked_risky'
  | 'pause_yes'
  | 'guardian_on'
  | 'controls_set'
  | 'report';

export interface SafetyEvent {
  ts: number;
  kind: SafetyKind;
  points: number;
}

export const SAFETY_BASE = 60;
const CAPS: Partial<Record<SafetyKind, number>> = { scan: 5, blocked_risky: 12, pause_yes: 10, report: 6 };
const ONCE: SafetyKind[] = ['guardian_on', 'controls_set'];

/** Score 0–100: starts at 60 and rises with quizzes and safe behaviour (capped per kind). */
export function safetyScore(events: SafetyEvent[]): number {
  const byKind = new Map<SafetyKind, number>();
  for (const e of events) byKind.set(e.kind, (byKind.get(e.kind) ?? 0) + e.points);
  let total = SAFETY_BASE;
  for (const [kind, pts] of byKind) total += CAPS[kind] !== undefined ? Math.min(CAPS[kind]!, pts) : pts;
  return Math.max(0, Math.min(100, Math.round(total)));
}

export function canAdd(events: SafetyEvent[], kind: SafetyKind) {
  return !(ONCE.includes(kind) && events.some((e) => e.kind === kind));
}

export const weeklyDelta = (events: SafetyEvent[], now = Date.now()) => {
  const all = safetyScore(events);
  const before = safetyScore(events.filter((e) => now - e.ts > 7 * 86_400_000));
  return all - before;
};
