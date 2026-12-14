// Bug 1 regression check: Tailwind colour tokens must be RGB channels so that
// opacity modifiers (bg-brand/10, border-danger/40 …) actually compile.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'dist', 'assets');
const css = readdirSync(dir)
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(join(dir, f), 'utf8'))
  .join('\n');

const checks = [
  [
    'alpha colour utility (rgb(var(--x) / a))',
    /rgb\(var\(--(brand|danger|caution|safe)\)\s*\/\s*(0?\.\d+|var\(--tw-[a-z-]+opacity\))\)/,
  ],
  ['token defined as channels', /--brand:\s*0 229 255/],
];

let failed = false;
for (const [name, re] of checks) {
  const ok = re.test(css);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
