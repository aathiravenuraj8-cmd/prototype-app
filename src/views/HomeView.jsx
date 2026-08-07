import React, { useState } from 'react';
import { Send, QrCode, ShieldCheck, Sparkles, ArrowUpRight, LogOut } from 'lucide-react';
import { DisclaimerNotice, AppLogo } from '../components/AppShell';
import { RiskBadge } from '../components/RiskBadge';
import { DEFAULT_BALANCE } from '../services/storage';

export const HomeView = ({ user, transactions, onLogin, onLogout, onNavigate }) => {
  const [nameInput, setNameInput] = useState('');
  const [loginError, setLoginError] = useState('');

  if (!user) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
        <div className="card-surface p-7 shadow-2xl">
          <AppLogo />
          <h1 className="mt-6 font-display text-2xl font-bold text-foreground">
            Safe & Smart F-Tech System
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to the demo wallet. No real accounts, passwords or card details are used.
          </p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameInput.trim().length < 2) {
                setLoginError('Please enter a name with at least 2 characters.');
                return;
              }
              onLogin(nameInput.trim());
            }}
          >
            <div>
              <label htmlFor="demo-name" className="block text-sm font-medium text-foreground mb-1.5">
                Demo user name
              </label>
              <input
                id="demo-name"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setLoginError('');
                }}
                placeholder="e.g. Riya"
                className="w-full rounded-xl border border-input bg-muted/40 px-4 py-3 text-sm outline-none focus:border-primary transition-colors"
              />
            </div>
            {loginError && (
              <p role="alert" className="text-xs text-destructive">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              className="brand-gradient w-full rounded-xl py-3.5 font-semibold text-primary-foreground shadow-lg transition-opacity hover:opacity-95"
            >
              Enter demo wallet
            </button>
          </form>
          <DisclaimerNotice />
        </div>
      </div>
    );
  }

  const recentTx = transactions.slice(0, 4);

  return (
    <div className="space-y-4">
      {/* User Balance Card */}
      <div className="card-surface p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Hi {user} 👋</p>
            <p className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground font-semibold">
              Available demo balance
            </p>
            <p className="font-display text-3xl font-bold text-foreground mt-0.5">
              ₹{DEFAULT_BALANCE.toLocaleString('en-IN')}
            </p>
          </div>
          <button
            type="button"
            aria-label="Log out of demo wallet"
            onClick={onLogout}
            className="rounded-xl border border-border p-2.5 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('pay')}
            className="brand-gradient flex flex-col gap-2 rounded-xl p-4 text-primary-foreground shadow-md transition-opacity hover:opacity-95 text-left"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
            <span className="font-semibold text-sm">Send Money</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pay', { scan: true })}
            className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-4 transition-colors hover:bg-muted/70 text-left"
          >
            <QrCode className="h-5 w-5 text-primary" aria-hidden="true" />
            <span className="font-semibold text-sm text-foreground">Scan & Pay</span>
          </button>
        </div>
      </div>

      {/* AI Protection Card */}
      <div className="card-surface flex items-center gap-3 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-success/15">
          <ShieldCheck className="h-5 w-5 text-success" aria-hidden="true" />
        </span>
        <div>
          <p className="font-semibold text-sm text-foreground">AI Protection: ACTIVE</p>
          <p className="text-xs text-muted-foreground">
            Every payment is screened before it is sent.
          </p>
        </div>
      </div>

      {/* Recent Transactions */}
      <section className="pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-foreground">
            Recent Transactions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-primary hover:underline"
          >
            View all
          </button>
        </div>

        <ul className="mt-3 space-y-2">
          {recentTx.map((tx) => (
            <li key={tx.id} className="card-surface flex items-center justify-between p-4 transition-colors hover:border-primary/40">
              <div>
                <p className="font-medium text-sm text-foreground">{tx.receiverName}</p>
                <p className="text-xs text-muted-foreground">
                  {tx.merchant || 'Direct transfer'} · {new Date(tx.timestamp).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display font-semibold text-sm text-foreground">
                  ₹{tx.amount.toLocaleString('en-IN')}
                </p>
                <div className="mt-0.5">
                  <RiskBadge level={tx.riskLevel} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Security Info Banner */}
      <button
        type="button"
        onClick={() => onNavigate('security')}
        className="card-surface flex w-full items-center justify-between p-4 text-sm font-medium text-foreground hover:border-primary/50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          How the fraud engine works
        </span>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </button>

      <DisclaimerNotice />
    </div>
  );
};
