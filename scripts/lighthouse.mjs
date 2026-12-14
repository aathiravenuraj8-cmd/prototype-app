// Runs Lighthouse on /app (mobile and desktop) against `npm run preview` and prints the scores.
// Usage: npm run build && npm run preview  (and npm run api), then: npm run lighthouse
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:4173/app';
mkdirSync('.lighthouse', { recursive: true });

for (const preset of ['mobile', 'desktop']) {
  const out = `.lighthouse/app-${preset}.json`;
  execFileSync(
    process.execPath,
    [
      'node_modules/lighthouse/cli/index.js',
      url,
      preset === 'desktop' ? '--preset=desktop' : '--form-factor=mobile',
      '--only-categories=performance,accessibility,best-practices,seo',
      '--chrome-flags=--headless=new',
      '--output=json',
      `--output-path=${out}`,
      '--quiet',
    ],
    { stdio: 'inherit' },
  );
  const r = JSON.parse(readFileSync(out, 'utf8'));
  const s = Object.fromEntries(Object.entries(r.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  console.log(preset.padEnd(8), JSON.stringify(s), 'LCP', r.audits['largest-contentful-paint'].displayValue);
  for (const [id, a] of Object.entries(r.audits)) {
    if (
      a.score !== null &&
      a.score < 0.9 &&
      !['informative', 'notApplicable', 'manual'].includes(a.scoreDisplayMode)
    ) {
      console.log('   needs work:', id, a.displayValue ?? '');
    }
  }
}
