import React from 'react';

export const RiskMeter = ({ score = 0, level = 'LOW' }) => {
  const normLevel = (level || 'LOW').toUpperCase();

  const colors = {
    LOW: { ring: 'var(--success)', text: 'text-success', label: 'Low risk' },
    MEDIUM: { ring: 'var(--warning)', text: 'text-warning', label: 'Medium risk' },
    HIGH: { ring: 'var(--destructive)', text: 'text-destructive', label: 'High risk' }
  };

  const config = colors[normLevel] || colors.LOW;
  const deg = (Math.max(0, Math.min(100, score)) * 3.6).toFixed(1);

  return (
    <div className="flex flex-col items-center">
      <div
        role="img"
        aria-label={`Risk score ${score} out of 100, ${config.label}`}
        className="grid h-36 w-36 place-items-center rounded-full p-1 transition-all duration-500"
        style={{
          background: `conic-gradient(${config.ring} ${deg}deg, var(--muted) 0deg)`
        }}
      >
        <div className="grid h-28 w-28 place-items-center rounded-full bg-card text-center shadow-inner">
          <div>
            <p className={`font-display text-3xl font-bold tracking-tight ${config.text}`}>
              {score}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              / 100
            </p>
          </div>
        </div>
      </div>
      <p className={`mt-3 font-display text-sm font-semibold uppercase tracking-wider ${config.text}`}>
        {normLevel} RISK
      </p>
    </div>
  );
};
