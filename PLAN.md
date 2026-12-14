# FinShield v2: build plan

Branch: `finshield-v2` (local only, never pushed by the agent).

## 0. Ground rules
- One name: **FinShield**. Every simulated thing (FRI list, biometrics, OTP, payments, balance, guardian, RBI list) carries a visible "Demo / simulated" label.
- One risk policy, `shared/riskPolicy.json`, is read by both the TypeScript engine and the FastAPI engine.
  `shared/policy_cases.json` holds test vectors that **both** vitest and pytest run, so the engines cannot drift apart.
- One set of scam-message rules, `shared/scamRules.json`, is used by both the on-device scanner and the API scanner.

## 1. Repo layout (target)
```
shared/           riskPolicy.json, scamRules.json, policy_cases.json
data/             fri_demo.json, rbi_lenders_demo.json, directory.json (trusted contacts + verified merchants)
app/              FastAPI back end  (uvicorn app.main:app --reload)
  api/            routers: auth, payments, scanner, guardian, analyst, meta
  engine/         policy loader, risk engine, mule-ring velocity, FRI lookup, ledger
  ml/             TF-IDF + LR scam model (train.py, model artefact)
  models/         SQLModel tables + Pydantic schemas
  core/           config, security (JWT, SHA-256 hashing, HMAC audit), rate limit
tests/            pytest
src/              React + TS front end
  app/            router, layouts (Landing, AppLayout phone frame, Analyst, Guardian)
  features/<f>/   component + hook + *.test.ts
  components/ui/  NeonCard, NeonButton, RiskRing, Chip, Toast, Modal, Skeleton, ...
  lib/            riskEngine.ts, scamRules.ts, ledger.ts, storage.ts, api.ts, i18n/, pdf.ts, upi.ts, speech.ts
e2e/              Playwright journeys -> screenshots/
```

## 2. Bug fixes → files → proof
| # | Fix | Files | Proof |
|---|-----|-------|-------|
| 1 | Colour tokens as RGB channels, `rgb(var(--x) / <alpha-value>)` | `tailwind.config.ts`, `src/index.css` | grep built CSS for `bg-muted\/40` etc. (`npm run verify:css`) |
| 2 | Animations: Framer Motion + `tailwindcss-animate` | `tailwind.config.ts`, ui components | visual check + reduced-motion handling |
| 3 | One policy file, `risk_level` returned and used | `shared/riskPolicy.json`, `src/lib/riskEngine.ts`, `app/engine/risk.py` | `policy_cases.json` run by vitest **and** pytest |
| 4 | Back end scores merchant / receiver / new payee / FRI tag; device + history derived | `app/models/schemas.py`, `app/engine/risk.py` | pytest |
| 5 | Mule counter counts confirmed payments only (`/confirm-payment`) | `app/api/payments.py`, `app/engine/ledger.py` | pytest cancel/re-check case |
| 6 | Real demo ledger (debit, insufficient funds, daily limit), localStorage + SQLite | `src/lib/ledger.ts`, `app/engine/ledger.py` | vitest + pytest |
| 7 | BiometricModal timers cleared, mode reset; `crypto.randomUUID()` ids | `src/features/pay/VerifyModal.tsx` | code review + Playwright journey B (no dedicated unit test) |
| 8 | `__pycache__` out of git, `requirements.txt`, README, `.env.example` | root | git ls-files |
| 9 | Accessible viewport meta | `index.html` | Lighthouse a11y |
| 10 | Code-split jsPDF, QR scanner, analyst dashboard, routes | `src/app/router.tsx`, `src/lib/pdf.ts` | `npm run build` has no chunk warning |

## 3. Features → files → acceptance
1. **Scam Message Scanner**: `features/scanner`, `POST /api/v1/scan-message` (TF-IDF+LR on UCI SMS Spam + rules). Inline highlights, verdict, confidence, chips, advice; falls back to on-device rules.
2. **Receiver Risk Tag**: `features/pay/ReceiverRiskTag.tsx`, `data/fri_demo.json` (hashed lookup on device and inside `/check-payment`). Very High → BLOCK.
3. **Pause & Think**: `features/pay/PauseAndThink.tsx`. New payee > ₹5,000, or any VERIFY → 10 s countdown + "on a call?" question; Yes → block + advice.
4. **QR Scan & Pay**: `features/qr` (lazy html5-qrcode), `lib/upi.ts` parser, image-upload fallback, "you are SENDING" warning.
5. **Loan / Investment App Checker**: `features/loan`, `data/rbi_lenders_demo.json`.
6. **Mule-ring graph**: `/analyst`, d3-force neon graph, KPIs, live SSE feed (`GET /api/v1/analyst/stream`) with on-device simulation fallback.
7. **Latency badge**: `performance.now()` RTT + server `processing_ms`.
8. **Report & Recover**: `tel:1930`, cybercrime.gov.in, complaint PDF.
9. **EN / தமிழ் / हिं**: `lib/i18n`, header switcher, "Read warning aloud" (Web Speech API).
10. **Guardian Mode**: `features/guardian`, `/guardian` approval view, cross-tab via BroadcastChannel + API.
11. **Scam Quiz + Safety Score**: `features/quiz`, swipe cards, score on Home.
12. **Payment Controls**: `features/controls`, enforced by both engines.

Demo seeds: `canteen@sbi` (verified merchant), `9876500021@upi` "KYC Support Desk" (FRI Very High, 37 reports), the sample scam SMS, sample QR strings, sample loan apps, the seeded mule ring in the analyst view.

## 4. Tests
- vitest: risk engine, shared policy cases, thresholds, scanner rules, ledger and limits, UPI parser, loan checker.
- pytest: every endpoint, mule-ring incl. cancel/re-check, scanner, shared policy cases, ledger, guardian, audit HMAC + tampering, concurrency, rate limit, CORS.
- Playwright: the three judge journeys at 390×844 and 1440×900, with screenshots to `screenshots/`.
- Lighthouse on `/app`.
