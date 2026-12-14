# FinShield

**Stop UPI fraud before the money moves.** FinShield is a neon, mobile-first anti-fraud payment app built for
HACKZ 2026 (FinTech, Fraud & Financial Security track). It scores every payment in milliseconds, explains why,
steps in with Pause & Think, guardian approval and OTP / biometric step-up, and gets victims to 1930 in one tap,
in English, தமிழ் and हिंदी.

> **Demo / simulated.** All payments, balances, the FRI (fraud-risk) list, OTP, biometrics, guardian approvals and
> the RBI lender list are simulated. No real money and no real personal data are used anywhere.

## Quick start

Requires Node 20+ and Python 3.11+.

```powershell
npm install
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt   # macOS/Linux: .venv/bin/python -m pip ...
copy .env.example .env                                     # optional: set real secrets
npm run demo                                               # API on :8000 + web on :5173
```

Open <http://localhost:5173>. The app is at `/app`, the guardian view at `/guardian` and the analyst dashboard at
`/analyst`. If the API is not running, the app says so and keeps protecting payments on-device with the same policy.

| Command | What it does |
|---|---|
| `npm run dev` | Front end only (Vite, :5173) |
| `npm run api` | Back end only: `uvicorn app.main:app --reload` (:8000) |
| `npm run demo` | Both together |
| `npm run build` | Typecheck (app + configs) and production build |
| `npm run lint` / `npm run format:check` | ESLint (0 warnings) / Prettier |
| `npm test` | vitest: engines, shared policy vectors, scanner rules, ledger, UPI parser, loan checker |
| `npm run test:api` | pytest: every endpoint, policy vectors, mule-ring cancel/re-check, audit chain, rate limit |
| `npm run test:e2e` | Playwright journeys A/B/C + scanner, screenshots into `screenshots/` (uses installed Chrome) |
| `npm run lighthouse` | Lighthouse on `/app` against `npm run preview` |
| `npm run train:model` | Retrain the scam-message model (downloads the UCI SMS Spam Collection once) |
| `npm run verify:css` | Checks the built CSS really contains the alpha colour utilities |

## 3-minute judge demo

On a laptop the app sits in a phone frame with a **Judge console** beside it; each step below is one click there.

1. **0:00 Landing** (`/`). The headline, the live risk widget (drag the amount slider) and our survey of 71 people:
   80% think scams are increasing, 92% use UPI every week.
2. **0:20 Sign in** as Riya (demo wallet ₹24,500).
3. **0:30 Journey A: ₹120 to `canteen@sbi`.** Verified merchant, score 0, **ALLOW** in tens of milliseconds
   (the latency badge shows round trip and engine time). Pay; the balance drops to ₹24,380.
4. **0:55 Journey B: ₹4,999 to a new payee.** Score 45, **VERIFY**. The reasons are explained (new payee, ₹2,000+,
   just under the ₹5,000 limit). **Pause & Think** asks "Is someone on a call telling you to pay?" for 10 seconds.
   Continue, verify with the demo OTP, and the payment goes through.
5. **1:40 Journey C: ₹15,000 to `9876500021@upi`.** The receiver tag shows **Very High, 37 reports** in the
   simulated FRI feed. Score 100, **BLOCK**: the screen shakes and pulses. Tap *Block & Report*: call 1930,
   download the complaint-summary PDF, file at cybercrime.gov.in.
6. **2:15 Scam Scan** (floating button). Paste the fake-KYC SMS sample: red flags are highlighted inline, the
   ML model and rules agree on **SCAM**, and *Read warning aloud* speaks it (try தமிழ்).
7. **2:35 Analyst** (`/analyst`). KPIs, the neon mule-ring graph (fan-in from victims → hub → layering → cash-out)
   and the live decision feed over Server-Sent Events.
8. **2:50 Close.** Guardian Mode, the Loan-App Checker, the Scam Quiz and Payment Controls are on Home.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React 18 + TypeScript (Vite)"]
    UI[Neon UI · Framer Motion · i18n EN/TA/HI]
    TSE[On-device risk engine<br/>riskEngine.ts]
    TSS[On-device scanner rules<br/>scamRules.ts]
    LS[(localStorage ledger)]
    UI --> TSE & TSS
    UI --> LS
  end
  subgraph Shared["shared/ (one source of truth)"]
    P[riskPolicy.json]
    R[scamRules.json]
    V[policy_cases.json<br/>test vectors]
  end
  subgraph API["FastAPI (app/)"]
    AUTH[JWT demo auth · roles<br/>slowapi rate limit · CORS]
    PE[risk.py engine]
    SC[TF-IDF + LogReg scanner]
    LED[Ledger + confirmed-only velocity]
    AUD[HMAC-chained audit log]
    SSE[SSE analyst stream]
    DB[(SQLite · SQLModel)]
  end
  UI -- "check / confirm / scan / guardian" --> AUTH
  AUTH --> PE & SC & LED
  PE & LED --> DB
  PE & LED --> AUD --> DB
  PE --> SSE --> UI
  P --> TSE & PE
  R --> TSS & SC
  V -. vitest .-> TSE
  V -. pytest .-> PE
