import type * as React from 'react';

export type BadgeVariant =
  | 'emerald'
  | 'earth'
  | 'amber'
  | 'danger'
  | 'sky'
  | 'neutral'
  | 'purple';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  emerald: 'border-emerald-300 bg-emerald-100 text-emerald-950',
  earth: 'border-amber-900/25 bg-amber-100/70 text-amber-950',
  amber: 'border-amber-400 bg-amber-100 text-amber-950',
  danger: 'border-red-300 bg-red-100 text-red-950',
  sky: 'border-sky-300 bg-sky-100 text-sky-950',
  neutral: 'border-stone-300 bg-stone-100 text-stone-900',
  purple: 'border-purple-300 bg-purple-100 text-purple-950',
};

export function Badge({
  children,
  variant = 'neutral',
  className = '',
}: BadgeProps): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold leading-tight ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
