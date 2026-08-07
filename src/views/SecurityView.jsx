import React from 'react';
import { Gauge, UserCheck, Globe, TrendingUp, Fingerprint, ShieldCheck } from 'lucide-react';
import { DisclaimerNotice } from '../components/AppShell';
import { TRUSTED_RECEIVERS, VERIFIED_MERCHANTS } from '../services/fraudEngine';

const RULES = [
  {
    icon: Gauge,
    title: 'Amount analysis',
    body: 'Large or round-figure amounts push the risk score up.'
  },
  {
    icon: UserCheck,
    title: 'Receiver check',
    body: 'Trusted contacts reduce risk; brand-new IDs raise it.'
  },
  {
    icon: Globe,
    title: 'Domain reputation',
    body: 'Scam-style keywords and odd TLDs are flagged.'
  },
  {
    icon: TrendingUp,
    title: 'Velocity & behaviour',
    body: 'Bursts of payments or 5x-average amounts look anomalous.'
  },
  {
    icon: Fingerprint,
    title: 'Biometric step-up',
    body: 'Medium risk requires a simulated fingerprint check.'
  }
];

export const SecurityView = () => {
  return (
    <div className="space-y-4">
      {/* Protection Active Card */}
      <div className="card-surface flex items-center gap-3 p-5">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-success/15 shrink-0">
          <ShieldCheck className="h-6 w-6 text-success" aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-display text-lg font-bold text-foreground">AI Protection: ACTIVE</h1>
          <p className="text-xs text-muted-foreground">
            Fraud screening runs on every payment.
          </p>
        </div>
      </div>

      {/* Scoring Engine Cards */}
      <section>
        <h2 className="font-display text-base font-semibold text-foreground">
          How the fraud engine scores a payment
        </h2>
        <ul className="mt-3 space-y-2">
          {RULES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="card-surface flex gap-3 p-4">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-medium text-sm text-foreground">{title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Score Bands */}
      <div className="card-surface p-4">
        <p className="font-medium text-sm text-foreground">Score bands</p>
        <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground font-mono">
          <li className="flex justify-between border-b border-border/40 pb-1">
            <span>0–30 · LOW</span>
            <span className="font-semibold text-success">ALLOW</span>
          </li>
          <li className="flex justify-between border-b border-border/40 pb-1">
            <span>31–65 · MEDIUM</span>
            <span className="font-semibold text-warning">VERIFY (Biometrics)</span>
          </li>
          <li className="flex justify-between">
            <span>66–100 · HIGH</span>
            <span className="font-semibold text-destructive">BLOCK</span>
          </li>
        </ul>
      </div>

      {/* Trusted Lists */}
      <div className="card-surface p-4 space-y-3">
        <div>
          <p className="font-medium text-sm text-foreground">Demo trusted receivers</p>
          <p className="mt-1 text-xs font-mono text-muted-foreground">
            {TRUSTED_RECEIVERS.join(', ')}
          </p>
        </div>
        <div>
          <p className="font-medium text-sm text-foreground">Demo verified merchants</p>
          <p className="mt-1 text-xs font-mono text-muted-foreground">
            {VERIFIED_MERCHANTS.join(', ')}
          </p>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="card-surface p-4">
        <p className="font-medium text-sm text-foreground">Data we never store</p>
        <p className="mt-1 text-xs text-muted-foreground">
          No passwords, card numbers, bank accounts, CVVs, OTPs or biometric data. The fingerprint check is a simulation for the demo.
        </p>
      </div>

      <DisclaimerNotice />
    </div>
  );
};