```

- **One policy, two engines.** `shared/riskPolicy.json` drives both `src/lib/riskEngine.ts` and
  `app/engine/risk.py`; `shared/policy_cases.json` is run by vitest **and** pytest, so they cannot drift apart.
- **Checks never move money.** `/check-payment` scores and stores a check; only `/confirm-payment` debits the
  ledger and creates a transfer. Mule-ring velocity (≥3 transfers into one account within 10 minutes) counts
  confirmed transfers only, so cancelling or re-checking can never inflate it.
- **Derived, not trusted.** The server derives new payee, device trust (first device a user signs in from),
  history, spend today and its own FRI lookup. A client FRI tag can raise the level but never lower it.
- **Security.** UPI ids and phone numbers are SHA-256 hashed with a server pepper before any lookup or storage.
  Every login, check, confirmation, control change and guardian decision is appended to an HMAC-chained audit log
  (`/api/v1/analyst/audit/verify` detects tampering). Inputs are validated by strict Pydantic schemas
  (extra fields rejected). OTP and biometric data are never sent or stored. CORS allows only the configured
  origins.

## Features

| | Feature | Where |
|---|---|---|
| 1 | **Scam Message Scanner**: inline red-flag highlights, verdict and confidence, TF-IDF + logistic regression (UCI SMS Spam + Indian scam seed, 0.97 precision / 0.95 recall on held-out scam) blended with 13 shared regex rules; on-device fallback | `/app/scanner`, `POST /api/v1/scan-message` |
| 2 | **Receiver Risk Tag** from the simulated FRI feed (hashed lookup); Very High forces BLOCK | Pay form + result |
| 3 | **Pause & Think**: 10 s countdown for any VERIFY or a new payee above ₹5,000; "Yes, on a call" blocks | Pay flow |
| 4 | **QR Scan & Pay**: camera (html5-qrcode, lazy-loaded) or image upload, `upi://pay` parsing, "you are SENDING" warning | `/app/scan` |
| 5 | **Loan / Investment App Checker** against a demo RBI-registered list and red-flag patterns | `/app/loan` |
| 6 | **Analyst dashboard**: KPIs, d3-force neon mule-ring graph, live SSE feed | `/analyst` |
| 7 | **Latency badge**: round trip (`performance.now()`) + server `processing_ms` | every result |
| 8 | **Report & Recover**: `tel:1930`, cybercrime.gov.in, Chakshu, complaint-summary PDF | `/app/report` |
| 9 | **English / தமிழ் / हिंदी** with Web Speech "Read warning aloud" | header |
| 10 | **Guardian Mode**: big or high-risk payments wait for a family member's approval in a second view | `/app/guardian`, `/guardian` |
| 11 | **Scam Quiz** (10 swipe cards) and **Safety Score** on Home | `/app/quiz` |
| 12 | **Payment Controls**: daily / per-payment limits, QR, new-payee and night toggles, enforced by both engines | `/app/controls` |

Also kept from v1 and fixed: demo login, wallet and history with decision badges, 0–100 risk ring, ALLOW / VERIFY /
BLOCK with explainable reasons, biometric / OTP step-up, amount / time / device / VPN / emulator rules, trusted
contacts, verified merchants and suspicious-domain checks, a PDF report per transaction and the Security page.

## Quality

- `npm run build`: no errors and no chunk-size warnings (jsPDF, QR scanner, analyst and every route are split).
- ESLint 0 warnings, Prettier clean, vitest 43 tests, pytest 59 tests, Playwright 10 runs (5 tests × 2 viewports).
- Lighthouse on `/app` (production build): performance 91 mobile / 100 desktop, accessibility 100.
- WCAG AA contrast, visible focus rings, 44 px targets, labelled controls, `prefers-reduced-motion` respected.

## Notes for Windows machines

On some Windows 11 machines Smart App Control blocks unsigned native binaries. This repo therefore uses
`@rollup/wasm-node` instead of Rollup's native binary (an npm `overrides` entry), and pins `numpy 2.1.3` /
`scipy 1.14.1`, whose DLLs load where newer builds were blocked. Playwright uses the installed Chrome
(`PW_CHANNEL=msedge` switches to Edge).

## Environment

See `.env.example`. Without a `.env` the API starts with clearly-logged development secrets; set
`FINSHELD_JWT_SECRET`, `FINSHELD_AUDIT_KEY` and `FINSHELD_HASH_PEPPER` for any shared deployment, and add the
deployed origin to `FINSHELD_CORS_ORIGINS`.
