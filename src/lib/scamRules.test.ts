import cases from '../../shared/policy_cases.json';
import { blendScore, findSpans, mergeSpans, scanLocal, verdictFor } from './scamRules';

describe('scanner rules (shared cases, also run by pytest)', () => {
  for (const tc of cases.scan_cases) {
    it(tc.name, () => {
      const r = scanLocal(tc.text);
      expect(r.flags.map((f) => f.id).sort()).toEqual([...tc.expect_rules].sort());
      expect(r.verdict).toBe(tc.expect_verdict);
    });
  }
});

describe('scanner helpers', () => {
  it('highlights spans at the right offsets', () => {
    const text = 'Your KYC expires today, update now';
    const spans = findSpans(text);
    expect(spans.length).toBeGreaterThan(0);
    const s = spans.find((x) => x.ruleId === 'fake_kyc')!;
    expect(text.slice(s.start, s.end).toLowerCase()).toContain('kyc');
  });

  it('merges overlapping spans and keeps high severity', () => {
    const merged = mergeSpans([
      { start: 0, end: 10, ruleId: 'urgency', severity: 'medium' },
      { start: 5, end: 15, ruleId: 'fake_kyc', severity: 'high' },
      { start: 20, end: 25, ruleId: 'urgency', severity: 'medium' },
    ]);
    expect(merged).toEqual([
      { start: 0, end: 15, ruleId: 'urgency', severity: 'high' },
      { start: 20, end: 25, ruleId: 'urgency', severity: 'medium' },
    ]);
  });

  it('verdict thresholds', () => {
    expect(verdictFor(0)).toBe('SAFE');
    expect(verdictFor(24)).toBe('SAFE');
    expect(verdictFor(25)).toBe('SUSPICIOUS');
    expect(verdictFor(60)).toBe('SCAM');
  });

  it('blends model probability without ever lowering the rule score', () => {
    expect(blendScore(70, 0.1)).toBe(70);
    expect(blendScore(0, 0.95)).toBe(67);
    expect(blendScore(35, null)).toBe(35);
  });
});
