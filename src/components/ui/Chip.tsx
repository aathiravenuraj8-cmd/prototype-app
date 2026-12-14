import clsx from 'clsx';
import type { ReactNode } from 'react';
import { toneChip, type Tone } from './tone';

export function Chip({
  tone = 'none',
  children,
  className,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-medium leading-none',
        toneChip[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Labels anything simulated, as the brief requires. */
export function SimBadge({ label = 'Demo / simulated', className }: { label?: string; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-md border border-insight/50 bg-insight/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#c9a6ff]',
        className,
      )}
    >
      {label}
    </span>
  );
}
