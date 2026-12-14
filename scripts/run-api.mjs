import { runPython } from './python.mjs';

// `npm run api` → reload on change, port 8000. Extra args (e.g. --port 8010) replace the defaults.
const extra = process.argv.slice(2);
runPython([
  '-m',
  'uvicorn',
  'app.main:app',
  '--host',
  '127.0.0.1',
  ...(extra.length ? extra : ['--reload', '--port', '8000']),
]);
