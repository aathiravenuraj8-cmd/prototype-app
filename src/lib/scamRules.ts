import rulesJson from '../../shared/scamRules.json';

export type Verdict = 'SAFE' | 'SUSPICIOUS' | 'SCAM';
export type Severity = 'high' | 'medium';

export interface ScamRule {
  id: string;
  label: string;
  severity: Severity;
  pattern: string;
}

export interface Span {
  start: number;
  end: number;
  ruleId: string;
  severity: Severity;
}

export interface ScanResult {
  verdict: Verdict;
  confidence: number;
  score: number;
  flags: { id: string; label: string; severity: Severity }[];
  spans: Span[];
  advice: string;
  modelProbability: number | null;
  engine: 'api' | 'on-device';
}

export const SCAM_RULES = rulesJson.rules as ScamRule[];
export const SCAN_POLICY = rulesJson;

const compiled = SCAM_RULES.map((r) => ({ rule: r, re: new RegExp(r.pattern, 'gi') }));

export function findSpans(text: string): Span[] {
  const spans: Span[] = [];
  for (const { rule, re } of compiled) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      spans.push({ start: m.index, end: m.index + m[0].length, ruleId: rule.id, severity: rule.severity });
    }
  }
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

/** Merge overlapping spans for display; high severity wins. */
export function mergeSpans(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const s of spans) {
    const last = out[out.length - 1];
    if (last && s.start < last.end) {
      last.end = Math.max(last.end, s.end);
      if (s.severity === 'high') last.severity = 'high';
    } else out.push({ ...s });
  }
  return out;
}

export const ruleScore = (ruleIds: string[]): number =>
  Math.min(
    100,
    ruleIds.reduce((sum, id) => {
      const r = SCAM_RULES.find((x) => x.id === id);
      return sum + (r ? SCAN_POLICY.points[r.severity] : 0);
    }, 0),
  );

export const verdictFor = (score: number): Verdict =>
  score >= SCAN_POLICY.verdict.scam_min
    ? 'SCAM'
    : score >= SCAN_POLICY.verdict.suspicious_min
      ? 'SUSPICIOUS'
      : 'SAFE';

/** Combines a model probability (0..1) with the rule score, the same formula as app/ml/scanner.py. */
export const blendScore = (rule: number, modelProbability: number | null): number => {
  if (modelProbability == null) return rule;
  const { model_weight, rule_weight } = SCAN_POLICY.model_blend;
  return Math.min(
    100,
    Math.max(rule, Math.round(modelProbability * 100 * model_weight + rule * rule_weight)),
  );
};

export const confidenceFor = (verdict: Verdict, score: number) =>
  verdict === 'SAFE' ? Math.max(55, 100 - score) : Math.max(55, score);

export function scanLocal(text: string): ScanResult {
  const spans = findSpans(text);
  const ids = [...new Set(spans.map((s) => s.ruleId))];
  const score = ruleScore(ids);
  const verdict = verdictFor(score);
  return {
    verdict,
    score,
    confidence: confidenceFor(verdict, score),
    flags: ids.map((id) => {
      const r = SCAM_RULES.find((x) => x.id === id)!;
      return { id, label: r.label, severity: r.severity };
    }),
    spans: mergeSpans(spans),
    advice: SCAN_POLICY.advice[verdict],
    modelProbability: null,
    engine: 'on-device',
  };
}
