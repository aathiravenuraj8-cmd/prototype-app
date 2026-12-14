import { runPython } from './python.mjs';

runPython(['-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1', '--port', '8000']);
