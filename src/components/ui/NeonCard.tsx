import clsx from 'clsx';
import type { HTMLAttributes, ReactNode } from 'react';
import { toneBorder, type Tone } from './tone';

interface Props extends HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'li';
}

export function NeonCard({ tone = 'none', className, children, as = 'div', ...rest }: Props) {
  const Tag = as as 'div';
  return (
    <Tag className={clsx('surface p-4', toneBorder[tone], className)} {...rest}>
      {children}
    </Tag>
  );
}
