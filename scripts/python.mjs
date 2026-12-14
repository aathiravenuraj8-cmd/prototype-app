// Runs a Python module with the project's virtualenv when it exists, else the system python.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const venvPython =
  process.platform === 'win32'
    ? join(root, '.venv', 'Scripts', 'python.exe')
    : join(root, '.venv', 'bin', 'python');

export function runPython(args) {
  const python = existsSync(venvPython) ? venvPython : process.platform === 'win32' ? 'python' : 'python3';
  const child = spawn(python, args, { cwd: root, stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code ?? 1));
  child.on('error', (err) => {
    console.error(`Could not start Python (${python}): ${err.message}`);
    console.error(
      'Create the venv first: python -m venv .venv && .venv/Scripts/pip install -r requirements.txt',
    );
    process.exit(1);
  });
}
