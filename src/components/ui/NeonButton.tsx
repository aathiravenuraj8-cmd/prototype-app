import clsx from 'clsx';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'danger' | 'caution' | 'safe' | 'ghost' | 'subtle';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
  size?: 'md' | 'sm';
}

const variants: Record<Variant, string> = {
  primary:
    'text-ink bg-gradient-to-r from-brand to-insight shadow-[0_0_20px_rgb(var(--brand)/0.45)] hover:shadow-[0_0_28px_rgb(var(--brand)/0.6)]',
  danger:
    'text-white bg-gradient-to-r from-[#d90b63] to-[#c92e4f] shadow-[0_0_22px_rgb(var(--danger)/0.55)] hover:shadow-[0_0_30px_rgb(var(--danger)/0.7)]',
  caution: 'text-ink bg-caution shadow-[0_0_20px_rgb(var(--caution)/0.45)]',
  safe: 'text-ink bg-safe shadow-[0_0_20px_rgb(var(--safe)/0.4)]',
  ghost: 'border border-line text-muted hover:text-fg hover:border-brand/50 bg-panel/40',
  subtle: 'text-brand hover:bg-brand/10',
};

export const NeonButton = forwardRef<HTMLButtonElement, Props>(function NeonButton(
  {
    variant = 'primary',
    loading,
    icon,
    block = true,
    size = 'md',
    className,
    children,
    disabled,
    type,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold transition-[transform,box-shadow,background-color,color,border-color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55',
        size === 'md' ? 'min-h-[48px] px-5 text-[15px]' : 'min-h-[44px] px-4 text-sm',
        block && 'w-full',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});
