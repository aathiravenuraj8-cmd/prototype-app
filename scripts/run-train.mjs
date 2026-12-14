import { runPython } from './python.mjs';

runPython(['-m', 'app.ml.train', ...process.argv.slice(2)]);
