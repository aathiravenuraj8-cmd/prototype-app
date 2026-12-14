import policyJson from '../../shared/riskPolicy.json';
import type { Controls, Decision, RiskLevel } from './types';

export interface PolicyLevel {
  level: RiskLevel;
  min: number;
  max: number;
  decision: Decision;
}

export const policy = policyJson as unknown as Omit<typeof policyJson, 'levels'> & { levels: PolicyLevel[] };

export const DEFAULT_CONTROLS: Controls = { ...policy.controls.defaults };

export const levelForScore = (score: number): PolicyLevel => {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  return policy.levels.find((l) => s >= l.min && s <= l.max) ?? policy.levels[policy.levels.length - 1];
};

export const reasonText = (id: string): string =>
  (policy.reasons as Record<string, string>)[id] ?? id.replace(/_/g, ' ');
