import React from 'react';

export const RiskBadge = ({ level }) => {
  const normalized = (level || 'LOW').toUpperCase();

  const styles = {
    LOW: 'bg-success/15 text-success border-success/30',
    MEDIUM: 'bg-warning/15 text-warning border-warning/30',
    HIGH: 'bg-destructive/15 text-destructive border-destructive/30'
  };

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${styles[normalized] || styles.LOW}`}>
      {normalized} RISK
    </span>
  );
};
