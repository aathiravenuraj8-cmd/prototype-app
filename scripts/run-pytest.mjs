import { runPython } from './python.mjs';

runPython(['-m', 'pytest', '-q', 'tests', ...process.argv.slice(2)]);
