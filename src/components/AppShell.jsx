import React from 'react';
import { ShieldCheck, Home, IndianRupee, History, Shield } from 'lucide-react';

export const AppLogo = ({ small = false }) => (
  <div className="flex items-center gap-2">
    <span className={`brand-gradient grid place-items-center rounded-xl text-primary-foreground ${small ? 'h-8 w-8' : 'h-10 w-10'}`}>
      <ShieldCheck className={small ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
    </span>
    <span className={`font-display font-bold ${small ? 'text-base' : 'text-lg'}`}>
      SafePay <span className="text-primary">AI</span>
    </span>
  </div>
);

export const DisclaimerNotice = () => (
  <p className="mt-6 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground text-center">
    Hackathon simulation. SafePay AI uses an AI-inspired rules engine on mock data — it is not a production banking fraud model and no real payment network is involved.
  </p>
);

export const AppShell = ({ title, activeTab, onTabChange, children }) => {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'pay', label: 'Pay', icon: IndianRupee },
    { id: 'history', label: 'History', icon: History },
    { id: 'security', label: 'Security', icon: Shield },
  ];

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24 shadow-2xl relative border-x border-border/40">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/90 px-5 py-4 backdrop-blur">
        <AppLogo small />
        {title && (
          <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            {title}
          </span>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 py-5">
        {children}
      </main>

      {/* Bottom Nav */}
      <nav aria-label="Main navigation" className="fixed bottom-0 left-1/2 z-20 w-full max-w-md -translate-x-1/2 border-t border-border bg-card/95 backdrop-blur">
        <ul className="grid grid-cols-4">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors w-full ${
                    isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
};
