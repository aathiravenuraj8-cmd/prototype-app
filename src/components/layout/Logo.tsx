import { ShieldCheck } from 'lucide-react';

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-display font-bold ${size === 'lg' ? 'text-3xl' : 'text-[19px]'}`}
    >
      <ShieldCheck
        className={`${size === 'lg' ? 'h-8 w-8' : 'h-5 w-5'} text-brand drop-shadow-[0_0_8px_rgb(0_229_255/0.8)]`}
        aria-hidden
      />
      <span>
        Fin
        <span className="neon-brand">Shield</span>
      </span>
    </span>
  );
}
