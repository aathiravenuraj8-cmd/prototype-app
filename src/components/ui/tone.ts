import type { Decision, RiskLevel } from '../../lib/types';

export type Tone = 'brand' | 'danger' | 'caution' | 'safe' | 'insight' | 'none';

export const toneForLevel = (l: RiskLevel): Tone =>
  l === 'LOW' ? 'safe' : l === 'MEDIUM' ? 'caution' : 'danger';
export const toneForDecision = (d: Decision): Tone =>
  d === 'ALLOW' ? 'safe' : d === 'VERIFY' ? 'caution' : 'danger';

export const toneRgb: Record<Exclude<Tone, 'none'>, string> = {
  brand: 'var(--brand)',
  danger: 'var(--danger)',
  caution: 'var(--caution)',
  safe: 'var(--safe)',
  insight: 'var(--insight)',
};

export const toneText: Record<Tone, string> = {
  brand: 'neon-brand',
  danger: 'neon-danger',
  caution: 'neon-caution',
  safe: 'neon-safe',
  insight: 'neon-insight',
  none: 'text-fg',
};

export const toneBorder: Record<Tone, string> = {
  brand: 'border-brand/55 shadow-glow-brand',
  danger: 'border-danger/70 shadow-glow-danger',
  caution: 'border-caution/70 shadow-glow-caution',
  safe: 'border-safe/60 shadow-glow-safe',
  insight: 'border-insight/60 shadow-glow-insight',
  none: 'border-line',
};

export const toneChip: Record<Tone, string> = {
  brand: 'border-brand/50 text-brand bg-brand/10',
  danger: 'border-danger/60 text-danger bg-danger/10',
  caution: 'border-caution/60 text-caution bg-caution/10',
  safe: 'border-safe/50 text-safe bg-safe/10',
  insight: 'border-insight/60 text-[#c9a6ff] bg-insight/10',
  none: 'border-line text-muted bg-panel2/50',
};
