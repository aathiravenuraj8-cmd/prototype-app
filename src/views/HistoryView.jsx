import React from 'react';
import { Download } from 'lucide-react';
import { RiskBadge } from '../components/RiskBadge';
import { DisclaimerNotice } from '../components/AppShell';
import { generatePDFReport } from '../services/pdfGenerator';

export const HistoryView = ({ transactions = [] }) => {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-foreground">Transaction History</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Every demo transaction, with the risk decision SafePay AI made.
        </p>
      </div>

      {transactions.length > 0 ? (
        <ul className="space-y-3">
          {transactions.map((tx) => (
            <li key={tx.id} className="card-surface p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-foreground">{tx.receiverName}</p>
                  <p className="text-xs text-muted-foreground">{tx.receiverAccount}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {tx.merchant || 'Direct transfer'} · {new Date(tx.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display font-semibold text-base text-foreground">
                    ₹{tx.amount.toLocaleString('en-IN')}
                  </p>
                  <div className="mt-0.5">
                    <RiskBadge level={tx.riskLevel} />
                  </div>
                </div>
              </div>

              {/* Badges & Tags */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                  Score {tx.riskScore}/100
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">
                  {tx.decision}
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                  {tx.status}
                </span>
                {tx.biometricVerified && (
                  <span className="rounded-md bg-success/10 text-success border border-success/30 px-2 py-0.5 font-medium">
                    Biometric verified
                  </span>
                )}
              </div>

              {/* Reasons */}
              {tx.reasons && tx.reasons.length > 0 && (
                <ul className="space-y-1 rounded-lg bg-muted/20 p-2.5">
                  {tx.reasons.slice(0, 3).map((r, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-primary" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* PDF Action */}
              <button
                type="button"
                onClick={() => generatePDFReport(tx)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> PDF report
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground text-center py-8">
          No transactions yet.
        </p>
      )}

      <DisclaimerNotice />
    </div>
  );
};
