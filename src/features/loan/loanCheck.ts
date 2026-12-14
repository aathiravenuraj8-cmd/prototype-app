import lenders from '../../../data/rbi_lenders_demo.json';

export type LoanVerdict = 'REGISTERED' | 'CAUTION' | 'AVOID';

export interface LoanResult {
  verdict: LoanVerdict;
  match: { app: string; entity: string; type: string } | null;
  flagged: { app: string; reason: string } | null;
  flags: { id: string; label: string }[];
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const compiled = lenders.red_flags.map((f) => ({ ...f, re: new RegExp(f.pattern, 'i') }));

export const LENDERS_LABEL = lenders.label;

/** Checks an app name or offer text against the demo RBI list and loan-scam red flags. */
export function checkLoan(input: string): LoanResult {
  const n = norm(input);
  const match = lenders.registered.find((l) => n.includes(norm(l.app)) || n.includes(norm(l.entity))) ?? null;
  const flagged = lenders.flagged.find((l) => n.includes(norm(l.app))) ?? null;
  const flags = compiled.filter((f) => f.re.test(input)).map(({ id, label }) => ({ id, label }));
  let verdict: LoanVerdict;
  if (flagged || flags.length >= 2 || (!match && flags.length >= 1)) verdict = 'AVOID';
  else if (match && flags.length === 0) verdict = 'REGISTERED';
  else verdict = 'CAUTION';
  return { verdict, match, flagged, flags };
}
